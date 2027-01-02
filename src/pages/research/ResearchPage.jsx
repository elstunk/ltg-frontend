import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { loadResearch } from "../../lib/tournaments.js";
import PageHeader, { formatEventDate, TournamentNav } from "../PageHeader.jsx";
import StatStrip, { average, formatStat, sum } from "../StatStrip.jsx";

const formColumns = [
  ["last8_avg","Last 8 avg"],["last4_trend","Last 4 trend"],["cuts_made","Cuts made"],
  ["top10s","Top 10s"],["top25s","Top 25s"]
];
const byName = (a,b) => a.name.localeCompare(b.name);
const positiveStrokes = value => Number.isInteger(value) && value > 0;

function fieldPlayers(raw) {
  return raw.map(player => {
    const rounds = Object.fromEntries((player.rounds ?? []).filter(round =>
      [1,2,3,4].includes(round.round) && positiveStrokes(round.strokes)).map(round => [round.round,round.strokes]));
    const scores = Object.values(rounds);
    const tee = Date.parse(player.tee_time);
    return {...player,tier:player.tier?.trim().toUpperCase() || null,rounds,scores,
      best:scores.length ? Math.min(...scores) : null, avg:average(scores), tee:Number.isFinite(tee) ? tee : null};
  });
}

export default function ResearchPage() {
  const { id = "demo" } = useParams();
  const [data,setData] = useState(null);
  const [error,setError] = useState("");
  const [query,setQuery] = useState("");
  const playerSearch = useRef(null);
  const [tier,setTier] = useState("");
  const [sort,setSort] = useState("name");
  const [descending,setDescending] = useState(false);
  const [selected,setSelected] = useState(null);
  const [attempt,setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setError("");
    setData(null);
    loadResearch(id,controller.signal).then(result => {
      if (!controller.signal.aborted) setData(result);
    }).catch(error => {
      if (!controller.signal.aborted) setError(error.message);
    });
    return () => controller.abort();
  }, [id,attempt]);

  const field = useMemo(() => fieldPlayers(data?.player_form ?? []),[data]);
  const tiers = [...new Set(field.map(player => player.tier).filter(Boolean))].sort();
  const countries = new Set(field.map(player => player.country).filter(Boolean));
  const scores = field.flatMap(player => player.scores);
  const roundColumns = [1,2,3,4].filter(round => field.some(player => player.rounds[round] != null));
  const form = formColumns.filter(([key]) => field.some(player => player[key] != null));
  const columns = [["name","Name"],...(scores.length ? [["best","Low round"],["avg","Avg strokes"]] : []),
    ...(field.some(player => player.tee != null) ? [["tee","Tee time"]] : []),...form];
  const ordering = columns.some(([key]) => key === sort) ? sort : "name";
  const filtered = field.filter(player => (!tier || player.tier === tier) &&
    [player.name,player.country].some(text => text?.toLowerCase().includes(query.trim().toLowerCase()))).sort((a,b) => {
      if (ordering === "name") return byName(a,b) * (descending ? -1 : 1);
      const first = a[ordering], second = b[ordering];
      if (first == null || second == null) return Number(second != null)-Number(first != null) || byName(a,b);
      return (Number(first)-Number(second)) * (descending ? -1 : 1) || byName(a,b);
    });
  const key = encodeURIComponent(id);
  return <main className="ltg-page research-page">
    <PageHeader title="Tournament research" subtitle={data?.meta?.name}
      details={data && [formatEventDate(data.meta?.start_date,data.meta?.end_date),data.meta?.tour].filter(Boolean).join(" · ")}
      navigationLabel="Tournament" navigation={<TournamentNav id={id}
        canBuild={Boolean(data && !data.field_only && !data.unavailable && data.meta?.status !== "completed")} />} />
    {error ? <div role="alert" className="page-alert">{error} <button onClick={() => setAttempt(value => value + 1)}>Retry</button></div> : !data ? <p role="status">Loading research…</p> : !field.length ? <>
      <p role="status">{data.field_only && data.meta?.status === "upcoming" ?
        "Field pending. Check back when the player list is published." : "Player data is unavailable for this tournament."}</p>
      <Link to="/tournaments">Choose another tournament</Link>
    </> : <>
      <section className="league-panel">
        <h2>Tournament field</h2>
        <div className="league-panel-body">
          {tiers.length > 0 && <div className="score-tabs" role="group" aria-label="Golfer tiers">
            <button type="button" aria-pressed={!tier} onClick={() => setTier("")}>All golfers</button>
            {tiers.map(value => <button key={value} type="button" aria-pressed={tier === value}
              onClick={() => setTier(value)}>Tier {value}</button>)}
          </div>}
          <div className="board-controls">
            <label>Search players<input ref={playerSearch} type="search" value={query} onChange={e => setQuery(e.target.value)} /></label>
            {columns.length > 1 && <label>Sort by<select value={ordering} onChange={e => setSort(e.target.value)}>
              {columns.map(([column,name]) => <option key={column} value={column}>{name}</option>)}
            </select></label>}
            <button type="button" className="ltg-compact" aria-pressed={descending}
              onClick={() => setDescending(value => !value)}>{ordering === "name" ?
                (descending ? "Z–A" : "A–Z") : (descending ? "High to low" : "Low to high")}</button>
          </div>
          <p role="status" className="ltg-muted">{filtered.length} of {field.length} players
            {scores.length > 0 && " · Completed rounds only"}</p>
          {filtered.length === 0 && <div className="empty-filters">
            <p>No golfers match your search and tier.</p>
            <button type="button" className="ltg-compact" onClick={() => {
              setQuery(""); setTier(""); playerSearch.current?.focus();
            }}>Clear filters</button>
          </div>}
          {filtered.length > 0 && <div className="stat-table-scroll" role="region" aria-label="Golfer research table" tabIndex={0}>
            <table className="stat-table">
              <thead><tr><th scope="col">Golfer</th>
                {tiers.length > 0 && <th scope="col">Tier</th>}
                {roundColumns.map(round => <th scope="col" key={round}>R{round}</th>)}
                {scores.length > 0 && <><th scope="col">Low</th><th scope="col">Avg</th></>}
                {form.map(([key,label]) => <th scope="col" key={key}>{label}</th>)}
                {columns.some(([column]) => column === "tee") && <th scope="col">Tee time</th>}
              </tr></thead>
              <tbody>{filtered.map(player => <tr key={player.player_id}>
                <th scope="row"><button type="button" className="text-control" onClick={() => setSelected(player)}
                  aria-haspopup="dialog">{player.name}</button>
                {player.country && <small>{player.country}</small>}
                {player.withdrawn && <small>Withdrawn</small>}</th>
                {tiers.length > 0 && <td>{formatStat(player.tier)}</td>}
                {roundColumns.map(round => <td key={round}>{formatStat(player.rounds[round])}</td>)}
                {scores.length > 0 && <><td>{formatStat(player.best)}</td><td>{formatStat(player.avg)}</td></>}
                {form.map(([key]) => <td key={key}>{formatStat(player[key])}</td>)}
                {columns.some(([column]) => column === "tee") && <td>{player.tee == null ? "—" :
                  new Date(player.tee).toLocaleString(undefined,{dateStyle:"short",timeStyle:"short"})}</td>}
              </tr>)}</tbody>
            </table>
          </div>}
        </div>
      </section>
      {selected && <FieldScorecard player={selected} form={form} close={() => setSelected(null)} />}
      <StatStrip label="Tournament field statistics" stats={[
        ["Golfers",field.length],
        ...(data.field_strength?.metric != null ? [["Field strength",data.field_strength.metric]] : []),
        ...(countries.size ? [["Countries",countries.size]] : []),
        ...tiers.map(tier => [`Tier ${tier}`,field.filter(player => player.tier === tier).length]),
        ...(scores.length ? [["Completed rounds",scores.length],["Low round",Math.min(...scores)],["Avg strokes",average(scores)]] : []),
        ...(columns.some(([column]) => column === "tee") ? [["Tee times posted",field.filter(player => player.tee != null).length]] : [])
      ]} />
      {roundColumns.length > 0 && <StatStrip label="Field low by round" stats={roundColumns.map(round => {
        const posted = field.filter(player => player.rounds[round] != null);
        return [`R${round} low`,Math.min(...posted.map(player => player.rounds[round])),`${posted.length} completed`];
      })} />}
    </>}
  </main>;
}


