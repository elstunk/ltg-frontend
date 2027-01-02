import React from "react";
import { Link } from "react-router-dom";
import { formatStat } from "../StatStrip.jsx";

function rankPicks(rows, metric) {
  return [...rows].filter(row => row[metric] > 0)
    .sort((a,b) => b[metric] - a[metric] || a.name.localeCompare(b.name));
}

function rosterCounts(teams) {
  const counts = new Map();
  for (const team of teams) {
    for (const golfer of team.roster) counts.set(golfer.id,(counts.get(golfer.id) ?? 0) + 1);
  }
  return counts;
}

export function ChalkWatch({ data }) {
  if (!data.revealed || !data.teams.length) return null;
  const golfers = new Map();
  for (const team of data.teams) {
    for (const golfer of team.roster) {
      const row = golfers.get(golfer.id) ?? {id:golfer.id,name:golfer.name,picks:0,captains:0,team:team.name};
      row.picks++;
      row.captains += Number(Boolean(golfer.captain));
      golfers.set(golfer.id,row);
    }
  }
  const picked = rankPicks(golfers.values(),"picks");
  if (!picked.length) return null;
  const captains = rankPicks(golfers.values(),"captains");
  const unique = data.teams.length > 1 ? picked.filter(golfer => golfer.picks === 1) : [];
  return <details className="notebook-fold">
    <summary>Chalk Watch <small>{data.teams.length} revealed {data.teams.length === 1 ? "lineup" : "lineups"}</small></summary>
    <div className="notebook-grid">
      <div><h3>Most rostered</h3><ul className="league-list">{picked.slice(0,5).map(golfer =>
        <li key={golfer.id}><span>{golfer.name}</span><strong>{golfer.picks}/{data.teams.length}</strong></li>)}</ul></div>
      {captains.length > 0 && <div><h3>Captain picks</h3><ul className="league-list">{captains.slice(0,5).map(golfer =>
        <li key={golfer.id}><span>{golfer.name}</span><strong>{golfer.captains}/{data.teams.length}</strong></li>)}</ul></div>}
    </div>
    {!!unique.length && <details className="notebook-fold notebook-unique">
      <summary>Only one team picked them <small>{unique.length} golfers</small></summary>
      <ul className="league-list">{unique.map(golfer =>
        <li key={golfer.id}><span>{golfer.name}</span><small>{golfer.team}</small></li>)}</ul>
    </details>}
  </details>;
}

export function ChalkMatchup({ data }) {
  const chalk = data.chalk;
  if (!chalk) return null;
  const own = data.teams.find(team => team.id===data.ownTeamId);
  const gap = own ? own.total-chalk.total : null;
  const tierEdge = ({round,golfers}) => {
    if (!own?.roster.every(golfer => Number.isFinite(golfer.daily?.[round-1]))) return null;
    return ["A","B","C"].map(tier => {
      const ownPoints = own.roster.filter(golfer => golfer.tier===tier)
        .reduce((total,golfer) => total+golfer.daily[round-1],0);
      const chalkPoints = golfers.filter(golfer => golfer.tier===tier).reduce((total,golfer) => total+golfer.points,0);
      const delta = ownPoints-chalkPoints;
      return `Tier ${tier} ${delta>0 ? "+" : ""}${formatStat(delta)}`;
    }).join(" · ");
  };
  return <details className="notebook-fold chalk-matchup" open>
    <summary>Chalk vs. the Yard <small>{gap === null ? "League benchmark" :
      gap === 0 ? "Tied with Chalk" : `${formatStat(Math.abs(gap))} pts ${gap>0 ? "ahead of" : "behind"} Chalk`}</small></summary>
    <dl className="chalk-points">
      {own && <div><dt>Your team</dt><dd>{formatStat(own.total)}</dd></div>}
      <div><dt>Chalk</dt><dd>{formatStat(chalk.total)}</dd></div>
      <div><dt>Chalk captain</dt><dd>{chalk.captain}</dd></div>
    </dl>
    <p className="ltg-muted">Chalk uses each round’s most-started 1 A, 2 B and 1 C, plus the most-picked captain.</p>
    {[...chalk.rounds].reverse().map(row => {
      const edge = tierEdge(row);
      return <details className="notebook-fold chalk-round" key={row.round}>
        <summary>Round {row.round} <small>{formatStat(row.total)} pts</small></summary>
        {edge && <p className="ltg-muted">Your edge by tier · {edge}</p>}
        <ul className="league-list">{row.golfers.map(golfer => <li key={golfer.id}>
          <span>{golfer.name}<small>Tier {golfer.tier} · {golfer.votes}/{data.teams.length} started{golfer.captain ? " · Captain" : ""}</small></span>
          <strong>{formatStat(golfer.points)} pts</strong>
        </li>)}</ul>
      </details>;
    })}
    {chalk.bonus !== null && <small>Chalk finish bonus · {formatStat(chalk.bonus)} pts</small>}
  </details>;
}

