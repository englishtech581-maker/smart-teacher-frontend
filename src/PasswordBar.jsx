import React, { useState } from "react";
import { api, getToken, setSession } from "./api";

// A slim bar at the top of every logged-in screen. People whose password was made by the app (the last 6
// digits of their phone number) are asked to change it; everyone else can still change it when they like.
export function PasswordBar({ user, onChanged }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ cur: "", n1: "", n2: "" });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const fresh = !!user.must_change_password;

  async function save() {
    setMsg("");
    if (f.n1 !== f.n2) return setMsg("The two new passwords are not the same.");
    setBusy(true);
    try {
      const r = await api.changePassword(f.cur, f.n1);
      setSession(getToken(), r.user);
      onChanged(r.user);
      setOpen(false); setF({ cur: "", n1: "", n2: "" });
    } catch (e) { setMsg(e.message); } finally { setBusy(false); }
  }
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <div className="sta-no-print" style={{ margin: "6px 0" }}>
      {fresh && !open && (
        <div className="sta-note" style={{ background: "#fff3b0", display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <span>Your password is the <b>last 6 digits of your phone number</b>. For safety, please choose your own password.</span>
          <button className="sta-btn small" onClick={() => setOpen(true)}>Change password</button>
        </div>
      )}
      {!fresh && !open && (
        <div style={{ textAlign: "right" }}><button className="sta-linkbtn" onClick={() => setOpen(true)}>🔑 Change password</button></div>
      )}
      {open && (
        <div className="sta-card" style={{ border: "2px solid var(--mustard, #c9a227)" }}>
          <h3 style={{ marginBottom: 8 }}>Change your password</h3>
          <span className="sta-label">Current password{fresh ? " (the last 6 digits of your phone number)" : ""}</span>
          <input className="sta-input" type="password" autoComplete="current-password" value={f.cur} onChange={set("cur")} />
          <span className="sta-label">New password (at least 6 characters)</span>
          <input className="sta-input" type="password" autoComplete="new-password" value={f.n1} onChange={set("n1")} />
          <span className="sta-label">New password again</span>
          <input className="sta-input" type="password" autoComplete="new-password" value={f.n2} onChange={set("n2")} />
          {msg && <div className="sta-error">{msg}</div>}
          <div className="sta-row" style={{ gap: 8 }}>
            <button className="sta-btn" disabled={busy || !f.cur || f.n1.length < 6} onClick={save}>{busy ? "Saving…" : "Save new password"}</button>
            <button className="sta-btn secondary" onClick={() => { setOpen(false); setMsg(""); }}>{fresh ? "Later" : "Cancel"}</button>
          </div>
        </div>
      )}
    </div>
  );
}
