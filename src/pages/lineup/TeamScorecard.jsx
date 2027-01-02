import React, { useEffect, useRef, useState } from "react";
import { MyGolferEvents } from "./GolferEvents.jsx";

const slots = ["A","B","B","C"];
const sortOptions = [
  ["teeTime","Earliest tee time",1],
  ["recent","Lowest last-8 average",1],
  ["usesLeft","Most uses left",-1],
  ["points","Most points earned",-1]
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

function SlotPicker({ slot, golfers, close, pick }) {
  const dialog = useRef(null);
  const profileHeading = useRef(null);
  const [query,setQuery] = useState("");
  const [filter,setFilter] = useState("all");
  const [sort,setSort] = useState("name");
  const [profileId,setProfileId] = useState(null);
  const profile = golfers.find(golfer => golfer.id === profileId);
  const availableSorts = sortOptions.filter(([key]) => golfers.some(golfer => Number.isFinite(golfer[key])));
  const metric = availableSorts.find(([key]) => key === sort);
  const shown = golfers.filter(golfer =>
    (filter === "all" || (filter === "roster" ? golfer.onRoster : !golfer.onRoster)) &&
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
  function choose(id) {
    pick(id,slot);
    dialog.current.close();
  }

  return <dialog ref={dialog} className="lineup-picker" aria-labelledby="lineup-picker-title" onClose={close}
    onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); dialog.current.close(); } }}>
    <div className="lineup-picker-heading">
      <h3 id="lineup-picker-title">Tier {slot.tier} {slot.starting ? "starter" : "bench"}</h3>
      <button type="button" onClick={() => dialog.current.close()}>Close</button>
    </div>
    {profile ? <div className="lineup-golfer-profile">
      <button type="button" onClick={() => setProfileId(null)}>Back to golfers</button>
      <h4 ref={profileHeading} tabIndex={-1}>{profile.name}</h4>
      {profile.detail && <p>{profile.detail}</p>}
      {Boolean(profile.stats?.length) && <dl className="league-figures">
        {profile.stats.map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>}
      {Boolean(profile.rounds?.length) && <>
        <h5>Round log</h5>
        <ul className="league-list">{profile.rounds.map((strokes,index) =>
          <li key={index}><span>Round {index+1}</span><strong>{strokes == null ? "No completed round" : strokes+" strokes"}</strong></li>
        )}</ul>
      </>}
      {profile.hasTeamHistory && <>
        <h5>Your team history</h5>
        <MyGolferEvents playerId={profile.id} />
      </>}
      {!profile.hasTeamHistory && !profile.stats?.length && !profile.rounds?.length &&
        <p className="ltg-muted">No stats are available yet.</p>}
      <div className="draft-action-bar"><button type="button" className="league-primary" onClick={() => choose(profile.id)}>
        Choose {profile.name}
      </button></div>
    </div> : <>
    <label>Search golfers<input type="search" value={query} onChange={event => setQuery(event.target.value)}
      onKeyDown={event => { if (event.key === "Enter") event.preventDefault(); }} /></label>
    <div className="lineup-picker-controls">
      <label>Filter golfers<select value={filter} onChange={event => setFilter(event.target.value)}>
        <option value="all">All eligible</option><option value="roster">On my roster</option>
        <option value="field">Not on my roster</option>
      </select></label>
      <label>Sort golfers<select value={sort} onChange={event => setSort(event.target.value)}>
        <option value="name">Name A–Z</option><option value="reverse">Name Z–A</option>
        {availableSorts.map(([key,name]) => <option key={key} value={key}>{name}</option>)}
      </select></label>
    </div>
    {shown.length ? <ul className="lineup-picker-golfers">{shown.map(golfer =>
      <li key={golfer.id}><button type="button" onClick={() => choose(golfer.id)}>
        <strong>{golfer.name}</strong>
        {golfer.detail && <small>{golfer.detail}</small>}
        <CardSummary stats={golfer.stats} />
      </button>
        <button type="button" className="lineup-picker-details" aria-label={`Details for ${golfer.name}`}
          onClick={() => setProfileId(golfer.id)}>Details</button>
        <CardStats stats={golfer.stats} />
      </li>
    )}</ul> : <p>No eligible golfers match.</p>}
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
    {slot && <SlotPicker slot={slot} golfers={choices(slot)} close={() => setSlot(null)} pick={pick} />}
  </section>;
}
