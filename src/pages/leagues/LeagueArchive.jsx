import React, { useState } from "react";
import { Link } from "react-router-dom";
import StatStrip from "../StatStrip.jsx";

const money = new Intl.NumberFormat("en-US", {style:"currency", currency:"USD", maximumFractionDigits:2});
const dollars = cents => cents == null ? "Not set" : money.format(cents / 100).replace(/\.00$/, "");
const number = new Intl.NumberFormat(undefined, { maximumFractionDigits:1 });
const amount = value => value == null ? "—" : number.format(value);
const activeRecord = row => row.status === "ACTIVE";
const eventDate = new Intl.DateTimeFormat("en-US", { month:"short", day:"numeric", timeZone:"UTC" });
const careerEventDate = new Intl.DateTimeFormat("en-US", {month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});
const resultSeason = row => String(row.season ?? row.date.slice(0,4));
const segmentLabel = segment => segment === "Covid" ? "COVID events" : `Segment ${segment}`;

// Current Loser, Last Tourney Win. The workbook's red endpoint is 71 events.
const salmonThreshold = 71;

function droughtTone(tournaments) {
  if (!Number.isFinite(tournaments)) return undefined;
  const heat = Math.max(0,Math.min(1,tournaments/salmonThreshold));
  return {
    "--drought-heat":(100*(heat<=.5 ? heat*2 : (heat-.5)*2))+"%",
    "--drought-start":heat<=.5 ? "var(--drought-green)" : "var(--drought-amber)",
    "--drought-end":heat<=.5 ? "var(--drought-amber)" : "var(--drought-salmon)"
  };
}

function DroughtLegend() {
  return <div className="drought-legend">
    <span>Recent win</span><span className="drought-legend-ramp" aria-hidden="true" />
    <span>Turning salmon <strong>{salmonThreshold}+</strong></span>
  </div>;
}

export function SalmonWatch({ career, longest }) {
  if (!career?.active) return null;
  const streak = career.lastTournamentWin;
  return <section className="yard-check salmon-watch" style={droughtTone(streak)}>
    <h3>Salmon Watch</h3>
    <dl>
      <div><dt>Since last win</dt><dd>{amount(streak)}{Number.isFinite(streak) && " events"}</dd></div>
      <div><dt>Until salmon</dt><dd>{!Number.isFinite(streak) ? "—" :
        streak >= salmonThreshold ? "Turned salmon" : `${salmonThreshold-streak} events`}</dd></div>
      {longest && <div><dt>Longest active drought</dt>
        <dd>{longest.team} · {amount(longest.lastTournamentWin)} events</dd></div>}
    </dl>
    {streak === 0 && <p>Back in the green.</p>}
  </section>;
}

export function CareerStats({ career }) {
  const data = [
    ["Tournaments",amount(career.tournaments)], ["Wins",amount(career.tournamentWins)],
    ["Win rate",career.winRate == null ? "—" : number.format(career.winRate * 100) + "%"],
    ["Segment wins",amount(career.segmentWins)], ["Majors",amount(career.majors)],
    ["Since last win",amount(career.lastTournamentWin)], ["Turkeys",amount(career.turkey)],
    ["Carps",amount(career.carp)], career.powerRating == null
      ? ["Final Group",amount(career.finalGroup)] : ["Power rating",amount(career.powerRating)]
  ];
  return <dl className="league-figures archive-figures">
    {data.map(([label,value]) =>
      <div key={label} className={label==="Since last win" && Number.isFinite(career.lastTournamentWin) ? "drought-figure" : undefined}
        style={label==="Since last win" ? droughtTone(career.lastTournamentWin) : undefined}>
        <dt>{label}</dt><dd>{value}</dd>
      </div>)}
  </dl>;
}

function careerTeamPath(base, row, record) {
  return row.memberId ? base + "/teams/" + row.memberId : base + "/history/teams/" + record;
}

