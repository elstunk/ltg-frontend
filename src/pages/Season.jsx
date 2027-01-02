import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { API_BASE } from "../lib/tournaments.js";
import PageHeader from "./PageHeader.jsx";
import StatStrip, { average, formatStat } from "./StatStrip.jsx";

const labels = ["Overall", "Segment 1", "Segment 2", "Segment 3"];

export default function Season() {
  const [years, setYears] = useState(null);
  const [year, setYear] = useState("");
  const [tab, setTab] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      setError(false);
      setData(null);
      const res = await fetch(API_BASE + "/api/seasons" + (year ? "/" + year : ""), { signal });
      if (!res.ok) throw new Error();
      const result = await res.json();
      if (signal.aborted) return;
      if (!year) {
        if (!Array.isArray(result)) throw new Error();
        setYears(result);
        if (result.length) setYear(String(result[0]));
      } else {
        if (!Array.isArray(result.events) || !Array.isArray(result.boards?.[tab])) throw new Error();
        setData(result);
      }
    }
    load().catch(() => { if (!signal.aborted) setError(true); });
    return () => controller.abort();
  }, [year]);
  const events = data?.events.filter(event => !tab || event.segment === tab) ?? [];
  const board = data?.boards[tab] ?? [];

  return <main className="ltg-page season">
    <PageHeader title="Season standings" navigationLabel="League navigation"
      navigation={<><Link to="/leagues">My leagues</Link><Link to="/rules">Rules</Link></>} />
    {years?.length > 0 && <label className="league-season">Season <select value={year} onChange={e => setYear(e.target.value)}>
      {years.map(y => <option key={y}>{y}</option>)}
    </select></label>}
    {error ? <p role="alert">Standings unavailable. <button onClick={() => location.reload()}>Retry</button></p>
      : years?.length === 0 ? <p>No season schedule has been published yet.</p>
      : !data ? <p role="status">Loading standings…</p> : <>
        <section className="league-panel">
          <h2>Season scorecard</h2>
          <div className="league-panel-body">
            <nav className="score-tabs" aria-label="Standings">
              {labels.map((name,i) => <button key={name} aria-pressed={tab === i} onClick={() => setTab(i)}>{name}</button>)}
            </nav>
            <p className="ltg-muted">{tab ? "One lowest score is dropped. The drop updates after each event." :
              "All finalized tournament scores count."}</p>
            {board.length ? <div className="stat-table-scroll" role="region" aria-label={labels[tab] + " standings"} tabIndex={0}>
              <table className="league-standings">
                <thead><tr><th scope="col">Rank</th><th scope="col">Team</th><th scope="col">Played</th>
                  {tab > 0 && <th scope="col">Drop</th>}<th scope="col">Points</th></tr></thead>
                <tbody>{board.map(row => <tr key={row.manager}>
                  <td>{row.rank}</td><th scope="row">{row.manager}</th><td>{row.played}</td>
                  {tab > 0 && <td>{formatStat(row.dropped)}</td>}<td><strong>{formatStat(row.total)}</strong></td>
                </tr>)}</tbody>
              </table>
            </div> : <p>No final scores yet.</p>}
          </div>
        </section>
        <StatStrip label={`${labels[tab]} season statistics`} stats={[
          ["Scheduled",events.length],["Finalized",events.filter(event => event.final).length],
          ["Teams scored",board.length],
          ...(board.length ? [["Leading points",board[0].total],["Average points",average(board.map(row => row.total))]] : [])
        ]} />
        <section className="league-panel">
          <h2>Schedule</h2>
          <div className="league-panel-body">
            {events.length ? <ul className="league-list">{events.map(event => <li key={event.id}>
              <Link to={event.final ? "/leaderboard/" + event.id : "/lineup/" + event.id}>{event.name}</Link>
              <small>Segment {event.segment}{event.final ? " · Final" : ""}</small>
            </li>)}</ul> : <p>No tournaments in this segment.</p>}
          </div>
        </section>
      </>}
  </main>;
}
