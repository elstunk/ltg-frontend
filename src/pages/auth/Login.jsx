import React, { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { API_BASE } from "../../lib/tournaments.js";
import PageHeader from "../PageHeader.jsx";
import { destinationLabel, signInDestination } from "../../lib/sign-in.js";

export default function Login() {
  const [params] = useSearchParams();
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState(null);
  const [cooldowns, setCooldowns] = useState({});
  const [now, setNow] = useState(Date.now);
  const [activeSession, setActiveSession] = useState(false);
  const [useAnotherEmail,setUseAnotherEmail] = useState(false);
  const receiptHeading = useRef(null);
  const next = signInDestination(params);
  const label = destinationLabel(next);
  const address = receipt ?? email.trim().toLowerCase();
  const remaining = Math.max(0, Math.ceil(((cooldowns[address] ?? 0) - now) / 1000));
  const showForm = !activeSession || useAnotherEmail || Boolean(email) || Boolean(receipt);

  useEffect(() => {
    const token = localStorage.getItem("ltg_session");
    if (!token) return;
    const controller = new AbortController();
    fetch(`${API_BASE}/api/me`, { headers:{Authorization:`Bearer ${token}`}, signal:controller.signal })
      .then(response => { if (!controller.signal.aborted) setActiveSession(response.ok); })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!remaining) return;
    const timer = setTimeout(() => setNow(Date.now()), 1000);
    return () => clearTimeout(timer);
  }, [address, remaining, now]);

  useEffect(() => {
    if (receipt) receiptHeading.current?.focus();
  }, [receipt]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (sending || (cooldowns[address] ?? 0) > Date.now()) return;
    setError("");
    setSending(true);
    try {
      const response = await fetch(`${API_BASE}/api/auth/request-link`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email:address, event:params.get("event") ?? undefined, next }),
      });
      if (response.status === 429) {
        setError("Too many requests. Wait a minute before trying again.");
        return;
      }
      if (!response.ok) throw new Error("Sign-in link unavailable");
      const sentAt = Date.now();
      setNow(sentAt);
      setCooldowns(previous => ({...previous, [address]:sentAt + 60000}));
      setReceipt(address);
    } catch {
      setError("We couldn’t send a sign-in link. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return <main className="ltg-page login-page">
    <PageHeader title="Sign in" />
    <div className="login">
      {activeSession && <div className="login-resume">
        <p>You’re already signed in.</p>
        <div className="event-actions">
          <Link className="league-compare-action" to={next}>Continue to {label}</Link>
          {!showForm && <button type="button" className="login-edit-email" onClick={() => setUseAnotherEmail(true)}>
            Use a different email
          </button>}
        </div>
      </div>}
      {showForm && (receipt ? <>
        <h2 ref={receiptHeading} tabIndex={-1}>Check your email</h2>
        <p role="status">If <strong>{receipt}</strong> can access the league, we sent a sign-in link. Check your inbox and spam folder.</p>
        <p>Open the link to continue to {label}.</p>
        <form className="login-receipt-actions" onSubmit={handleSubmit}>
          <button type="submit" disabled={sending || remaining > 0}>
            {sending ? "Sending…" : remaining ? `Resend in ${remaining}s` : "Resend sign-in link"}
          </button>
          <button type="button" className="login-edit-email" disabled={sending} onClick={() => {
            setReceipt(null);
            setError("");
            setNow(Date.now());
          }}>Change email</button>
        </form>
      </> : <>
        <p>Use your league email for a one-time link to {label}.</p>
        <form onSubmit={handleSubmit}>
          <label>Email
            <input type="email" autoComplete="email" value={email} disabled={sending}
              autoFocus={useAnotherEmail || Object.keys(cooldowns).length > 0}
              onChange={event => { setEmail(event.target.value); setNow(Date.now()); }} required />
          </label>
          <button type="submit" disabled={sending || remaining > 0}>
            {sending ? "Sending…" : remaining ? `Send another link in ${remaining}s` : "Send sign-in link"}
          </button>
        </form>
      </>)}
      {error && <p className="page-alert" role="alert">{error}</p>}
    </div>
  </main>;
}
