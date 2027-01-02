import React, { useState, useEffect, Suspense, lazy } from "react";
import { api } from "./api";
import { shrinkPhoto } from "./photo.js";
// The spreadsheet reader is large, so it is only downloaded when the upload screen is opened.
const ImportPanel = lazy(() => import("./ImportPanel.jsx"));
const exportExcel = async (...a) => (await import("./importLogic.js")).saveExcel(...a);

const MODES = [["list", "All students"], ["add", "Add one student"], ["upload", "Upload a file"]];
const EMPTY = { name: "", admissionNo: "", rollNo: "", dob: "", className: "", gender: "", guardianName: "", parentPhone: "", parentEmail: "" };
const explain = (err) => (err.message === "Not found" ? "The server has not been updated yet. Finish piece 1 first." : err.message);

export default function AdminStudents() {
  const [mode, setMode] = useState("list");
  const [q, setQ] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [data, setData] = useState(null); // { students, total }
  const [sections, setSections] = useState([]);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0); // add 1 to reload the list
  const [form, setForm] = useState(EMPTY);
  const [msg, setMsg] = useState({ ok: "", error: "" });
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null); // the student being edited
  const [picked, setPicked] = useState(new Set()); // ticked students

  useEffect(() => { api.getSections().then(setSections).catch(() => {}); }, [version]);

  // search as you type, after a short pause
  useEffect(() => {
    const t = setTimeout(() => {
      api.listPeopleStudents(q, sectionId, 3000).then((d) => { setData(d); setPicked(new Set()); setError(""); }).catch((err) => setError(explain(err)));
    }, q ? 300 : 0);
    return () => clearTimeout(t);
  }, [q, sectionId, version]);

  async function add() {
    setSaving(true);
    setMsg({ ok: "", error: "" });
    try {
      await api.addPersonStudent(form);
      setMsg({ ok: `${form.name} was added.`, error: "" });
      setForm(EMPTY);
      setVersion((v) => v + 1);
    } catch (err) {
      setMsg({ ok: "", error: explain(err) });
    } finally {
      setSaving(false);
    }
  }

  async function remove(s) {
    if (!window.confirm(`Remove ${s.name} from the school? Their marks and attendance are removed too.`)) return;
    try {
      await api.deletePersonStudent(s.id);
      setData((d) => ({ students: d.students.filter((x) => x.id !== s.id), total: d.total - 1 }));
    } catch (err) {
      setError(explain(err));
    }
  }

  const toggle = (id) => setPicked((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const allTicked = !!data && data.students.length > 0 && picked.size === data.students.length;
  async function removePicked() {
    const n = picked.size;
    if (!n || !window.confirm(`Remove ${n} student${n === 1 ? "" : "s"} from the school for good? Their marks, attendance and fees are removed too. This cannot be undone.`)) return;
    try {
      await api.deleteManyStudents([...picked]);
      setVersion((v) => v + 1);
    } catch (err) { setError(explain(err)); }
  }
  const excel = () => exportExcel(`students-${new Date().toISOString().slice(0, 10)}.xlsx`, data.students.map((s) => ({
    Name: s.name, "Admission no.": s.admission_no || "", "Roll no.": s.roll_no || "", Class: s.grade ? `${s.grade}-${s.section}` : "", Gender: s.gender || "",
    "Guardian name": s.guardian_name || "", "Parent phone": s.parent_phone || "", "Parent email": s.parent_email || "", "Date of birth": s.dob || "",
  })), "Students");
  const label = (s) => (s.grade ? `${s.grade}-${s.section}` : "Not in a class");

  return (
    <div>
      <div className="sta-tabs">
        {MODES.map(([k, l]) => <button key={k} className={`sta-tab ${mode === k ? "active" : ""}`} onClick={() => setMode(k)}>{l}</button>)}
      </div>

      {mode === "list" && editing && (
        <EditStudent s={editing} sections={sections} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setVersion((v) => v + 1); }} />
      )}
      {mode === "list" && (
        <div className="sta-card">
          <div className="sta-grid2">
            <div>
              <span className="sta-label">Search by name, admission number or phone</span>
              <input className="sta-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type to search" />
            </div>
            <div>
              <span className="sta-label">Class</span>
              <select className="sta-select" value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
                <option value="">All classes</option>
                {sections.map((s) => <option key={s.id} value={s.id}>{s.grade}-{s.name}</option>)}
              </select>
            </div>
          </div>
          {error && <div className="sta-error">{error}</div>}
          {data === null && !error && <div className="sta-loading">Loading…</div>}
          {data && data.students.length === 0 && (
            <div className="sta-empty">
              {q || sectionId ? "No students match." : "No students yet."}
              {!q && !sectionId && <div style={{ marginTop: 10 }}><button className="sta-btn small" onClick={() => setMode("upload")}>Upload your student list</button></div>}
            </div>
          )}
          {data && data.students.length > 0 && (
            <>
              <div className="sta-small" style={{ marginBottom: 8 }}>
                {data.total > data.students.length ? `Showing ${data.students.length} of ${data.total} students. Search to narrow the list.` : `${data.total} student${data.total === 1 ? "" : "s"}`}
              </div>
              <div className="sta-row" style={{ gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
                <button className="sta-btn secondary small" onClick={excel}>⬇ Download this list in Excel</button>
                {picked.size > 0 && <button className="sta-btn small" style={{ background: "#a33" }} onClick={removePicked}>🗑 Delete selected ({picked.size})</button>}
                {picked.size > 0 && <button className="sta-linkbtn" onClick={() => setPicked(new Set())}>Clear ticks</button>}
              </div>
              <div className="sta-scroll">
                <table className="sta-table">
                  <thead><tr><th><input type="checkbox" checked={allTicked} title="Tick all shown" onChange={() => setPicked(allTicked ? new Set() : new Set(data.students.map((x) => x.id)))} /></th><th>Name</th><th>Roll</th><th>Admission no.</th><th>Class</th><th>Guardian</th><th>Parent phone</th><th></th></tr></thead>
                  <tbody>
                    {data.students.map((s) => (
                      <tr key={s.id} style={picked.has(s.id) ? { background: "#fdf1d6" } : null}>
                        <td><input type="checkbox" checked={picked.has(s.id)} onChange={() => toggle(s.id)} /></td>
                        <td><b dir="auto">{s.name}</b>{s.has_photo ? " 📷" : ""}{s.concession_pct > 0 ? <span className="sta-small"> · {s.concession_pct}% off</span> : null}</td>
                        <td>{s.roll_no || ""}</td>
                        <td>{s.admission_no || ""}</td>
                        <td>{label(s)}</td>
                        <td>{s.guardian_name || ""}</td>
                        <td>{s.parent_phone || ""}</td>
                        <td style={{ whiteSpace: "nowrap" }}><button className="sta-linkbtn" onClick={() => setEditing(s)}>Edit / photo</button> <button className="sta-linkbtn" onClick={() => remove(s)}>Remove</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {mode === "add" && (
        <div className="sta-card">
          <h3 style={{ marginBottom: 12 }}>Add one student</h3>
          <div className="sta-grid2">
            <div><span className="sta-label">Student name *</span><input className="sta-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div><span className="sta-label">Admission number</span><input className="sta-input" value={form.admissionNo} onChange={(e) => setForm({ ...form, admissionNo: e.target.value })} /></div>
            <div><span className="sta-label">Roll number</span><input className="sta-input" value={form.rollNo} onChange={(e) => setForm({ ...form, rollNo: e.target.value })} /></div>
            <div><span className="sta-label">Date of birth</span><input className="sta-input" type="date" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} /></div>
            <div>
              <span className="sta-label">Class and section</span>
              <input className="sta-input" list="class-options" placeholder="e.g. 7-A" value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })} />
              <datalist id="class-options">{sections.map((s) => <option key={s.id} value={`${s.grade}-${s.name}`} />)}</datalist>
            </div>
            <div>
              <span className="sta-label">Gender</span>
              <select className="sta-select" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                <option value="">Not given (school default)</option><option>Male</option><option>Female</option>
              </select>
            </div>
            <div><span className="sta-label">Guardian name</span><input className="sta-input" value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} /></div>
            <div><span className="sta-label">Parent phone</span><input className="sta-input" placeholder="03001234567" value={form.parentPhone} onChange={(e) => setForm({ ...form, parentPhone: e.target.value })} /></div>
            <div><span className="sta-label">Parent email (if any)</span><input className="sta-input" value={form.parentEmail} onChange={(e) => setForm({ ...form, parentEmail: e.target.value })} /></div>
          </div>
          <button className="sta-btn" onClick={add} disabled={saving || !form.name.trim()}>{saving ? "Adding..." : "Add student"}</button>
          {msg.ok && <div className="sta-note" style={{ color: "var(--sage)" }}>{msg.ok}</div>}
          {msg.error && <div className="sta-error">{msg.error}</div>}
        </div>
      )}

      {mode === "upload" && (
        <Suspense fallback={<div className="sta-loading">Loading…</div>}>
          <ImportPanel type="students" onDone={() => setVersion((v) => v + 1)} onShowList={() => setMode("list")} />
        </Suspense>
      )}
    </div>
  );
}

// Change a student's details and add, replace or remove the photo.
function EditStudent({ s, sections, onClose, onSaved }) {
  const [f, setF] = useState({ name: s.name || "", rollNo: s.roll_no || "", admissionNo: s.admission_no || "", dob: s.dob || "", guardianName: s.guardian_name || "", parentPhone: s.parent_phone || "", className: s.grade ? `${s.grade}-${s.section}` : "", concessionPct: String(s.concession_pct || 0), concessionNote: s.concession_note || "" });
  const [photo, setPhoto] = useState(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [hasPhoto, setHasPhoto] = useState(!!s.has_photo);
  useEffect(() => { if (s.has_photo) api.studentPhoto(s.id).then((m) => setPhoto(m[s.id] || null)).catch(() => {}); }, [s]);

  async function choose(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true); setMsg("");
    try {
      const data = await shrinkPhoto(file);
      await api.putStudentPhoto(s.id, data);
      setPhoto(data); setHasPhoto(true); setMsg("Photo saved.");
    } catch (err) { setMsg(err.message); } finally { setBusy(false); }
  }
  async function dropPhoto() {
    setBusy(true);
    try { await api.removeStudentPhoto(s.id); setPhoto(null); setHasPhoto(false); setMsg("Photo removed."); } catch (err) { setMsg(err.message); } finally { setBusy(false); }
  }
  async function leave() {
    if (!window.confirm(`Move ${s.name} to the archive? Their records are kept, and you can bring them back later.`)) return;
    setBusy(true); setMsg("");
    try { await api.archiveStudents([s.id], "left", ""); onSaved(); } catch (err) { setMsg(err.message); setBusy(false); }
  }
  async function save() {
    setBusy(true); setMsg("");
    try {
      // send the class only if it was changed, and pick the existing section when the label matches one
      const body = { ...f };
      const was = s.grade ? `${s.grade}-${s.section}` : "";
      if (String(f.className || "").trim().toLowerCase() === was.toLowerCase()) delete body.className;
      else {
        const hit = sections.find((x) => `${x.grade}-${x.name}`.toLowerCase() === String(f.className || "").trim().toLowerCase());
        if (hit) { body.sectionId = hit.id; delete body.className; }
      }
      await api.editStudent(s.id, body); onSaved();
    } catch (err) { setMsg(err.message); setBusy(false); }
  }
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="sta-card" style={{ border: "2px solid var(--mustard)" }}>
      <h3 style={{ marginBottom: 10 }}>Edit {s.name}</h3>
      <div style={{ display: "flex", gap: 14, alignItems: "center", marginBottom: 12, flexWrap: "wrap" }}>
        <div style={{ width: 84, height: 112, border: "1px solid var(--rule)", borderRadius: 6, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, color: "var(--ink-faint)" }}>
          {photo ? <img src={photo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : "No photo"}
        </div>
        <div>
          <label className="sta-btn secondary small" style={{ cursor: "pointer", display: "inline-block" }}>
            {hasPhoto ? "Change photo" : "Add photo"}
            <input type="file" accept="image/*" style={{ display: "none" }} onChange={choose} />
          </label>{" "}
          {hasPhoto && <button className="sta-btn secondary small" disabled={busy} onClick={dropPhoto}>Remove photo</button>}
          <div className="sta-small" style={{ marginTop: 6 }}>On a phone this opens the camera or gallery. The picture is made small automatically.</div>
        </div>
      </div>
      <div className="sta-grid2">
        <div><span className="sta-label">Name</span><input className="sta-input" value={f.name} onChange={set("name")} /></div>
        <div><span className="sta-label">Class and section</span><input className="sta-input" list="class-options-e" value={f.className} onChange={set("className")} />
          <datalist id="class-options-e">{sections.map((x) => <option key={x.id} value={`${x.grade}-${x.name}`} />)}</datalist></div>
        <div><span className="sta-label">Roll number</span><input className="sta-input" value={f.rollNo} onChange={set("rollNo")} /></div>
        <div><span className="sta-label">Admission number</span><input className="sta-input" value={f.admissionNo} onChange={set("admissionNo")} /></div>
        <div><span className="sta-label">Date of birth</span><input className="sta-input" type="date" value={f.dob} onChange={set("dob")} /></div>
        <div><span className="sta-label">Guardian name</span><input className="sta-input" value={f.guardianName} onChange={set("guardianName")} /></div>
        <div><span className="sta-label">Parent phone</span><input className="sta-input" value={f.parentPhone} onChange={set("parentPhone")} /></div>
        <div><span className="sta-label">Fee concession (% off every fee)</span><input className="sta-input" type="number" min="0" max="100" value={f.concessionPct} onChange={set("concessionPct")} /></div>
        <div><span className="sta-label">Reason (optional)</span><input className="sta-input" value={f.concessionNote} onChange={set("concessionNote")} placeholder="Sibling, orphan, staff child..." /></div>
      </div>
      <div className="sta-note">A concession applies to fees created from now on. Fees already created stay as they are. 100% means the student pays no fee.</div>
      <div className="sta-row" style={{ gap: 8 }}>
        <button className="sta-btn" disabled={busy || !f.name.trim()} onClick={save}>Save changes</button>
        <button className="sta-btn secondary" onClick={onClose}>Close</button>
        <button className="sta-btn secondary" disabled={busy} onClick={leave}>Student has left school</button>
      </div>
      {msg && <div className="sta-note">{msg}</div>}
    </div>
  );
}
