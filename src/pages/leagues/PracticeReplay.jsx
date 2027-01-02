import { ChalkMatchup } from "./LeagueNotebook.jsx";
import ScoringTrials from "./ScoringTrials.jsx";
import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";
import TeamScorecard, { SlotPicker } from "../lineup/TeamScorecard.jsx";
import RosterComparison, { GolferPoints } from "./RosterComparison.jsx";
import { TeamBadge } from "./LeagueCommunity.jsx";

const tiers = ["A", "B", "C"];
const quota = { A:2, B:4, C:2 };
const golferDragType = "application/x-ltg-golfer";
const points = value => new Intl.NumberFormat(undefined, {maximumFractionDigits:2}).format(value);
const scoreLabels = ["R1","R2","R3","R4","Bonus","Total"];
const scoreValue = score => score == null ? "—" : points(score);
const scoreColumns = (daily, bonus, total) => [daily?.[0],daily?.[1],daily?.[2],daily?.[3],bonus,total];
const ownScores = game => new Map(game.leaderboard.find(team => team.id === 0)?.roster.map(golfer => [golfer.id,golfer]));

function ScoreBreakdown({ scores, captainPoints }) {
  const labels = ["Round 1","Round 2","Round 3","Round 4","Finish bonus","Total"];
  return <span className="practice-score-flyout" aria-hidden="true">
    {labels.map((label,index) => <span key={label}><span>{label}</span><b>{scoreValue(scores[index])}</b></span>)}
    <span><span>Captain points included</span><b>{points(captainPoints)}</b></span>
  </span>;
}

function ScoreValues({ scores, captainPoints, golfer }) {
  return scoreLabels.map((label,index) => {
    if (label === "Total" && golfer) return <div key={label} className="practice-score-value" data-total="true">
      <span className="practice-score-label">{label}</span><GolferPoints golfer={golfer} showUnit={false} />
    </div>;
    return <span key={label} className="practice-score-value" data-total={label === "Total"}>
      <span className="practice-score-label">{label}</span>
      <span>{scoreValue(scores[index])}</span>
      {label === "Total" && captainPoints != null &&
        <ScoreBreakdown scores={scores} captainPoints={captainPoints} />}
    </span>;
  });
}

function replayCards(game, golfers, roster, starters, captain) {
  return roster.map(id => ({
    ...golfers[id], starting:starters.includes(id), captain:captain === id,
    status:golfers[id].unavailable ? "Unavailable" : "",
    stats:game.golferPoints?.[id] == null ? [] : [["Points earned",points(game.golferPoints[id])]]
  }));
}

function StandingsRoster({ team, golfers }) {
  return <table className="practice-standings-roster" aria-label={`${team.name} golfer scores`}>
    <thead><tr><th scope="col">Golfer</th>{scoreLabels.map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
    {tiers.map(tier => <tbody key={tier}>
      {team.roster.filter(pick => golfers[pick.id].tier === tier)
        .sort((a,b) => Number(b.starter)-Number(a.starter)).map(pick => <tr key={pick.id} data-role={pick.starter ? "Starter" : "Bench"}>
          <th scope="row">{golfers[pick.id].name}
            <small>{tier} · {pick.starter ? "Starter" : "Bench"}{pick.captain && " · Captain"}</small>
          </th>
          {scoreColumns(pick.daily,pick.bonus,pick.points).map((value,index) =>
            <td key={scoreLabels[index]}>{scoreValue(value)}</td>)}
        </tr>)}
    </tbody>)}
  </table>;
}

function PracticeStandings({ game, golfers, compare, ownLogo }) {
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
          const scores = scoreColumns(team.daily,game.finished ? team.bonus : null,team.total);
          return <li key={team.id} data-own={team.id === 0}>
          <details>
            <summary className="practice-score-grid"><span className="practice-team-name">
              <span className="team-badge-name"><TeamBadge name={team.name} logo={team.id === 0 ? ownLogo : null} />
                <strong>{team.rank}. {team.name}</strong></span>
              <small>{team.id === 0 ? "Your team" : "Sample lineup"}</small></span>
              <ScoreValues scores={scores} captainPoints={team.captainPoints} />
            </summary>
            <StandingsRoster team={team} golfers={golfers} />
          </details>
          <ul className="practice-starters-preview" aria-label={`${team.name} starters`}>
            {tiers.flatMap(tier => team.roster.filter(pick => pick.starter && golfers[pick.id].tier === tier))
              .map(pick => <li key={pick.id} data-captain={pick.captain}>
                <abbr title={`Tier ${golfers[pick.id].tier}`}>{golfers[pick.id].tier}</abbr>
                <span>{golfers[pick.id].name}{pick.captain && <small>Captain</small>}</span>
              </li>)}
          </ul>
          {team.id !== 0 && <button type="button" className="practice-compare-button" onClick={() => compare(team.id)}
            aria-label={"Compare with " + team.name}>Compare</button>}
        </li>;
        })}
      </ol>
      <ChalkMatchup data={{teams:game.leaderboard,ownTeamId:0,chalk:game.chalk}} />
      {game.trials && <ScoringTrials data={{teams:game.leaderboard,trials:game.trials}} />}
    </div>
  </section>;
}

