import React, { useEffect, useRef, useState } from "react";
import { MyGolferEvents } from "./GolferEvents.jsx";
import StartPlan from "./StartPlan.jsx";

const slots = ["A","B","B","C"];
const tiers = ["A","B","C"];
const sortOptions = [
  ["teeTime","Earliest tee time",1],
  ["recent","Lowest last-8 average",1],
  ["usesLeft","Most uses left",-1],
  ["points","Most points earned",-1]
];
const pickerColumns = [
  ["tee","Tee time"],["average","Last 8 avg"],["trend","Last 4 trend"],["cuts","Cuts made"],
  ["r1","R1"],["r2","R2"],["r3","R3"],["r4","R4"],["bonus","Bonus pts"],["total","Total pts"]
];

function CardSummary({ stats }) {
  const primary = stats?.[0];
  if (!primary) return null;
  const [label,value] = primary;
  const summary = label === "Points earned" ? `${value} pts` :
    label === "Segment uses left" ? `${value} segment uses left` : `${label} ${value}`;
  return <small className="scorecard-primary-stat">{summary}</small>;
}

function CardStats({ stats }) {
  const [open,setOpen] = useState(false);
  if (!stats?.length) return null;
  return <div className="scorecard-stats" data-open={open}>
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>Stats</button>
    <dl>{stats.map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  </div>;
}

export function SlotPicker({ initialSlot, roster, choices, close, pick, guided, remainingEvents, saveStartPlan }) {
  const dialog = useRef(null);
  const profileHeading = useRef(null);
  const title = useRef(null);
  const search = useRef(null);
  const [tier,setTier] = useState(initialSlot.tier);
  const [query,setQuery] = useState("");
  const [filter,setFilter] = useState("all");
  const [sort,setSort] = useState("name");
  const [showStats,setShowStats] = useState(false);
  const [profileId,setProfileId] = useState(null);
  const [reviewing,setReviewing] = useState(Boolean(guided && roster.length === 8));
  const slot = { tier, starting:initialSlot.starting };
  const golfers = choices(slot);
  const profile = golfers.find(golfer => golfer.id === profileId);
  const availableSorts = sortOptions.filter(([key]) => golfers.some(golfer => Number.isFinite(golfer[key])));
  const metric = availableSorts.find(([key]) => key === sort);
  const showBudgetFilter = Boolean(guided && golfers.some(golfer => golfer.starts != null));
  const shown = golfers.filter(golfer =>
    (filter === "all" || (filter === "preserve" ? golfer.preservesStart :
      filter === "roster" ? golfer.onRoster : !golfer.onRoster && (!guided || golfer.canPick))) &&
    golfer.name.toLowerCase().includes(query.trim().toLowerCase())
  ).sort((a,b) => {
    const byName = a.name.localeCompare(b.name);
    if (!metric) return sort === "reverse" ? -byName : byName;
    const [key,,direction] = metric;
    const first = Number.isFinite(a[key]), second = Number.isFinite(b[key]);
    if (first && second) return direction * (a[key]-b[key]) || byName;
    return Number(second)-Number(first) || byName;
  });
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  useEffect(() => {
    if (profileId !== null) profileHeading.current?.focus();
  }, [profileId]);
  useEffect(() => {
    if (reviewing) title.current?.focus();
  }, [reviewing]);
  function choose(id) {
    if (guided && !golfers.some(golfer => golfer.id === id && golfer.canPick)) return;
    pick(id,slot);
    if (!guided) {
      dialog.current.close();
      return;
    }
    setProfileId(null);
    const next = tiers.find(value =>
      roster.filter(golfer => golfer.tier === value).length + Number(value === tier) < guided.quota[value]);
    if (!next) {
      setReviewing(true);
    } else if (next !== tier && roster.filter(golfer => golfer.tier === tier).length + 1 === guided.quota[tier]) {
      setTier(next);
      setQuery("");
      setFilter("all");
      requestAnimationFrame(() => search.current?.focus());
    }
  }
  function switchTier(event,index) {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step && !["Home","End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? tiers.length-1 :
      (index + step + tiers.length) % tiers.length;
    setTier(tiers[next]);
    dialog.current.querySelector("#picker-tier-" + tiers[next])?.focus();
  }

  return <dialog ref={dialog} className="lineup-picker" data-profile={Boolean(profile)} aria-labelledby="lineup-picker-title" onClose={close}
    onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); dialog.current.close(); } }}>
    <div className="lineup-picker-heading">
      <h3 id="lineup-picker-title" ref={title} tabIndex={-1}>{reviewing ? "Review lineup" : guided ?
        `Pick Tier ${tier} · ${roster.filter(golfer => golfer.tier === tier).length}/${guided.quota[tier]}` :
        `Tier ${slot.tier} ${slot.starting ? "starter" : "bench"}`}</h3>
      <button type="button" onClick={() => dialog.current.close()}>Close</button>
    </div>
    {reviewing ? <>
      <button type="button" onClick={() => setReviewing(false)}>Edit picks</button>
      {guided.review}
    </> : profile ? <div className="lineup-golfer-profile">
      <button type="button" onClick={() => setProfileId(null)}>Back to golfers</button>
      <h4 ref={profileHeading} tabIndex={-1}>{profile.name}</h4>
      {profile.detail && <p>{profile.detail}</p>}
      {saveStartPlan && <StartPlan key={profile.id} golfer={profile} options={remainingEvents} save={saveStartPlan} />}
      {Boolean(profile.stats?.length) && <dl className="league-figures">
        {profile.stats.map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>}
      {profile.rounds?.some(strokes => strokes != null) && <>
        <h5>Round log</h5>
        <ul className="league-list">{profile.rounds.map((strokes,index) =>
          <li key={index}><span>Round {index+1}</span><strong>{strokes == null ? "No completed round" : strokes+" strokes"}</strong></li>
        )}</ul>
      </>}
      {profile.hasTeamHistory && <>
        <h5>Your team history</h5>
        <MyGolferEvents playerId={profile.id} />
      </>}
      {!profile.hasTeamHistory && !profile.stats?.length && !profile.rounds?.some(strokes => strokes != null) &&
        <p className="ltg-muted">No stats are available yet.</p>}
      <div className="draft-action-bar"><button type="button" className="league-primary"
        disabled={guided && !profile.canPick} onClick={() => choose(profile.id)}>
        Choose {profile.name}
      </button></div>
    </div> : <>
    <div className="lineup-tier-tabs" role="tablist" aria-label="Golfer tiers">
      {tiers.map((value,index) => <button type="button" key={value} role="tab" id={"picker-tier-" + value}
        aria-controls="picker-tier-results" aria-selected={tier === value} tabIndex={tier === value ? 0 : -1}
        onKeyDown={event => switchTier(event,index)} onClick={() => setTier(value)}>Tier {value}</button>)}
    </div>
    <div className="lineup-picker-layout">
    <div id="picker-tier-results" role="tabpanel" aria-labelledby={"picker-tier-" + tier}>
    <label>Search golfers<input ref={search} type="search" value={query} onChange={event => setQuery(event.target.value)}
      onKeyDown={event => { if (event.key === "Enter") event.preventDefault(); }} /></label>
    <div className="lineup-picker-controls">
      <label>Filter golfers<select value={filter} onChange={event => setFilter(event.target.value)}>
        <option value="all">{guided ? "All in tier" : "All eligible"}</option><option value="roster">On my roster</option>
        <option value="field">{guided ? "Available to select" : "Not on my roster"}</option>
        {showBudgetFilter && <option value="preserve">Save the last start</option>}
      </select></label>
      <label>Sort golfers<select value={sort} onChange={event => setSort(event.target.value)}>
        <option value="name">Name A–Z</option><option value="reverse">Name Z–A</option>
        {availableSorts.map(([key,name]) => <option key={key} value={key}>{name}</option>)}
      </select></label>
    </div>
    {shown.length ? <>
    {shown.some(golfer => golfer.lastStart) && <details className="start-lookahead" open>
      <summary>Start budget{remainingEvents?.length ? ` · ${remainingEvents.length} more in this segment` : ""}</summary>
      <p>Picking a golfer marked <strong>Last start</strong> into this starter spot uses their third start for the segment.</p>
      {remainingEvents?.length > 0 ? <ul>{remainingEvents.map(event => <li key={event.id}>{event.name}</li>)}</ul> :
        remainingEvents && <p>No later league events are scheduled in this segment.</p>}
    </details>}
    <div className="lineup-stat-toggle">
      <button type="button" className="ltg-compact" aria-controls="lineup-player-table" aria-pressed={showStats}
        onClick={() => setShowStats(value => !value)}>All stats</button>
      <small>{showStats ? "Swipe across for more stats." : "Tap a golfer for details."}</small>
    </div>
    <p className="lineup-scroll-hint ltg-muted">Scroll sideways to see all stats.</p>
    <div className="lineup-picker-scroll" data-stats={showStats} role="region" aria-label="Golfer stats and selection" tabIndex={0}>
      <table className="lineup-picker-table" id="lineup-player-table">
        <thead><tr>
          <th scope="col">Golfer</th><th scope="col" title="Segment starts used or reserved">Starts</th>
          {pickerColumns.map(([key,label]) => <th key={key} scope="col" className="lineup-stat-column">{label}</th>)}
          <th scope="col"><span className="practice-score-label">Action</span></th>
        </tr></thead>
        <tbody>{shown.map(golfer => <tr key={golfer.id} onClick={event => {
          if (!event.target.closest("button")) setProfileId(golfer.id);
        }}>
          <th scope="row">
            <button type="button" aria-label={`Details for ${golfer.name}`}
              onClick={() => setProfileId(golfer.id)}>{golfer.name}</button>
            {golfer.onRoster && <small>On your roster</small>}
            {golfer.availability && <small>{golfer.availability}</small>}
            {golfer.lastStart && <small className="last-start-label">Last start{
              golfer.plan && !golfer.plannedHere ? ` · Planned for ${golfer.plan.name}` : ""}</small>}
            {golfer.plan && (!golfer.lastStart || golfer.plannedHere) &&
              <small>Penciled in · {golfer.plan.name}</small>}
            <span className="lineup-row-preview" aria-hidden="true">
              <strong>{golfer.name}</strong>
              {golfer.detail && <small>{golfer.detail}</small>}
              {golfer.stats?.map(([label,value]) => <small key={label}>{label} · {value}</small>)}
              <small>Click for full details</small>
            </span>
          </th>
          <td>{golfer.starts == null ? "—" : `${golfer.starts}/3`}</td>
          {pickerColumns.map(([key]) => <td key={key} className="lineup-stat-column">{golfer.rowStats?.[key] ?? "—"}</td>)}
          <td>{guided && golfer.onRoster ?
            <button type="button" aria-label={`Remove ${golfer.name}`} disabled={guided.busy || golfer.canRemove === false}
              onClick={() => guided.remove(golfer.id)}>Remove</button> :
            <button type="button" className="league-primary" aria-label={`Select ${golfer.name}`}
              disabled={guided && !golfer.canPick} onClick={() => choose(golfer.id)}>Select</button>}</td>
        </tr>)}</tbody>
      </table>
    </div></> : <p>No eligible golfers match. {filter === "preserve" &&
      <button type="button" className="ltg-compact" onClick={() => setFilter("all")}>Show all in tier</button>}</p>}
    </div>
    <aside className="lineup-picker-roster" aria-label="Current lineup">
      <h4>Your lineup <small>{roster.length}/8</small></h4>
      {tiers.map(value => <div key={value} data-active-tier={tier === value}>
        <strong>Tier {value}</strong>
        <ul>{roster.filter(golfer => golfer.tier === value).sort((a,b) => Number(b.starting)-Number(a.starting)).map(golfer => <li key={golfer.id} data-starting={golfer.starting}>
          {golfer.name}<small>{golfer.starting ? "Starter" : "Bench"}{golfer.captain && " · Captain"}</small>
        </li>)}</ul>
      </div>)}
    </aside>
    </div>
    {guided && roster.length === 8 && <div className="draft-action-bar">
      <button type="button" className="league-primary" onClick={() => setReviewing(true)}>Review lineup</button>
    </div>}
    </>}
  </dialog>;
}

