import React from "react";
import { Link } from "react-router-dom";

const points = new Intl.NumberFormat(undefined,{maximumFractionDigits:2});
const captainRole = golfer => golfer.starter ? "starting" : "bench";

export default function SundayChase({ data, teams, own, comparePath }) {
  if (data.final || data.round !== 4 || data.scoredRounds !== 3 || own?.rank == null) return null;
  const ranked = teams.filter(team => team.rank != null)
    .sort((a,b) => a.rank-b.rank || a.name.localeCompare(b.name));
  const position = ranked.indexOf(own);
  const rival = ranked.find(team => team.id !== own.id && team.rank === own.rank) ??
    ranked[position-1] ?? ranked[position+1];
  if (!rival) return null;
  const difference = own.total-rival.total;
  const round = data.scoredRounds;
  const ownRound = own.daily?.[round-1];
  const rivalRound = rival.daily?.[round-1];
  const swing = Number.isFinite(ownRound) && Number.isFinite(rivalRound) ? ownRound-rivalRound : null;
  const ownStarters = own.roster.filter(golfer => golfer.starter);
  const rivalStarters = rival.roster.filter(golfer => golfer.starter);
  const ownOnly = ownStarters.filter(golfer => !rivalStarters.some(other => other.id === golfer.id));
  const rivalOnly = rivalStarters.filter(golfer => !ownStarters.some(other => other.id === golfer.id));
  const ownCaptain = own.roster.find(golfer => golfer.captain);
  const rivalCaptain = rival.roster.find(golfer => golfer.captain);
  return <section className="yard-check sunday-chase" aria-label="Sunday Chase">
    <div className="yard-check-heading">
      <h3>Sunday Chase</h3>
      <Link className="league-compare-action" to={comparePath(rival.id)}>Compare with {rival.name}</Link>
    </div>
    <p><strong>{difference ? `${points.format(Math.abs(difference))} pts ${difference > 0 ? "ahead of" : "behind"} ${rival.name}` :
      `Tied on points with ${rival.name}`}</strong> through Round 3.</p>
    {swing !== null && <p className="chase-round-swing" data-direction={Math.sign(swing)}>
      <strong>Round {round} swing</strong>
      <span>{swing === 0 ? "Even" : `${points.format(Math.abs(swing))} ${Math.abs(swing) === 1 ? "pt" : "pts"} ${swing > 0 ? "gained" : "lost"}`}</span>
      <small>{points.format(ownRound)} you · {points.format(rivalRound)} {rival.name}</small>
    </p>}
    <p>{ownStarters.length-ownOnly.length}/{ownStarters.length} shared Round 4 starters.</p>
    <dl>
      <div><dt>Only you start</dt><dd>{ownOnly.map(golfer => golfer.name).join(", ") || "None"}</dd></div>
      <div><dt>Only {rival.name} starts</dt><dd>{rivalOnly.map(golfer => golfer.name).join(", ") || "None"}</dd></div>
    </dl>
    {ownCaptain && rivalCaptain && <p>
      {ownCaptain.id === rivalCaptain.id && ownCaptain.starter === rivalCaptain.starter ?
        `Shared captain: ${ownCaptain.name} (${captainRole(ownCaptain)} for both).` :
        `Captains (1.25×): ${ownCaptain.name} (${captainRole(ownCaptain)}) for you, ${rivalCaptain.name} (${captainRole(rivalCaptain)}) for ${rival.name}.`}
      {difference === 0 && own.rank !== rival.rank &&
        ` ${own.rank < rival.rank ? "You lead" : rival.name+" leads"} on the captain tiebreak.`}
    </p>}
  </section>;
}
