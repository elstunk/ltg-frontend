import React from "react";
import { Link } from "react-router-dom";

const localTime = new Intl.DateTimeFormat(undefined,{
  weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"
});
const shownTime = value => <time dateTime={value}>{localTime.format(new Date(value))}</time>;

export default function MyTeeSheet({ sheet, now, lineupPath, lineupState }) {
  if (!sheet) return null;
  const name = id => sheet.names[id] ?? id;
  const bench = sheet.bench.map(golfer => ({...golfer, swaps:golfer.swaps.filter(swap => Date.parse(swap.locksAt)>now)}))
    .filter(golfer => golfer.swaps.length);
  const nextLock = bench.flatMap(golfer => golfer.swaps.map(swap => swap.locksAt)).sort()[0];
  return <details className="notebook-fold my-tee-sheet" id="my-tee-sheet">
    <summary>My Tee Sheet <small>Round {sheet.round}{nextLock && <> · Next swap lock {shownTime(nextLock)}</>}</small></summary>
    <p className="ltg-muted">Saved lineup · Times shown in your time zone</p>
    <ol className="league-list tee-timeline" aria-label="Starter tee times">
      {sheet.starters.map(golfer => <li key={golfer.id}>
        <span><strong>{name(golfer.id)}</strong><small>Tier {golfer.tier} · Starter</small></span>
        <span>{golfer.teeAt ? shownTime(golfer.teeAt) : "Tee time pending"}
          {(golfer.locked || Date.parse(golfer.teeAt)<=now) && <small>Locked</small>}</span>
      </li>)}
    </ol>
    {bench.length ? <>
      <h3>Bench swaps still open</h3>
      <ul className="league-list tee-timeline" aria-label="Bench swap deadlines">
        {bench.map(golfer => <li key={golfer.id}>
          <span><strong>{name(golfer.id)}</strong><small>Tier {golfer.tier} · Bench · {shownTime(golfer.teeAt)}</small></span>
          <ul className="tee-swap-deadlines">{golfer.swaps.map(swap => <li key={swap.id}>
            For {name(swap.id)} by {shownTime(swap.locksAt)}
          </li>)}</ul>
        </li>)}
      </ul>
    </> : <p>No bench swaps with confirmed tee times are open.</p>}
    {lineupPath && <Link className="league-compare-action" to={lineupPath} state={lineupState}>Manage lineup</Link>}
  </details>;
}
