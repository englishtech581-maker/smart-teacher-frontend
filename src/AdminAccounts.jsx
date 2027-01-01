import React, { useState } from "react";
import { api } from "./api";
import { saveExcel } from "./importLogic.js";

// For people who cannot use the email link (parents with a phone number, or when email is not set up).
export default function AdminAccounts() {
  return (
    <>
      <AutoLogins />
      <Forgotten />
    </>
  );
}

// Logins made by the app: phone number = login, last 6 digits of the number = first password.
function AutoLogins() {
  const [pre, setPre] = useState(null);
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = () => api.accountsPreview().then(setPre).catch((e) => setError(e.message));
  React.useEffect(() => { load(); }, []);
  async function run() {
    setBusy(true); setError("");
    try { setRes(await api.accountsGenerate()); await load(); } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  async function list() {
    try {
      const r = await api.accountsList();
      saveExcel("teacher-parent-logins.xlsx", r.map((x) => ({ Name: x.name, Type: x.role === "teacher" ? "Teacher" : "Parent", "Login (phone number)": x.login, "First password": "last 6 digits of the phone number", "Changed the password?": x.new ? "Not yet" : "Yes" })), "Logins");
    } catch (e) { setError(e.message); }
  }
  return (
    <div className="sta-card">
      <h3 style={{ marginBottom: 6 }}>Teacher and parent logins (automatic)</h3>
      <div className="sta-small" style={{ marginBottom: 10 }}>
        Every teacher (from the Staff list) and every parent (from the students' parent phone) gets a login on their own.
        <b> Login = their phone number. First password = the last 6 digits of that number.</b> They are asked to choose their own password after logging in.
        New students and staff get logins automatically when they are added or uploaded.
      </div>
      {pre && <div className="sta-note">Waiting for a login: <b>{pre.teachers}</b> teachers and <b>{pre.parents}</b> parents.</div>}
      <div className="sta-row" style={{ gap: 8, flexWrap: "wrap" }}>
        <button className="sta-btn" disabled={busy || (pre && !pre.teachers && !pre.parents)} onClick={run}>{busy ? "Creating… (can take a minute)" : "Create the logins now"}</button>
        <button className="sta-btn secondary" onClick={list}>⬇ Download the list in Excel</button>
      </div>
      {res && <div className="sta-note" style={{ color: "var(--sage)" }}>Created {res.teachers} teacher and {res.parents} parent logins.</div>}
      {pre && pre.problems.length > 0 && (
        <details style={{ marginTop: 8 }}>
          <summary className="sta-small">{pre.problems.length} people could not get a login (tap to see why)</summary>
          <table className="sta-table"><tbody>{pre.problems.map((p, i) => <tr key={i}><td>{p.name}</td><td>{p.phone}</td><td>{p.reason}</td></tr>)}</tbody></table>
        </details>
      )}
      {error && <div className="sta-error">{error}</div>}
    </div>
  );
}

function Forgotten() {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState(null);
  const [shown, setShown] = useState(null);
  const [error, setError] = useState("");
  async function search() { setError(""); setShown(null); try { setRows(await api.listUsers(q)); } catch (e) { setError(e.message); } }
  async function reset(u) {
    if (!window.confirm(`Give ${u.name} a new password? Their old password will stop working.`)) return;
    setError("");
    try { const r = await api.resetUserPassword(u.id); setShown({ name: u.name, login: u.email, pw: r.tempPassword }); } catch (e) { setError(e.message); }
  }
  return (
    <div className="sta-card">
      <h3 style={{ marginBottom: 6 }}>Forgotten passwords</h3>
      <div className="sta-small" style={{ marginBottom: 10 }}>Find a teacher or parent and give them a new password. Tell it to them and ask them to keep it safe.</div>
      <div className="sta-row">
        <input className="sta-input" style={{ marginBottom: 0 }} placeholder="Name, email or phone" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && search()} />
        <button className="sta-btn small" style={{ flex: "0 0 auto" }} onClick={search}>Search</button>
      </div>
      {rows && rows.length === 0 && <div className="sta-empty">No account found.</div>}
      {rows && rows.length > 0 && <table className="sta-table" style={{ marginTop: 10 }}><tbody>{rows.map((u) => (
        <tr key={u.id}><td><b>{u.name}</b><div className="sta-small">{u.role} · {u.email}</div></td><td><button className="sta-btn small secondary" onClick={() => reset(u)}>New password</button></td></tr>
      ))}</tbody></table>}
      {shown && (
        <div className="sta-note" style={{ marginTop: 10 }}>
          New password for <b>{shown.name}</b> (login: {shown.login}):
          <div className="sta-schoolid" style={{ fontSize: 18, margin: "6px 0" }}>{shown.pw}</div>
          It is shown only now. They can use it to log in.
        </div>
      )}
      {error && <div className="sta-error">{error}</div>}
    </div>
  );
}
