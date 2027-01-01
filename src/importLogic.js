import * as XLSX from "xlsx";

// What can be imported, and how to recognise each column by its heading.
export const FIELDS = {
  students: [
    { key: "name", label: "Student name", re: /name|student|pupil/i, avoid: /father|mother|guardian|parent|school|wali|\bid\b|\bno\b|roll|reg|adm/i, required: true },
    { key: "admissionNo", label: "Admission no.", re: /adm|reg(?!ion)|gr\s*no|g\.?r\.?\s*#|student\s*id|\bid\b|enrol/i, avoid: /roll/i },
    { key: "sectionLetter", label: "Section (only if it is a separate column)", re: /^\s*(sec(tion)?|group|medium|shift)\s*$/i },
    { key: "className", label: "Class", re: /class|grade|std|standard/i, avoid: /teacher|section|incharge/i },
    { key: "gender", label: "Gender", re: /gender|sex/i },
    { key: "guardianName", label: "Guardian name", re: /(father|mother|guardian|parent|wali|walid).*(name)?|^(father|guardian)/i, avoid: /phone|mobile|contact|cell|cnic|occupation|mail|whatsapp|no\b/i },
    { key: "parentPhone", label: "Parent phone", re: /phone|mobile|contact|cell|whatsapp|tel\b|number|\bno\b/i, avoid: /roll|reg|adm|cnic|sr|s\.no|^#/i },
    { key: "parentEmail", label: "Parent email", re: /mail/i },
    { key: "rollNo", label: "Roll no.", re: /roll/i },
    { key: "dob", label: "Date of birth", re: /birth|dob|d\.o\.b/i },
  ],
  staff: [
    { key: "name", label: "Name", re: /name/i, avoid: /father|husband|spouse|guardian|school/i, required: true },
    { key: "role", label: "Role", re: /role|designation|post|position/i },
    { key: "department", label: "Department", re: /dep|subject/i },
    { key: "phone", label: "Phone", re: /phone|mobile|contact|cell|whatsapp/i },
    { key: "email", label: "Email", re: /mail/i },
    { key: "joinedOn", label: "Joined on", re: /join|since|hire|appoint|doj/i },
  ],
};

const pad = (n) => String(n).padStart(2, "0");
const SSF = XLSX.SSF || (XLSX.default && XLSX.default.SSF); // the library offers it under either name

// Text for one cell. Date cells are turned into 2017-04-01 straight from the stored date, so the day and
// the month can never be swapped. Typed text (and CSV files) is left exactly as written.
function cellText(cell) {
  if (!cell) return "";
  if (cell.t === "n" && cell.z && SSF && SSF.is_date(cell.z)) {
    const d = SSF.parse_date_code(cell.v);
    if (d) return `${d.y}-${pad(d.m)}-${pad(d.d)}`;
  }
  if (cell.w !== undefined) return String(cell.w);
  return String(cell.v ?? "");
}

// Reads a workbook. Every sheet is read; for each one the heading row is searched for (school files
// often have a school name, an address and empty rows above the real headings). The sheet that looks most
// like the wanted data is chosen first, but the person can pick another sheet, another heading row, or
// all sheets together.
function sheetData(ws) {
  const data = [];
  if (ws && ws["!ref"]) {
    const ref = XLSX.utils.decode_range(ws["!ref"]);
    const lastRow = Math.min(ref.e.r, ref.s.r + 20000);
    const lastCol = Math.min(ref.e.c, ref.s.c + 60);
    for (let r = ref.s.r; r <= lastRow; r++) {
      const row = [];
      for (let c = ref.s.c; c <= lastCol; c++) row.push(cellText(ws[XLSX.utils.encode_cell({ r, c })]));
      data.push(row);
    }
  }
  return data;
}
const filled = (r) => r.filter((c) => String(c).trim()).length;

// How many headings of this row are recognised as wanted columns.
function headScore(type, row) {
  if (!type || !FIELDS[type]) return 0;
  const heads = row.map((c) => String(c).trim());
  let n = 0;
  for (const f of FIELDS[type]) if (heads.some((x) => x && f.re.test(x) && !(f.avoid && f.avoid.test(x)))) n++;
  return n;
}

// Which row (0-based) holds the headings: the row that matches the most wanted columns in the first 40 rows,
// and failing that the first row with two or more filled cells.
export function findHeaderRow(type, data) {
  let best = -1, bestScore = 1;
  data.slice(0, 40).forEach((r, i) => {
    if (filled(r) < 2) return;
    const sc = headScore(type, r);
    if (sc > bestScore) { best = i; bestScore = sc; }
  });
  if (best >= 0) return best;
  return data.findIndex((r) => filled(r) >= 2);
}

export function tableFrom(data, h) {
  if (h < 0 || h >= data.length) return { headers: [], body: [], headerRow: 0 };
  const width = Math.max(...data.slice(h).map((r) => r.length));
  const headers = Array.from({ length: width }, (_, i) => String(data[h][i] ?? "").trim());
  const body = [];
  data.slice(h + 1).forEach((r, i) => {
    // rows with nothing in them, and formula leftovers such as "#REF!", are not students
    if (filled(r) && !r.every((c) => !String(c).trim() || /^#(REF|N\/A|VALUE|DIV)/i.test(String(c).trim()))) {
      body.push({ row: h + i + 2, cells: Array.from({ length: width }, (_, k) => r[k] ?? "") }); // row number as shown in Excel
    }
  });
  return { headers, body, headerRow: h + 1 };
}

// Returns { sheets: [{name, data, headerIdx, score, rows}], pick: index of the best sheet }.
export function readWorkbook(buf, type) {
  const wb = XLSX.read(buf, { type: "array", raw: true, cellNF: true }); // raw: CSV values are kept as typed
  const sheets = wb.SheetNames.map((name) => {
    const data = sheetData(wb.Sheets[name]);
    const headerIdx = findHeaderRow(type, data);
    const t = tableFrom(data, headerIdx);
    const score = headerIdx >= 0 ? headScore(type, data[headerIdx]) : 0;
    return { name, data, headerIdx, score, rows: t.body.length };
  }).filter((s) => s.headerIdx >= 0);
  if (!sheets.length) return { sheets: [], pick: -1 };
  let pick = 0;
  sheets.forEach((s, i) => { if (s.score * 1000 + s.rows > sheets[pick].score * 1000 + sheets[pick].rows) pick = i; });
  return { sheets, pick };
}

// Same as before for callers that only want the best sheet.
export function readSheet(buf, type) {
  const w = readWorkbook(buf, type);
  if (!w.sheets.length) return { headers: [], body: [] };
  const s = w.sheets[w.pick];
  return tableFrom(s.data, s.headerIdx);
}

// All sheets joined under one set of headings (one sheet per class is common). A last column
// "Sheet name" is added so that it can be used as the class.
export function joinSheets(sheets, type) {
  const first = sheets[0];
  const base = tableFrom(first.data, first.headerIdx);
  const headers = [...base.headers, "Sheet name"];
  const body = [];
  for (const s of sheets) {
    const t = tableFrom(s.data, s.headerIdx);
    // match this sheet's columns to the first sheet's headings by name
    const idx = base.headers.map((h, i) => { const j = t.headers.findIndex((x) => x.toLowerCase() === h.toLowerCase()); return j >= 0 ? j : (t.headers.length === base.headers.length ? i : -1); });
    for (const r of t.body) body.push({ row: r.row, cells: [...idx.map((j) => (j >= 0 ? r.cells[j] : "")), s.name], sheet: s.name });
  }
  return { headers, body };
}

// Guess which column of the file belongs to which field.
export function autoMap(type, headers) {
  const used = new Set();
  const map = {};
  for (const f of FIELDS[type]) {
    const i = headers.findIndex((x, k) => !used.has(k) && f.re.test(x) && !(f.avoid && f.avoid.test(x)));
    map[f.key] = i;
    if (i >= 0) used.add(i);
  }
  return map;
}

// A section column can hold "A", "B", but also "Boys", "Urdu", or even a teacher's name. Short values are
// used as the section by default; long or mixed ones are ignored unless the person chooses to use them.
export function suggestSectionMode(body, idx) {
  if (idx < 0) return "ignore";
  const vals = [...new Set(body.map((b) => String(b.cells[idx] ?? "").trim()).filter(Boolean))];
  if (!vals.length) return "ignore";
  // any short word ("Urdu", "Sindhi", "Boys", "A") is a section; only very long or endless lists are not
  return vals.length <= 30 && vals.every((v) => v.length <= 25) ? "use" : "ignore";
}

export function buildRows(type, body, map, opts = {}) {
  return body.map((b) => {
    const o = { row: b.row };
    for (const f of FIELDS[type]) o[f.key] = map[f.key] >= 0 ? String(b.cells[map[f.key]] ?? "").trim() : "";
    if (type === "students") {
      if (!o.className && opts.fixedClass) o.className = String(opts.fixedClass).trim();
      const sec = o.sectionLetter;
      delete o.sectionLetter;
      // the class column may already say "7-A"; a separate section column is only used when chosen
      if (sec && opts.sectionMode !== "ignore") o.sectionName = sec.slice(0, 20);
      // "Boys" / "Girls" in a section column tells the gender when there is no gender column
      if (!o.gender && /^(boys?|girls?)$/i.test(sec || "")) o.gender = /^b/i.test(sec) ? "Male" : "Female";
    }
    return o;
  });
}

// Which classes will be created, and how many students go into each (shown before uploading).
export function classSummary(rows) {
  const m = new Map();
  for (const r of rows) {
    const k = r.className ? (r.sectionName ? `${r.className} ${r.sectionName}` : r.className) : "(no class)";
    m.set(k, (m.get(k) || 0) + 1);
  }
  return [...m.entries()];
}

// ---------------------------------------------------------------------------------------------
// Uploads for the other tabs. Every type says which columns it understands, how to recognise
// them by heading, and where the rows are sent.
const ID = [
  { key: "admissionNo", label: "Admission no.", re: /adm|roll|reg(?!ion)|gr\s*no/i },
  { key: "name", label: "Student name", re: /name|student|pupil/i, avoid: /father|mother|guardian|parent|school|subject|teacher|fee|activity|event|title/i },
];
const CLS = { key: "className", label: "Class (for example 7-A)", re: /class|grade|std|section/i };
const needStudent = (r) => (r.admissionNo || r.name ? "" : "Admission number or student name is missing");

Object.assign(FIELDS, {
  sections: [
    { key: "className", label: "Class (for example 7-A)", re: /class|grade|std|section/i, required: true },
    { key: "classTeacher", label: "Class teacher (email or name)", re: /teacher|incharge|in-charge|mail/i },
  ],
  marks: [
    ...ID, CLS,
    { key: "subject", label: "Subject", re: /subject|course/i },
    { key: "marks", label: "Marks obtained", re: /mark|score|obtained|got/i, avoid: /total|max|out of/i },
    { key: "total", label: "Total marks (optional)", re: /total|max|out of/i },
  ],
  feeCharges: [
    ...ID,
    { key: "title", label: "Fee name (for example Tuition fee)", re: /fee|head|title|particular|description|type/i, avoid: /amount|date|month/i },
    { key: "month", label: "Month (for example Nov 2026)", re: /month|period|for/i },
    { key: "amount", label: "Amount", re: /amount|rs|pkr|charge|due/i, avoid: /date|month|name/i },
  ],
  feePayments: [
    ...ID,
    { key: "month", label: "Month the fee is for (optional)", re: /month|for/i },
    { key: "title", label: "Fee name (optional)", re: /fee|head|title|particular/i, avoid: /amount|date|month/i },
    { key: "amount", label: "Amount received", re: /amount|received|paid|pkr|rs/i, avoid: /date|method|mode|month|name/i },
    { key: "paidOn", label: "Date received", re: /date|paid on|received on/i },
    { key: "method", label: "Method (cash, bank…)", re: /method|mode|via|channel/i },
  ],
  staffAttendance: [
    { key: "name", label: "Staff name", re: /name/i, avoid: /father|school/i },
    { key: "phone", label: "Phone (optional)", re: /phone|mobile|contact|cell/i },
    { key: "email", label: "Email (optional)", re: /mail/i },
    { key: "date", label: "Date", re: /date|day/i },
    { key: "status", label: "Status (Present, Absent, Late, Leave)", re: /status|att|present/i },
  ],
  salary: [
    { key: "name", label: "Staff name", re: /name/i, avoid: /father|school/i },
    { key: "phone", label: "Phone (optional)", re: /phone|mobile|contact|cell/i },
    { key: "email", label: "Email (optional)", re: /mail/i },
    { key: "salary", label: "Monthly salary", re: /salary|pay|amount|wage|base/i },
  ],
  timetable: [
    { key: "className", label: "Class (for example 7-A)", re: /class|grade|std|section/i },
    { key: "day", label: "Day (Monday…Saturday)", re: /day/i },
    { key: "period", label: "Period (1 to 10)", re: /period|lecture|slot|no\b/i },
    { key: "subject", label: "Subject", re: /subject|course/i },
    { key: "teacher", label: "Teacher (email or name)", re: /teacher|staff|faculty/i },
  ],
  events: [
    { key: "title", label: "Event", re: /title|event|name|occasion|activity/i },
    { key: "kind", label: "Kind (holiday, exam, activity, meeting)", re: /kind|type|category/i },
    { key: "startDate", label: "First day", re: /start|from|begin|date/i, avoid: /end|till|until/i },
    { key: "endDate", label: "Last day (optional)", re: /end|till|until|^to$/i },
    { key: "details", label: "Details (optional)", re: /detail|note|desc|remark/i },
  ],
  announcements: [
    { key: "title", label: "Title", re: /title|subject|heading|notice/i },
    { key: "body", label: "Message", re: /body|message|text|detail|content/i },
    { key: "audience", label: "For (everyone, teachers, parents)", re: /audience|visible|for|who/i },
  ],
  activities: [
    ...ID, CLS,
    { key: "activity", label: "Activity", re: /activity|event|sport|club/i },
    { key: "category", label: "Category (Sports, Arts…)", re: /category|type|kind/i },
    { key: "marks", label: "Marks (optional)", re: /mark|score|obtained/i, avoid: /total|max|out of/i },
    { key: "total", label: "Out of (optional)", re: /total|max|out of/i },
    { key: "note", label: "Note (optional)", re: /note|remark|comment/i },
  ],
  attendance: [
    ...ID,
    { key: "date", label: "Date", re: /date|day/i },
    { key: "status", label: "Status (Present, Absent, Late, Leave)", re: /status|att|present/i },
  ],
});

const needAll = (...keys) => (r) => { const m = keys.find((k) => !r[k]); return m ? `${FIELDS_LABEL(m)} is missing` : ""; };
const FIELDS_LABEL = (k) => ({ className: "Class", title: "Title", name: "Name", month: "Month", amount: "Amount", date: "Date", status: "Status", salary: "Salary", activity: "Activity", subject: "Subject", marks: "Marks" }[k] || k);

const looksLikeDate = (h) => /^\d{4}-\d{1,2}-\d{1,2}$/.test(h) || /^\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}$/.test(h);
const notSubject = /total|percent|%|grade|position|rank|result|remarks?|^s\.?\s*no|sr/i;

export const CONFIG = {
  students: { noun: "students", endpoint: "/import/students", sample: ["Ali Raza", "A-1021", "7-A", "M", "Raza Ahmed", "03001234567", "", "12", "2014-03-25"], need: (r) => (r.name ? "" : "Name is missing") },
  staff: { noun: "staff members", endpoint: "/import/staff", sample: ["Ms Rabia", "Coordinator", "Primary", "03001234567", "", "2017-04-01"], need: (r) => (r.name ? "" : "Name is missing") },
  sections: { noun: "classes", endpoint: "/bulk/sections", sample: ["7-A", "teacher@school.pk"], need: needAll("className") },
  marks: {
    noun: "marks", endpoint: "/bulk/marks", needsExam: true, needsTotal: true,
    sample: ["A-1021", "Ali Raza", "7-A", "Maths", "86", ""],
    wide: { colKey: "subject", valueKey: "marks", label: "Subject columns", pick: (h) => h && !notSubject.test(h), numeric: true, sample: [["Admission no.", "Student name", "Maths", "English", "Urdu"], ["A-1021", "Ali Raza", "86", "74", "91"]] },
    need: (r) => needStudent(r) || (r.subject ? "" : "Subject is missing"),
  },
  feeCharges: { noun: "fees", endpoint: "/bulk/fee-charges", sample: ["A-1021", "Ali Raza", "Tuition fee", "Nov 2026", "3000"], need: (r) => needStudent(r) || needAll("month", "amount")(r) },
  feePayments: { noun: "payments", endpoint: "/bulk/fee-payments", sample: ["A-1021", "Ali Raza", "Nov 2026", "", "3000", "2026-11-05", "Cash"], need: (r) => needStudent(r) || needAll("amount")(r) },
  staffAttendance: { noun: "attendance records", endpoint: "/bulk/staff-attendance", sample: ["Ms Rabia", "", "", "2026-11-02", "Present"], need: (r) => (r.name || r.phone || r.email ? "" : "Name is missing") || needAll("date", "status")(r) },
  salary: { noun: "salaries", endpoint: "/bulk/salary", sample: ["Ms Rabia", "03001234567", "", "45000"], need: (r) => (r.name || r.phone || r.email ? "" : "Name is missing") || needAll("salary")(r) },
  timetable: { noun: "lessons", endpoint: "/bulk/timetable", single: true, sample: ["7-A", "Monday", "1", "Maths", "teacher@school.pk"], need: needAll("className", "day", "period", "subject"),
    warn: "Every class that appears in your file gets exactly the timetable in the file. Its old timetable is replaced." },
  events: { noun: "events", endpoint: "/bulk/events", sample: ["Eid holidays", "holiday", "2027-03-30", "2027-04-02", ""], need: needAll("title", "startDate") },
  announcements: { noun: "notices", endpoint: "/bulk/announcements", sample: ["Parent meeting", "Friday at 10 am in the hall", "parents"], need: needAll("title") },
  activities: { noun: "activity records", endpoint: "/bulk/activities", sample: ["A-1021", "Ali Raza", "7-A", "Debate", "Clubs", "8", "10", ""], need: (r) => needStudent(r) || needAll("activity")(r) },
  attendance: {
    noun: "attendance records", endpoint: "/bulk/attendance", single: false,
    sample: ["A-1021", "Ali Raza", "2026-11-02", "Present"],
    wide: { colKey: "date", valueKey: "status", label: "Date columns", pick: looksLikeDate, numeric: false, sample: [["Admission no.", "Student name", "2026-11-02", "2026-11-03"], ["A-1021", "Ali Raza", "P", "A"]] },
    need: (r) => needStudent(r) || needAll("date", "status")(r),
  },
};

// A file with one column per subject (or per date) is turned into one row per student per column.
export function suggestWideColumns(type, headers, body, map) {
  const w = CONFIG[type].wide;
  const used = new Set(Object.values(map).filter((i) => i >= 0));
  return headers.map((h, i) => i).filter((i) => {
    if (used.has(i) || !w.pick(headers[i])) return false;
    if (!w.numeric) return true;
    return body.slice(0, 30).some((b) => String(b.cells[i] ?? "").trim() !== "" && Number.isFinite(Number(String(b.cells[i]).replace(/,/g, ""))));
  });
}

export function buildWideRows(type, body, map, cols, headers) {
  const w = CONFIG[type].wide;
  const out = [];
  for (const b of body) {
    const base = { row: b.row };
    for (const f of FIELDS[type]) if (f.key !== w.colKey && f.key !== w.valueKey && f.key !== "total") base[f.key] = map[f.key] >= 0 ? String(b.cells[map[f.key]] ?? "").trim() : "";
    for (const c of cols) {
      const v = String(b.cells[c] ?? "").trim();
      if (v === "") continue; // an empty cell means "no entry", not zero
      out.push({ ...base, [w.colKey]: String(headers[c]).trim(), [w.valueKey]: v });
    }
  }
  return out;
}

export function templateText(type, wide) {
  const c = CONFIG[type];
  if (wide && c.wide) return c.wide.sample.map((r) => r.join(",")).join("\n") + "\n";
  const head = FIELDS[type].filter((f) => f.key !== "sectionLetter").map((f) => f.label).join(",");
  return `${head}\n${c.sample.join(",")}\n`;
}

// Saves rows as a real Excel file: rows is a list of objects, the keys are the column headings.
export function saveExcel(fileName, rows, sheetName = "Sheet1") {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wbk = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wbk, ws, sheetName.slice(0, 30));
  XLSX.writeFile(wbk, fileName);
}