function RankingChart({ rows, max, baseline, drought = false }) {
  return <ol className={drought ? "career-chart salmon-chart" : "career-chart"}>
    {rows.map(row => <li key={row.key} style={drought ? droughtTone(row.score) : undefined}>
      <div className="career-chart-label">
        <div className="career-chart-name">{row.path ? <Link to={row.path}>{row.name}</Link> : <strong>{row.name}</strong>}</div>
        <strong className={drought ? "drought-value" : undefined}>{row.value}</strong>
        {(row.status || row.detail) && <div className="career-chart-meta">
          {row.status && <small className="career-chart-status" data-active={row.active}>{row.status}</small>}
          {row.detail && <small className="ltg-muted">{row.detail}</small>}
        </div>}
      </div>
      <div className="career-chart-track" aria-hidden="true">
        <span className="career-chart-fill" data-active={row.active} style={{ width:(100 * row.score / max) + "%" }} />
        {baseline != null && <span className="career-chart-baseline" style={{left:(100 * baseline / max) + "%"}} />}
      </div>
    </li>)}
  </ol>;
}

export function CareerCharts({ archive, base, Panel }) {
  const [salmonView,setSalmonView] = useState("hall");
  const teams = archive.teams.map((row,index) => ({ ...row, record:index + 1 }));
  const streaks = archive.salmonHallOfFame;
  const current = teams.filter(row => row.active && Number.isFinite(row.lastTournamentWin))
    .sort((a,b) => b.lastTournamentWin-a.lastTournamentWin || a.team.localeCompare(b.team));
  const power = archive.powerRanking;
  const ratings = power ? teams.filter(row => row.active && Number.isFinite(row.powerRating))
    .sort((a,b) => b.powerRating-a.powerRating || a.team.localeCompare(b.team)) : [];
  const salmonRows = salmonView==="current" ? current.map(row => ({
    key:row.record,name:row.manager || row.team,path:careerTeamPath(base,row,row.record),score:row.lastTournamentWin,
    value:amount(row.lastTournamentWin)+" tournaments",detail:row.manager ? row.team : null
  })) : streaks.map((row,index) => {
    const team = teams.find(team => team.manager === row.manager);
    const active = activeRecord(row);
    const start = row.startedOn && careerEventDate.format(new Date(row.startedOn));
    const end = row.endedOn && careerEventDate.format(new Date(row.endedOn));
    return {
      key:index,name:row.manager,path:team && careerTeamPath(base,team,team.record),score:row.tournaments,
      value:amount(row.tournaments)+" tournaments",active,
      detail:start ? start+" to "+(active ? "Active" : end || "date unavailable") : "Dates unavailable",
      status:active ? "Active streak" : row.status === "Record" ? "League record" : "Completed streak"
    };
  });
  if (!streaks.length && !current.length && !ratings.length) return null;
  return <div className="league-overview career-charts">
    {!!(streaks.length || current.length) && <Panel title="Salmon Hall of Fame" id="salmon-hall">
      <div className="tournament-view-tabs salmon-view-tabs" role="group" aria-label="Salmon records">
        <button type="button" aria-pressed={salmonView==="hall"} onClick={() => setSalmonView("hall")}>Hall of Fame</button>
        <button type="button" aria-pressed={salmonView==="current"} onClick={() => setSalmonView("current")}>Current Loser</button>
      </div>
      <h3>{salmonView==="current" ? "Tournaments since last win" : "Longest winless streaks"}</h3>
      <DroughtLegend />
      {salmonRows.length>0 ? <RankingChart drought rows={salmonRows}
        max={Math.max(1,...salmonRows.map(row => row.score))} /> :
        <p>{salmonView==="current" ? "No current winless counts are on record." : "No Hall of Fame streaks are on record."}</p>}
    </Panel>}
    {!!ratings.length && <Panel title="Power rankings" id="power-rankings">
      <p className="ltg-muted">Last {power.lookbackMonths} months through {careerEventDate.format(new Date(power.asOf))}. The line at 100 marks league-average performance.</p>
      <RankingChart max={Math.max(110,...ratings.map(row => row.powerRating))} baseline={100}
        rows={ratings.map(row => ({key:row.record, name:row.team, path:careerTeamPath(base,row,row.record),
          score:row.powerRating,value:amount(row.powerRating)}))} />
    </Panel>}
  </div>;
}

