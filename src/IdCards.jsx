import React, { useState, useEffect } from "react";
import { api } from "./api";
import { downloadCsv } from "./photo.js";

const FIELD_LIST = [
  ["photo", "Photo"], ["cls", "Class"], ["roll", "Roll no."], ["adm", "Admission no."],
  ["guardian", "Guardian"], ["phone", "Parent phone"], ["dob", "Date of birth"],
];
const dmy = (d) => (d ? String(d).split("-").reverse().join("-") : "");

function ClassPicker({ sections, value, onChange, all = true }) {
  return (
    <select className="sta-select" value={value} onChange={(e) => onChange(e.target.value)}>
      {all && <option value="">All classes</option>}
      {sections.map((s) => <option key={s.id} value={s.id}>{s.grade}-{s.name}</option>)}
    </select>
  );
}

// Loads the students of a class (or the whole school) with their photos.
function useStudents(sectionId, wantPhotos) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    setData(null); setError("");
    Promise.all([api.listPeopleStudents("", sectionId, 500), wantPhotos ? api.studentPhotos(sectionId) : Promise.resolve({})])
      .then(([d, ph]) => { if (live) setData({ students: d.students, total: d.total, photos: ph || {} }); })
      .catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [sectionId, wantPhotos]);
  return [data, error];
}

