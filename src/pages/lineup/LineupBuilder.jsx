import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";

import { API_BASE, loadResearch } from "../../lib/tournaments.js";
import { LineupGolferHistory } from "./GolferEvents.jsx";
import TeamScorecard from "./TeamScorecard.jsx";
import StatStrip from "../StatStrip.jsx";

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
        else if (res.status === 401 && localStorage.getItem("ltg_session") === token)
          localStorage.removeItem("ltg_session");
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
    <main className="ltg-page lineup">
      <Header id={id} meta={data?.meta} />
      {error ? <p role="alert">{error}</p> : !data ? <p>Loading players…</p> :
        ready ? <Roster id={id} data={data} /> : <p role="status">
          {data.player_form.length ? "This field is read-only. Lineup tiers are unavailable." : "Player data is unavailable for this tournament."}
        </p>}
    </main>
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
  const [fieldUpdate, setFieldUpdate] = useState(null);
  const finished = data.meta?.status === "completed";
  useEffect(() => {
    if (!team || finished) return;
    const controller = new AbortController();
    async function check() {
      const token = localStorage.getItem("ltg_session");
      if (!token) return;
      try {
        const res = await fetch(API_BASE + "/api/team/" + encodeURIComponent(id), {
          signal: controller.signal, headers: { Authorization: "Bearer " + token }
        });
        if (!res.ok) return;
        const latest = await res.json();
        if (!controller.signal.aborted &&
          (latest.revision !== team.revision || latest.version !== team.version || latest.round !== team.round))
          setFieldUpdate(latest);
      } catch { /* Retry on the next check without interrupting the draft. */ }
    }
    const interval = setInterval(check, 30000);
    return () => { clearInterval(interval); controller.abort(); };
  }, [id, team, finished]);
  useEffect(() => {
    const clock = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(clock);
  }, []);
  const frozen = team?.rosterLocked || Date.parse(team?.startsAt) <= now;
  const locked = p => team?.locked.includes(p.player_id) || Date.parse(p.tee_time) <= now ||
    Boolean(team && frozen && !Number.isFinite(Date.parse(p.tee_time)) && !team.noTeeBench?.includes(p.player_id));
  const golferStatus = fieldUpdate ?? team;
  const status = p => p.withdrawn || golferStatus?.withdrawn?.includes(p.player_id) ? "Withdrawn"
    : golferStatus?.cut?.includes(p.player_id) ? "Missed cut" : "";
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
  const used = pid => (team?.otherStarts?.[pid] ?? 0) + Number(team?.thisEvent?.includes(pid) || false);
  function statsFor(player) {
    const stats = [];
    if (team?.season) stats.push(["Segment uses left",Math.max(0,3-used(player.player_id))]);
    if (player.last8_avg != null) stats.push(["Last 8 avg",fmt(player.last8_avg)]);
    if (player.last4_trend != null) stats.push(["Last 4 trend",fmt(player.last4_trend)]);
    if (player.cuts_made != null) stats.push(["Cuts made",player.cuts_made]);
    return stats;
  }
  const card = groups.flatMap(({tier,players}) => players.filter(p => roster.includes(p.player_id)).map(p => ({
    id:p.player_id, name:p.name, tier, starting:starters.includes(p.player_id), captain:captain === p.player_id,
    status:status(p) || (locked(p) ? "Tee locked" : ""),
    href:"#lineup-player-" + encodeURIComponent(p.player_id),stats:statsFor(p),canCaptain:!status(p)
  })));
  const complete = roster.includes(captain) && groups.every(({ tier, players }) =>
    count(players, roster) === limits[tier] && count(players, starters) === limits[tier] / 2);
  const exhausted = pid => team?.otherStarts?.[pid] >= 3;
  function slotChoices({ tier, starting }) {
    const players = groups.find(group => group.tier === tier).players;
    if (busy || finished || fieldUpdate || (starting && count(players,starters) >= limits[tier] / 2)) return [];
    const room = !frozen && count(players,roster) < limits[tier];
    return players.filter(player => {
      const id = player.player_id;
      if (locked(player) || status(player)) return false;
      if (roster.includes(id)) return starting && !starters.includes(id) && !exhausted(id);
      return room && (!starting || !exhausted(id));
    }).map(player => ({
      id:player.player_id,name:player.name,
      detail:roster.includes(player.player_id) ? "On your bench" :
        player.tee_time && "Tee time · " + new Date(player.tee_time).toLocaleString(),
      stats:statsFor(player),onRoster:roster.includes(player.player_id),
      hasTeamHistory:Boolean(localStorage.getItem("ltg_session")),
      starts:team?.season ? used(player.player_id) : null,
      rowStats:{
        tee:player.tee_time ? new Date(player.tee_time).toLocaleString() : null,
        average:player.last8_avg,trend:player.last4_trend,cuts:player.cuts_made,
        ...Object.fromEntries((player.rounds ?? []).filter(round => round.strokes != null)
          .map(round => ["r"+round.round,round.strokes+" strokes"]))
      },
      teeTime:Date.parse(player.tee_time),recent:player.last8_avg == null ? null : Number(player.last8_avg),
      usesLeft:team?.season ? Math.max(0,3-used(player.player_id)) : null
    }));
  }
  function pickSlot(pid, slot) {
    if (!slotChoices(slot).some(golfer => golfer.id === pid)) return;
    setDraft({...draft, roster:roster.includes(pid) ? roster : [...roster,pid],
      starters:slot.starting ? [...starters,pid] : starters});
    setMessage("");
  }
  function replacements(player, players) {
    if (!team || finished || fieldUpdate || locked(player) || !starters.includes(player.player_id)) return [];
    return players.filter(p => roster.includes(p.player_id) && !starters.includes(p.player_id) &&
      !status(p) && !locked(p) && !exhausted(p.player_id));
  }
  function swap(outgoing, incoming, players) {
    if (busy || !replacements(outgoing, players).includes(incoming)) return;
    setDraft({...draft, starters: starters.map(id => id === outgoing.player_id ? incoming.player_id : id)});
    setMessage("Swap ready. Submit Lineup to save it.");
  }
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
    <TeamScorecard roster={card}
      heading={`${team ? "Round " + team.round : "Draft only"} · ${roster.length}/8 roster · ${starters.length}/4 starting`}
      note={finished ? "Tournament complete." : frozen ? "Roster and captain locked. Starters lock individually at their tee times." :
        "Pick eight golfers. Choose four starters and a captain before first tee."}
      choices={slotChoices} pick={pickSlot} setCaptain={!busy && !frozen && !finished && !fieldUpdate ? pid => {
        setDraft({...draft,captain:pid}); setMessage("");
      } : undefined} />
    <StatStrip label="Lineup and field statistics" stats={[
      ["Field size",data.player_form.length],
      ["Tee times posted",data.player_form.filter(player => Number.isFinite(Date.parse(player.tee_time))).length],
      ["Roster alerts",card.filter(golfer => ["Withdrawn","Missed cut"].includes(golfer.status)).length],
      ...(team ? [["Locked roster spots",data.player_form.filter(player =>
        roster.includes(player.player_id) && locked(player)).length]] : []),
      ...(team?.season ? [["At segment limit",data.player_form.filter(player =>
        roster.includes(player.player_id) && exhausted(player.player_id)).length]] : [])
    ]} />
    {team?.season && <p><Link to="/season">{team.season} · Segment {team.segment}</Link> · Three starts per golfer.
      Saved starts reserve a use. Benching all rounds costs no use.</p>}
    {!team && data.season && data.submission_enabled && localStorage.getItem("ltg_session") &&
      <button disabled={busy} style={styles.primaryBtn} onClick={join}>Join tournament</button>}
    {!team && !localStorage.getItem("ltg_session") && <p><Link to={`/auth/login?event=${encodeURIComponent(id)}`}>Sign in</Link> to join or save your lineup.</p>}
    {fieldUpdate && <div className="lineup-alert" role="alert">
      Lineup or golfer status changed. Refresh before saving.
      <button onClick={() => location.reload()}>Refresh lineup</button>
    </div>}
    {team && groups.some(({players}) => players.some(p => roster.includes(p.player_id) && status(p))) &&
      <section className="lineup-alert" aria-labelledby="golfer-status-heading">
        <h2 id="golfer-status-heading">Golfer alerts</h2>
        {groups.flatMap(({players}) => players.filter(p => roster.includes(p.player_id) && status(p)).map(p => {
          const options = replacements(p, players);
          return <div key={p.player_id} className="lineup-alert-golfer">
            <strong>{p.name} · {status(p)}</strong>
            {!frozen && status(p) === "Withdrawn" &&
              <p>Replace this golfer on your roster before the tournament starts.</p>}
            {starters.includes(p.player_id) && !finished && !fieldUpdate &&
              (options.length ? <div className="ltg-actions">
                {options.map(other => <button key={other.player_id} disabled={busy}
                  onClick={() => swap(p, other, players)}>Swap in {other.name}</button>)}
              </div> : <p>No eligible same-tier bench golfer can swap in before tee lock.</p>)}
          </div>;
        }))}
      </section>}
    {groups.map(({ tier, players }) => {
      const max = limits[tier];
      const picked = count(players, roster);
      const starting = count(players, starters);
      const swapCandidates = new Set(players.filter(status).flatMap(player => replacements(player, players)));
      return <section key={tier} className="lineup-tier">
        <h2><span>Tier {tier}</span><small>{picked}/{max} roster · {starting}/{max / 2} starting</small></h2>
        <div className="lineup-grid">
          {players.filter(p => !frozen || roster.includes(p.player_id)).map(p => {
            const pid = p.player_id;
            const on = roster.includes(pid);
            const start = starters.includes(pid);
            const teeLocked = locked(p);
            return <div key={pid} id={`lineup-player-${pid}`} className="lineup-player" data-selected={on}>
              <button className="lineup-pick" aria-pressed={on} disabled={busy || frozen || teeLocked ||
                (!on && (picked >= max || status(p)))} onClick={() => toggle(pid, false)}>
                {p.name}{status(p) && " · " + status(p)}<span aria-hidden="true">{on ? "✓" : "+"}</span>
              </button>
              {on && <div className="lineup-badges">
                <span data-tone={start ? "starter" : undefined}>{start ? "Starter" : "Bench"}</span>
                {captain === pid && <span data-tone="captain">Captain</span>}
                {(finished || teeLocked) && <span data-tone="locked">{finished ? "Event complete" : "Tee locked"}</span>}
                {swapCandidates.has(p) && <span data-tone="starter">Eligible swap</span>}
              </div>}
              {team?.season && <p className="lineup-usage" data-used-up={exhausted(pid)}>
                {used(pid)}/3 used or reserved · {Math.max(0,3-used(pid))} left
                {exhausted(pid) ? " · Bench only" : team.thisEvent?.includes(pid) ? " · This event included" : ""}
              </p>}
              {on && <div className="ltg-actions lineup-roles"><button className="lineup-start" aria-pressed={start}
                aria-label={"Start " + p.name} onClick={() => toggle(pid, true)}
                disabled={busy || teeLocked || (!start && (exhausted(pid) || starting >= max / 2 || status(p)))}>
                {start ? "Starting" : "Bench"}
              </button>
              <label className="lineup-captain">
                <input type="radio" name="captain" aria-label={"Captain " + p.name}
                  disabled={busy || frozen || Boolean(status(p))} checked={captain === pid}
                  onChange={() => { setDraft({...draft, captain: pid}); setMessage(""); }} />
                Captain · 1.25×
              </label></div>}
              {p.tee_time && <div className="ltg-muted">Tee time · {new Date(p.tee_time).toLocaleString()}</div>}
              {p.last8_avg != null && <div>L8 {fmt(p.last8_avg)} · Trend {fmt(p.last4_trend)} · Cuts {p.cuts_made ?? "–"}</div>}
              {localStorage.getItem("ltg_session") && <LineupGolferHistory player={p} />}
            </div>;
          })}
        </div>
      </section>;
    })}
    <div className="lineup-footer draft-action-bar" id="lineup-save">
    {message && <p role="alert">{message}</p>}
    {!complete && !finished && <p className="ltg-muted">Fill all eight roster spots, assign four starters, and choose a captain to save.</p>}
    <span>{roster.length}/8 picked · {starters.length}/4 starting</span>
    <button disabled={!team || busy || fieldUpdate || !complete || starters.some(exhausted) || (!frozen && data.player_form.some(p => status(p) === "Withdrawn" && roster.includes(p.player_id)))}
      style={styles.primaryBtn} onClick={submit}>Submit Lineup</button>
    <button disabled={busy} style={styles.secondaryBtn} onClick={() => {
      setDraft({ roster: team?.roster || [], starters: team?.starters || [], captain: team?.captain ?? null });
      setMessage("");
    }}>Clear Draft</button>
    </div>
  </>;
}

function Header({ id, meta }) {
  return (
    <header className="ltg-banner">
      <Link to="/">The Lumber Yard</Link>
      <h1>Lineup Builder</h1>
      {meta?.name && <p>{meta.name}</p>}
      <nav aria-label="Tournament">
        <Link to={`/research/${encodeURIComponent(id)}`}>Research</Link>
        <Link to={`/leaderboard/${encodeURIComponent(id)}`}>Leaderboard</Link>
        <Link to="/rules">Rules</Link>
      </nav>
    </header>
  );
}

function fmt(n) {
  if (n == null || Number.isNaN(n)) return "–";
  return typeof n === "number" ? n.toFixed(1) : String(n);
}

const styles = {
  primaryBtn: { padding: "12px 16px", borderRadius: 10, border: "1px solid #ddd", background: "#111", color: "#fff", fontWeight: 700 },
  secondaryBtn: { padding: "10px 14px", borderRadius: 10, border: "1px solid #ddd", background: "#fff", fontWeight: 600 },
};
