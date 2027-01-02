import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";
import TeamScorecard from "../lineup/TeamScorecard.jsx";
import RosterComparison from "./RosterComparison.jsx";

const tiers = ["A", "B", "C"];
const quota = { A:2, B:4, C:2 };
const points = value => new Intl.NumberFormat(undefined, {maximumFractionDigits:2}).format(value);
const scoreLabels = ["R1","R2","R3","R4","Bonus","Total"];
const scoreValue = score => score == null ? "—" : points(score);

function ScoreBreakdown({ scores, captainPoints, hover = false }) {
  const labels = ["Round 1","Round 2","Round 3","Round 4","Finish bonus","Total"];
  if (hover) return <span className="practice-score-flyout" aria-hidden="true">
    {labels.map((label,index) => <span key={label}><span>{label}</span><b>{scoreValue(scores[index])}</b></span>)}
    <span><span>Captain points included</span><b>{points(captainPoints)}</b></span>
  </span>;
  return <dl className="practice-score-details">
    {labels.map((label,index) => <div key={label}><dt>{label}</dt><dd>{scoreValue(scores[index])}</dd></div>)}
    <div><dt>Captain points included</dt><dd>{points(captainPoints)}</dd></div>
  </dl>;
}

function replayCards(game, golfers, roster, starters, captain) {
  return roster.map(id => ({
    ...golfers[id], starting:starters.includes(id), captain:captain === id,
    status:golfers[id].unavailable ? "Unavailable" : "",
    stats:game.golferPoints?.[id] == null ? [] : [["Points earned",points(game.golferPoints[id])]]
  }));
}

function PracticeStandings({ game, golfers, compare }) {
  const own = game.leaderboard.find(team => team.id === 0);
  return <section className="league-panel practice-standings">
    <h2>{game.finished ? "Final standings" : "Standings after round " + game.played}</h2>
    <div className="league-panel-body">
      {own && <p><strong>Your team</strong> · Rank {own.rank} of {game.teams.length} · {points(own.total)} points</p>}
      <p className="ltg-muted">{game.lows.map((low,index) => `R${index+1} low: ${low}`).join(" · ")}</p>
      <div className="practice-score-grid practice-score-header" aria-hidden="true">
        <span>Team</span>{scoreLabels.map(label => <span key={label}>{label}</span>)}
      </div>
      <ol className="practice-board">
        {game.leaderboard.map(team => {
          const scores = [team.daily[0],team.daily[1],team.daily[2],team.daily[3],game.finished ? team.bonus : null,team.total];
          return <li key={team.id} data-own={team.id === 0}>
          <details>
            <summary className="practice-score-grid"><span className="practice-team-name">{team.rank}. <strong>{team.name}</strong>
              <small>{team.id === 0 ? "Your team" : "Sample lineup"}</small></span>
              {scoreLabels.map((label,index) =>
                <span key={label} className="practice-score-value" data-total={label === "Total"}>
                  <span className="practice-score-label">{label}</span>
                  <span>{scoreValue(scores[index])}</span>
                  {label === "Total" && <ScoreBreakdown scores={scores} captainPoints={team.captainPoints} hover />}
                </span>
              )}
            </summary>
            <ScoreBreakdown scores={scores} captainPoints={team.captainPoints} />
            <ul>{team.roster.map(pick => <li key={pick.id}>{golfers[pick.id].name} · {pick.starter ? "Started this round" : "Bench"}{pick.captain && " · Captain"}</li>)}</ul>
          </details>
          {team.id !== 0 && <button type="button" className="practice-compare-button" onClick={() => compare(team.id)}
            aria-label={"Compare with " + team.name}>Compare</button>}
        </li>;
        })}
      </ol>
    </div>
  </section>;
}

