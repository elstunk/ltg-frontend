import React, { useId } from "react";
import { Link } from "react-router-dom";

function lockCountdown(locksAt, now) {
  const minutes = Math.ceil((Date.parse(locksAt) - now) / 60000);
  if (minutes <= 1) return "1 min or less";
  if (minutes < 60) return `${minutes} min left`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} hr ${minutes % 60} min left`;
  return null;
}

export default function FridayCutCheck({ report, now, lineupPath, lineupState, onSwap, canSwap, savedStarters, draftStarters }) {
  const heading = useId();
  if (!report) return null;
  const name = id => report.names[id] ?? id;
  return <section className="yard-check friday-cut-check" id="friday-cut-check" aria-labelledby={heading}>
    <h2 id={heading}>Friday Cut Check</h2>
    {report.cuts.length ? <ul className="cut-check-list">
      {report.cuts.map(cut => {
        const starter = savedStarters?.includes(cut.id) ?? cut.starter;
        const draftSwap = starter && draftStarters && !draftStarters.includes(cut.id);
        const options = starter && !draftSwap ? cut.options.filter(option => Date.parse(option.locksAt) > now)
          .sort((a,b) => Date.parse(a.locksAt) - Date.parse(b.locksAt)) : [];
        return <li key={cut.id}>
          <strong>{name(cut.id)} · Missed cut</strong>
          <small>After Round {cut.afterRound} · {starter ? "Starter" : "Bench"}</small>
          {cut.protection && <p>Cut protection brought in <strong>{name(cut.protection.incoming)}</strong> for Round {cut.protection.round}.</p>}
          {draftSwap && <p>Swap in draft. <a href="#lineup-save">Go to lineup save</a> to confirm it.</p>}
          {starter && !draftSwap && !report.complete && (report.round <= cut.afterRound ?
            <p>Swap options open when the next round’s tee sheet is posted.</p> : <>
              {options.length > 0 ? <ul className="cut-check-options">{options.map(option => {
                const countdown = lockCountdown(option.locksAt,now);
                return <li key={option.id} data-lock-soon={Date.parse(option.locksAt) - now <= 900000}>
                  {onSwap && canSwap(option.id,cut.id) ?
                    <button className="ltg-compact" type="button" onClick={() => onSwap(option.id,cut.id)}>
                      Swap in {name(option.id)}
                    </button> : <span>{name(option.id)}</span>}
                  <small>Locks <time dateTime={option.locksAt}>
                    {new Date(option.locksAt).toLocaleString(undefined,{weekday:"short",month:"short",day:"numeric",
                      hour:"numeric",minute:"2-digit",timeZoneName:"short"})}
                  </time></small>
                  {countdown && <small className="cut-lock-countdown">{countdown}</small>}
                </li>;
              })}</ul> : <p>{cut.locked ? "This starter spot is locked for the round." :
                cut.options.length ? "The posted swap windows closed." : "No same-tier bench swap is open."}</p>}
              {cut.awaitingTee && <p>Waiting on tee times for other eligible bench golfers.</p>}
            </>)}
        </li>;
      })}
    </ul> : <p>No golfers on your roster missed the cut.</p>}
    {lineupPath && <Link className="league-compare-action" to={lineupPath} state={lineupState}>Open your lineup</Link>}
  </section>;
}
