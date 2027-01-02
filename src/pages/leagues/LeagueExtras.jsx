import React, { useState } from "react";
import { Link } from "react-router-dom";
import { formatStat } from "../StatStrip.jsx";
import { formatEventDate } from "../PageHeader.jsx";

const blank = "—";
const prize = [20,10,5];

export function SegmentScorecard({ rows, teams, ownTeamId }) {
  const [team,setTeam] = useState(String(ownTeamId));
  const visible = rows.filter(row => row.events?.length);
  const row = visible.find(row => String(row.manager) === team) ?? visible[0];
  const names = new Map(teams.map(team => [team.id,team.team_name]));
  if (!row) return null;
  return <details className="notebook-fold">
    <summary>Segment scorecard <small>{names.get(row.manager)}</small></summary>
    <label className="budget-selector">Scorecard team<select value={row.manager} onChange={e => setTeam(e.target.value)}>
      {visible.map(entry => <option key={entry.manager} value={entry.manager}>{names.get(entry.manager)}</option>)}
    </select></label>
    <ul className="league-list" aria-label="Scores that count in this segment">
      {row.events.map(event => <li key={event.id} data-dropped={event.dropped}>
        <Link to={`/leaderboard/${event.id}`}>{event.name}</Link>
        <span><strong>{formatStat(event.points)} pts</strong> · {event.dropped ? "Dropped" : "Counts"}</span>
      </li>)}
    </ul>
    <p className="ltg-muted">When two low scores tie, the earlier one is marked as the drop.</p>
  </details>;
}