function RosterScoring({ game, roster, golfers, starters, renderControls, dragHandle, dropTarget }) {
  const scored = ownScores(game);
  const team = game.leaderboard.find(row => row.id === 0);
  return <>
    {team && <dl className="practice-round-totals" aria-label="Your team’s round points">
      {scoreColumns(team.daily,game.finished ? team.bonus : null,team.total).map((value,index) =>
        <div key={scoreLabels[index]} data-total={index === scoreLabels.length-1}>
          <dt>{scoreLabels[index]}</dt><dd>{scoreValue(value)}</dd>
        </div>)}
    </dl>}
    {game.played > 0 && <div className="practice-roster-score-grid practice-score-header" aria-hidden="true">
      <span>Golfer</span>{scoreLabels.map(label => <span key={label}>{label}</span>)}<span>Lineup</span>
    </div>}
    {tiers.map(t => {
      const picks = roster.filter(id => golfers[id].tier === t).sort((a,b) =>
        Number(starters.includes(b))-Number(starters.includes(a)));
      const starterCount = picks.filter(id => starters.includes(id)).length;
      return <div key={t} className="practice-tier-roster">
        <h3>Tier {t} · {starterCount}/{quota[t]/2} starting</h3>
        <ul className="league-list">{picks.map(id => {
          const result = scored.get(id);
          const golfer = golfers[id];
          const starting = starters.includes(id);
          return <li key={id} className="practice-roster-score-grid" data-setup={!game.played}
            data-role={starting ? "Starter" : "Bench"}
            {...dropTarget?.(golfer)}>
            <strong className="practice-roster-golfer">
              <span {...dragHandle?.(golfer)}>{golfer.name}</span>
              {golfer.unavailable && <small>Unavailable for weekend</small>}
            </strong>
            {game.played > 0 && <ScoreValues scores={scoreColumns(result?.daily,result?.bonus,result?.points)}
              golfer={result && {...result,name:golfer.name}} />}
            <div className="ltg-actions practice-roster-controls">
              {renderControls ? renderControls(golfer,starting,starterCount) :
                <small>{starting ? "Started Round 4" : "Bench"}{result?.captain && " · Captain"}</small>}
            </div>
          </li>;
        })}</ul>
      </div>;
    })}
  </>;
}

function useStarterSwaps({ roster, starters, setStarters, golfers, busy }) {
  const [swapMessage,setSwapMessage] = useState("");
  const [dragged,setDragged] = useState(null);
  const canStart = id => !busy && roster.includes(id) && !starters.includes(id) && !golfers[id].unavailable;
  const canSwap = (incoming,outgoing) =>
    canStart(incoming) && starters.includes(outgoing) && golfers[incoming].tier === golfers[outgoing].tier;
  function swap(incoming, outgoing) {
    if (!canSwap(incoming,outgoing)) return;
    setStarters(starters.map(id => id === outgoing ? incoming : id));
    setSwapMessage(`${golfers[incoming].name} starts. ${golfers[outgoing].name} moves to the bench.`);
  }
  function dragHandle(golfer) {
    if (!canStart(golfer.id)) return;
    return {
      draggable:true,
      className:"practice-swap-handle",
      onDragStart:event => {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData(golferDragType,golfer.id);
        setDragged(golfer.id);
      },
      onDragEnd:() => setDragged(null)
    };
  }
  function dropTarget(golfer) {
    if (!canSwap(dragged,golfer.id)) return;
    return {
      "data-drop-target":true,
      onDragOver:event => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
      },
      onDrop:event => {
        event.preventDefault();
        if (event.dataTransfer.getData(golferDragType) === dragged) swap(dragged,golfer.id);
        setDragged(null);
      }
    };
  }
  return {swap, dragHandle, dropTarget, swapMessage};
}