function PracticeLineup({ game, golfers, play, busy, error }) {
  const [roster,setRoster] = useState(game.roster);
  const [starters,setStarters] = useState(game.starters);
  const [captain,setCaptain] = useState(game.captain);
  const [search,setSearch] = useState("");
  const [tier,setTier] = useState("A");
  const list = game.golfers.filter(g => g.tier === tier && g.name.toLowerCase().includes(search.trim().toLowerCase()));
  const count = (ids,t) => ids.filter(id => golfers[id].tier === t).length;
  const ready = roster.includes(captain) && tiers.every(t =>
    count(roster,t) === quota[t] && count(starters,t) === quota[t]/2
  );
  function toggleRoster(id) {
    if (roster.includes(id)) {
      setRoster(roster.filter(p => p !== id));
      setStarters(starters.filter(p => p !== id));
      if (captain === id) setCaptain(null);
    } else {
      setRoster([...roster,id]);
    }
  }
  function slotChoices({ tier, starting }) {
    if (busy || (starting && count(starters,tier) >= quota[tier] / 2)) return [];
    const room = !game.played && count(roster,tier) < quota[tier];
    return game.golfers.filter(golfer => {
      if (golfer.tier !== tier || golfer.unavailable) return false;
      if (roster.includes(golfer.id)) return starting && !starters.includes(golfer.id);
      return room;
    }).map(golfer => ({
      ...golfer, onRoster:roster.includes(golfer.id), detail:roster.includes(golfer.id) ? "On your bench" : "",
      points:game.golferPoints?.[golfer.id],
      stats:game.golferPoints?.[golfer.id] == null ? [] : [["Points earned",points(game.golferPoints[golfer.id])]],
      rounds:game.golferRounds?.[golfer.id] ?? []
    }));
  }
  function pickSlot(id, slot) {
    if (!slotChoices(slot).some(golfer => golfer.id === id)) return;
    if (!roster.includes(id)) setRoster([...roster,id]);
    if (slot.starting) setStarters([...starters,id]);
  }

  return <form onSubmit={e => {
    e.preventDefault();
    play({ roster, starters, captain, round:game.played+1, version:game.version });
  }}>
    <TeamScorecard roster={replayCards(game,golfers,roster,starters,captain)}
      heading={`Round ${game.played+1} · ${roster.length}/8 roster · ${starters.length}/4 starting`}
    note={game.played ? "Roster and captain locked. Set your starters before revealing the round." :
      "Pick eight golfers, four starters and one captain to begin."}
    choices={slotChoices} pick={pickSlot} setCaptain={!game.played && !busy ? setCaptain : undefined} />
    {!game.played && <section className="league-panel">
      <h2>Pick eight golfers</h2>
      <div className="league-panel-body">
        <div className="ltg-actions practice-tiers" aria-label="Practice tiers">
          {tiers.map(t => <button type="button" key={t} aria-pressed={tier === t} onClick={() => setTier(t)}>
            Tier {t} · {count(roster,t)}/{quota[t]}
          </button>)}
        </div>
        <label className="practice-search">Find a golfer<input type="search" value={search} onChange={e => setSearch(e.target.value)} /></label>
        <ul className="practice-field">
          {list.map(g => {
            const picked = roster.includes(g.id);
            return <li key={g.id}><button type="button" aria-pressed={picked}
              disabled={busy || (!picked && count(roster,tier) >= quota[tier])}
              onClick={() => toggleRoster(g.id)}>{g.name}</button></li>;
          })}
        </ul>
        {!list.length && <p>No matches in this tier.</p>}
      </div>
    </section>}
    <section className="league-panel">
      <h2>{game.played ? "Set starters for round " + (game.played+1) : "Your starting lineup"}</h2>
      <div className="league-panel-body">
        <p className="ltg-muted">{game.played ? "Your roster and captain are locked. Change your starters before revealing the round." :
          "Start one A, two B and one C. Choose one captain from your roster."}</p>
        {game.played >= 2 && <p className="ltg-muted">Golfers without a weekend score are marked unavailable. Swap in an eligible bench golfer when you can.</p>}
        {tiers.map(t => <div key={t} className="practice-tier-roster">
          <h3>Tier {t} · {count(starters,t)}/{quota[t]/2} starting</h3>
          <ul className="league-list">{roster.filter(id => golfers[id].tier === t).map(id => {
            const starting = starters.includes(id);
            const golfer = golfers[id];
            return <li key={id}>
              <strong>{golfer.name}{golfer.unavailable && <small>Unavailable for weekend</small>}</strong>
              <div className="ltg-actions">
                <button type="button" aria-label={"Start " + golfer.name} aria-pressed={starting}
                  disabled={busy || (!starting && (golfer.unavailable || count(starters,t) >= quota[t]/2))}
                  onClick={() => setStarters(starting ? starters.filter(p => p !== id) : [...starters,id])}>
                  {starting ? "Starting" : "Bench"}
                </button>
                {!game.played ? <label className="practice-captain"><input type="radio" name="practice-captain"
                  aria-label={"Captain " + golfer.name} checked={captain === id} disabled={busy}
                  onChange={() => setCaptain(id)} /> Captain</label> : captain === id && <small>Captain</small>}
              </div>
            </li>;
          })}</ul>
        </div>)}
      </div>
    </section>
    <div className="draft-action-bar">
      {error && <p role="alert">{error}</p>}
      {!ready && <p className="ltg-muted">Fill all eight roster spots, assign four starters, and choose a captain.</p>}
      <span>{roster.length}/8 picked · {starters.length}/4 starting</span>
      <button className="league-primary" disabled={busy || !ready}>Play round {game.played+1}</button>
    </div>
  </form>;
}