export function StartBudget({ budget, segment }) {
  const [search,setSearch] = useState("");
  const [all,setAll] = useState(false);
  const golfers = budget.golfers.filter(golfer =>
    golfer.name.toLowerCase().includes(search.trim().toLowerCase()) && (all || search.trim() || golfer.used || golfer.reserved));
  return <div className="league-panel-body">
    <p><strong>Segment {segment}</strong> · {budget.remaining} league {budget.remaining === 1 ? "event" : "events"} still open or in progress</p>
    <p className="ltg-muted">The three-start limit applies across LTG leagues. Saved starts reserve a use until the golfer starts or is moved to the bench before tee lock.</p>
    <div className="board-controls">
      <label>Find a golfer<input type="search" value={search} onChange={e => setSearch(e.target.value)} /></label>
      <button type="button" aria-pressed={all} onClick={() => setAll(!all)}>Show unused golfers</button>
    </div>
    {golfers.length ? <div className="stat-table-scroll start-budget-scroll" aria-label="Golfer start balances" role="region" tabIndex={0}>
      <table className="stat-table"><thead><tr>{["Golfer","Used","Reserved","Left"].map(label =>
        <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{golfers.map(golfer => <tr key={golfer.id}><th scope="row">{golfer.name}</th>
          <td>{golfer.used}</td><td>{golfer.reserved}</td><td><strong>{Math.max(0,3-golfer.used-golfer.reserved)}</strong></td>
        </tr>)}</tbody></table>
    </div> : <p>{search ? "No golfers match your search." : "No starts used or reserved in this segment yet."}</p>}
  </div>;
}

export function SundayScenarios({ data }) {
  const [podium,setPodium] = useState(["","",""]);
  if (!data.revealed || data.final || data.round !== 4 || data.scoredRounds < 3 || data.teams.length < 2) return null;
  const golfers = [...new Map(data.teams.flatMap(team => team.roster.map(golfer => [golfer.id,golfer.name])))]
    .sort((a,b) => a[1].localeCompare(b[1]));
  const projected = data.teams.filter(team => Number.isFinite(team.total)).map(team => {
    let bonus = 0, captain = team.captainPoints ?? 0;
    for (const golfer of team.roster) {
      const place = podium.findIndex(id => id && id === String(golfer.id));
      if (place < 0 || !(golfer.rounds?.some(round => round.started) || golfer.starter)) continue;
      const earned = prize[place] * (golfer.captain ? 1.25 : 1);
      bonus += earned;
      if (golfer.captain) captain += earned;
    }
    return {...team,bonus,projected:team.total+bonus,captain};
  }).sort((a,b) => b.projected-a.projected || b.captain-a.captain || a.name.localeCompare(b.name));
  let rank = 0;
  return <details className="notebook-fold">
    <summary>Sunday scenarios</summary>
    <p className="ltg-muted">Try a hypothetical podium with no tied places. This adds finish bonuses to posted points and holds any unposted round scoring at zero. Current starters are assumed to stay in their slots.</p>
    <div className="board-controls">
      {podium.map((value,index) => <label key={index}>{["First","Second","Third"][index]}
        <select value={value} onChange={e => setPodium(podium.map((prev,i) => i === index ? e.target.value : prev))}>
          <option value="">Other golfer or unassigned</option>
          {golfers.filter(([id]) => String(id) === value || !podium.includes(String(id))).map(([id,name]) =>
            <option key={id} value={id}>{name}</option>)}
        </select>
      </label>)}
    </div>
    <ul className="league-list" aria-label="Hypothetical standings">
      {projected.map((team,index) => {
        const prior = projected[index-1];
        if (!prior || prior.projected !== team.projected || prior.captain !== team.captain) rank = index + 1;
        return <li key={team.id}><span>{rank}. {team.name}</span>
          <span><strong>{formatStat(team.projected)} pts</strong> · +{formatStat(team.bonus)} bonus</span></li>;
      })}
    </ul>
  </details>;
}

export function ThisWeek({ events, archive, base }) {
  const next = events.find(event => !event.final && (event.status === "upcoming" || event.status === "live"));
  if (!next || !archive?.results?.length) return null;
  const when = Date.parse(next.startsAt) || Date.now();
  const past = archive.results.filter(row => row.kind === "event" && Date.parse(row.date) < when)
    .sort((a,b) => b.date.localeCompare(a.date));
  const yearAgo = new Date(when);
  yearAgo.setUTCFullYear(yearAgo.getUTCFullYear() - 1);
  const result = past.find(row => row.name.trim().toLowerCase() === next.name.trim().toLowerCase()) ??
    past.find(row => Math.abs(Date.parse(row.date) - yearAgo.getTime()) <= 3 * 86400000);
  if (!result) return null;
  const index = archive.teams.findIndex(team => team.manager === result.winner);
  const record = index < 0 ? base + "/history" : base + "/history/teams/" + (index + 1);
  return <section className="league-panel">
    <h2>This Week in Lumber History</h2>
    <div className="league-panel-body">
      <p><strong>{archive.teams[index]?.team ?? result.winner}</strong> {result.shared ? "shared the win at" : "won"}
        {" "}{result.name} on {formatEventDate(result.date)}.</p>
      <Link to={record}>Open the record</Link>
    </div>
  </section>;
}

function CupMatch({ match, names }) {
  return <li><span>{names.get(match.left) ?? blank} vs {names.get(match.right) ?? blank}</span>
    <span>{match.leftPoints != null || match.rightPoints != null ?
      `${formatStat(match.leftPoints)} – ${formatStat(match.rightPoints)}` : ""}
      {match.winner == null ? "" : ` · ${names.get(match.winner)} advances`}</span></li>;
}

export function CupCard({ data, league, pending, notice, onCreate, onEntry }) {
  const [semifinal,setSemifinal] = useState("");
  const [final,setFinal] = useState("");
  const names = new Map(league.teams.map(team => [team.id,team.team_name]));
  const upcoming = league.events.filter(event => event.status === "upcoming" &&
    event.startsAt && Date.parse(event.startsAt) > Date.now());
  const {cup} = data;
  const joined = cup?.entrants.includes(league.team_id);
  return <div className="league-panel-body">
    <p className="ltg-muted">Four teams, two tournaments, no stakes. Your regular lineups count. Signup order seeds the bracket. Higher captain points break score ties. The higher seed advances if both are equal.</p>
    {notice && <p role={notice.error ? "alert" : "status"}>{notice.text}</p>}
    {cup ? <>
      <p><strong>{cup.semifinal.name}</strong> semifinal · {cup.final.name} final</p>
      <p>{cup.canceled ? "The bracket could not open or a scheduled event became unavailable." :
        cup.open ? `Entries lock at first tee · ${cup.entrants.length}/4 teams` : `${cup.entrants.length}/4 teams entered`}</p>
      <ol className="league-list" aria-label="Cup seeds">{cup.entrants.map(id => <li key={id}>{names.get(id)}</li>)}</ol>
      {cup.open && <button type="button" disabled={pending || (!joined && cup.entrants.length >= 4)}
        onClick={() => onEntry(!joined)}>{joined ? "Leave Cup" : "Enter Cup"}</button>}
      {!!cup.semifinals.length && <><h3>Semifinals</h3><ul className="league-list">
        {cup.semifinals.map(match => <CupMatch key={match.left} match={match} names={names} />)}
      </ul></>}
      {cup.championship && <><h3>Final</h3><ul className="league-list">
        <CupMatch match={cup.championship} names={names} /></ul></>}
      {cup.complete && <p><strong>{cup.championship?.winner != null ?
        names.get(cup.championship.winner) + " wins the Cup." : "No Cup winner."}</strong></p>}
    </> : league.commissioner && upcoming.length > 1 ? <form className="league-form" onSubmit={event => {
      event.preventDefault();
      onCreate(Number(semifinal),Number(final));
    }}>
      <label>Semifinal tournament<select required value={semifinal} onChange={e => {setSemifinal(e.target.value);setFinal("");}}>
        <option value="">Choose tournament</option>{upcoming.map(event => <option key={event.id} value={event.id}>{event.name}</option>)}
      </select></label>
      <label>Final tournament<select required value={final} onChange={e => setFinal(e.target.value)}>
        <option value="">Choose a later tournament</option>{upcoming.filter(event =>
          semifinal && Date.parse(event.startsAt) > Date.parse(upcoming.find(row => String(row.id) === semifinal)?.startsAt))
          .map(event => <option key={event.id} value={event.id}>{event.name}</option>)}
      </select></label>
      <button disabled={pending} className="league-primary">Open Cup entries</button>
    </form> : <p>{league.commissioner ?
      "Add two upcoming league tournaments with confirmed tee times to open entries." : "The commissioner hasn’t opened a Cup this season."}</p>}
  </div>;
}
