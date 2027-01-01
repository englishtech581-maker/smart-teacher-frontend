import React, { useState, useEffect } from "react";
import { api } from "./api";
import { downloadCsv } from "./photo.js";

const when = (t) => { try { return new Date(t).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }); } catch { return t; } };

function Backup() {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [photos, setPhotos] = useState(false);
  async function make() {
    setBusy(true); setError(""); setData(null);
    try { setData(await api.backupAll(photos)); } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  function save() {
    const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `school-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click(); URL.revokeObjectURL(a.href);
  }
  function csv(name) {
    const rows = data.tables[name];
    if (!Array.isArray(rows) || rows.length === 0) return;
    const cols = Object.keys(rows[0]);
    downloadCsv(`${name}.csv`, [cols, ...rows.map((r) => cols.map((c) => (r[c] !== null && typeof r[c] === "object" ? JSON.stringify(r[c]) : r[c])))]);
  }
  return (
    <div className="sta-card">
      <h3 style={{ marginBottom: 6 }}>Backup and full export</h3>
      <div className="sta-small" style={{ marginBottom: 10 }}>Your school's data always belongs to you. This makes one file with all students, staff, fees, marks and attendance. Keep a copy on your computer or Google Drive each month.</div>
      <label style={{ fontSize: 14 }}><input type="checkbox" checked={photos} onChange={(e) => setPhotos(e.target.checked)} /> Include student photos (bigger file)</label>
      <div style={{ marginTop: 10 }}><button className="sta-btn" disabled={busy} onClick={make}>{busy ? "Preparing…" : "Prepare my backup"}</button></div>
      {error && <div className="sta-error">{error}</div>}
      {data && (
        <div style={{ marginTop: 12 }}>
          <button className="sta-btn" onClick={save}>Download full backup (one file)</button>
          <div className="sta-small" style={{ margin: "10px 0 4px" }}>Or download one list at a time, to open in Excel:</div>
          <div className="sta-row" style={{ flexWrap: "wrap", gap: 6 }}>
            {Object.entries(data.counts).filter(([, n]) => n > 0).map(([k, n]) => <button key={k} className="sta-btn secondary small" onClick={() => csv(k)}>{k.replace(/_/g, " ")} ({n})</button>)}
          </div>
        </div>
      )}
    </div>
  );
}

function YearEnd() {
  const [top, setTop] = useState("10");
  const [plan, setPlan] = useState(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState(null);
  const [busy, setBusy] = useState(false);
  async function preview() {
    setError(""); setDone(null); setPlan(null);
    try { setPlan((await api.promotionPreview(top)).steps); } catch (e) { setError(e.message); }
  }
  async function run() {
    const n = plan.reduce((a, s) => a + s.students, 0);
    if (!window.confirm(`Promote ${n} students to the next class? Take a backup first. This moves every class up one grade.`)) return;
    setBusy(true); setError("");
    try { setDone(await api.promotionRun(top)); setPlan(null); } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  return (
    <div className="sta-card">
      <h3 style={{ marginBottom: 6 }}>Year-end promotion</h3>
      <div className="sta-small" style={{ marginBottom: 10 }}>One click moves every class up: 5-A becomes 6-A, 6-B becomes 7-B, and so on. Students in the highest class are passed out and kept in the archive. Do this once, after the final results. Download a backup first.</div>
      <div style={{ maxWidth: 260 }}><span className="sta-label">Highest class in your school</span>
        <input className="sta-input" value={top} onChange={(e) => setTop(e.target.value)} placeholder="10" /></div>
      <button className="sta-btn secondary" onClick={preview}>Show me what will happen</button>
      {error && <div className="sta-error">{error}</div>}
      {done && <div className="sta-note" style={{ color: "var(--sage)" }}>Done. {done.moved} students moved up, {done.passed} passed out{done.skipped ? `, ${done.skipped} left as they are (class name not understood)` : ""}.</div>}
      {plan && (
        plan.length === 0 ? <div className="sta-empty">There are no students in any class.</div> : (
          <div style={{ marginTop: 10 }}>
            <table className="sta-table"><thead><tr><th>Class now</th><th>Students</th><th>Next year</th></tr></thead>
              <tbody>{plan.map((s) => <tr key={s.id}><td>{s.from}</td><td>{s.students}</td><td>{s.action === "skip" ? <span className="sta-small">stays (name not understood)</span> : s.to}</td></tr>)}</tbody></table>
            <button className="sta-btn" disabled={busy} onClick={run} style={{ marginTop: 10 }}>{busy ? "Working…" : "Promote everyone now"}</button>
          </div>
        )
      )}
    </div>
  );
}

function Archive() {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [back, setBack] = useState({});
  function load() { api.archiveList(q).then((d) => setRows(d.students)).catch((e) => setError(e.message)); }
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [q]);
  async function restore(s) {
    try { await api.restoreStudent(s.id, back[s.id] || ""); load(); } catch (e) { setError(e.message); }
  }
  return (
    <div className="sta-card">
      <h3 style={{ marginBottom: 6 }}>Archive: students who left or passed out</h3>
      <div className="sta-small" style={{ marginBottom: 8 }}>Their marks, fees and records are kept. They no longer appear in class lists, fees or messages.</div>
      <input className="sta-input" placeholder="Search by name or admission number" value={q} onChange={(e) => setQ(e.target.value)} />
      {error && <div className="sta-error">{error}</div>}
      {rows && rows.length === 0 && <div className="sta-empty">Nobody in the archive.</div>}
      {rows && rows.length > 0 && (
        <table className="sta-table"><tbody>
          {rows.map((s) => (
            <tr key={s.id}>
              <td><b dir="auto">{s.name}</b><div className="sta-small">{s.status === "passed" ? "Passed out" : "Left"} {s.left_on || ""}{s.left_class ? ` · was in ${s.left_class}` : ""}{s.left_note ? ` · ${s.left_note}` : ""}</div></td>
              <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                <input className="sta-mini-input" style={{ width: 70 }} placeholder="Class" value={back[s.id] || ""} onChange={(e) => setBack({ ...back, [s.id]: e.target.value })} />{" "}
                <button className="sta-btn secondary small" onClick={() => restore(s)}>Bring back</button>
              </td>
            </tr>
          ))}
        </tbody></table>
      )}
    </div>
  );
}

function Logins() {
  const [list, setList] = useState(null);
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [msg, setMsg] = useState({ ok: "", error: "" });
  const load = () => api.listAccountants().then(setList).catch(() => setList([]));
  useEffect(() => { load(); }, []);
  async function add() {
    setMsg({ ok: "", error: "" });
    try { await api.addAccountant(f); setMsg({ ok: `Login created for ${f.name}. Tell them their email or phone number and the password you chose.`, error: "" }); setF({ name: "", email: "", password: "" }); load(); }
    catch (e) { setMsg({ ok: "", error: e.message }); }
  }
  async function remove(a) { if (window.confirm(`Remove the login for ${a.name}?`)) { await api.removeAccountant(a.id); load(); } }
  return (
    <div className="sta-card">
      <h3 style={{ marginBottom: 6 }}>Accountant login</h3>
      <div className="sta-small" style={{ marginBottom: 10 }}>An accountant can only receive fees and send fee messages. They cannot see marks, staff salaries, backups or settings. The Principal (you) keeps full access, and teachers log in as teachers.</div>
      <div className="sta-grid2">
        <div><span className="sta-label">Name</span><input className="sta-input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
        <div><span className="sta-label">Email or phone number</span><input className="sta-input" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
        <div><span className="sta-label">Password (you choose, 6+ characters)</span><input className="sta-input" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></div>
      </div>
      <button className="sta-btn" disabled={!f.name || !f.email || f.password.length < 6} onClick={add}>Create accountant login</button>
      {msg.ok && <div className="sta-note" style={{ color: "var(--sage)" }}>{msg.ok}</div>}
      {msg.error && <div className="sta-error">{msg.error}</div>}
      {list && list.length > 0 && (
        <table className="sta-table" style={{ marginTop: 10 }}><tbody>
          {list.map((a) => <tr key={a.id}><td><b>{a.name}</b><div className="sta-small">{a.email}</div></td><td style={{ textAlign: "right" }}><button className="sta-linkbtn" onClick={() => remove(a)}>Remove login</button></td></tr>)}
        </tbody></table>
      )}
    </div>
  );
}

function EditLog() {
  const [role, setRole] = useState("");
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { setRows(null); api.auditLog(role).then((d) => setRows(d.entries)).catch((e) => setError(e.message)); }, [role]);
  return (
    <div className="sta-card">
      <h3 style={{ marginBottom: 6 }}>Edit log: who changed what</h3>
      <div className="sta-small" style={{ marginBottom: 8 }}>Every change by staff is recorded with the name and time. Kept for 6 months.</div>
      <select className="sta-select" value={role} onChange={(e) => setRole(e.target.value)} style={{ maxWidth: 240 }}>
        <option value="">Everyone</option><option value="admin">Principal / admin</option><option value="accountant">Accountant</option><option value="teacher">Teachers</option>
      </select>
      {error && <div className="sta-error">{error}</div>}
      {rows === null && !error && <div className="sta-loading">Loading…</div>}
      {rows && rows.length === 0 && <div className="sta-empty">No changes recorded yet.</div>}
      {rows && rows.length > 0 && (
        <table className="sta-table"><thead><tr><th>When</th><th>Who</th><th>What</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id}><td className="sta-small" style={{ whiteSpace: "nowrap" }}>{when(r.created_at)}</td><td>{r.user_name || "-"}<div className="sta-small">{r.role}</div></td><td>{r.action}</td></tr>)}</tbody></table>
      )}
    </div>
  );
}

export default function AdminSafety() {
  const [mode, setMode] = useState("backup");
  const modes = [["backup", "Backup"], ["year", "Year-end"], ["archive", "Archive"], ["logins", "Logins"], ["log", "Edit log"]];
  return (
    <div>
      <div className="sta-tabs">{modes.map(([k, l]) => <button key={k} className={`sta-tab ${mode === k ? "active" : ""}`} onClick={() => setMode(k)}>{l}</button>)}</div>
      {mode === "backup" && <Backup />}
      {mode === "year" && <YearEnd />}
      {mode === "archive" && <Archive />}
      {mode === "logins" && <Logins />}
      {mode === "log" && <EditLog />}
    </div>
  );
}
