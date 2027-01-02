import React from "react";

export default function CutPlanPreview({ preview, draftChanged }) {
  if (!preview?.rows.length) return null;
  const name = id => preview.names[id] ?? id;
  return <details className="notebook-fold">
    <summary>Show Your Plan B</summary>
    <p>Based on your saved cut protection. Each row assumes just that starter misses the cut.
      Posted tee times, confirmed cuts, and available starts decide the actual swap.</p>
    {draftChanged && <p>Save your changes to update this preview.</p>}
    <ul className="league-list" aria-label="Cut protection backups">
      {preview.rows.map(row => {
        const ready = row.backups.find(backup => !backup.blocked);
        return <li key={row.id} className="cut-plan-row">
          <span><strong>{name(row.id)}</strong> · Tier {row.tier}</span>
          <span>{ready ? <><strong>{name(ready.id)}</strong> is first in line</> : "No eligible backup"}
            {row.backups.filter(backup => backup.id!==ready?.id).map(backup =>
              <small key={backup.id}>{name(backup.id)} · {backup.blocked ?? "Next in line"}</small>)}
          </span>
        </li>;
      })}
    </ul>
  </details>;
}
