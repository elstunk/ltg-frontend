import React from "react";
import { Link, NavLink } from "react-router-dom";

export default function PageHeader({ title, subtitle, details, navigation, navigationLabel, logo, home = false }) {
  return <header className="ltg-banner page-masthead">
    {!home && <Link className="page-home-link" to="/">The Lumber Yard</Link>}
    <h1 className={logo ? "league-logo-title" : undefined}>
      {logo && <img className="team-logo" src={logo} alt="" />}{title}
    </h1>
    {subtitle && <p className="page-subtitle">{subtitle}</p>}
    {details && <p className="page-masthead-detail">{details}</p>}
    {navigation && <nav className="page-nav" aria-label={navigationLabel}>{navigation}</nav>}
  </header>;
}

export function TournamentNav({ id, canBuild = true }) {
  const path = encodeURIComponent(id);
  return <>
    <NavLink to={`/research/${path}`}>Research</NavLink>
    {canBuild && <NavLink to={`/lineup/${path}`}>Lineup</NavLink>}
    <NavLink to={`/leaderboard/${path}`}>Leaderboard</NavLink>
  </>;
}

const calendarDate = new Intl.DateTimeFormat(undefined,{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});

export function formatEventDate(start, end) {
  if (!start) return "";
  const first = new Date(start);
  const last = end ? new Date(end) : first;
  if (!Number.isFinite(first.valueOf())) return String(start);
  return Number.isFinite(last.valueOf()) && last > first ? calendarDate.formatRange(first,last) : calendarDate.format(first);
}