export function CareerArchive({ archive, base, Panel }) {
  const [scope,setScope] = useState("all");
  const [query,setQuery] = useState("");
  const [sort,setSort] = useState("tournamentWins");
  const rows = archive.teams.map((row,index) => ({ ...row, record:index+1 }))
    .filter(row => (scope === "all" || row.active) &&
      [row.team,row.manager].some(name => name?.toLowerCase().includes(query.trim().toLowerCase())))
    .sort((a,b) => (b[sort] ?? -1) - (a[sort] ?? -1) || a.team.localeCompare(b.team));
  return <>
    <nav className="rules-topics" aria-label="Lumber History contents">
      <a href="#career-records">Career records</a>
      {archive.results?.length > 0 && <a href="#archive-results">Results and awards</a>}
      {(archive.salmonHallOfFame.length > 0 || archive.teams.some(row => row.active && Number.isFinite(row.lastTournamentWin))) && <a href="#salmon-hall">Salmon Hall of Fame</a>}
      {archive.powerRanking && <a href="#power-rankings">Power rankings</a>}
    </nav>
    <StatStrip label="Lumber History statistics" stats={[
      ["Teams on record",archive.teams.length],
      ["Active in snapshot",archive.teams.filter(row => row.active).length],
      ["Recorded events",(archive.results ?? []).filter(row => row.kind === "event").length],
      ["Hall of Fame streaks",archive.salmonHallOfFame.length]
    ]} />
    <CareerCharts archive={archive} base={base} Panel={Panel} />
    {archive.results?.length > 0 && <ArchivedResults results={archive.results} teams={archive.teams} base={base} Panel={Panel} />}
    <Panel title="Career records" id="career-records">
      <p className="ltg-muted">Excel snapshot from {archive.snapshotDate}. Turkey means three wins in a row. Carp means a full season without a win.</p>
      <div className="archive-controls board-controls">
        <label>Find a team<input type="search" value={query} onChange={e => setQuery(e.target.value)} /></label>
        <label>Teams <select aria-label="Filter career teams" value={scope} onChange={e => setScope(e.target.value)}>
          <option value="all">All teams</option><option value="active">Active teams</option>
        </select></label>
        <label>Sort by <select aria-label="Sort career teams" value={sort} onChange={e => setSort(e.target.value)}>
          <option value="tournamentWins">Wins</option><option value="winRate">Win rate</option>
          <option value="lastTournamentWin">Longest drought</option>
        </select></label>
      </div>
      {rows.length ? <ul className="career-list">{rows.map(row => <li key={row.record}>
        <details>
          <summary><span><strong>{row.team}</strong>
            <small>{row.manager} · {row.active ? "Active at snapshot" : "Former team"}</small>
          </span>{sort==="lastTournamentWin" && Number.isFinite(row.lastTournamentWin) ?
            <span className="drought-figure drought-pill" style={droughtTone(row.lastTournamentWin)}>
              <b>{amount(row.lastTournamentWin)}</b> since last win
            </span> : <span><b>{amount(row.tournamentWins)}</b> wins</span>}</summary>
          <div className="career-detail">
            <CareerStats career={row} />
            <Link to={careerTeamPath(base,row,row.record)}>Open team record</Link>
          </div>
        </details>
      </li>)}</ul> : <p>No teams match your search.</p>}
    </Panel>
  </>;
}

