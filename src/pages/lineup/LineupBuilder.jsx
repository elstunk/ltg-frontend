import React, { useEffect, useState } from "react";
import { useLocation, useParams, Link } from "react-router-dom";

import { API_BASE, loadResearch } from "../../lib/tournaments.js";
import { SlotPicker } from "./TeamScorecard.jsx";
import LineupSheet from "./LineupSheet.jsx";
import FridayCutCheck from "./FridayCutCheck.jsx";
import MyTeeSheet from "./MyTeeSheet.jsx";
import CutPlanPreview from "./CutPlanPreview.jsx";
import PageHeader, { TournamentNav } from "../PageHeader.jsx";

// Key we’ll use to persist unfinished picks in the browser
const draftKey = (tid) => `ltg_lineup_draft_${tid}`;

const limits = { A: 2, B: 4, C: 2 };
const sameGolfers = (left = [], right = []) => Array.isArray(left) && Array.isArray(right) &&
  left.length === right.length && left.every(id => right.includes(id));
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
  const eventId = Number(id);
  const [team, setTeam] = useState(data.team);
  const [scores,setScores] = useState(data.team?.golferScores ?? []);
  const key = draftKey(id) + (team ? "_" + team.teamId : "");
  const groups = Object.keys(limits).map(tier => ({
    tier, players: data.player_form.filter(p => p.tier.trim().toUpperCase() === tier)
  }));
  const [draft, setDraft] = useState(() => {
    const stored = read(key);
    const keepsLockedPicks = sameGolfers(team?.roster,stored.roster) && team?.captain === stored.captain;
    const source = team && (team.round !== stored.round || team.version !== stored.version ||
      team.revision !== stored.revision || (team.rosterLocked && !keepsLockedPicks)) ? team : stored;
    const roster = groups.flatMap(({ tier, players }) => {
      const picks = Array.isArray(source.roster) ? source.roster : [source[tier]];
      const valid = new Map(players.map(p => [String(p.player_id),p.player_id]));
      return [...new Set(picks.filter(v => ["string", "number"].includes(typeof v) && valid.has(String(v)))
        .map(v => valid.get(String(v))))].slice(0, limits[tier]);
    });
    const starters = Array.isArray(source.starters) ? source.starters.filter(pid => roster.includes(pid)) : [];
    return { roster, starters, captain: roster.includes(source.captain) ? source.captain : null,
      cutProtection:source.cutProtection ?? team?.cutProtection ?? false,
      cutPriority:source.cutPriority ?? team?.cutPriority ?? [] };
  });
  const { roster, starters, captain, cutProtection, cutPriority } = draft;
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const [message, setMessage] = useState("");
  const [now, setNow] = useState(Date.now);
  const [fieldUpdate, setFieldUpdate] = useState(null);
  const { hash } = useLocation();
  const finished = data.meta?.status === "completed";
  const report = (fieldUpdate ?? team)?.cutCheck;
  useEffect(() => {
    if (report && hash === "#friday-cut-check") document.getElementById("friday-cut-check")?.scrollIntoView();
  }, [Boolean(report), hash]);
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
        if (controller.signal.aborted) return;
        setScores(latest.golferScores ?? []);
        if (latest.revision !== team.revision || latest.version !== team.version || latest.round !== team.round)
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
  const locked = p => team?.locked?.includes(p.player_id) || Date.parse(p.tee_time) <= now ||
    Boolean(team && frozen && !Number.isFinite(Date.parse(p.tee_time)) && !team.noTeeBench?.includes(p.player_id));
  const golferStatus = fieldUpdate ?? team;
  const status = p => p.withdrawn || golferStatus?.withdrawn?.includes(p.player_id) ? "Withdrawn"
    : golferStatus?.cut?.includes(p.player_id) ? "Missed cut" : "";
  useEffect(() => {
    try {
      if (roster.length) localStorage.setItem(key, JSON.stringify({
        roster, starters, captain, cutProtection, cutPriority, round: team?.round, version: team?.version, revision: team?.revision
      }));
      else localStorage.removeItem(key);
    } catch { setMessage("Local draft storage unavailable."); }
  }, [key, roster, starters, captain, cutProtection, cutPriority, team]);

  const editable = !busy && !finished && !fieldUpdate;
  const canRemove = player => editable && !frozen && (!locked(player) || status(player) === "Withdrawn");
  function remove(pid) {
    const player = data.player_form.find(p => p.player_id === pid);
    if (!player || !canRemove(player)) return;
    setDraft({
      ...draft,
      roster: roster.filter(id => id !== pid),
      starters: starters.filter(id => id !== pid),
      captain: captain === pid ? null : captain
    });
    setMessage("");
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
  const card = roster.map(id => {
    const player = data.player_form.find(p => p.player_id === id);
    return {id, name:player.name, tier:player.tier.trim().toUpperCase(),
      starting:starters.includes(id), captain:captain === id};
  });
  const complete = roster.includes(captain) && groups.every(({ tier, players }) =>
    count(players, roster) === limits[tier] && count(players, starters) === limits[tier] / 2);
  const exhausted = pid => team?.otherStarts?.[pid] >= 3;
  const lastStart = pid => team?.otherStarts?.[pid] === 2 && !team.thisEvent?.includes(pid);
  const scoresById = new Map(scores.map(row => [row.id,row]));
  function slotChoices({ tier }) {
    const players = groups.find(group => group.tier === tier).players;
    const starterOpen = count(players,starters) < limits[tier] / 2;
    return players.map(player => {
      const id = player.player_id;
      const onRoster = roster.includes(id);
      const tee = player.tee_time ? new Date(player.tee_time).toLocaleString() : null;
      const rounds = player.rounds ?? [];
      const availability = [status(player), locked(player) && "Tee locked",
        exhausted(id) && "Bench only"].filter(Boolean).join(" · ");
      const detail = [availability, tee && "Tee time · " + tee].filter(Boolean).join(" · ");
      const canPick = editable && !frozen && !onRoster && count(players,roster) < limits[tier] &&
        !locked(player) && !status(player);
      return {
        id, name:player.name, detail, availability, stats:statsFor(player), onRoster,
        canPick,
        lastStart:canPick && starterOpen && lastStart(id),
        plan:team?.plans?.[id],
        plannedHere:team?.plans?.[id]?.id === eventId,
        preservesStart:canPick && (!starterOpen || (!exhausted(id) && !lastStart(id))),
        canRemove:onRoster && canRemove(player),
        hasTeamHistory:Boolean(localStorage.getItem("ltg_session")),
        starts:team?.season ? used(id) : null,
        rounds:[1,2,3,4].map(round => rounds.find(row => row.round === round)?.strokes),
        rowStats:{
          tee, average:player.last8_avg, trend:player.last4_trend, cuts:player.cuts_made,
          ...Object.fromEntries(rounds.filter(round => round.strokes != null)
            .map(round => ["r"+round.round,round.strokes+" strokes"]))
        },
        teeTime:Date.parse(player.tee_time),
        recent:player.last8_avg == null ? null : Number(player.last8_avg),
        usesLeft:team?.season ? Math.max(0,3-used(id)) : null
      };
    });
  }
  function pickSlot(pid, slot) {
    if (!slotChoices(slot).some(golfer => golfer.id === pid && golfer.canPick)) return;
    const players = groups.find(group => group.tier === slot.tier).players;
    const starts = !exhausted(pid) && count(players,starters) < limits[slot.tier] / 2;
    setDraft({...draft, roster:[...roster,pid], starters:starts ? [...starters,pid] : starters});
    setMessage("");
  }
  async function saveStartPlan(playerId,eventId) {
    const response = await fetch(API_BASE + "/api/team/" + encodeURIComponent(id) + "/start-plan",{
      method:"PUT", headers:{"Content-Type":"application/json", Authorization:"Bearer "+localStorage.getItem("ltg_session")},
      body:JSON.stringify({playerId,eventId})
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Couldn’t save your start plan. Try again.");
    setTeam(saved => ({...saved,plans:{...saved.plans,[playerId]:result.plan}}));
  }
  function canStart(incoming, outgoing, players) {
    const id = incoming.player_id;
    if (!editable || !roster.includes(id) || starters.includes(id) || status(incoming) ||
      locked(incoming) || exhausted(id) || !players.includes(incoming)) return false;
    if (outgoing) return players.includes(outgoing) && starters.includes(outgoing.player_id) && !locked(outgoing);
    const tier = incoming.tier.trim().toUpperCase();
    return count(players,starters) < limits[tier] / 2;
  }
  function replacements(player, players) {
    return players.filter(candidate => canStart(candidate,player,players));
  }
  function changeStarter(incoming, outgoing, players) {
    if (!canStart(incoming,outgoing,players)) return;
    const nextRoster = outgoing ? roster.map(id => {
      if (id === outgoing.player_id) return incoming.player_id;
      if (id === incoming.player_id) return outgoing.player_id;
      return id;
    }) : roster;
    const nextStarters = outgoing ? starters.map(id => id === outgoing.player_id ? incoming.player_id : id) :
      [...starters,incoming.player_id];
    setDraft({...draft, roster:nextRoster, starters:nextStarters});
    setMessage(outgoing ? `${incoming.name} starts. ${outgoing.name} moves to the bench.` : incoming.name + " starts.");
  }
  function cutSwap(incomingId, outgoingId) {
    const {players} = groups.find(group => group.players.some(p => p.player_id === outgoingId)) ?? {};
    const incoming = players?.find(p => p.player_id === incomingId);
    const outgoing = players?.find(p => p.player_id === outgoingId);
    return incoming && outgoing && canStart(incoming,outgoing,players) ? {incoming,outgoing,players} : null;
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
        setDraft(current => ({
          ...current, starters:current.starters.filter(pid => (joined.otherStarts?.[pid] ?? 0) < 3)
        }));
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
        body: JSON.stringify({ tournament_id: id, roster, starters, captain, cutProtection,
          cutPriority:(cutPriority ?? []).filter(pid => roster.includes(pid)), round: team.round,
          version: team.version, revision: team.revision })
      });
      const result = await res.json();
      if (!res.ok || !result.ok || result.entry_id == null) {
        setMessage(result.error || "Entry not confirmed. Draft retained.");
        return;
      }
      setTeam({ ...team, version: result.version, roster, starters, captain,
        cutProtection:result.cutProtection,cutPriority:result.cutPriority,
        teeSheet:Object.hasOwn(result,"teeSheet") ? result.teeSheet : team.teeSheet,
        cutCheck:Object.hasOwn(result,"cutCheck") ? result.cutCheck : team.cutCheck,
        planB:Object.hasOwn(result,"planB") ? result.planB : team.planB,
        otherStarts: result.otherStarts || team.otherStarts, thisEvent: result.thisEvent || team.thisEvent });
      setPicking(false);
      setMessage("Lineup saved.");
    } catch { setMessage("Entry not confirmed. Draft retained."); }
    finally { setBusy(false); }
  }
  const usage = player => {
    if (!team?.season) return "";
    const id = player.player_id;
    const planned = team.plans?.[id];
    return `${used(id)}/3 used or reserved · ${Math.max(0,3-used(id))} left` +
      (exhausted(id) ? " · Bench only" : team.thisEvent?.includes(id) ? " · This event included" :
        lastStart(id) ? " · Starting uses your last start" : "") +
      (planned ? ` · Penciled in for ${planned.name}` : "");
  };
  const sheet = {
    groups, limits, roster, starters, captain, captainEditable:editable && !frozen,
    setCaptain:id => { setDraft({...draft,captain:id}); setMessage(""); },
    canRemove, remove, canStart, changeStarter, status, locked, useLabel:usage, finished,
    hasHistory:Boolean(localStorage.getItem("ltg_session")), scores:scoresById
  };
  const firstTier = groups.find(({tier,players}) => count(players,roster) < limits[tier])?.tier ?? "A";
  const nameFor = id => data.player_form.find(p => p.player_id === id)?.name ?? id;
  const savedLineup = Boolean(team?.version);
  const activePriority = (cutPriority ?? []).filter(id => roster.includes(id));
  const hasEdits = !sameGolfers(team?.roster,roster) || !sameGolfers(team?.starters,starters) ||
    (team?.captain ?? null) !== captain || Boolean(team?.cutProtection) !== Boolean(cutProtection) ||
    JSON.stringify(team?.cutPriority ?? []) !== JSON.stringify(activePriority);
  const needsRefresh = Boolean(fieldUpdate);
  const blocked = starters.some(exhausted) ||
    (!frozen && data.player_form.some(p => status(p) === "Withdrawn" && roster.includes(p.player_id)));
  const cannotSave = !team || !editable || !complete || blocked || (savedLineup && !hasEdits);
  const saveState = busy ? "Working…" : needsRefresh ? "Refresh to save" : !complete ? "Lineup incomplete" :
    blocked ? "Lineup needs attention" : !team ? "Draft on this device" :
    hasEdits || !savedLineup ? "Unsaved changes" : "Lineup saved";
  const feedback = message === "Lineup saved." && hasEdits ? "" : message;
  const actions = <div className="draft-action-bar lineup-save-card" id={picking ? undefined : "lineup-save"} tabIndex={-1}
    data-pending={hasEdits || needsRefresh}>
    <div className="lineup-save-meta">
      <strong role="status">
        {feedback === "Lineup saved." ? feedback : saveState}
        {feedback && feedback !== "Lineup saved." && <small>{feedback}</small>}
      </strong>
      <small>{roster.length}/8 picked · {starters.length}/4 starting{captain ? ` · ${nameFor(captain)} (C)` : " · Captain needed"}</small>
    </div>
    <div className="lineup-save-buttons">
      <button type="button" className="league-primary" disabled={cannotSave} onClick={submit}>Submit Lineup</button>
      {!picking && hasEdits && <button type="button" disabled={busy} onClick={() => {
        setDraft({roster:team?.roster || [],starters:team?.starters || [],captain:team?.captain ?? null,
          cutProtection:team?.cutProtection ?? false,cutPriority:team?.cutPriority ?? []});
        setMessage("");
      }}>{savedLineup ? "Revert changes" : "Clear Draft"}</button>}
    </div>
  </div>;
  const benchB = roster.filter(id => !starters.includes(id) &&
    groups.find(group => group.tier === "B").players.some(p => p.player_id === id));
  const priorityB = cutPriority?.find(id => benchB.includes(id)) ?? benchB[0];
  return <>
    <div className="lineup-desk">
      <div>
        <h2>Your lineup</h2>
        <p role="status">{finished ? "Tournament complete" : team ? "Round " + team.round : "Draft only"}
          {team?.season && <> · <Link to="/season">{team.season} · Segment {team.segment}</Link></>}</p>
        {!finished && <p>{frozen ? "Roster and captain locked. Starters lock at their own tee times." :
          "Pick 2 from A, 4 from B, and 2 from C. Eligible first picks fill the starter slots."}</p>}
        {!finished && !frozen && Number.isFinite(Date.parse(team?.startsAt)) &&
          <p>Lineup deadline <time dateTime={team.startsAt}>{new Date(team.startsAt).toLocaleString()}</time></p>}
      </div>
      {editable && !frozen && <button type="button" className="league-primary" onClick={() => setPicking(true)}>
        {roster.length ? "Edit roster" : "Pick golfers"}
      </button>}
    </div>
    {!team && data.season && data.submission_enabled && localStorage.getItem("ltg_session") &&
      <button disabled={busy} className="league-primary" onClick={join}>Join tournament</button>}
    {!team && !localStorage.getItem("ltg_session") && <p><Link to={`/auth/login?event=${encodeURIComponent(id)}`}>Sign in</Link> to join or save your lineup.</p>}
    {team && !finished && <details className="lineup-preferences">
      <summary>Cut protection <small>{cutProtection ? "On" : "Off"}{Boolean(cutProtection)!==Boolean(team.cutProtection) ? " · unsaved" : ""}</small></summary>
      <fieldset className="lineup-cut-protection" aria-label="Cut protection settings" disabled={!editable}>
      <label className="cut-protection-toggle"><input type="checkbox" checked={Boolean(cutProtection)}
        onChange={e => setDraft({...draft,cutProtection:e.target.checked})} /> Auto-swap cut starters</label>
      <small>Save your lineup to apply this setting. Eligible same-tier bench golfers fill open spots when the next round opens.</small>
      {cutProtection && benchB.length > 1 && <label>First Tier B alternate
        <select value={priorityB} onChange={e => setDraft({...draft,cutPriority:[e.target.value]})}>
          {benchB.map(id => <option key={id} value={id}>{nameFor(id)}</option>)}
        </select>
      </label>}
      </fieldset>
    </details>}
    {fieldUpdate && <div className="lineup-alert" role="alert">
      Lineup or golfer status changed. Refresh before saving.
      <button onClick={() => location.reload()}>Refresh lineup</button>
    </div>}
    {!finished && <MyTeeSheet sheet={golferStatus?.teeSheet} now={now} />}
    {!finished && <CutPlanPreview preview={golferStatus?.planB} draftChanged={hasEdits} />}
    <FridayCutCheck report={report} now={now} savedStarters={golferStatus?.starters}
      draftStarters={fieldUpdate ? undefined : starters} canSwap={cutSwap}
      onSwap={(incomingId,outgoingId) => {
        const swap = cutSwap(incomingId,outgoingId);
        if (swap) changeStarter(swap.incoming,swap.outgoing,swap.players);
      }} />
    {team && groups.some(({players}) => players.some(p => roster.includes(p.player_id) && status(p) === "Withdrawn")) &&
      <section className="lineup-alert" aria-labelledby="golfer-status-heading">
        <h2 id="golfer-status-heading">Cut Desk</h2>
        {groups.flatMap(({players}) => players.filter(p => roster.includes(p.player_id) && status(p) === "Withdrawn").map(p => {
          const options = replacements(p, players);
          return <div key={p.player_id} className="lineup-alert-golfer">
            <strong>{p.name} · {status(p)}</strong>
            {!frozen && status(p) === "Withdrawn" &&
              <p>Replace this golfer on your roster before the tournament starts.</p>}
            {starters.includes(p.player_id) && !finished && !fieldUpdate &&
              (options.length ? <div className="ltg-actions">
                {options.map(other => {
                  const times = [p.tee_time,other.tee_time].map(Date.parse).filter(Number.isFinite);
                  const deadline = times.length ? new Date(Math.min(...times)) : null;
                  return <div className="cut-desk-option" key={other.player_id}>
                    <button disabled={busy} onClick={() => changeStarter(other, p, players)}>Swap in {other.name}</button>
                    {deadline && <small>By <time dateTime={deadline.toISOString()}>
                      {deadline.toLocaleString(undefined,{dateStyle:"short",timeStyle:"short"})}
                    </time></small>}
                  </div>;
                })}
              </div> : <p>No eligible same-tier bench golfer can swap in before tee lock.</p>)}
          </div>;
        }))}
      </section>}
    {!finished && roster.length > 0 && <p className="lineup-drag-note ltg-muted">
      Tap Start or drag a bench golfer onto a starter in the same tier.
    </p>}
    <LineupSheet {...sheet} />
    {!picking && !finished && actions}
    {picking && <SlotPicker initialSlot={{tier:firstTier}} roster={card}
      choices={slotChoices} pick={pickSlot} close={() => setPicking(false)}
      remainingEvents={team?.remainingEvents}
      saveStartPlan={team?.season ? saveStartPlan : undefined}
      guided={{quota:limits, remove, busy, review:<>
        <p>Set your starters and choose a captain. The captain earns 1.25× points.</p>
        <LineupSheet {...sheet} />
        {!team && <p>{localStorage.getItem("ltg_session") ?
          <button type="button" disabled={busy || !data.season || !data.submission_enabled} onClick={join}>Join tournament</button> :
          <Link to={`/auth/login?event=${encodeURIComponent(id)}`}>Sign in to save</Link>}</p>}
        {actions}
      </>}} />}

  </>;
}

function Header({ id, meta }) {
  return <PageHeader title="Lineup Builder" subtitle={meta?.name} navigationLabel="Tournament"
    navigation={<><TournamentNav id={id} /><Link to="/rules">Rules</Link></>} />;
}

function fmt(n) {
  if (n == null || Number.isNaN(n)) return "–";
  return typeof n === "number" ? n.toFixed(1) : String(n);
}
