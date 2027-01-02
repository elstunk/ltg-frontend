import React from "react";

const number = new Intl.NumberFormat(undefined,{ maximumFractionDigits:2 });

export const formatStat = value => value == null ? "—" : typeof value === "number" ? number.format(value) : value;
export const sum = values => values.reduce((total,value) => total+value,0);
export const average = values => values.length ? sum(values)/values.length : null;
export const maximum = values => values.length ? Math.max(...values) : null;

export default function StatStrip({ label, stats }) {
  return <dl className="league-figures stat-strip" aria-label={label}>
    {stats.map(([name,value,detail]) => <div key={name}>
      <dt>{name}</dt><dd>{formatStat(value)}</dd>{detail && <small>{detail}</small>}
    </div>)}
  </dl>;
}
