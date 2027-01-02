import React from "react";

export default function YardBingo({ data }) {
  if (!data.revealed) return <p>Yard Bingo opens when lineups are revealed at first tee.</p>;
  if (!data.bingo?.most.length) return <p>No saved lineups are on the bingo board yet.</p>;
  const {card,first,most} = data.bingo;
  const leaders = most[0].marked > 0 ? most.filter(team => team.marked===most[0].marked) : [];
  return <section className="league-panel yard-bingo" aria-label="Yard Bingo">
    <h2>Yard Bingo</h2>
    <div className="league-panel-body">
      <dl className="league-figures bingo-races">
        <div><dt>First bingo</dt><dd>{first.length ? <>
          {first.map(team => team.name).join(", ")} · Round {first[0].round}
          {first.length>1 && " · Shared"}
        </> : data.final ? "No bingo this event" : "Still open"}</dd></div>
        <div><dt>{data.final ? "Most squares" : "Most squares so far"}</dt><dd>{leaders.length ?
          <>{leaders.map(team => team.name).join(", ")} · {leaders[0].marked}/9</> : "No squares marked yet"}</dd></div>
      </dl>
      {card ? <>
        <h3>Your card · {card.marked}/9</h3>
        <ol className="bingo-grid" aria-label="Your bingo squares">
          {card.squares.map(square => <li key={square.id} data-marked={square.round != null}>
            <span>{square.label}</span>
            <small>{square.round != null ? `✓ Round ${square.round}` : data.final ? "Unmarked" : "Open"}</small>
          </li>)}
        </ol>
      </> : <p>Save a tournament lineup before first tee to get a card for the next event.</p>}
      <p className="ltg-muted">Three in a row wins. Same-round bingos share first. Squares update from confirmed rounds and cuts.</p>
      <details className="notebook-fold">
        <summary>All teams’ square counts</summary>
        <ol className="league-list">{most.map(team => <li key={team.id}>
          <span>{team.name}</span><strong>{team.marked}/9</strong>
        </li>)}</ol>
      </details>
    </div>
  </section>;
}