export function BenchReceipts({ rounds }) {
  if (!rounds?.length) return null;
  return <details className="notebook-fold">
    <summary>Bench Receipt</summary>
    <ul className="league-list bench-receipts">{[...rounds].reverse().map(({round,verified,best}) => <li key={round}>
      <strong>Round {round}</strong>
      {!verified ? <span>Tee records or the saved start balance are unavailable.</span> : !best ?
        <span>No eligible same-tier swap gained points.</span> : <span>
        <strong>{best.incoming}</strong> for {best.outgoing} · <strong>+{formatStat(best.gain)} pts</strong>
        <small>{formatStat(best.brought)} vs. {formatStat(best.replaced)} round pts · {best.costsStart ?
          best.remaining===0 ? "Would use the last segment start" : `Would use one start · ${best.remaining} left` :
          "Already used this event"}</small>
      </span>}
    </li>)}</ul>
    <p className="ltg-muted">One swap per round, based on the saved tee sheet and segment use balance when scores first posted.</p>
  </details>;
}

export function LumberReport({ data, event, base, turkeyWatch }) {
  if (!data?.revealed || !data.final) return null;
  const winners = data.teams.filter(team => team.rank === 1);
  if (!winners.length) return null;
  const topCaptain = [...data.teams].filter(team => Number.isFinite(team.captainPoints))
    .sort((a,b) => b.captainPoints - a.captainPoints)[0];
  const captain = topCaptain?.roster.find(golfer => golfer.captain);
  const runner = data.teams.find(team => team.rank === 2);
  const captainDecided = winners.length === 1 && runner?.total === winners[0].total &&
    Number.isFinite(runner?.captainPoints) && winners[0].captainPoints > runner.captainPoints;
  const move = data.teams.flatMap(team => team.roster.flatMap(golfer => (golfer.rounds ?? [])
    .flatMap((round,index) => index > 0 && round.started && !golfer.rounds[index-1]?.started && golfer.daily?.[index] > 0 ?
      [{name:golfer.name,team:team.name,round:index+1,points:golfer.daily[index]}] : [])))
    .sort((a,b) => b.points - a.points)[0];
  const counts = rosterCounts(data.teams);
  const standout = data.teams.length > 1 && data.teams.flatMap(team => team.roster
    .filter(golfer => counts.get(golfer.id) === 1 && golfer.points > 0)
    .map(golfer => ({...golfer,team:team.name})))
    .sort((a,b) => b.points - a.points || a.name.localeCompare(b.name))[0];
  return <section className="league-panel" id="lumber-report">
    <h2>The Lumber Report</h2>
    <div className="league-panel-body">
      <div className="notebook-heading">
        <h3>{event.name}</h3>
        <Link to={base + "?standings=tournament&event=" + event.id + "&season=" + event.season + "#league-standings"}>See standings</Link>
      </div>
      <p><strong>{winners.map(team => team.name).join(", ")}</strong>
        {winners.length === 1 ? " won with " : " shared the win with "}
        <strong>{formatStat(winners[0].total)} pts</strong>{captainDecided ? " on the captain tiebreaker." : "."}</p>
      {captain && <p>Top captain <strong>{captain.name}</strong> earned {formatStat(topCaptain.captainPoints)} pts for {topCaptain.name}.</p>}
      {move && <p>Off the bench <strong>{move.name}</strong> earned {formatStat(move.points)} pts for {move.team} after moving into the Round {move.round} lineup.</p>}
      {standout && <p><strong>Pick of the Week</strong> · Only {standout.team} rostered {standout.name}, who earned them {formatStat(standout.points)} pts.</p>}
      {!!turkeyWatch?.length && <p>Turkey watch <strong>{turkeyWatch.join(", ")}</strong> {turkeyWatch.length === 1 ? "is" : "are"} a win away this season.</p>}
    </div>
  </section>;
}

export function RivalryResults({ left, right }) {
  const rightEntries = new Map(right.entries.filter(event => event.final).map(event => [event.id,event]));
  const meetings = left.entries.flatMap(event => {
    const rival = rightEntries.get(event.id);
    if (!event.final || !Number.isFinite(event.points) || !Number.isFinite(rival?.points)) return [];
    return [{...event,rightPoints:rival.points,outcome:Math.sign(event.points - rival.points ||
      (event.captainPoints ?? 0) - (rival.captainPoints ?? 0))}];
  });
  if (!meetings.length) return <p>These teams haven’t shared a finalized tournament.</p>;
  const closest = meetings.reduce((best,row) => Math.abs(row.points-row.rightPoints) <
    Math.abs(best.points-best.rightPoints) ? row : best);
  const leftWins = meetings.filter(row => row.outcome > 0).length;
  const rightWins = meetings.filter(row => row.outcome < 0).length;
  return <>
    <p><strong>{left.name}</strong> {leftWins} · <strong>{right.name}</strong> {rightWins} · {meetings.length-leftWins-rightWins} tied</p>
    <p>Closest finish <strong>{closest.name}</strong> · {formatStat(Math.abs(closest.points-closest.rightPoints))} pt gap</p>
    <ul className="league-list" aria-label="Last five meetings">{meetings.slice(0,5).map(row =>
      <li key={row.id}><span>{row.name}<small>{row.season}</small></span>
        <strong>{formatStat(row.points)} – {formatStat(row.rightPoints)}</strong></li>)}</ul>
  </>;
}
