import React, { useState, useEffect } from "react";
import { api } from "./api";
import { shrinkForScan } from "./photo.js";
import { PremiumCard, ErrorOrUpgrade } from "./Premium.jsx";
import { saveExcel, FIELDS, CONFIG, readWorkbook, tableFrom, joinSheets, suggestSectionMode, classSummary, autoMap, buildRows, buildWideRows, suggestWideColumns, templateText } from "./importLogic.js";

const BATCH = 40; // small batches: a slow server then never cuts a big batch off half way

function download(name, text) {
  const blob = new Blob([text], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

// Reads an Excel or CSV file, lets the person check how the columns were understood, then saves everything.
// Used on every tab: `type` says what is being uploaded, `extra` carries things such as the chosen exam or class.
export default function ImportPanel({ type = "students", onDone, extra, onShowList }) {
  const cfg = CONFIG[type];
  const fields = FIELDS[type];
  const wideCfg = cfg.wide;
  const [file, setFile] = useState(null);
  const [sheet, setSheet] = useState(null); // { headers, body }
  const [map, setMap] = useState({});
  const [layout, setLayout] = useState("long"); // "long": one row per entry, "wide": one column per subject / date
  const [cols, setCols] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [result, setResult] = useState(null);
  const [exams, setExams] = useState(null);
  const [examId, setExamId] = useState((extra && extra.examId) || "");
  const [total, setTotal] = useState("100");
  const [wb, setWb] = useState(null); // { sheets } of the chosen file
  const [sel, setSel] = useState({ idx: 0, hdr: 1 }); // chosen sheet (number or "all") and heading row
  const [sectionMode, setSectionMode] = useState("ignore");
  const [fixedClass, setFixedClass] = useState("");
  const [scan, setScan] = useState(null); // { doubts: Set("r,c"), left } when the table came from a photo
  const [scanInfo, setScanInfo] = useState(null);
  const [scanBusy, setScanBusy] = useState(false);
  const [showUpgrade, setShowUpgrade] = useState(false);
  useEffect(() => { api.scanStatus().then(setScanInfo).catch(() => setScanInfo({ premium: false })); }, []);

  useEffect(() => {
    if (!cfg.needsExam || (extra && extra.examId)) return;
    api.listExams().then((e) => { setExams(e); if (e[0]) setExamId(e[0].id); }).catch(() => setExams([]));
  }, [type]);
  useEffect(() => { if (extra && extra.examId) setExamId(extra.examId); }, [extra && extra.examId]);

  async function choose(e) {
    const f = e.target.files[0];
    if (!f) return;
    setError(""); setResult(null); setSheet(null);
    setScan(null); setWb(null); setFixedClass("");
    try {
      const w = readWorkbook(await f.arrayBuffer(), type);
      if (!w.sheets.length) throw new Error("No rows were found. Every sheet of this file looks empty.");
      setWb(w);
      applySheet(w, w.pick, null, f);
    } catch (err) {
      setError(err.message && err.message.startsWith("No rows") ? err.message : "This file could not be read. Save it as .xlsx or .csv and try again.");
    }
  }

  // Shows one sheet (or all of them joined) using the given heading row (1-based; null = found automatically).
  function applySheet(w, idx, hdr, f) {
    if (idx === "all") {
      loadParsed(joinSheets(w.sheets, type), f || file);
      setSel({ idx: "all", hdr: 1 });
      return;
    }
    const sh = w.sheets[idx];
    const h = hdr != null ? Math.max(0, hdr - 1) : sh.headerIdx;
    loadParsed(tableFrom(sh.data, h), f || file);
    setSel({ idx, hdr: h + 1 });
  }

  // Takes a table (from a file or from a photo), guesses the columns and shows the check screen.
  function loadParsed(parsed, f) {
    try {
      if (!parsed.headers.length || !parsed.body.length) throw new Error("No rows were found. The first sheet needs a heading row and at least one row below it.");
      const m = autoMap(type, parsed.headers);
      setSectionMode(suggestSectionMode(parsed.body, m.sectionLetter ?? -1));
      setFile(f);
      setSheet(parsed);
      setMap(m);
      // a file that has no Subject (or Date) column but has several number columns is one-column-per-subject
      if (wideCfg && !(m[wideCfg.colKey] >= 0 && m[wideCfg.valueKey] >= 0)) {
        const mm = { ...m, [wideCfg.colKey]: -1, [wideCfg.valueKey]: -1 };
        setMap(mm);
        setLayout("wide");
        setCols(suggestWideColumns(type, parsed.headers, parsed.body, mm));
      } else {
        setLayout("long");
        setCols([]);
      }
    } catch (err) {
      setError(err.message && err.message.startsWith("No rows") ? err.message : "This file could not be read. Save it as .xlsx or .csv and try again.");
    }
  }

  async function choosePhoto(e) {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    setError(""); setResult(null); setSheet(null); setWb(null); setScanBusy(true);
    try {
      const image = await shrinkForScan(f);
      const t = await api.scanTable(image, type);
      const doubts = new Set((t.doubts || []).map((d) => `${d[0]},${d[1]}`));
      setScan({ doubts, left: t.scansLeft });
      loadParsed({ headers: t.headers, body: t.rows.map((cells, i) => ({ row: i + 2, cells })) }, { name: "Photo of the paper" });
      setScanInfo((s) => ({ ...(s || {}), premium: true, scansLeft: t.scansLeft }));
    } catch (err) { setError(err.message); } finally { setScanBusy(false); }
  }
  function editCell(r, c, v) {
    setSheet((s) => ({ ...s, body: s.body.map((row, i) => (i === r ? { ...row, cells: row.cells.map((x, j) => (j === c ? v : x)) } : row)) }));
  }

  const wide = !!wideCfg && layout === "wide";
  const shownFields = wide ? fields.filter((f) => f.key !== wideCfg.colKey && f.key !== wideCfg.valueKey && f.key !== "total") : fields;
  const rows = sheet ? (wide ? buildWideRows(type, sheet.body, map, cols, sheet.headers) : buildRows(type, sheet.body, map, { fixedClass, sectionMode })) : [];
  const problems = rows.map((r) => ({ r, why: cfg.need(r) }));
  const ready = problems.filter((p) => !p.why).map((p) => p.r);
  const bad = problems.filter((p) => p.why).map((p) => ({ row: p.r.row, name: p.r.name || p.r.title || p.r.className || "", reason: p.why }));
  const wideReady = !wide || cols.length > 0;
  const needMarkTotal = cfg.needsTotal && !(Number(total) > 0) && !(map.total >= 0 && !wide);
  const blocked = (cfg.needsExam && !examId) || needMarkTotal;

  const toggleCol = (i) => setCols((c) => (c.includes(i) ? c.filter((x) => x !== i) : [...c, i]));

  async function run() {
    setBusy(`Saving… 0 of ${ready.length}`);
    setError("");
    let imported = 0, updated = 0, skipped = [], classes = 0;
    const body = { ...(extra || {}), ...(cfg.needsExam ? { examId } : {}), ...(cfg.needsTotal ? { total: Number(total) } : {}) };
    try {
      const size = cfg.single ? Math.max(ready.length, 1) : BATCH;
      for (let i = 0; i < ready.length; i += size) {
        const part = ready.slice(i, i + size);
        let res = null, lastErr = null;
        for (let attempt = 0; attempt < 3 && !res; attempt++) {
          try { res = await api.importRows(cfg.endpoint, part, body); } catch (err) {
            lastErr = err;
            if (err.message === "Not found") throw err;
            await new Promise((r) => setTimeout(r, 2500 * (attempt + 1))); // server may be waking up
          }
        }
        if (res) {
          imported += res.imported;
          updated += res.updated || 0;
          classes += res.classes || 0;
          skipped = skipped.concat(res.skipped);
        } else {
          // never lose track of rows: list every row of a failed batch
          skipped = skipped.concat(part.map((r) => ({ row: r.row, name: r.name || r.title || "", reason: `Not saved: the server did not answer (${lastErr && lastErr.message}). Upload the same file again to finish.` })));
        }
        setBusy(`Saving… ${Math.min(i + size, ready.length)} of ${ready.length}`);
      }
      setResult({ imported, updated, classes, skipped: [...bad, ...skipped].sort((a, b) => a.row - b.row), total: rows.length });
      setSheet(null); setFile(null);
      if (onDone) onDone();
    } catch (err) {
      setError(err.message === "Not found" ? "The server has not been updated yet. Update the server first, then try again." : `${err.message}. Rows saved so far: ${imported}.`);
    } finally {
      setBusy("");
    }
  }

  const summary = type === "students" && sheet ? classSummary(ready) : [];
  const missingRequired = fields.filter((f) => f.required && !(map[f.key] >= 0));

  return (
    <div className="sta-card">
      <h3 style={{ marginBottom: 6 }}>Upload a spreadsheet of {cfg.noun}</h3>
      <div className="sta-small" style={{ marginBottom: 12 }}>
        Use an Excel (.xlsx) or CSV file. Any layout works: the sheet and the heading row are found automatically, and you can change them below.
        {cfg.warn ? ` ${cfg.warn}` : " Uploading the same file twice does not create duplicates."}
      </div>

      {cfg.needsExam && !(extra && extra.examId) && (
        exams && exams.length === 0
          ? <div className="sta-error">Create an exam first (Exams tab), then upload the marks.</div>
          : <select className="sta-select" value={examId} onChange={(e) => setExamId(e.target.value)}>
              {(exams || []).map((x) => <option key={x.id} value={x.id}>{x.name}{x.year ? ` ${x.year}` : ""}</option>)}
            </select>
      )}
      {cfg.needsTotal && (
        <label className="sta-small" style={{ display: "block", marginBottom: 8 }}>
          Total marks of each paper{wideCfg ? "" : " (used when the file has no total column)"}{" "}
          <input className="sta-input" style={{ width: 90, display: "inline-block", marginBottom: 0 }} type="number" min="1" value={total} onChange={(e) => setTotal(e.target.value)} />
        </label>
      )}

      <input className="sta-input" type="file" accept=".xlsx,.xls,.csv" onChange={choose} />
      <div style={{ margin: "4px 0 8px" }}>
        {scanInfo && scanInfo.premium ? (
          <label className="sta-btn secondary" style={{ cursor: scanBusy ? "wait" : "pointer", display: "inline-block" }}>
            {scanBusy ? "Reading the paper… (about 20 seconds)" : "📷 Or take a photo of the paper"}
            <input type="file" accept="image/*" capture="environment" style={{ display: "none" }} disabled={scanBusy} onChange={choosePhoto} />
          </label>
        ) : (
          <button className="sta-btn secondary" onClick={() => setShowUpgrade((v) => !v)}>📷 Or take a photo of the paper ⭐ Premium</button>
        )}
        {scanInfo && scanInfo.premium && <span className="sta-small" style={{ marginLeft: 8 }}>{scanInfo.scansLeft} scans left this month</span>}
        {scanInfo && scanInfo.premium && !scanBusy && <div className="sta-small">Tip: lay the page flat in good light, with the whole page in the picture.</div>}
      </div>
      {showUpgrade && scanInfo && !scanInfo.premium && <PremiumCard feature="Scanning a paper" />}
      <button className="sta-linkbtn" onClick={() => download(`${type}-template.csv`, templateText(type, false))}>Download a blank template</button>
      {wideCfg && <button className="sta-linkbtn" onClick={() => download(`${type}-columns-template.csv`, templateText(type, true))}>Template with one column per {wideCfg.colKey}</button>}
      <ErrorOrUpgrade error={error} />

      {sheet && scan && (
        <>
          <div className="sta-section-title">Check what was read from the photo</div>
          <div className="sta-small">Yellow cells are ones the AI was not sure about. Click any cell to correct it. Nothing is saved until you press the upload button below.</div>
          <div className="sta-scroll" style={{ maxHeight: 340 }}>
            <table className="sta-table">
              <thead><tr><th>#</th>{sheet.headers.map((h, i) => <th key={i}>{h || `Column ${i + 1}`}</th>)}</tr></thead>
              <tbody>
                {sheet.body.map((row, r) => (
                  <tr key={r}>
                    <td>{r + 1}</td>
                    {row.cells.map((v, c) => (
                      <td key={c} style={{ padding: 2 }}>
                        <input dir="auto" value={v} onChange={(e) => editCell(r, c, e.target.value)}
                          style={{ width: "100%", minWidth: 56, border: "1px solid var(--rule)", borderRadius: 4, padding: "3px 5px", font: "inherit", background: scan.doubts.has(`${r},${c}`) ? "#fff3b0" : "#fff" }} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {sheet && (
        <>
          <div className="sta-note"><b>{file.name}</b>: {sheet.body.length} rows found. {ready.length} ready{bad.length ? `, ${bad.length} incomplete will be skipped` : ""}.</div>

          {wideCfg && (
            <div className="sta-tabs" style={{ marginTop: 8 }}>
              <button className={`sta-tab ${!wide ? "active" : ""}`} onClick={() => { setLayout("long"); setMap(autoMap(type, sheet.headers)); }}>One row for each entry</button>
              <button className={`sta-tab ${wide ? "active" : ""}`} onClick={() => { const mm = { ...map, [wideCfg.colKey]: -1, [wideCfg.valueKey]: -1 }; setMap(mm); setLayout("wide"); setCols(suggestWideColumns(type, sheet.headers, sheet.body, mm)); }}>One column for each {wideCfg.colKey}</button>
            </div>
          )}

          {wb && (
            <div className="sta-card" style={{ background: "var(--paper, #faf7f0)", padding: 10, margin: "8px 0" }}>
              {wb.sheets.length > 1 && (
                <label className="sta-small" style={{ display: "block", marginBottom: 6 }}>
                  Sheet to read{" "}
                  <select className="sta-select" style={{ display: "inline-block", width: "auto", marginBottom: 0 }} value={sel.idx}
                    onChange={(e) => applySheet(wb, e.target.value === "all" ? "all" : Number(e.target.value), null)}>
                    {wb.sheets.map((x, i) => <option key={i} value={i}>{x.name} ({x.rows} rows)</option>)}
                    <option value="all">All sheets together (same headings)</option>
                  </select>
                </label>
              )}
              {sel.idx !== "all" && (
                <label className="sta-small" style={{ display: "block", marginBottom: 6 }}>
                  Headings are in row{" "}
                  <input className="sta-input" type="number" min="1" style={{ width: 70, display: "inline-block", marginBottom: 0 }} value={sel.hdr}
                    onChange={(e) => { const v = Number(e.target.value); if (v >= 1) applySheet(wb, sel.idx, v); }} />
                  {" "}of the sheet (title lines above it are skipped automatically)
                </label>
              )}
              {type === "students" && map.sectionLetter >= 0 && (
                <label className="sta-small" style={{ display: "block", marginBottom: 6 }}>
                  The “{sheet.headers[map.sectionLetter] || `Column ${map.sectionLetter + 1}`}” column holds{" "}
                  <select className="sta-select" style={{ display: "inline-block", width: "auto", marginBottom: 0 }} value={sectionMode} onChange={(e) => setSectionMode(e.target.value)}>
                    <option value="use">the section of the class (each value becomes its own section)</option>
                    <option value="ignore">something else (do not use it as a section)</option>
                  </select>
                </label>
              )}
              {type === "students" && !(map.className >= 0) && (
                <label className="sta-small" style={{ display: "block" }}>
                  Your file has no class column. Put everyone in class{" "}
                  <input className="sta-input" style={{ width: 110, display: "inline-block", marginBottom: 0 }} placeholder="for example 7-A" value={fixedClass} onChange={(e) => setFixedClass(e.target.value)} />
                  {" "}(or leave empty)
                </label>
              )}
            </div>
          )}

          <div className="sta-section-title">Check the columns</div>
          <div className="sta-scroll">
            <table className="sta-table">
              <thead><tr><th>We need</th><th>Column in your file</th></tr></thead>
              <tbody>
                {shownFields.map((f) => (
                  <tr key={f.key}>
                    <td>{f.label}{f.required ? " *" : ""}</td>
                    <td>
                      <select className="sta-select" style={{ marginBottom: 0 }} value={map[f.key] ?? -1} onChange={(e) => setMap({ ...map, [f.key]: Number(e.target.value) })}>
                        <option value={-1}>Not in my file</option>
                        {sheet.headers.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {missingRequired.length > 0 && <div className="sta-error">Choose which column holds: {missingRequired.map((f) => f.label).join(", ")}.</div>}

          {wide && (
            <>
              <div className="sta-section-title">{wideCfg.label} (tick the ones to upload)</div>
              <div className="sta-scroll" style={{ maxHeight: 180 }}>
                {sheet.headers.map((h, i) => {
                  const taken = Object.entries(map).some(([k, v]) => v === i && k !== wideCfg.colKey);
                  if (taken || !h) return null;
                  return <label key={i} style={{ display: "block", fontSize: 14, padding: "2px 0" }}><input type="checkbox" checked={cols.includes(i)} onChange={() => toggleCol(i)} /> {h}</label>;
                })}
              </div>
              {!cols.length && <div className="sta-error">Tick at least one column.</div>}
            </>
          )}

          {summary.length > 0 && (
            <>
              <div className="sta-section-title">Classes that will be used</div>
              <div className="sta-small">{summary.map(([k, n]) => `${k}: ${n}`).join("  ·  ")}</div>
            </>
          )}

          <div className="sta-section-title">First rows</div>
          <div className="sta-scroll">
            <table className="sta-table">
              <thead><tr><th>Row</th>{(wide ? fields : shownFields).filter((f) => f.key !== "sectionLetter").map((f) => <th key={f.key}>{f.label}</th>)}</tr></thead>
              <tbody>
                {rows.slice(0, 5).map((r, n) => (
                  <tr key={n}>
                    <td>{r.row}</td>
                    {(wide ? fields : shownFields).filter((f) => f.key !== "sectionLetter").map((f) => <td key={f.key}>{f.key === "className" && r.sectionName ? `${r.className} · ${r.sectionName}` : r[f.key]}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <button className="sta-btn" style={{ marginTop: 14 }} disabled={!ready.length || !!busy || missingRequired.length > 0 || !wideReady || blocked} onClick={run}>
            {busy || `Upload ${ready.length} ${cfg.noun}`}
          </button>
        </>
      )}

      {result && (
        <>
          <div className="sta-note" style={{ color: "var(--sage)" }}><b>{result.imported}</b> {cfg.noun} saved{result.classes ? ` in ${result.classes} classes` : ""}{result.updated ? `, ${result.updated} already saved students updated with their class and section` : ""}{result.skipped.length ? `, ${result.skipped.length} skipped` : ""}.</div>
          {onShowList && <button className="sta-btn small" style={{ margin: "6px 0" }} onClick={onShowList}>See all students</button>}
          {result.skipped.length > 0 && (
            <div className="sta-small" style={{ margin: "6px 0" }}>
              Rows listed below were <b>not saved</b>. “Already in the school” or “Admission number already exists” just means that student is already there. Any other reason, fix it in your file (or upload the same file again) and the rest will be added.{" "}
              <button className="sta-btn secondary small" onClick={() => saveExcel(`${type}-not-saved.xlsx`, result.skipped.map((s) => ({ "Row in your file": s.row, Name: s.name || "", Reason: s.reason })), "Not saved")}>Download this list in Excel</button>
            </div>
          )}
          {result.skipped.length > 0 && (
            <div className="sta-scroll" style={{ maxHeight: 360 }}>
              <table className="sta-table">
                <thead><tr><th>Row in your file</th><th>Name</th><th>Why it was skipped</th></tr></thead>
                <tbody>
                  {result.skipped.map((s, i) => <tr key={i}><td>{s.row}</td><td>{s.name || ""}</td><td>{s.reason}</td></tr>)}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