function StartBenchGolfer({ golfer, starters, golfers, busy, swap }) {
  if (golfer.unavailable) return null;
  const options = starters.filter(id => golfers[id].tier === golfer.tier);
  return options.length === 1 ?
    <button type="button" disabled={busy} aria-label={"Start " + golfer.name}
      onClick={() => swap(golfer.id,options[0])}>Start</button> :
    <select aria-label={"Start " + golfer.name + " in place of"} value="" disabled={busy}
      onChange={event => swap(golfer.id,event.target.value)}>
      <option value="" disabled>Start instead of…</option>
      {options.map(id => <option key={id} value={id}>{golfers[id].name}</option>)}
    </select>;
}

function RoundLineup({ game, golfers, play, busy, error }) {
  const [starters,setStarters] = useState(game.starters);
  const {swap, dragHandle, dropTarget, swapMessage} = useStarterSwaps({roster:game.roster,starters,setStarters,golfers,busy});
  const round = game.played+1;
  return <form onSubmit={event => {
    event.preventDefault();
    play({roster:game.roster,starters,captain:game.captain,round,version:game.version});
  }}>
    <section className="league-panel practice-roster-panel">
      <h2>Your golfer scores</h2>
      <div className="league-panel-body">
        <p className="practice-round-note"><strong>Round {round} lineup.</strong> Start a bench golfer to swap them with a starter in the same tier.</p>
        <p className="practice-drag-hint ltg-muted">You can also drag a bench golfer’s name onto a starter.</p>
        <RosterScoring game={game} roster={game.roster} golfers={golfers} starters={starters}
          dragHandle={dragHandle} dropTarget={dropTarget}
          renderControls={(golfer,starting) => <>
            <small>{starting ? "Starter" : "Bench"}{game.captain === golfer.id && " · Captain"}</small>
            {!starting && <StartBenchGolfer golfer={golfer} starters={starters} golfers={golfers} busy={busy} swap={swap} />}
          </>} />
        {swapMessage && <p role="status">{swapMessage}</p>}
      </div>
    </section>
    <div className="draft-action-bar">
      {error && <p role="alert">{error}</p>}
      <button className="league-primary" disabled={busy}>Play round {round}</button>
    </div>
  </form>;
}