export function ArchivedResults({ results, teams, base, Panel }) {
  const individual = !teams;
  const years = [...new Set(results.map(resultSeason))].sort().reverse();
  const [year,setYear] = useState(individual ? "" : years[0]);
  const [segment,setSegment] = useState("");
  const season = results.filter(row => !year || resultSeason(row) === year);
  const careerEvents = results.filter(row => row.kind === "event").sort((a,b) => b.date.localeCompare(a.date));
  const events = (individual ? careerEvents : season.filter(row => row.kind === "event"))
    .filter(row => (!year || resultSeason(row) === year) && (!segment || String(row.segment) === segment));
  const latest = individual ? new Set(careerEvents.slice(0,3)) : null;
  const honors = season.filter(row => row.kind !== "event");
  const segments = [...new Set([1,2,3,...season.filter(row => row.kind === "event").map(row => row.segment)])];
  return <Panel title={teams ? year + " season results" : "Archived wins and awards"} id="archive-results">
    <p className="ltg-muted">Recorded Lumber Yard results from the workbook.</p>
    <div className="archive-controls">
      {years.length > 1 && <label>Season<select aria-label="Archived season" value={year} onChange={e => {
        setYear(e.target.value);
        setSegment("");
      }}>{individual && <option value="">All seasons</option>}{years.map(value => <option key={value}>{value}</option>)}</select></label>}
      <label>Tournament segment<select aria-label="Archived tournament segment" value={segment} onChange={e => setSegment(e.target.value)}>
        <option value="">All segments</option>
        {segments.map(value => <option key={value} value={value}>{segmentLabel(value)}</option>)}
      </select></label>
    </div>
    <StatStrip label="Archived results statistics" stats={[
      ["Events recorded",events.length],
      ["Major events",events.filter(row => row.major).length],
      ["Winning managers",new Set(events.map(row => row.winner)).size],
      ["Season honors",honors.length]
    ]} />
    {honors.length > 0 && <>
      <h3>Season honors</h3>
      <dl className="league-figures archive-figures">
        {honors.map(row => <div key={JSON.stringify([row.date,row.name,row.winner])}>
          <dt>{row.name}</dt><dd>{teams ? row.winner : resultSeason(row)}</dd>
        </div>)}
      </dl>
    </>}
    <h3>{teams ? "Tournament winners" : "Tournament wins"}</h3>
    {events.length ? <ul className="league-list money-list archive-win-list">{events.map(row => {
      const team = teams?.find(team => team.manager === row.winner);
      const recent = latest?.has(row);
      return <li key={JSON.stringify([row.date,row.name,row.winner])} data-recent={recent}>
        <div><strong>{row.name}</strong>{recent && <span className="archive-win-tag">Recent win</span>}
          <small>{(individual ? careerEventDate : eventDate).format(new Date(row.date))} · {segmentLabel(row.segment)}
            {row.major && " · Major"}{row.shared && " · Shared win"}</small>
          {teams && <small>{team?.memberId ? <Link to={base + "/teams/" + team.memberId}>{team.team}</Link> :
            team?.team || row.winner}</small>}
        </div>
        <strong>{dollars(row.payoutCents)}</strong>
      </li>;
    })}</ul> : <p>No tournament wins recorded in this segment.</p>}
  </Panel>;
}

function ValueList({ rows }) {
  return rows.length ? <ul className="league-list money-list">{rows.map(row => <li key={row.id ?? row.espnId}>
    <div>{row.name}<small>{row.season ? row.season + " · " : ""}Segment {row.segment}
      {row.sourceEvent && " · 2026: " + dollars(row.sourceCents)}</small></div>
    <strong>{dollars(row.valueCents)}</strong>
  </li>)}</ul> : <p>No values are listed yet.</p>;
}

export function FinanceBoard({ finance, Panel }) {
  const [segment,setSegment] = useState("");
  const draft = finance.draftValues.filter(row => !segment || String(row.segment) === segment);
  const priced = draft.filter(row => row.valueCents != null);
  const total = priced.reduce((sum,row) => sum + row.valueCents,0);
  const valuedEvents = finance.events.filter(row => row.valueCents != null);
  return <>
    <nav className="rules-topics" aria-label="Finance contents">
      <a href="#season-buy-in">Buy-in</a>
      {finance.events.length > 0 && <a href="#event-values">League values</a>}
      {finance.draftValues.length > 0 && <a href="#draft-values">2027 draft</a>}
      {finance.awards.length > 0 && <a href="#finance-awards">Past awards</a>}
    </nav>
    <Panel title="Season buy-in" id="season-buy-in"><p className="finance-buy-in">{dollars(finance.buyInCents)} <small>per manager</small></p></Panel>
    {finance.draftValues.length > 0 && <Panel title="2027 draft tournament values" id="draft-values">
      <p className="ltg-muted">Proposed values based on 2026 payouts. This is an unpublished schedule.</p>
      <label className="league-season">Segment <select aria-label="Draft finance segment" value={segment} onChange={e => setSegment(e.target.value)}>
        <option value="">All segments</option>
        {[1,2,3].map(value => <option key={value} value={value}>Segment {value}</option>)}
      </select></label>
      <p><strong>{dollars(total)}</strong> proposed · {priced.length}/{draft.length} tournaments valued</p>
      <ValueList rows={draft} />
    </Panel>}
    {finance.events.length > 0 && <Panel title="League tournament values" id="event-values">
      <p><strong>{dollars(valuedEvents.reduce((sum,row) => sum + row.valueCents,0))}</strong> configured · {valuedEvents.length}/{finance.events.length} tournaments valued</p>
      <ValueList rows={finance.events} />
    </Panel>}
    {finance.awards.length > 0 && <Panel title="2026 awards reference" id="finance-awards">
      <ul className="league-list money-list">{finance.awards.map(row =>
        <li key={row.name}><span>{row.name}</span><strong>{dollars(row.cents)}</strong></li>)}</ul>
    </Panel>}
  </>;
}

