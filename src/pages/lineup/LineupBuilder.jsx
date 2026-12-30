import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";

import { API_BASE, loadResearch } from "../../lib/tournaments.js";

// Key we’ll use to persist unfinished picks in the browser
const draftKey = (tid) => `ltg_lineup_draft_${tid}`;

const limits = { A: 2, B: 4, C: 2 };
const read = key => {
  try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
};

export default function LineupBuilder() {
  const { id } = useParams();
  const [data, setData] = useState();
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      const research = await loadResearch(id, signal);
      let team = null;
      const token = localStorage.getItem("ltg_session");
      if (token && research.submission_enabled) {
        const res = await fetch(`${API_BASE}/api/team/${encodeURIComponent(id)}`, {
          signal, headers: { Authorization: "Bearer " + token }
        });
        if (res.ok) team = await res.json();
        else if (![401,409].includes(res.status)) throw new Error("Unable to load team. Please retry.");
      }
      if (!signal.aborted) setData({ ...research, team });
    }
    load().catch(e => { if (!signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, [id]);
  const ready = data && !data.field_only && data.player_form.length > 0 &&
    data.player_form.every(p => Object.hasOwn(limits, p.tier?.trim().toUpperCase()));
  return (
    <div style={styles.wrap}>
      <Header id={id} meta={data?.meta} />
      {error ? <p role="alert">{error}</p> : !data ? <p>Loading players…</p> :
        ready ? <Roster id={id} data={data} /> : <p role="status">
          {data.player_form.length ? "This field is read-only. Lineup tiers are unavailable." : "Player data is unavailable for this tournament."}
        </p>}
    </div>
  );
}

function Roster({ id, data }) {
  const [team, setTeam] = useState(data.team);
  const key = draftKey(id) + (team ? "_" + team.teamId : "");
  const groups = Object.keys(limits).map(tier => ({
    tier, players: data.player_form.filter(p => p.tier.trim().toUpperCase() === tier)
  }));
  const [draft, setDraft] = useState(() => {
    const stored = read(key);
    const source = team && (team.round !== stored.round || team.version !== stored.version ||
      team.revision !== stored.revision || team.rosterLocked) ? team : stored;
    const roster = groups.flatMap(({ tier, players }) => {
      const picks = Array.isArray(source.roster) ? source.roster : [source[tier]];
      return players.filter(p => picks.some(v => ["string", "number"].includes(typeof v) &&
        String(v) === String(p.player_id))).slice(0, limits[tier]).map(p => p.player_id);
    });
    const starters = roster.filter(pid => Array.isArray(source.starters) && source.starters.includes(pid));
    return { roster, starters, captain: roster.includes(source.captain) ? source.captain : null };
  });
  const { roster, starters, captain } = draft;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const clock = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(clock);
  }, []);
  const frozen = team?.rosterLocked || Date.parse(team?.startsAt) <= now;
  const locked = p => team?.locked.includes(p.player_id) || Date.parse(p.tee_time) <= now;
  useEffect(() => {
    try {
      if (roster.length) localStorage.setItem(key, JSON.stringify({
        roster, starters, captain, round: team?.round, version: team?.version, revision: team?.revision
      }));
      else localStorage.removeItem(key);
    } catch { setMessage("Local draft storage unavailable."); }
  }, [key, roster, starters, captain, team]);

  function toggle(pid, starting) {
    setMessage("");
    const flip = list => list.includes(pid) ? list.filter(v => v !== pid) : [...list, pid];
    setDraft(starting ? { roster, captain, starters: flip(starters) } : {
      captain: captain === pid ? null : captain, roster: flip(roster), starters: starters.filter(v => v !== pid)
    });
  }
  const count = (players, list) => players.filter(p => list.includes(p.player_id)).length;
  const complete = roster.includes(captain) && groups.every(({ tier, players }) =>
    count(players, roster) === limits[tier] && count(players, starters) === limits[tier] / 2);
  const exhausted = pid => team?.otherStarts?.[pid] >= 3;
  async function join() {
    setBusy(true);
    try {
      const response = await fetch(API_BASE + "/api/team/" + encodeURIComponent(id) + "/join", {
        method: "POST", headers: { Authorization: "Bearer " + localStorage.getItem("ltg_session") }
      });
      if (response.ok) {
        // Keep the mounted draft while switching to team-specific storage.
        const result = await fetch(API_BASE + "/api/team/" + encodeURIComponent(id), {
          headers: { Authorization: "Bearer " + localStorage.getItem("ltg_session") }
        });
        if (!result.ok) {
          setMessage("Joined. Refresh to load your team.");
          return;
        }
        const joined = await result.json();
        if (joined.rosterLocked || joined.roster?.length) {
          location.reload();
          return;
        }
        setTeam(joined);
        setMessage("");
      }
      else setMessage(response.status === 401 ? "Sign in again before joining." : "This event is unavailable.");
    } catch { setMessage("Unable to join. Please retry."); }
    finally { setBusy(false); }
  }
  async function submit() {
    setBusy(true);
    try {
      const res = await fetch(API_BASE + "/api/lineup/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + localStorage.getItem("ltg_session") },
        body: JSON.stringify({ tournament_id: id, roster, starters, captain, round: team.round,
          version: team.version, revision: team.revision })
      });
      const result = await res.json();
      if (!res.ok || !result.ok || result.entry_id == null) {
        setMessage(result.error || "Entry not confirmed. Draft retained.");
        return;
      }
      setTeam({ ...team, version: result.version, roster, starters, captain,
        otherStarts: result.otherStarts || team.otherStarts, thisEvent: result.thisEvent || team.thisEvent });
      setMessage("Lineup saved.");
    } catch { setMessage("Entry not confirmed. Draft retained."); }
    finally { setBusy(false); }
  }
  return <>
    <p><strong>Tiers are locked once released.</strong> Your roster locks when the tournament starts.
      Starters carry over each round. Each golfer locks at their own tee time.</p>
    <p>Choose one captain before the tournament starts. Your captain earns 1.25× points, including finish bonuses.</p>
    <p role="status">{team ? "Round " + team.round : "Draft only"} · {roster.length}/8 roster · {starters.length}/4 starting</p>
    {team?.season && <p><Link to="/season">{team.season} · Segment {team.segment}</Link> · Three starts per golfer.
      Saved starts reserve a use. Benching all rounds costs no use.</p>}
    {!team && data.season && data.submission_enabled && localStorage.getItem("ltg_session") &&
      <button disabled={busy} style={styles.primaryBtn} onClick={join}>Join tournament</button>}
    {!team && !localStorage.getItem("ltg_session") && <p><Link to="/auth/login">Sign in</Link> with an active team to save a lineup.</p>}
    {groups.map(({ tier, players }) => {
      const max = limits[tier];
      const picked = count(players, roster);
      const starting = count(players, starters);
      return <section key={tier} style={styles.card}>
        <h3>Tier {tier} · {picked}/{max} roster · {starting}/{max / 2} starting</h3>
        <div style={styles.list}>
          {players.filter(p => !frozen || roster.includes(p.player_id)).map(p => {
            const pid = p.player_id;
            const on = roster.includes(pid);
            const start = starters.includes(pid);
            const used = (team?.otherStarts?.[pid] ?? 0) + Number(team?.thisEvent?.includes(pid) || false);
            return <div key={pid} style={{ ...styles.row, ...(on ? styles.rowChosen : {}) }}>
              <button style={styles.secondaryBtn} aria-pressed={on} disabled={busy || frozen || locked(p) ||
                (!on && (picked >= max || p.withdrawn))} onClick={() => toggle(pid, false)}>
                {p.name}{p.withdrawn ? " · Withdrawn" : ""}
              </button>
              {team?.season && <div style={{margin:"6px 0",fontSize:14}}>
                {used}/3 used or reserved · {Math.max(0,3-used)} left
                {exhausted(pid) ? " · Bench only" : team.thisEvent?.includes(pid) ? " · This event included" : ""}
              </div>}
              {on && <button style={{...styles.primaryBtn, minHeight:44, background:start ? "#111" : "#fff", color:start ? "#fff" : "#111"}} aria-pressed={start}
                aria-label={"Start " + p.name} onClick={() => toggle(pid, true)}
                disabled={busy || locked(p) || (!start && (exhausted(pid) || starting >= max / 2 || p.withdrawn))}>
                {start ? "Starting" : "Bench"}
              </button>}
              {on && <label style={{display:"flex", alignItems:"center", gap:6, minHeight:44}}>
                <input type="radio" name="captain" aria-label={"Captain " + p.name}
                  disabled={busy || frozen || p.withdrawn} checked={captain === pid}
                  onChange={() => { setDraft({...draft, captain: pid}); setMessage(""); }} />
                Captain · 1.25×
              </label>}
              {p.tee_time && <div>{locked(p) ? "Locked" : new Date(p.tee_time).toLocaleString()}</div>}
              {p.last8_avg != null && <div>L8 {fmt(p.last8_avg)} · Trend {fmt(p.last4_trend)} · Cuts {p.cuts_made ?? "–"}</div>}
            </div>;
          })}
        </div>
      </section>;
    })}
    {message && <p role="alert">{message}</p>}
    <button disabled={!team || busy || !complete || starters.some(exhausted) || (!frozen && data.player_form.some(p => p.withdrawn && roster.includes(p.player_id)))}
      style={styles.primaryBtn} onClick={submit}>Submit Lineup</button>
    <button disabled={busy} style={styles.secondaryBtn} onClick={() => {
      setDraft({ roster: team?.roster || [], starters: team?.starters || [], captain: team?.captain ?? null });
      setMessage("");
    }}>Clear Draft</button>
  </>;
}

