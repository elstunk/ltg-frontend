import React, { useEffect, useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";

import { API_BASE, leaderboardFrom } from "../../lib/tournaments.js";

export default function Leaderboard() {
  const { id = "demo" } = useParams();
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [sortKey, setSortKey] = useState("rank");
  const [sortDir, setSortDir] = useState("asc");
  const [poll, setPoll] = useState(true);

  const pending = React.useRef(null);
  async function load() {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setErr("");
    try {
      const res = await fetch(`${API_BASE}/api/leaderboard/${encodeURIComponent(id)}`, { signal: controller.signal });
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      const json = await res.json();
      if (!controller.signal.aborted) setData(leaderboardFrom(json));
    } catch (e) {
      if (!controller.signal.aborted) setErr(String(e.message || e));
    }
  }

  useEffect(() => {
    load();
    return () => pending.current?.abort();
  }, [id]);

  // Poll every 60s when enabled
  useEffect(() => {
    if (!poll) return;
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [poll, id]);

  const points = data?.scoring === "ltg";
  const rows = useMemo(() => {
    const items = data?.leaderboard || [];
    const sorted = [...items].sort((a, b) => {
      const A = a[sortKey];
      const B = b[sortKey];
      if (A == null && B == null) return 0;
      if (A == null) return 1;
      if (B == null) return -1;
      if (A === B) return 0;
      const cmp = A > B ? 1 : -1;
      return sortDir === "asc" ? cmp : -cmp;
    });
    return sorted;
  }, [data, sortKey, sortDir]);

  return (
    <main className="ltg-page">
      <header className="ltg-banner">
        <Link to="/">The Lumber Yard</Link>
        <h1>Leaderboard</h1>
        <nav aria-label="Tournament">
          <Link to={`/research/${encodeURIComponent(id)}`}>Research</Link>
          <Link to={`/lineup/${encodeURIComponent(id)}`}>Build lineup</Link>
          <Link to="/season">Season standings</Link>
        </nav>
      </header>
      <div className="board-controls">
        <label>Sort by
          <select value={sortKey} onChange={e => setSortKey(e.target.value)}>
            <option value="rank">Rank</option>
            <option value="total">Total</option>
            {points ? <option value="bonus">Finish bonus</option> : <option value="tiebreaker">Tiebreaker</option>}
            <option value="entry_id">Entry ID</option>
          </select>
        </label>
        <label>Direction
          <select value={sortDir} onChange={e => setSortDir(e.target.value)}>
            <option value="asc">Ascending</option>
            <option value="desc">Descending</option>
          </select>
        </label>
        <div className="ltg-actions">
          <button onClick={() => setPoll(p => !p)}>{poll ? "Pause updates" : "Resume updates"}</button>
          <button onClick={load}>Refresh</button>
        </div>
      </div>

      {err && rows.length > 0 && <p role="alert">Refresh failed. Showing previous standings.</p>}
      {points && <p>{data.final ? "Finish bonuses included" : "Round points only · finish bonuses pending"}. Higher captain points break ties.</p>}
      {rows.length > 0 ? <ol className="board-list" aria-label="Tournament standings">
        {rows.map(row => <Standing key={row.entry_id} row={row} points={points} />)}
      </ol> : <p role={err ? "alert" : "status"}>
        {err ? "Leaderboard unavailable. Try refreshing." : data ? "No entries yet." : "Loading leaderboard…"}
      </p>}
      {data?.updated_at && <p className="ltg-muted">Updated {new Date(data.updated_at).toLocaleString()}</p>}
    </main>
  );
}

function Standing({ row, points }) {
  const name = row.user?.name;
  return (
    <li className="board-entry">
      <div className="board-summary">
        <span className="board-rank" aria-label={`Rank ${row.rank ?? "unavailable"}`}>{row.rank ?? "—"}</span>
        <h2>{typeof name === "string" && !name.includes("@") ? name : "Anonymous"}</h2>
        <div className="board-total">
          <strong>{points ? row.total : fmtScore(row.total)}</strong>
          <small>{points ? "Total points" : "Total score"}</small>
        </div>
      </div>
      <div className="board-details">
        {points ? <>
          {Array.isArray(row.daily) && row.daily.map((value, index) =>
            <span key={index}>R{index + 1} <b>{value}</b></span>)}
          {row.bonus != null && <span>Finish bonus <b>{row.bonus}</b></span>}
          {Number.isFinite(row.captain_points) && <span className="captain-points">Captain: {row.captain_points}</span>}
        </> : <>
          {row.picks && <span>{fmtPicks(row.picks)}</span>}
          {row.tiebreaker != null && <span>Tiebreaker <b>{row.tiebreaker}</b></span>}
        </>}
      </div>
    </li>
  );
}

function fmtScore(n) {
  if (n == null || Number.isNaN(n)) return "—";
  // Example: show negative numbers with a leading minus, positives with +, zeros as E
  if (n === 0) return "E";
  return n > 0 ? `+${n}` : `${n}`;
}

function fmtPicks(p) {
  if (!p) return "—";
  const order = ["A", "B", "C", "D"];
  return order.map(t => (p[t] ? `${t}:${p[t]}` : null)).filter(Boolean).join(" · ");
}