function PracticeLineup({ game, golfers, save, play, busy, error }) {
  const [roster,setRoster] = useState(game.roster);
  const [starters,setStarters] = useState(game.starters);
  const [captain,setCaptain] = useState(game.captain);
  const [picking,setPicking] = useState(false);
  const {swap, dragHandle, dropTarget, swapMessage} = useStarterSwaps({roster,starters,setStarters,golfers,busy});
  const count = (ids,tier) => ids.filter(id => golfers[id].tier === tier).length;
  const ready = roster.includes(captain) && tiers.every(tier =>
    count(roster,tier) === quota[tier] && count(starters,tier) === quota[tier]/2);
  const saved = game.roster.length === 8;
  const firstTier = tiers.find(tier => count(roster,tier) < quota[tier]) ?? "A";
  const draft = {roster,starters,captain,round:1,version:game.version};
  function pick(id) {
    const golfer = golfers[id];
    if (busy || !golfer || golfer.unavailable || roster.includes(id) || count(roster,golfer.tier) >= quota[golfer.tier]) return;
    setRoster([...roster,id]);
    if (count(starters,golfer.tier) < quota[golfer.tier]/2) setStarters([...starters,id]);
  }
  function remove(id) {
    setRoster(roster.filter(pick => pick !== id));
    setStarters(starters.filter(pick => pick !== id));
    if (captain === id) setCaptain(null);
  }
  const choices = ({tier}) => game.golfers.filter(golfer => golfer.tier === tier && !golfer.unavailable).map(golfer => ({
    ...golfer, onRoster:roster.includes(golfer.id), canPick:!busy && count(roster,tier) < quota[tier] && !roster.includes(golfer.id)
  }));
  // The page shows saved picks so closing an unsaved edit cannot change Round 1.
  const savedCards = replayCards(game,golfers,game.roster,game.starters,game.captain);
  return <>
    {saved && <TeamScorecard roster={savedCards} heading="Round 1 lineup saved" />}
    <div className="draft-action-bar">
      {!picking && error && <p role="alert">{error}</p>}
      {!saved && <p>Pick two A golfers, four B golfers and two C golfers to build your practice lineup.</p>}
      <button type="button" disabled={busy} onClick={() => setPicking(true)}>{saved ? "Edit lineup" : "Draft lineup"}</button>
      <button type="button" className="league-primary" disabled={busy || !saved} onClick={() =>
        play({roster:game.roster,starters:game.starters,captain:game.captain,round:1,version:game.version})}>Play round 1</button>
    </div>
    {picking && <SlotPicker initialSlot={{tier:firstTier}} roster={replayCards(game,golfers,roster,starters,captain)}
      choices={choices} pick={pick} close={() => setPicking(false)} guided={{quota,remove,busy,review:<>
        <p>Swap starters within their tier and choose one captain.</p>
        <p className="practice-drag-hint ltg-muted">You can drag a bench golfer’s name onto a starter.</p>
        <RosterScoring game={game} roster={roster} golfers={golfers} starters={starters}
          dragHandle={dragHandle} dropTarget={dropTarget} renderControls={(golfer,starting) => <>
            <small>{starting ? "Starter" : "Bench"}</small>
            {!starting && <StartBenchGolfer golfer={golfer} starters={starters} golfers={golfers} busy={busy} swap={swap} />}
            <label className="practice-captain"><input type="radio" name="practice-captain"
              aria-label={"Captain " + golfer.name} checked={captain === golfer.id} disabled={busy}
              onChange={() => setCaptain(golfer.id)} /> Captain</label>
          </>} />
        {swapMessage && <p role="status">{swapMessage}</p>}
        <div className="draft-action-bar">
          {error && <p role="alert">{error}</p>}
          <button type="button" className="league-primary" disabled={busy || !ready}
            onClick={() => save(draft)}>Save lineup</button>
        </div>
      </>}} />}
  </>;
}

export default function PracticeReplay({ initial, save, advance, reset, leaguePath, ownLogo }) {
  const [game,setGame] = useState(initial);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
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
        <p className="practice-stage"><strong>{game.finished ? "Replay complete" :
          game.played ? `Round ${game.played + 1} of 4 next` : "Round 1 of 4"}</strong></p>
        <p>Play four rounds against {game.teams.length-1} sample lineups. Scores come from the 2026 event. Tiers and opposing picks are made for practice.</p>
        <p className="ltg-muted">You control when each round starts. Replay points stay here.</p>
        {game.played > 0 && <p><a href="#practice-compare">Compare rosters</a></p>}
        {game.finished && <>
          <p><a href={game.source}>View the historical tournament result</a></p>
          <button disabled={busy} onClick={() => update(() => reset({version:game.version}))}>Replay from round 1</button>
        </>}
        {error && game.finished && <p role="alert">{error}</p>}
      </div>
    </section>
    {!game.played && <PracticeLineup key={game.version} game={game} golfers={golfers}
      save={body => update(() => save(body))} play={body => update(() => advance(body))} busy={busy} error={error} />}
    {game.played > 0 && !game.finished && <RoundLineup key={game.version} game={game} golfers={golfers}
      play={body => update(() => advance(body))} busy={busy} error={error} />}
    {game.finished && <section className="league-panel practice-roster-panel">
      <h2>Your golfer scores</h2>
      <div className="league-panel-body"><RosterScoring game={game} roster={game.roster} golfers={golfers} starters={game.starters} /></div>
    </section>}
    {game.played > 0 && <>
      <PracticeStandings game={game} golfers={golfers} compare={compareWith} ownLogo={ownLogo} />
      <RosterComparison key={compareKey} ownTeamId={0} panelId="practice-compare" headingRef={comparisonHeading}
        logos={{0:ownLogo}}
        opponentId={opponentId} setOpponentId={setOpponentId} note={`Round ${game.played} lineup · Points through round ${game.played}`}
        teams={game.leaderboard.map(team => ({...team,roster:team.roster.map(pick => ({...golfers[pick.id],...pick}))}))} />
    </>}
    <p><Link to={leaguePath}>Return to your league</Link></p>
  </>;
}