function Header({ id, meta }) {
  return (
    <div style={styles.header}>
      <div>
        <h1 style={{ margin: 0 }}>Lineup Builder</h1>
        <div style={{ color: "#555" }}>Tournament: {meta?.name ?? id}</div>
      </div>
      <div style={{ textAlign: "right" }}>
        <Link to={`/research/${encodeURIComponent(id)}`}>Research</Link>
      </div>
    </div>
  );
}

function fmt(n) {
  if (n == null || Number.isNaN(n)) return "–";
  return typeof n === "number" ? n.toFixed(1) : String(n);
}

const styles = {
  wrap: { fontFamily: "system-ui, sans-serif", maxWidth: 980, margin: "0 auto", padding: 16 },
  header: { display: "flex", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", marginBottom: 12 },
  card: { background: "#fff", border: "1px solid #eee", borderRadius: 12, padding: 12, boxShadow: "0 1px 2px rgba(0,0,0,0.03)" },
  tierHeader: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  badge: { fontSize: 12, padding: "2px 8px", borderRadius: 999, border: "1px solid #ddd", background: "#fafafa" },
  list: { display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fill, minmax(min(260px, 100%), 1fr))" },
  row: { textAlign: "left", padding: 12, border: "1px solid #eee", borderRadius: 10, background: "#fff" },
  rowChosen: { outline: "2px solid #2a5cff", borderColor: "#cfe0ff", background: "#f6f9ff" },
  rowStats: { color: "#555", display: "flex", gap: 12, fontSize: 12 },
  primaryBtn: { padding: "12px 16px", borderRadius: 10, border: "1px solid #ddd", background: "#111", color: "#fff", fontWeight: 700 },
  secondaryBtn: { padding: "10px 14px", borderRadius: 10, border: "1px solid #ddd", background: "#fff", fontWeight: 600 },
};
