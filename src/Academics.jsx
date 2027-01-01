import { useBrand } from "./SchoolBrand.jsx";
import React, { useState, useEffect } from "react";
import { api } from "./api";
import UploadBox from "./UploadBox.jsx";

export const money = (n) => "Rs " + Number(n || 0).toLocaleString("en-PK");
const secName = (s) => `${s.grade}-${s.name}`;

/* ---------- Search for a student (admin) ---------- */
export function StudentPicker({ onPick }) {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState([]);
  useEffect(() => {
    if (q.trim().length < 2) { setRows([]); return; }
    const t = setTimeout(() => api.listPeopleStudents(q).then((r) => setRows(r.students.slice(0, 8))).catch(() => {}), 250);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div className="sta-card sta-noprint">
      <span className="sta-label">Find a student by name, admission number or parent phone</span>
      <input className="sta-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type at least 2 letters" />
      {rows.map((s) => (
        <div key={s.id} className="sta-pickrow" onClick={() => { onPick(s); setQ(""); setRows([]); }}>
          <b>{s.name}</b> <span className="sta-small">{s.grade ? `Class ${s.grade}-${s.section}` : "No class"} · {s.admission_no || "no adm. no."}</span>
        </div>
      ))}
    </div>
  );
}

/* ---------- Enter marks for one exam, section and subject ---------- */
export function MarksEntry({ sections, defaultSubject = "", fixedSection = false }) {
  const [exams, setExams] = useState(null);
  const [examId, setExamId] = useState("");
  const [sectionId, setSectionId] = useState(sections[0] ? sections[0].id : "");
  const [subject, setSubject] = useState(defaultSubject);
  const [total, setTotal] = useState("100");
  const [rows, setRows] = useState(null);
  const [vals, setVals] = useState({});
  const [msg, setMsg] = useState({ ok: "", error: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.listExams().then((e) => { setExams(e); if (e[0]) setExamId(e[0].id); }).catch((e) => setMsg({ ok: "", error: e.message })); }, []);

  async function load() {
    setMsg({ ok: "", error: "" });
    try {
      const r = await api.examSheet(examId, sectionId, subject.trim());
      setRows(r);
      const v = {};
      r.forEach((x) => { v[x.id] = x.marks === null || x.marks === undefined ? "" : String(x.marks); });
      setVals(v);
      const had = r.find((x) => x.total);
      if (had) setTotal(String(had.total));
    } catch (e) { setRows(null); setMsg({ ok: "", error: e.message }); }
  }

  async function save() {
    setBusy(true); setMsg({ ok: "", error: "" });
    try {
      const r = await api.saveMarks(examId, { sectionId, subject: subject.trim(), total: Number(total), marks: rows.map((x) => ({ studentId: x.id, marks: vals[x.id] })) });
      if (r.queued) { setMsg({ ok: "No internet. The marks are saved on this phone and will be sent automatically when you are online.", error: "" }); return; }
      setMsg(r.problems.length ? { ok: "", error: `${r.saved} saved. ${r.problems.length} not saved because the marks are more than ${total} or not a number.` } : { ok: `${r.saved} marks saved.`, error: "" });
    } catch (e) { setMsg({ ok: "", error: e.message }); } finally { setBusy(false); }
  }

  if (exams && exams.length === 0) return <div className="sta-empty">No exam has been created yet. The principal creates exams in the Exams tab first.</div>;
  return (
    <div className="sta-card">
      <div className="sta-grid2">
        <div><span className="sta-label">Exam</span>
          <select className="sta-select" value={examId} onChange={(e) => { setExamId(e.target.value); setRows(null); }}>
            {(exams || []).map((e) => <option key={e.id} value={e.id}>{e.name} {e.year}</option>)}
          </select></div>
        <div><span className="sta-label">Class and section</span>
          <select className="sta-select" value={sectionId} disabled={fixedSection} onChange={(e) => { setSectionId(e.target.value); setRows(null); }}>
            {sections.map((s) => <option key={s.id} value={s.id}>{secName(s)}</option>)}
          </select></div>
        <div><span className="sta-label">Subject</span>
          <input className="sta-input" value={subject} onChange={(e) => { setSubject(e.target.value); setRows(null); }} placeholder="e.g. Mathematics" /></div>
        <div><span className="sta-label">Total marks</span>
          <input className="sta-input" type="number" min="1" value={total} onChange={(e) => setTotal(e.target.value)} /></div>
      </div>
      <button className="sta-btn secondary" disabled={!examId || !sectionId || !subject.trim()} onClick={load}>Open the marks sheet</button>
      {rows && rows.length === 0 && <div className="sta-empty">No students in this section yet.</div>}
      {rows && rows.length > 0 && (
        <>
          <table className="sta-table" style={{ marginTop: 12 }}>
            <thead><tr><th>Student</th><th>Marks out of {total}</th></tr></thead>
            <tbody>{rows.map((s) => (
              <tr key={s.id}><td>{s.name}<div className="sta-small">{s.admission_no || ""}</div></td>
                <td><input className="sta-mini-input" type="number" min="0" max={total} value={vals[s.id] ?? ""} onChange={(e) => setVals({ ...vals, [s.id]: e.target.value })} /></td></tr>
            ))}</tbody>
          </table>
          <button className="sta-btn" style={{ marginTop: 12 }} onClick={save} disabled={busy}>{busy ? "Saving..." : "Save marks"}</button>
          <div className="sta-note">Leave a box empty for an absent student. Saving again changes the marks, it never adds a second copy.</div>
        </>
      )}
      {msg.ok && <div className="sta-note" style={{ color: "var(--sage)" }}>{msg.ok}</div>}
      {msg.error && <div className="sta-error">{msg.error}</div>}
      {examId && <UploadBox type="marks" extra={{ examId }} onDone={() => { if (rows) load(); }} title="Upload marks from Excel (all subjects at once)" />}
    </div>
  );
}

/* ---------- Co-curricular marks for one student ---------- */
const CATS = ["Sports", "Arts", "Debate", "Science fair", "Community service", "Other"];
export function ActivitiesPanel({ studentId, canDelete = true }) {
  const [list, setList] = useState(null);
  const [f, setF] = useState({ category: "Sports", activity: "", marks: "", total: "10", note: "" });
  const [error, setError] = useState("");
  const load = () => api.listActivities(studentId).then(setList).catch((e) => setError(e.message));
  useEffect(() => { setList(null); load(); }, [studentId]);
  async function add() {
    setError("");
    try { await api.addActivity({ ...f, studentId }); setF({ ...f, activity: "", marks: "", note: "" }); load(); } catch (e) { setError(e.message); }
  }
  return (
    <div className="sta-card">
      <h3 style={{ marginBottom: 10 }}>Co-curricular activities</h3>
      {list === null && <div className="sta-loading">Loading…</div>}
      {list && list.length === 0 && <div className="sta-empty">Nothing recorded yet.</div>}
      {list && list.length > 0 && (
        <table className="sta-table"><tbody>{list.map((a) => (
          <tr key={a.id}><td><b>{a.activity}</b><div className="sta-small">{a.category || ""} {a.note ? "· " + a.note : ""}</div></td>
            <td>{a.marks !== null ? `${a.marks}/${a.total ?? "?"}` : "-"}</td>
            <td>{canDelete && <button className="sta-linkbtn" onClick={() => api.deleteActivity(a.id).then(load)}>Remove</button>}</td></tr>
        ))}</tbody></table>
      )}
      <hr className="sta-divider" />
      <div className="sta-grid2">
        <div><span className="sta-label">Type</span><select className="sta-select" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></div>
        <div><span className="sta-label">Activity *</span><input className="sta-input" value={f.activity} onChange={(e) => setF({ ...f, activity: e.target.value })} placeholder="e.g. Inter-school cricket" /></div>
        <div><span className="sta-label">Marks</span><input className="sta-input" type="number" value={f.marks} onChange={(e) => setF({ ...f, marks: e.target.value })} /></div>
        <div><span className="sta-label">Out of</span><input className="sta-input" type="number" value={f.total} onChange={(e) => setF({ ...f, total: e.target.value })} /></div>
      </div>
      <span className="sta-label">Note (optional)</span>
      <input className="sta-input" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
      <button className="sta-btn" disabled={!f.activity.trim()} onClick={add}>Add activity</button>
      {error && <div className="sta-error">{error}</div>}
    </div>
  );
}

/* ---------- The report card itself (also used by parents). A5 portrait, one page ---------- */
const KIND_ORDER = { monthly: 0, quarterly: 1, term: 2 };
const KIND_LABEL = { monthly: "Monthly", quarterly: "Quarterly", term: "Term" };
export function ReportCardView({ card }) {
  const brand = useBrand();
  const ev = card.evaluation;
  const st = card.student;
  const at = card.attendance || { present: 0, late: 0, absent: 0, total: 0 };
  // exams in a sensible order: monthly, quarterly, term, then the rest
  const exams = [...card.exams].sort((a, b) => (KIND_ORDER[a.kind] ?? 3) - (KIND_ORDER[b.kind] ?? 3));
  const subjects = [];
  exams.forEach((e) => e.subjects.forEach((x) => { if (!subjects.includes(x.subject)) subjects.push(x.subject); }));
  const cell = (e, subj) => { const x = e.subjects.find((y) => y.subject === subj); return x ? `${x.marks}/${x.total}` : "-"; };
  return (
    <div className="sta-card sta-printarea sta-a5">
      <div className="rc-head">
        {brand.logo && <img className="rc-logo" src={brand.logo} alt="" />}
        <div className="rc-school" dir="auto">{card.school}</div>
        {(brand.city || brand.phone) && <div className="rc-addr">{[brand.city, brand.phone].filter(Boolean).join(" · ")}</div>}
        <div className="rc-sub"><span>Result card · {card.year}</span></div>
      </div>
      <div className="rc-who">
        <div className="rc-photo">{st.photo ? <img src={st.photo} alt="" /> : <span>Photo</span>}</div>
        <div className="rc-info">
          <div className="rc-name" dir="auto">{st.name}</div>
          <div>{st.grade ? `Class ${st.grade}-${st.section}` : "No class"}{st.rollNo ? ` · Roll no. ${st.rollNo}` : ""}</div>
          <div>Admission no. {st.admissionNo || "-"}</div>
          {st.guardian && <div dir="auto">Guardian: {st.guardian}</div>}
        </div>
      </div>
      {exams.length === 0 && <div className="sta-empty">No marks have been entered for {card.year} yet.</div>}
      {exams.length > 0 && (
        <table className="rc-table">
          <thead>
            <tr><th>Subject</th>{exams.map((e) => <th key={e.id}>{e.name}{e.kind ? <div className="rc-k">{KIND_LABEL[e.kind]}</div> : null}</th>)}</tr>
          </thead>
          <tbody>
            {subjects.map((sub) => <tr key={sub}><td dir="auto">{sub}</td>{exams.map((e) => <td key={e.id}>{cell(e, sub)}</td>)}</tr>)}
            <tr className="rc-total"><td>Total</td>{exams.map((e) => <td key={e.id}>{e.got}/{e.max}</td>)}</tr>
            <tr><td>Percentage</td>{exams.map((e) => <td key={e.id}>{e.pct}%</td>)}</tr>
            <tr><td>Grade</td>{exams.map((e) => <td key={e.id}><b>{e.grade}</b></td>)}</tr>
            <tr><td>Position</td>{exams.map((e) => <td key={e.id}>{e.position ? `${e.position} of ${e.of}` : "-"}</td>)}</tr>
            <tr><td>Result</td>{exams.map((e) => { const f = e.failedIn && e.failedIn.length; return <td key={e.id} className={f ? "rc-fail" : "rc-pass"}>{f ? "Fail" : "Pass"}</td>; })}</tr>
          </tbody>
        </table>
      )}
      <div className="rc-two">
        <div>
          <div className="rc-h">Attendance</div>
          {at.total === 0 ? <div className="rc-sm">No attendance recorded.</div> : (
            <table className="rc-table small"><tbody>
              <tr><td>Present</td><td>{at.present}</td></tr><tr><td>Late</td><td>{at.late}</td></tr>
              <tr><td>Absent</td><td>{at.absent}</td></tr><tr><td>Out of</td><td>{at.total} days</td></tr>
              <tr className="rc-total"><td>Attendance</td><td>{card.attendancePct}%</td></tr>
            </tbody></table>
          )}
        </div>
        <div>
          <div className="rc-h">Annual evaluation</div>
          {ev.overall === null ? <div className="rc-sm">Not enough information yet.</div> : (
            <table className="rc-table small"><tbody>
              {ev.parts.map((p) => <tr key={p.name}><td>{p.name} ({p.weight}%)</td><td>{p.pct}</td></tr>)}
              <tr className="rc-total"><td>Overall</td><td>{ev.overall}% · {ev.grade}</td></tr>
            </tbody></table>
          )}
        </div>
      </div>
      {card.activities.length > 0 && (
        <div className="rc-sm" style={{ marginTop: 6 }}><b>Co-curricular:</b> {card.activities.map((a) => `${a.activity}${a.marks !== null ? ` ${a.marks}/${a.total ?? "?"}` : ""}`).join(" · ")}</div>
      )}
      {ev.overall !== null && ev.remark && <div className="rc-sm" style={{ marginTop: 4 }}><b>Remark:</b> {ev.remark}</div>}
      {card.conduct && <div className="rc-sm"><b>Conduct:</b> {card.conduct.status}{card.conduct.notes ? ` (${card.conduct.notes})` : ""}</div>}
      <div className="rc-sign"><span>Class teacher</span><span>Parent / guardian</span><span>Principal</span></div>
      <button className="sta-btn secondary sta-noprint" style={{ marginTop: 14 }} onClick={() => window.print()}>Print this report card (A5)</button>
    </div>
  );
}
