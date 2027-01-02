import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { formatStat } from "../StatStrip.jsx";

const when = new Intl.DateTimeFormat(undefined,{dateStyle:"medium",timeStyle:"short"});
const stamp = value => Number.isFinite(Date.parse(value)) ? when.format(new Date(value)) : "";
const signed = value => (value > 0 ? "+" : "") + formatStat(value);
const describePicks = picks => [...picks].sort((a,b) => (b.points ?? 0) - (a.points ?? 0))
  .map(golfer => golfer.name + (Number.isFinite(golfer.points) ? ` (${formatStat(golfer.points)} pts)` : "")).join(", ");

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}

function save(key,value) {
  try { localStorage.setItem(key,JSON.stringify(value)); } catch { /* Browser storage can be unavailable. */ }
}

export function TournamentPulse({ data, scope, comparePath }) {
  const scoreKey = scope + ":score";
  const rivalKey = scope + ":rival";
  const [previous,setPrevious] = useState(() => read(scoreKey));
  const [pinned,setPinned] = useState(() => String(read(rivalKey) ?? ""));
  const scoredAt = stamp(data.scoresUpdatedAt);
  const own = data.teams.find(team => team.id === data.ownTeamId);
  const opponents = data.teams.filter(team => team.id !== data.ownTeamId);
  const rival = opponents.find(team => String(team.id) === pinned);
  const snapshot = scoredAt ? {
    at:data.scoresUpdatedAt,teams:data.teams.map(({id,total,rank,captainPoints}) => ({id,total,rank,captainPoints}))
  } : null;
  useEffect(() => {
    if (!snapshot) return;
    const stored = read(scoreKey);
    if (!stored || Date.parse(snapshot.at) >= Date.parse(stored.at)) save(scoreKey,snapshot);
  }, [scoreKey,data]);

  if (!data.revealed || !data.teams.length) return null;
  const earlier = snapshot && Array.isArray(previous?.teams) && Date.parse(snapshot.at) >= Date.parse(previous.at) ?
    previous.teams : null;
  const before = earlier?.find(team => team.id === own?.id);
  const rivalBefore = earlier?.find(team => team.id === rival?.id);
  const gap = Number.isFinite(own?.total) && Number.isFinite(rival?.total) ? own.total - rival.total : null;
  const oldGap = Number.isFinite(before?.total) && Number.isFinite(rivalBefore?.total) ? before.total - rivalBefore.total : null;
  const rankChanged = before?.rank != null && own?.rank != null && before.rank !== own.rank;
  const delta = (current,old) => Number.isFinite(current) && Number.isFinite(old) ? current - old : 0;
  const teamChange = delta(own?.total,before?.total);
  const captainChange = delta(own?.captainPoints,before?.captainPoints);
  const marginChange = gap != null && oldGap != null ? gap - oldGap : 0;
  const rivalsOnly = rival?.roster.filter(golfer => !own?.roster.some(other => other.id === golfer.id)) ?? [];
  const ownOnly = own?.roster.filter(golfer => !rival?.roster.some(other => other.id === golfer.id)) ?? [];
  const shared = (own?.roster.length ?? 0) - ownOnly.length;

  const recap = [
    rankChanged ? `Rank ${before.rank} → ${own.rank}` : "",
    teamChange ? `${signed(teamChange)} pts` : ""
  ].filter(Boolean).join(" · ");
  return <details className="notebook-fold tournament-checkin">
    <summary>Since You Left <small>{recap || "& Follow a Rival"}</small></summary>
    <section className="tournament-pulse" aria-label="Tournament check-in">
    <div>
      <h3>Since You Left</h3>
      {scoredAt ? <p className="ltg-muted">Scores posted {scoredAt}</p> : <p>No confirmed scoring update yet.</p>}
      {rankChanged || teamChange || captainChange ? <ul className="pulse-changes">
        {rankChanged && <li>Rank {before.rank} → <strong>{own.rank}</strong></li>}
        {teamChange !== 0 && <li><strong>{signed(teamChange)} pts</strong> for your team</li>}
        {captainChange !== 0 && <li><strong>{signed(captainChange)} pts</strong> from your captain</li>}
      </ul> : scoredAt && <p>{before ? "Your rank and points are unchanged." :
        own ? "Your next visit will compare against these scores." : "Save a lineup to see your team’s changes here."}</p>}
      {before && (rankChanged || teamChange !== 0 || captainChange !== 0 || marginChange !== 0) &&
        <button type="button" className="ltg-compact" onClick={() => setPrevious(snapshot)}>Mark caught up</button>}
    </div>
    {own && opponents.length > 0 && <div>
      <h3>Follow a Rival</h3>
      <label className="ltg-visually-hidden" htmlFor="follow-rival">Rival to follow</label>
      <select id="follow-rival" value={rival ? pinned : ""} onChange={e => {
        setPinned(e.target.value); save(rivalKey,e.target.value);
      }}>
        <option value="">Choose a rival</option>
        {opponents.map(team => <option key={team.id} value={String(team.id)}>{team.name}</option>)}
      </select>
      {rival && <>
        <p>{gap == null ? "Awaiting confirmed points" : gap === 0 ? "Tied on points" :
          <strong>{formatStat(Math.abs(gap))} pts {gap > 0 ? "ahead" : "back"}</strong>}
          {marginChange !== 0 && <> · {formatStat(Math.abs(marginChange))} pts {marginChange > 0 ? "gained" : "lost"} since your last check</>}
        </p>
        <details><summary>{shared} shared · {ownOnly.length + rivalsOnly.length} different picks</summary>
          <p><strong>Your different picks</strong> {describePicks(ownOnly) || "None"}</p>
          <p><strong>Their different picks</strong> {describePicks(rivalsOnly) || "None"}</p>
        </details>
        <Link to={comparePath(rival.id)}>Compare with {rival.name}</Link>
      </>}
    </div>}
    </section>
  </details>;
}

