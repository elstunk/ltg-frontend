import React, { useEffect, useState } from "react";
import { API_BASE } from "../lib/tournaments.js";

const date = new Intl.DateTimeFormat(undefined,{month:"short",day:"numeric",timeZone:"UTC"});
const links = [
  ["ESPN Golf","https://www.espn.com/golf/"],
  ["PGA TOUR on X","https://x.com/PGATOUR"],
  ["LPGA on X","https://x.com/LPGA"]
];

export default function GolfNews() {
  const [feed,setFeed] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch(API_BASE + "/api/golf/news",{signal:controller.signal,
      headers:localStorage.getItem("ltg_session") ? {Authorization:"Bearer "+localStorage.getItem("ltg_session")} : {}})
      .then(res => res.ok ? res.json() : null)
      .then(result => { if (Array.isArray(result?.articles) && !controller.signal.aborted) setFeed(result); })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  return <section className="league-panel" id="golf-news">
    <h2>Golf news</h2>
    <div className="league-panel-body">
      {feed?.articles.length > 0 && <ul className="league-list golf-headlines">
        {feed.articles.map(article => <li key={article.url}>
          <a href={article.url} target="_blank" rel="noreferrer">{article.headline}</a>
          <small>ESPN · <time dateTime={article.published}>{date.format(new Date(article.published))}</time></small>
        </li>)}
      </ul>}
      {feed?.stale && feed.articles.length > 0 && <small className="ltg-muted">Last available headlines</small>}
      <section className="golf-news-satire" aria-label="Satire from The Onion">
        <h3>The Onion <small>Satire</small></h3>
        {!!feed?.onion?.articles?.length && <ul className="league-list golf-headlines">
          {feed.onion.articles.map(article => <li key={article.url}>
            <a href={article.url} target="_blank" rel="noreferrer">{article.headline}</a>
            <small><time dateTime={article.published}>{date.format(new Date(article.published))}</time></small>
          </li>)}
        </ul>}
        {feed?.onion?.stale && !!feed.onion.articles.length && <small className="ltg-muted">Last available headlines</small>}
        <a href="https://theonion.com/" target="_blank" rel="noreferrer">Read The Onion</a>
      </section>
      <nav className="golf-news-links" aria-label="Golf news sources">{links.map(([label,url]) =>
        <a key={url} href={url} target="_blank" rel="noreferrer">{label}</a>)}</nav>
    </div>
  </section>;
}
