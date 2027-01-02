import React from "react";
import { Link } from "react-router-dom";
import { formatStat } from "../StatStrip.jsx";

const pts = value => `${formatStat(value)} ${Math.abs(value) === 1 ? "pt" : "pts"}`;
const sum = values => values.reduce((total,value) => total+value,0);
const medianFormat = new Intl.NumberFormat(undefined,{maximumFractionDigits:3});

export function BeatTheYard({ data }) {
  const own = data.teams.find(team => team.id===data.ownTeamId);
  if (!own || data.teams.length<2) return null;
  const rounds = (own.daily ?? []).slice(0,data.scoredRounds).flatMap((value,index) => {
    const scores = data.teams.map(team => team.daily?.[index]).filter(Number.isFinite).sort((a,b) => a-b);
    if (!Number.isFinite(value) || scores.length<2) return [];
    const middle = Math.floor(scores.length/2);
    const median = scores.length%2 ? scores[middle] : (scores[middle-1]+scores[middle])/2;
    return [{number:index+1,value,median,outcome:value>median ? "Beat the Yard" :
      value===median ? "Tied the Yard" : "Below the Yard"}];
  });
  if (!rounds.length) return null;
  const last = rounds.at(-1);
  let streak = 0;
  for (let index=rounds.length-1; index>=0 && rounds[index].outcome==="Beat the Yard" &&
      rounds[index].number===last.number-streak; index--) streak++;
  const ahead = rounds.filter(round => round.outcome==="Beat the Yard").length;
  return <details className="notebook-fold">
    <summary>Beat the Yard <small>{ahead}/{rounds.length} above the league median</small></summary>
    {streak > 1 && <p>You’ve beaten the Yard {streak} rounds in a row.</p>}
    <ul className="league-list" aria-label="Points versus league median by round">
      {rounds.map(round => <li key={round.number}>
        <strong>Round {round.number} · {round.outcome}</strong>
        <span>{pts(round.value)} you · {medianFormat.format(round.median)} pts median</span>
      </li>)}
    </ul>
  </details>;
}

export function BeatTheDrop({ league, event, data }) {
  const row = league.boards[event.segment]?.find(entry => entry.manager === league.team_id);
  const position = league.events.findIndex(item => item.id === event.id);
  const priorIds = new Set(league.events.slice(0,position).map(item => item.id));
  const prior = row?.events?.filter(item => priorIds.has(item.id)) ?? [];
  const posted = data?.teams.find(team => team.id === league.team_id)?.total;
  const finalScore = data?.final && Number.isFinite(posted) ? posted :
    row?.events?.find(item => item.id === event.id)?.points;
  if (data?.final && !Number.isFinite(finalScore)) return null;
  if (!prior.length && !Number.isFinite(finalScore)) return null;
  const floor = prior.length ? Math.min(...prior.map(item => item.points)) : null;
  return <section className="yard-check" aria-label="Beat the Drop">
    <h3>Beat the Drop</h3>
    {floor != null && <p>Segment {event.segment} · Beat <strong>{pts(floor)}</strong> to replace your previous low.</p>}
    {Number.isFinite(finalScore) ? <p><strong>+{pts(floor == null ? 0 : Math.max(floor,finalScore))}</strong> added to your segment at this event’s finish.
      {floor == null ? " Your first score is the provisional drop." : finalScore < floor ?
        " This event became your low, so your previous low counted." : finalScore === floor ?
          " This score tied your previous low." : " This score counted."}</p> :
      Number.isFinite(posted) && <p><strong>{pts(posted)} posted</strong>{posted < floor ?
        ` · ${pts(floor-posted)} to tie your previous low.` : posted === floor ?
          " · Level with your previous low." : " · Above your previous low."}</p>}
  </section>;
}

export function TurningPoint({ data, compare }) {
  const round = data.scoredRounds;
  if (round < 2) return null;
  const candidates = data.teams.filter(team => team.daily?.length >= round &&
    team.daily.slice(0,round).every(Number.isFinite)).map(team => ({
      ...team, previous:sum(team.daily.slice(0,round-1))
    })).sort((a,b) => b.previous-a.previous || a.name.localeCompare(b.name));
  if (candidates.length < 2) return null;
  const leader = candidates[0];
  const swings = candidates.slice(1).map(team => ({team, gain:team.daily[round-1]-leader.daily[round-1]}))
    .filter(result => result.gain > 0).sort((a,b) => b.gain-a.gain || a.team.name.localeCompare(b.team.name));
  const biggest = swings[0];
  if (!biggest) return null;
  const tied = swings.filter(result => result.gain === biggest.gain);
  const team = biggest.team;
  const coLeader = candidates[1].previous === leader.previous;
  return <section className="yard-check" aria-label="The Yard’s Turning Point">
    <h3>The Yard’s Turning Point</h3>
    <p>{tied.map(result => result.team.name).join(", ")} gained <strong>{pts(biggest.gain)}</strong> on
      {coLeader ? " co-leader " : " leader "}{leader.name} in Round {round}.</p>
    <details>
      <summary>Golfers behind the swing</summary>
      {tied.map(({team}) => {
        const leaderPoints = new Map((leader.roster ?? []).map(golfer => [golfer.id,golfer.daily?.[round-1] ?? 0]));
        const contributors = (team.roster ?? []).map(golfer => ({
          name:golfer.name, edge:(golfer.daily?.[round-1] ?? 0)-(leaderPoints.get(golfer.id) ?? 0)
        })).filter(golfer => golfer.edge > 0).sort((a,b) => b.edge-a.edge);
        return <p key={team.id}><strong>{team.name}</strong> · {contributors.length ? contributors.map(golfer =>
          `${golfer.name} (+${pts(golfer.edge)})`).join(", ") : "Golfer contributions pending"}</p>;
      })}
      <Link to={compare(leader.id,team.id,round)}>Compare the Round {round} rosters</Link>
    </details>
  </section>;
}

export function ScoreCorrections({ data }) {
  if (!data.corrections?.length) return null;
  const date = new Intl.DateTimeFormat(undefined,{dateStyle:"medium",timeStyle:"short"});
  const names = new Map(data.teams.map(team => [team.id,team.name]));
  return <section className="yard-check" aria-label="Score Corrections">
    <h3>Score Corrections</h3>
    {data.corrections.map((correction,index) => <details key={correction.id} open={index===0}>
      <summary><time dateTime={correction.at}>{date.format(new Date(correction.at))}</time> · {correction.changes.length}
        {correction.changes.length===1 ? " change" : " changes"}</summary>
      <ul className="league-list" aria-label="Corrected golf scores">
        {correction.changes.map(change => <li key={`${change.id}:${change.round}`}>
          <span><strong>{change.name}</strong> · {change.round ? `Round ${change.round} strokes` : "Finish"}</span>
          <span>{change.before ?? "—"} → {change.after ?? "—"}</span>
        </li>)}
      </ul>
      {correction.scores.length ? <ul className="league-list" aria-label="Fantasy points and rank changes">
        {correction.scores.map(score => <li key={score.id}>
          <strong>{names.get(score.id)}</strong>
          <span>{score.points > 0 ? "+" : ""}{pts(score.points)}
            {score.oldRank !== score.newRank && ` · Rank ${score.oldRank} → ${score.newRank}`}
            {score.captainPoints !== 0 && ` · Captain ${score.captainPoints > 0 ? "+" : ""}${pts(score.captainPoints)}`}</span>
        </li>)}
      </ul> : <p>Fantasy points and ranks held.</p>}
    </details>)}
  </section>;
}