export function roundLead(teams,round) {
  function leaders(through) {
    const completed = teams.filter(team =>
      Array.isArray(team.daily) && team.daily.length >= through && team.daily.slice(0,through).every(Number.isFinite))
      .map(team => ({...team,points:team.daily.slice(0,through).reduce((a,b) => a+b,0)}));
    if (completed.length < 2) return [];
    const top = Math.max(...completed.map(team => team.points));
    return completed.filter(team => team.points === top);
  }
  if (round < 2) return "";
  const before = leaders(round-1);
  const after = leaders(round);
  if (!before.length || !after.length ||
    (before.length === after.length && after.every(team => before.some(other => other.id === team.id)))) return "";
  const names = after.map(team => team.name).join(", ");
  return after.length === 1 ? `${names} took the round-points lead after Round ${round}.` :
    `${names} shared the round-points lead after Round ${round}.`;
}

export function MakeTheCall({ result, onVote, pending, error }) {
  const call = result.data?.call;
  return <section className="league-panel">
    <h2>Make the Call</h2>
    <div className="league-panel-body">
      {error && <p role="alert">{error}</p>}
      {result.error && <p role="alert">{result.error.message} <button type="button" onClick={result.refresh}>Retry</button></p>}
      {!result.data && !result.error && <p role="status">Checking the pairing…</p>}
      {result.data && !call && <p>A call opens when two active golfers and the round’s tee times are confirmed.</p>}
      {call && <>
        <p>Who shoots lower in Round {call.round}?</p>
        <p className="ltg-muted">{call.open ?
          <>Votes are private until they lock {stamp(call.closesAt)}.</> :
          call.result === "winner" ? <><strong>{call.golfers.find(golfer => golfer.id === call.winner)?.name}</strong> shot lower.</> :
          call.result === "tie" ? "Same score. No tally point this round." :
          call.result === "void" ? "Both golfers need a completed score for the call to count." :
          "Voting closed. Waiting for confirmed scores."}</p>
        <div className="ltg-actions call-choices">{call.golfers.map(golfer => <button key={golfer.id} type="button"
          disabled={!call.open || pending} aria-pressed={call.pick === golfer.id}
          onClick={() => onVote(golfer.id,call.golfers.map(option => option.id))}>
          {golfer.name}
          {golfer.strokes != null && !call.open && <small>{golfer.strokes} strokes</small>}
          {golfer.votes != null && <small>{golfer.votes} {golfer.votes === 1 ? "vote" : "votes"}</small>}
        </button>)}</div>
        {!!call.tally.length && <details className="notebook-fold">
          <summary>Season prediction tally</summary>
          <ul className="league-list">{call.tally.map(team => <li key={team.id}>
            <span>{team.name}</span><strong>{team.correct}/{team.decided} correct</strong>
          </li>)}</ul>
        </details>}
        {!call.open && <button type="button" className="ltg-compact" onClick={result.refresh}>Refresh call</button>}
      </>}
    </div>
  </section>;
}