/* ---------------- ID cards ---------------- */
function IdCards({ sections, school }) {
  const [sectionId, setSectionId] = useState(sections[0] ? sections[0].id : "");
  const [fields, setFields] = useState({ photo: true, cls: true, roll: true, adm: true, guardian: false, phone: false, dob: false });
  const [saver, setSaver] = useState(true); // toner-friendly: outline only, no solid colour
  const [session, setSession] = useState(`${new Date().getFullYear()}-${String(new Date().getFullYear() + 1).slice(2)}`);
  const [foot, setFoot] = useState(school && school.phone ? `If found, please call ${school.phone}` : "If found, please return to the school office");
  const [data, error] = useStudents(sectionId, fields.photo);
  const on = (k) => fields[k];
  return (
    <div>
      <div className="sta-card sta-noprint">
        <h3 style={{ marginBottom: 8 }}>Student ID cards</h3>
        <div className="sta-grid2">
          <div><span className="sta-label">Class</span><ClassPicker sections={sections} value={sectionId} onChange={setSectionId} /></div>
          <div><span className="sta-label">Session</span><input className="sta-input" value={session} onChange={(e) => setSession(e.target.value)} /></div>
          <div style={{ gridColumn: "1 / -1" }}><span className="sta-label">Line at the bottom of the card</span><input className="sta-input" value={foot} onChange={(e) => setFoot(e.target.value)} /></div>
        </div>
        <span className="sta-label">Show on the card</span>
        <div className="sta-row" style={{ flexWrap: "wrap", gap: 12, marginBottom: 10 }}>
          {FIELD_LIST.map(([k, l]) => <label key={k} style={{ fontSize: 14 }}><input type="checkbox" checked={fields[k]} onChange={(e) => setFields({ ...fields, [k]: e.target.checked })} /> {l}</label>)}
        </div>
        <label style={{ fontSize: 14 }}><input type="checkbox" checked={saver} onChange={(e) => setSaver(e.target.checked)} /> Save toner (outline only, no solid colour)</label>
        {error && <div className="sta-error">{error}</div>}
        {data === null && !error && <div className="sta-loading">Loading…</div>}
        {data && data.students.length === 0 && <div className="sta-empty">No students in this class.</div>}
        {data && data.students.length > 0 && (
          <div style={{ marginTop: 10 }}>
            <button className="sta-btn" onClick={() => window.print()}>Print {data.students.length} cards (10 per A4 sheet)</button>
            <div className="sta-note">Print on thick paper or card, then cut along the borders. Choose "A4", scale 100%, and turn off headers and footers.</div>
            {on("photo") && data.students.some((s) => !s.has_photo) && <div className="sta-note">{data.students.filter((s) => !s.has_photo).length} students have no photo yet (People → Students → Photo).</div>}
          </div>
        )}
      </div>
      {data && data.students.length > 0 && (
        <div className="sta-printarea sta-sheetprint">
          <div className="idsheet">
            {data.students.map((s) => (
              <div key={s.id} className={`idcard ${saver ? "" : "solid"}`}>
                <div className="ic-top">{school && school.logo ? <img className="ic-logo" src={school.logo} alt="" /> : null}<div>{school ? school.name : ""}<div style={{ fontWeight: 400, fontSize: "7pt" }}>Student ID card · {session}</div></div></div>
                <div className="ic-body">
                  {on("photo") && <div className="ic-photo">{data.photos[s.id] ? <img src={data.photos[s.id]} alt="" /> : "Photo"}</div>}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="ic-name" dir="auto">{s.name}</div>
                    {on("cls") && <div>Class: {s.grade ? `${s.grade}-${s.section}` : "-"}</div>}
                    {on("roll") && <div>Roll no.: {s.roll_no || "-"}</div>}
                    {on("adm") && <div>Adm. no.: {s.admission_no || "-"}</div>}
                    {on("dob") && <div>Born: {dmy(s.dob) || "-"}</div>}
                    {on("guardian") && <div dir="auto">Guardian: {s.guardian_name || "-"}</div>}
                    {on("phone") && <div>Phone: {s.parent_phone || "-"}</div>}
                  </div>
                </div>
                <div className="ic-foot">{foot}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- Roll number slips ---------------- */
function RollSlips({ sections, school }) {
  const [sectionId, setSectionId] = useState(sections[0] ? sections[0].id : "");
  const [exams, setExams] = useState([]);
  const [examName, setExamName] = useState("");
  const [venue, setVenue] = useState("");
  const [data, error] = useStudents(sectionId, false);
  useEffect(() => { api.listExams().then((e) => { setExams(e); if (e[0]) setExamName((x) => x || e[0].name); }).catch(() => {}); }, []);
  return (
    <div>
      <div className="sta-card sta-noprint">
        <h3 style={{ marginBottom: 8 }}>Roll number slips</h3>
        <div className="sta-grid2">
          <div><span className="sta-label">Class</span><ClassPicker sections={sections} value={sectionId} onChange={setSectionId} /></div>
          <div><span className="sta-label">Exam name</span>
            <input className="sta-input" list="slip-exams" value={examName} onChange={(e) => setExamName(e.target.value)} placeholder="Mid-term examination" />
            <datalist id="slip-exams">{exams.map((e) => <option key={e.id} value={e.name} />)}</datalist></div>
          <div style={{ gridColumn: "1 / -1" }}><span className="sta-label">Exam centre or room (optional)</span><input className="sta-input" value={venue} onChange={(e) => setVenue(e.target.value)} /></div>
        </div>
        {error && <div className="sta-error">{error}</div>}
        {data === null && !error && <div className="sta-loading">Loading…</div>}
        {data && data.students.length === 0 && <div className="sta-empty">No students in this class.</div>}
        {data && data.students.length > 0 && <><button className="sta-btn" onClick={() => window.print()}>Print {data.students.length} slips (3 per A4 sheet)</button><div className="sta-note">Slips are plain black and white to save toner.</div></>}
      </div>
      {data && data.students.length > 0 && (
        <div className="sta-printarea sta-sheetprint">
          {data.students.map((s) => (
            <div key={s.id} className="slip">
              {school && school.logo && <div style={{ textAlign: "center" }}><img src={school.logo} alt="" style={{ height: "14mm", objectFit: "contain" }} /></div>}
              <h4>{school ? school.name : ""}</h4>
              <div style={{ textAlign: "center", fontWeight: 700, marginBottom: "2mm" }}>Roll number slip{examName ? ` · ${examName}` : ""}</div>
              <div className="sl-row"><span>Student</span><b dir="auto">{s.name}</b></div>
              <div className="sl-row"><span>Class</span><b>{s.grade ? `${s.grade}-${s.section}` : "-"}</b></div>
              <div className="sl-row"><span>Roll no.</span><b>{s.roll_no || "-"}</b></div>
              <div className="sl-row"><span>Admission no.</span><b>{s.admission_no || "-"}</b></div>
              {venue && <div className="sl-row"><span>Centre / room</span><b>{venue}</b></div>}
              <div className="sl-sign"><span>Class teacher</span><span>Principal</span></div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- Class lists (Excel) and attendance report ---------------- */
function Lists({ sections, school }) {
  const [sectionId, setSectionId] = useState(sections[0] ? sections[0].id : "");
  const year = new Date().getFullYear();
  const [from, setFrom] = useState(`${year}-01-01`);
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));
  const [rep, setRep] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const secName = () => { const s = sections.find((x) => x.id === sectionId); return s ? `${s.grade}-${s.name}` : "school"; };

  async function classList(all) {
    setBusy("list"); setError("");
    try {
      const d = await api.listPeopleStudents("", all ? "" : sectionId, 500);
      const rows = [["Class", "Roll no.", "Name", "Admission no.", "Gender", "Date of birth", "Guardian", "Parent phone", "Parent email"],
        ...d.students.map((s) => [s.grade ? `${s.grade}-${s.section}` : "", s.roll_no || "", s.name, s.admission_no || "", s.gender || "", s.dob || "", s.guardian_name || "", s.parent_phone || "", s.parent_email || ""])];
      downloadCsv(`students-${all ? "all" : secName()}.csv`, rows);
    } catch (e) { setError(e.message); } finally { setBusy(""); }
  }
  async function showAtt() {
    setBusy("att"); setError(""); setRep(null);
    try { setRep(await api.attendanceReport(sectionId, from, to)); } catch (e) { setError(e.message); } finally { setBusy(""); }
  }
  const attRows = () => [["Roll no.", "Name", "Admission no.", "Present", "Late", "Absent", "Days", "Attendance %"],
    ...rep.rows.map((r) => [r.roll_no || "", r.name, r.admission_no || "", r.present, r.late, r.absent, r.total, r.pct === null ? "" : r.pct])];
  return (
    <div>
      <div className="sta-card sta-noprint">
        <h3 style={{ marginBottom: 8 }}>Class lists and attendance report</h3>
        <span className="sta-label">Class</span>
        <ClassPicker sections={sections} value={sectionId} onChange={(v) => { setSectionId(v); setRep(null); }} all={false} />
        <div className="sta-row" style={{ gap: 8, flexWrap: "wrap" }}>
          <button className="sta-btn secondary" disabled={!!busy} onClick={() => classList(false)}>Download this class list (Excel)</button>
          <button className="sta-btn secondary" disabled={!!busy} onClick={() => classList(true)}>Download whole school list (Excel)</button>
        </div>
        <hr className="sta-divider" />
        <h3 style={{ marginBottom: 8 }}>Attendance report</h3>
        <div className="sta-grid2">
          <div><span className="sta-label">From</span><input className="sta-input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
          <div><span className="sta-label">To</span><input className="sta-input" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
        </div>
        <button className="sta-btn" disabled={!sectionId || !!busy} onClick={showAtt}>Show attendance report</button>
        {error && <div className="sta-error">{error}</div>}
      </div>
      {rep && (
        <div className="sta-card sta-printarea sta-sheetprint">
          <div style={{ textAlign: "center", marginBottom: 8 }}>
            <div style={{ fontFamily: "Georgia,serif", fontSize: 18, fontWeight: 700 }}>{school ? school.name : ""}</div>
            <div className="sta-small">Attendance report · Class {rep.section} · {dmy(rep.from)} to {dmy(rep.to)} · {rep.days} school days</div>
          </div>
          {rep.rows.length === 0 ? <div className="sta-empty">No students in this class.</div> : (
            <table className="sta-table">
              <thead><tr><th>Roll</th><th>Name</th><th>Present</th><th>Late</th><th>Absent</th><th>%</th></tr></thead>
              <tbody>{rep.rows.map((r) => <tr key={r.id}><td>{r.roll_no || ""}</td><td dir="auto">{r.name}</td><td>{r.present}</td><td>{r.late}</td><td>{r.absent}</td><td><b>{r.pct === null ? "-" : `${r.pct}%`}</b></td></tr>)}</tbody>
            </table>
          )}
          <div className="sta-row sta-noprint" style={{ marginTop: 10, gap: 8 }}>
            <button className="sta-btn" onClick={() => window.print()}>Print</button>
            <button className="sta-btn secondary" onClick={() => downloadCsv(`attendance-${rep.section}.csv`, attRows())}>Download (Excel)</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function IdCardsAndLists({ school }) {
  const [sections, setSections] = useState(null);
  const [mode, setMode] = useState("cards");
  useEffect(() => { api.getSections().then(setSections).catch(() => setSections([])); }, []);
  if (sections === null) return <div className="sta-loading">Loading…</div>;
  if (sections.length === 0) return <div className="sta-empty">Create classes and sections first (Classes tab).</div>;
  const modes = [["cards", "ID cards"], ["slips", "Roll slips"], ["lists", "Lists & attendance"]];
  return (
    <div>
      <div className="sta-tabs sta-noprint">{modes.map(([k, l]) => <button key={k} className={`sta-tab ${mode === k ? "active" : ""}`} onClick={() => setMode(k)}>{l}</button>)}</div>
      {mode === "cards" && <IdCards sections={sections} school={school} />}
      {mode === "slips" && <RollSlips sections={sections} school={school} />}
      {mode === "lists" && <Lists sections={sections} school={school} />}
    </div>
  );
}
