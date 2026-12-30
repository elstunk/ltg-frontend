import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { API_BASE } from "../lib/tournaments.js";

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

  return <main className="ltg-page season">
    <header className="ltg-banner">
      <Link to="/">The Lumber Yard</Link>
      <h1>Season standings</h1>
    </header>
    {years?.length > 0 && <select aria-label="Season" value={year} onChange={e => setYear(e.target.value)}>
      {years.map(y => <option key={y}>{y}</option>)}
    </select>}
    {error ? <p role="alert">Standings unavailable. <button onClick={() => location.reload()}>Retry</button></p>
      : years?.length === 0 ? <p>No season schedule has been published yet.</p>
      : !data ? <p role="status">Loading standings…</p> : <>
        <nav aria-label="Standings">
          {labels.map((name,i) => <button key={name} aria-pressed={tab === i} onClick={() => setTab(i)}>{name}</button>)}
        </nav>
        <p>{tab ? "One lowest score is dropped. The drop updates after each event." : "All finalized tournament scores count."}</p>
        {data.boards[tab].length ? <table>
          <thead><tr><th>Rank</th><th>Team</th><th>Played</th>{tab > 0 && <th>Drop</th>}<th>Points</th></tr></thead>
          <tbody>{data.boards[tab].map(row => <tr key={row.manager}>
            <td>{row.rank}</td><td>{row.manager}</td><td>{row.played}</td>
            {tab > 0 && <td>{row.dropped}</td>}<td><strong>{row.total}</strong></td>
          </tr>)}</tbody>
        </table> : <p>No final scores yet.</p>}
        <h2>Schedule</h2>
        {data.events.filter(e => !tab || e.segment === tab).map(e => <p key={e.id}>
          Segment {e.segment} · <Link to={e.final ? "/leaderboard/" + e.id : "/lineup/" + e.id}>{e.name}</Link>
        </p>)}
      </>}
  </main>;
}
