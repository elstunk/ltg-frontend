import React, { useEffect, useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";

import { API_BASE, leaderboardFrom } from "../../lib/tournaments.js";
import PageHeader, { TournamentNav } from "../PageHeader.jsx";
import StatStrip, { average, formatStat, maximum } from "../StatStrip.jsx";

function teamName(row) {
  const name = row.user?.name;
  return typeof name === "string" && !name.includes("@") ? name : "Anonymous";
}

export default function Leaderboard() {
  const { id = "demo" } = useParams();
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [sortKey, setSortKey] = useState("rank");
  const [sortDir, setSortDir] = useState("asc");
  const [poll, setPoll] = useState(true);
  const [query,setQuery] = useState("");
  const teamSearch = React.useRef(null);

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
    const items = (data?.leaderboard ?? []).filter(row => teamName(row).toLowerCase().includes(query.trim().toLowerCase()));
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
  }, [data, sortKey, sortDir, query]);
  const teams = data?.leaderboard ?? [];
  const totals = teams.map(team => team.total).filter(Number.isFinite);
  const high = maximum(totals);
  const roundCount = maximum(teams.map(team => team.daily?.length ?? 0)) ?? 0;

  return (
    <main className="ltg-page tournament-leaderboard">
      <PageHeader title="Leaderboard" subtitle={data?.tournament}
        details={points && (data.final ? "Final standings" : roundCount ? `Through round ${roundCount}` : "Awaiting round scores")}
        navigationLabel="Tournament" navigation={<TournamentNav id={id} canBuild={!data?.final} />} />
      <section className="league-panel">
        <h2>Tournament standings</h2>
        <div className="league-panel-body">
          <div className="board-controls">
            {teams.length > 0 && <label>Search teams<input ref={teamSearch} type="search" value={query} onChange={e => setQuery(e.target.value)} /></label>}
          </div>
          <details className="board-tools">
            <summary>Sort and updates</summary>
            <div className="board-controls">
              <label>Sort by
                <select value={sortKey} onChange={e => setSortKey(e.target.value)}>
                  <option value="rank">Rank</option>
                  <option value="total">Total</option>
                  {points ? <option value="bonus">Finish bonus</option> : <option value="tiebreaker">Tiebreaker</option>}
                </select>
              </label>
              <label>Direction
                <select value={sortDir} onChange={e => setSortDir(e.target.value)}>
                  <option value="asc">Ascending</option>
                  <option value="desc">Descending</option>
                </select>
              </label>
              <div className="ltg-actions">
                <button className="ltg-compact" onClick={() => setPoll(p => !p)}>{poll ? "Pause updates" : "Resume updates"}</button>
                <button className="ltg-compact" onClick={load}>Refresh</button>
              </div>
            </div>
          </details>

          {err && rows.length > 0 && <p role="alert">Refresh failed. Showing previous standings.</p>}
          {rows.length > 0 ? <ol className="board-list" aria-label="Tournament standings">
            {rows.map(row => <Standing key={row.entry_id} row={row} points={points} high={high} />)}
          </ol> : <p role={err ? "alert" : "status"}>
            {err ? <>Leaderboard unavailable. <button type="button" className="ltg-compact" onClick={load}>Retry</button></> : teams.length ? "No teams match your search." :
              data ? "No entries yet." : "Loading leaderboard…"}
          </p>}
          {teams.length > 0 && rows.length === 0 && query.trim() &&
            <button type="button" className="ltg-compact" onClick={() => {
              setQuery(""); teamSearch.current?.focus();
            }}>Clear search</button>}
          {data?.updated_at && <p className="ltg-muted">Updated {new Date(data.updated_at).toLocaleString()}</p>}
        </div>
      </section>
      {teams.length > 0 && <StatStrip label="Tournament standings statistics" stats={[
        ["Teams",teams.length],
        ...(points ? [["Rounds scored",roundCount],["Leading points",high],["Average points",average(totals)],
          ["Top captain",maximum(teams.map(row => row.captain_points).filter(Number.isFinite))],
          ...(data.final ? [["Top finish bonus",maximum(teams.map(row => row.bonus).filter(Number.isFinite))]] : [])] : [])
      ]} />}
      {data?.rounds?.length > 0 && <StatStrip label="Golf field round lows" stats={data.rounds.map(round =>
        [`R${round.round} low`,round.low,`${round.completed} completed · ${round.atLow} at the low`])} />}
      {points && <p className="ltg-muted">Higher captain points break ties.
        {data.final ? " Finish bonuses included." : " Finish bonuses are posted with the final result."}</p>}
      <Link to="/season">Season standings</Link>
    </main>
  );
}

function Standing({ row, points, high }) {
  const detail = points ? row.daily?.length || row.bonus != null || Number.isFinite(row.captain_points) :
    row.picks || row.tiebreaker != null;
  const summary = <>
    <span className="board-rank" aria-label={`Rank ${row.rank ?? "unavailable"}`}>{row.rank ?? "—"}</span>
    <span className="board-team"><strong>{teamName(row)}</strong>
      {points && Number.isFinite(row.total) && row.total < high &&
        <small>{formatStat(high-row.total)} back</small>}
    </span>
    <span className="board-total">
      <strong>{points ? formatStat(row.total) : fmtScore(row.total)}</strong>
      <small>{points ? "Total points" : "Total score"}</small>
    </span>
  </>;
  return <li className="board-entry" data-leader={row.rank === 1}>
    {detail ? <details>
      <summary className="board-summary">{summary}<span className="board-chevron" aria-hidden="true">⌄</span></summary>
      <div className="board-details">
        {points ? <>
          {row.daily?.map((value,index) => <span key={index}>R{index + 1} <b>{formatStat(value)}</b></span>)}
          {row.bonus != null && <span>Finish bonus <b>{formatStat(row.bonus)}</b></span>}
          {Number.isFinite(row.captain_points) && <span className="captain-points">Captain: {row.captain_points}</span>}
        </> : <>
          {row.picks && <span>{fmtPicks(row.picks)}</span>}
          {row.tiebreaker != null && <span>Tiebreaker <b>{row.tiebreaker}</b></span>}
        </>}
      </div>
    </details> : <div className="board-summary">{summary}</div>}
  </li>;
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