export default function TeamScorecard({ roster, heading, note, choices, pick, setCaptain }) {
  const [slot,setSlot] = useState(null);
  return <section className="team-scorecard" aria-labelledby="team-scorecard-title">
    <div className="team-scorecard-heading">
      <div><h2 id="team-scorecard-title">Team scorecard</h2><p role="status">{heading}</p></div>
    </div>
    {note && <p className="team-scorecard-note">{note}</p>}
    {[true,false].map(starting => {
      const group = roster.filter(golfer => golfer.starting === starting);
      const unused = [...group];
      const cards = slots.map(tier => {
        const index = unused.findIndex(golfer => golfer.tier === tier);
        return {tier, golfer:index < 0 ? null : unused.splice(index,1)[0]};
      }).concat(unused.map(golfer => ({tier:golfer.tier,golfer})));

      return <div key={String(starting)} className="team-scorecard-row">
        <h3>{starting ? "Starters" : "Bench"}</h3>
        <ul className="team-scorecard-grid">
          {cards.map(({tier,golfer},index) => {
            const target = {tier,starting};
            const canPick = !golfer && Boolean(choices?.(target).length);
            return <li key={golfer?.id ?? "open-"+index} data-filled={Boolean(golfer)}>
              <span className="team-scorecard-tier">Tier {tier}</span>
              {golfer ? <>
                {golfer.href ? <a href={golfer.href}>{golfer.name}</a> : <strong>{golfer.name}</strong>}
                {setCaptain && golfer.canCaptain !== false ? <button className="team-scorecard-captain" type="button"
                  aria-label={`Make ${golfer.name} captain`} aria-pressed={golfer.captain}
                  onClick={() => setCaptain(golfer.id)}>Captain</button> :
                  golfer.captain && <small className="team-scorecard-captain">Captain</small>}
                {golfer.status && <small>{golfer.status}</small>}
                <CardSummary stats={golfer.stats} />
                <CardStats stats={golfer.stats} />
              </> : canPick ? <button type="button" className="team-scorecard-pick"
                aria-label={`Choose Tier ${tier} ${starting ? "starter" : "bench golfer"}`}
                onClick={() => setSlot(target)}>+ Choose golfer</button> :
                <span className="team-scorecard-empty">Open</span>}
            </li>;
          })}
        </ul>
      </div>;
    })}
    {slot && <SlotPicker initialSlot={slot} roster={roster} choices={choices} close={() => setSlot(null)} pick={pick} />}
  </section>;
}
