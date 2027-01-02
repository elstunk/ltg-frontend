import React, { useState } from "react";

export default function StartPlan({ golfer, options, save }) {
  const [pending,setPending] = useState(false);
  const [message,setMessage] = useState(null);
  if (!options?.length && !golfer.plan) return null;
  const planned = golfer.plan;
  const choices = planned && !options?.some(event => event.id===planned.id) ?
    [planned,...(options ?? [])] : options;
  async function update(value) {
    setPending(true);
    setMessage(null);
    try {
      await save(golfer.id,value ? Number(value) : null);
      setMessage({text:value ? "Start plan saved." : "Start plan cleared."});
    } catch (error) {
      setMessage({error:true,text:error.message});
    } finally {
      setPending(false);
    }
  }
  return <div className="start-lookahead">
    <label>Pencil in a start<select value={planned?.id ?? ""} disabled={pending} onChange={event => update(event.target.value)}>
      <option value="">No event planned</option>
      {choices.map(event => <option key={event.id} value={event.id}>{event.name}</option>)}
    </select></label>
    <small>Private reminder · One planned event per golfer per segment.</small>
    {message && <p role={message.error ? "alert" : "status"}>{message.text}</p>}
  </div>;
}
