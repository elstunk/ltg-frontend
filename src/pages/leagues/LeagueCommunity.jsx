import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";

const date = new Intl.DateTimeFormat(undefined,{dateStyle:"medium",timeStyle:"short"});
const logoType = /^image\/(png|jpeg|webp)$/;
export const logoSource = logo => "data:image/png;base64," + logo;

export function TeamBadge({ name, logo }) {
  const [failed,setFailed] = useState(null);
  const words = name?.normalize().match(/[\p{L}\p{N}]+/gu) ?? [];
  const initials = words.length > 1 ? words.slice(0,2).map(word => Array.from(word)[0]).join("") :
    Array.from(words[0] ?? "").slice(0,2).join("");
  return <span className="team-badge" aria-hidden="true">
    {logo && logo !== failed ? <img src={logoSource(logo)} alt="" onError={() => setFailed(logo)} /> :
      Array.from(initials.toLocaleUpperCase()).slice(0,2).join("") || "—"}
  </span>;
}

export function LeagueMessages({ result, loadOlder, publish, teamPath, heading = "Message board", id, notice }) {
  const [body,setBody] = useState("");
  const [earlier,setEarlier] = useState(null);
  const [busy,setBusy] = useState(false);
  const [feedback,setFeedback] = useState("");
  const draft = useRef(null);
  const live = result.data;
  const before = earlier ? earlier.before : live?.before;
  const posts = [...(live?.posts ?? []),...(earlier?.posts ?? [])];
  function refresh() {
    setEarlier(null);
    result.refresh();
  }
  async function post(event) {
    event.preventDefault();
    if (!body.trim() || busy) return;
    const text = body.trim();
    if (!draft.current || draft.current.body !== text)
      draft.current = {body:text,key:crypto.randomUUID()};
    setBusy(true);
    setFeedback("");
    try {
      await publish(draft.current);
      setBody("");
      draft.current = null;
      refresh();
    } catch (error) {
      setFeedback(error.message);
    } finally {
      setBusy(false);
    }
  }
  async function more() {
    if (busy || !before) return;
    setBusy(true);
    setFeedback("");
    try {
      const page = await loadOlder(before);
      setEarlier({posts:[...(earlier?.posts ?? []),...page.posts],before:page.before});
    } catch (error) {
      setFeedback(error.message);
    } finally {
      setBusy(false);
    }
  }
  return <section className="league-panel" id={id ?? (heading === "Message board" ? "message-board" : undefined)}>
    <h2>{heading}</h2>
    <div className="league-panel-body">
      {notice && <p className="round-thread-note">{notice}</p>}
      <form className="league-form community-form" onSubmit={post}>
        <label>Message to the league<textarea value={body} maxLength={1000} rows={3} disabled={busy}
          onChange={event => setBody(event.target.value)} /></label>
        <button type="submit" className="league-primary" disabled={busy || !live || !body.trim()}>Post message</button>
      </form>
      {feedback && <p role="alert">{feedback}</p>}
      {result.error && <p role="alert">{result.error.message}</p>}
      {!live && !result.error && <p>Loading messages…</p>}
      {live && !posts.length && <p>The clubhouse is quiet. Call your shot for the next tournament.</p>}
      {posts.length > 0 && <ul className="league-messages">
        {posts.map(post => <li key={post.id}>
          <div><Link to={teamPath(post.teamId)}>{post.teamName}</Link>
            <time dateTime={post.createdAt}>{date.format(new Date(post.createdAt))}</time></div>
          <p>{post.body}</p>
        </li>)}
      </ul>}
      <div className="ltg-actions">
        <button type="button" disabled={busy} onClick={refresh}>Refresh messages</button>
        {before && <button type="button" disabled={busy} onClick={more}>Older messages</button>}
      </div>
    </div>
  </section>;
}

async function prepareLogo(file) {
  if (!logoType.test(file.type) || file.size > 4*1024*1024)
    throw new Error("Choose a PNG, JPEG or WebP up to 4 MB.");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 96;
    const scale = 96/Math.max(image.naturalWidth,image.naturalHeight);
    const width = image.naturalWidth*scale, height = image.naturalHeight*scale;
    canvas.getContext("2d").drawImage(image,(96-width)/2,(96-height)/2,width,height);
    const logo = canvas.toDataURL("image/png").split(",")[1];
    if (!logo || logo.length > 53336) throw new Error("Choose a simpler image for your logo.");
    return logo;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function TeamLogoEditor({ save }) {
  const [logo,setLogo] = useState(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [saved,setSaved] = useState(false);
  async function choose(event) {
    const file = event.currentTarget.files[0];
    if (!file) return;
    event.currentTarget.value = "";
    setLogo(null);
    setSaved(false);
    setError("");
    setBusy(true);
    try {
      setLogo(await prepareLogo(file));
    } catch (error) {
      setError(error.name === "EncodingError" ? "This image could not be opened." : error.message);
    } finally {
      setBusy(false);
    }
  }
  async function submit(event) {
    event.preventDefault();
    if (!logo || busy) return;
    setBusy(true);
    setError("");
    try {
      await save(logo);
      setLogo(null);
      setSaved(true);
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }
  return <form className="league-form community-form" onSubmit={submit}>
    <label>Team logo<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={choose} /></label>
    {logo && <img src={logoSource(logo)} className="team-logo" alt="Logo preview" />}
    <button type="submit" disabled={!logo || busy}>Save team logo</button>
    {saved && <p role="status">Team logo saved.</p>}
    {error && <p role="alert">{error}</p>}
  </form>;
}
