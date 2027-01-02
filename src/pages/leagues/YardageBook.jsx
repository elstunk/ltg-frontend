import React, { useState } from "react";

const deadline = new Intl.DateTimeFormat(undefined,{dateStyle:"medium",timeStyle:"short"});

function Entry({ data, save }) {
  const [note,setNote] = useState(data.mine);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState(null);
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const { mine } = await save(note);
      setNote(mine);
      setMessage({text:mine.body ? "Note saved." : "Note cleared."});
    } catch (error) {
      setMessage({text:error.message,error:true});
    } finally {
      setBusy(false);
    }
  }
  if (!data.editable) return <div className="yardage-entry">
    <h4>Your note {data.mine.body && <small>{data.mine.share ? data.scored ? "Shared" : "Shares after scoring" : "Private"}</small>}</h4>
    <p className="yardage-text">{data.mine.body || "No note saved for this round."}</p>
  </div>;
  return <form className="league-form yardage-entry" onSubmit={submit}>
    <label>Your pre-round note<textarea rows={3} maxLength={500} value={note.body}
      onChange={e => setNote({...note,body:e.target.value})} disabled={busy} /></label>
    <label className="league-check"><input type="checkbox" checked={note.share}
      onChange={e => setNote({...note,share:e.target.checked})} disabled={busy} /> Share after round scores post</label>
    {data.closesAt && <small>Edits close at first tee · {deadline.format(new Date(data.closesAt))}</small>}
    <div><button type="submit" disabled={busy || (!note.body.trim() && !note.version)}>Save note</button></div>
    {message && <p role={message.error ? "alert" : "status"}>{message.text}</p>}
  </form>;
}

export default function YardageBook({ result, save }) {
  if (result.error) return <p role="alert">{result.error.message} <button type="button" onClick={result.refresh}>Try again</button></p>;
  if (!result.data) return <p role="status">Loading the Yardage Book…</p>;
  const { data } = result;
  return <>
    <Entry data={data} save={save} />
    {data.scored && <div>
      <h4>Shared notes</h4>
      {data.shared.length ? <ul className="league-list yardage-notes">
        {data.shared.map(note => <li key={note.teamId}><strong>{note.name}</strong><p className="yardage-text">{note.body}</p></li>)}
      </ul> : <p>No notes shared for this round.</p>}
    </div>}
  </>;
}