function FieldScorecard({ player, form, close }) {
  const dialog = useRef(null);
  useEffect(() => { if (!dialog.current.open) dialog.current.showModal(); }, []);
  return <dialog ref={dialog} className="golfer-scorecard" aria-labelledby="field-scorecard-title" onClose={close}>
    <header>
      <div><h2 id="field-scorecard-title">{player.name}</h2>
        <p>{[player.country,player.tier && "Tier " + player.tier,player.withdrawn && "Withdrawn"].filter(Boolean).join(" · ")}</p>
      </div>
      <button type="button" onClick={() => dialog.current.close()}>Close</button>
    </header>
    <div className="golfer-scorecard-body">
      {player.tee != null && <p>Tee time <time dateTime={player.tee_time}>
        {new Date(player.tee).toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"})}
      </time></p>}
      {player.scores.length > 0 ? <>
        <StatStrip label="Round strokes" stats={[1,2,3,4].map(round => [`R${round}`,player.rounds[round]])} />
        <p>{player.scores.length} completed · {sum(player.scores)} strokes</p>
      </> : <p>No completed rounds posted.</p>}
      {form.some(([key]) => player[key] != null) && <StatStrip label="Recent form"
        stats={form.filter(([key]) => player[key] != null).map(([key,label]) => [label,player[key]])} />}
    </div>
  </dialog>;
}
