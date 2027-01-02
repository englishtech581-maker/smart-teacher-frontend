import React, { useState, useEffect } from "react";
import { api } from "./api";
import { waLink, smsLink } from "./Voucher.jsx";

// WhatsApp first, SMS second. Both open the phone or computer's own app with the text already written.
export function SendButtons({ phone, text, onSent }) {
  const wa = waLink(phone, text), sms = smsLink(phone, text);
  if (!wa) return <span className="sta-small">No valid mobile number (use 03001234567)</span>;
  return (
    <span style={{ display: "inline-flex", gap: 6, flexWrap: "wrap" }}>
      <a className="sta-btn small" href={wa} target="_blank" rel="noreferrer" onClick={onSent}>WhatsApp</a>
      <a className="sta-btn secondary small" href={sms} onClick={onSent}>SMS</a>
    </span>
  );
}

const KINDS = [["reminder", "Fee reminders"], ["birthday", "Birthdays"], ["welcome", "New admissions"]];
const keyOf = (kind, id) => `sta_sent_${kind}_${new Date().toISOString().slice(0, 10)}_${id}`;
const wasSent = (kind, id) => { try { return !!localStorage.getItem(keyOf(kind, id)); } catch { return false; } };
const markSent = (kind, id) => { try { localStorage.setItem(keyOf(kind, id), "1"); } catch {} };

export default function AdminMessages() {
  const [kind, setKind] = useState("reminder");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [days, setDays] = useState("14");
  const [date, setDate] = useState("");
  const [, bump] = useState(0);
  useEffect(() => {
    let live = true; setData(null); setError("");
    const params = kind === "welcome" ? `?days=${days}` : kind === "birthday" && date ? `?date=${date}` : "";
    api.messageList(kind, params).then((d) => live && setData(d.items)).catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [kind, days, date]);
  const heading = { reminder: "Parents who still owe fees", birthday: date ? `Birthdays on ${date}` : "Birthdays today", welcome: "Recently admitted students" }[kind];
  return (
    <div>
      <div className="sta-tabs">{KINDS.map(([k, l]) => <button key={k} className={`sta-tab ${kind === k ? "active" : ""}`} onClick={() => setKind(k)}>{l}</button>)}</div>
      <div className="sta-card">
        <h3 style={{ marginBottom: 6 }}>{heading}</h3>
        <div className="sta-small" style={{ marginBottom: 10 }}>Tap WhatsApp: it opens with the message already written, in English and Urdu. You only press Send. Fee vouchers and reminders can also go out by themselves from your school's own number: see ⭐ Automatic WhatsApp.</div>
        {kind === "welcome" && <div style={{ maxWidth: 220 }}><span className="sta-label">Admitted in the last (days)</span><input className="sta-input" type="number" min="1" max="120" value={days} onChange={(e) => setDays(e.target.value)} /></div>}
        {kind === "birthday" && <div style={{ maxWidth: 220 }}><span className="sta-label">Another date (optional)</span><input className="sta-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>}
        {error && <div className="sta-error">{error}</div>}
        {data === null && !error && <div className="sta-loading">Loading…</div>}
        {data && data.length === 0 && <div className="sta-empty">{kind === "reminder" ? "Nobody owes fees. 🎉" : kind === "birthday" ? "No birthdays on this day. Add dates of birth under People → Students." : "No new admissions in this period."}</div>}
        {data && data.length > 0 && (
          <table className="sta-table"><tbody>
            {data.map((x) => (
              <tr key={x.studentId} style={wasSent(kind, x.studentId) ? { opacity: 0.55 } : undefined}>
                <td><b dir="auto">{x.name}</b><div className="sta-small">{x.cls ? `Class ${x.cls} · ` : ""}{x.note}</div></td>
                <td style={{ textAlign: "right" }}>
                  {wasSent(kind, x.studentId) && <span className="sta-small">✓ sent </span>}
                  <SendButtons phone={x.phone} text={x.text} onSent={() => { markSent(kind, x.studentId); bump((n) => n + 1); }} />
                </td>
              </tr>
            ))}
          </tbody></table>
        )}
      </div>
    </div>
  );
}
