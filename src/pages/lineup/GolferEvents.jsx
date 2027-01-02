import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { API_BASE } from "../../lib/tournaments.js";

const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const points = value => number.format(value);

export function GolferEvents({ events }) {
  return <ul className="league-list golfer-events">
    {events.map(event => <li key={event.eventId}>
      <div>
        <Link to={"/leaderboard/" + event.eventId}>{event.name}</Link>
        <small>{event.season != null && `${event.season} · Segment ${event.segment} · `}
          {event.started ? "Started" : "Bench"}{event.captain && " · Captain"}</small>
        <small>{points(event.roundPoints)} round pts · {points(event.finishBonus)} finish pts
          {event.captain && ` · ${points(event.captainExtra)} captain extra included`}</small>
      </div>
      <strong>{points(event.points)} pts</strong>
    </li>)}
  </ul>;
}

export function MyGolferEvents({ playerId }) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const token = localStorage.getItem("ltg_session");
    fetch(`${API_BASE}/api/team/golfers/${encodeURIComponent(playerId)}/history`, {
      signal:controller.signal, headers:token ? { Authorization:"Bearer " + token } : {}
    }).then(async response => {
      if (!response.ok) throw new Error(response.status === 401 ? "Sign in again to see your history." : "Couldn’t load golfer history.");
      const { events } = await response.json();
      if (!Array.isArray(events)) throw new Error("Couldn’t load golfer history.");
      if (!controller.signal.aborted) setResult({ events });
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ error:error.message });
    });
    return () => controller.abort();
  }, [playerId, attempt]);

  if (!result) return <p aria-live="polite">Loading golfer history…</p>;
  if (result.error) return <p aria-live="polite">{result.error} <button type="button" onClick={() => {
    setResult(null);
    setAttempt(value => value + 1);
  }}>Retry</button></p>;
  if (!result.events.length) return <p>No finalized tournaments with this golfer on your roster yet.</p>;
  return <GolferEvents events={result.events} />;
}

export function LineupGolferHistory({ player }) {
  const [open, setOpen] = useState(false);
  return <details className="lineup-history" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary aria-label={`Team history for ${player.name}`}>Team history</summary>
    {open && <MyGolferEvents playerId={player.player_id} />}
  </details>;
}