export default function PracticeReplay({ initial, advance, reset, leaguePath }) {
  const [game,setGame] = useState(initial);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [showLineup,setShowLineup] = useState(!initial.played);
  const [opponentId,setOpponentId] = useState("");
  const [compareKey,setCompareKey] = useState(0);
  const comparisonHeading = useRef(null);
  const golfers = Object.fromEntries(game.golfers.map(golfer => [golfer.id,golfer]));
  async function update(action) {
    setBusy(true);
    setError("");
    try {
      const next = await action();
      setGame(next);
      setShowLineup(!next.played);
      if (!next.played) setOpponentId("");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  function compareWith(id) {
    setOpponentId(String(id));
    setCompareKey(key => key+1);
    // Wait for the comparison to reset its first team to the user's team.
    requestAnimationFrame(() => comparisonHeading.current?.focus());
  }

  return <>
    <section className="league-panel practice-intro">
      <h2>{game.title}</h2>
      <div className="league-panel-body">
        <p>Play four rounds against {game.teams.length-1} sample lineups. Scores come from the 2026 event. Tiers and opposing picks are made for practice.</p>
        <p className="ltg-muted">You control when each round starts. Replay points stay here.</p>
        {game.played > 0 && !game.finished && !showLineup &&
          <button className="league-primary" onClick={() => setShowLineup(true)}>Set round {game.played+1} lineup</button>}
        {game.played > 0 && <p><a href="#practice-compare">Compare rosters</a></p>}
        {game.finished && <>
          <p><a href={game.source}>View the historical tournament result</a></p>
          <button disabled={busy} onClick={() => update(() => reset({version:game.version}))}>Replay from round 1</button>
        </>}
        {error && !showLineup && <p role="alert">{error}</p>}
      </div>
    </section>
    {showLineup && !game.finished && <PracticeLineup key={game.version} game={game} golfers={golfers}
      play={body => update(() => advance(body))} busy={busy} error={error} />}
    {game.finished && <TeamScorecard roster={replayCards(game,golfers,game.roster,game.starters,game.captain)}
      heading="Final lineup" note="Hover or tap Stats for each golfer’s practice points." />}
    {game.played > 0 && <>
      <PracticeStandings game={game} golfers={golfers} compare={compareWith} />
      <RosterComparison key={compareKey} ownTeamId={0} panelId="practice-compare" headingRef={comparisonHeading}
        opponentId={opponentId} setOpponentId={setOpponentId} note={`Round ${game.played} lineup · Points through round ${game.played}`}
        teams={game.leaderboard.map(team => ({...team,roster:team.roster.map(pick => ({...golfers[pick.id],...pick}))}))} />
    </>}
    <p><Link to={leaguePath}>Return to your league</Link></p>
  </>;
}