function ValueForm({ label, initial, save }) {
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  async function submit(event) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get("amount").trim();
    const cents = value === "" ? null : Math.round(Number(value) * 100);
    setBusy(true);
    setMessage("");
    try {
      await save(cents);
      setMessage("Saved.");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  return <form className="finance-form" onSubmit={submit}>
    <label>{label}<input name="amount" type="number" inputMode="decimal" min="0" max="999999.99" step=".01"
      defaultValue={initial == null ? "" : initial / 100} placeholder="Not set" /></label>
    <button disabled={busy} aria-label={"Save " + label}>Save</button>
    {message && <small role="status">{message}</small>}
  </form>;
}

export function FinanceSettings({ finance, update, Panel }) {
  const draftValueOptions = finance.draftValues;
  return <>
    <Panel title="Finance settings" id="league-finance-settings">
      <ValueForm label="Buy-in per manager ($)" initial={finance.buyInCents} save={value =>
        update("", {buyInCents:value})} />
      <p className="ltg-muted">Published values lock at first tee. Clear an amount to leave it unset.</p>
      {finance.events.map(row => row.editable ?
        <ValueForm key={row.id} label={row.name + " ($)"} initial={row.valueCents} save={value =>
          update("/events/" + row.id, {valueCents:value})} /> :
        <p key={row.id}>{row.name} · {dollars(row.valueCents)} · Locked</p>)}
    </Panel>
    {draftValueOptions.length > 0 && <Panel title="Edit 2027 draft values">
      {[1,2,3].map(segment => <details key={segment} className="finance-segment">
        <summary>Segment {segment}</summary>
        {draftValueOptions.filter(row => row.segment === segment).map(row => <div key={row.espnId}>
          <ValueForm label={row.name + " ($)"} initial={row.valueCents} save={value =>
            update("/draft/" + row.espnId, {valueCents:value})} />
          {row.sourceEvent && <small className="ltg-muted">2026 workbook: {row.sourceEvent} · {dollars(row.sourceCents)}</small>}
        </div>)}
      </details>)}
    </Panel>}
  </>;
}

export function ArchiveImport({ teams, save }) {
  const [archive,setArchive] = useState(null);
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);
  async function load(event) {
    const file = event.target.files[0];
    setArchive(null);
    setMessage("");
    if (!file) return;
    try {
      if (file.size > 128 * 1024) throw new Error("Choose the prepared archive file.");
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data?.teams) || !data.teams.every(row => typeof row?.team === "string") ||
        !Array.isArray(data.salmonHallOfFame)) throw new Error("This file is missing career records or streaks.");
      setArchive(data);
    } catch {
      setMessage("Choose a prepared Lumber History JSON file.");
    }
  }
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await save(archive);
      setMessage("Lumber History saved.");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  return <form className="league-form" onSubmit={submit}>
    <label>Historical snapshot<input type="file" accept=".json,application/json" onChange={load} /></label>
    {archive && <>
      <p>{archive.teams.length} career records · {archive.salmonHallOfFame.length} streaks</p>
      <details>
        <summary>Review team links</summary>
        {archive.teams.map((row,index) => <label key={index}>{row.team}
          <select value={row.memberId ?? ""} onChange={e => {
            const memberId = e.target.value ? Number(e.target.value) : null;
            setArchive({ ...archive, teams:archive.teams.map((team,i) => i === index ? {...team,memberId} : team) });
          }}>
            <option value="">Match exact team name if active</option>
            {teams.map(team => <option key={team.id} value={team.id}>{team.team_name}</option>)}
          </select>
        </label>)}
      </details>
      <button disabled={busy}>Save historical snapshot</button>
    </>}
    {message && <p role="status">{message}</p>}
  </form>;
}
