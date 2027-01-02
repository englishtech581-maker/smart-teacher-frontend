import React, { useState, useEffect } from "react";
import { api } from "./api";
import { PremiumCard } from "./Premium.jsx";

const rs = (usd, rate) => { const v = Number(usd || 0) * rate; return "Rs " + (v > 0 && v < 10 ? v.toFixed(1) : Math.round(v).toLocaleString("en-PK")); };

// The two templates the school submits in Meta (WhatsApp Manager → Message templates), category "Utility".
export const TEMPLATES = [
  {
    name: "fee_voucher",
    text: "Assalam o Alaikum. Fee voucher for {{1}} for {{2}}: {{3}}, to be paid by {{4}}. Voucher no. {{5}}. You can see and print it in the parent portal. - {{6}}",
    sample: ["Ali Khan", "January 2027", "Rs 3,000", "2027-01-10", "202701-1234", "Al-Noor School"],
  },
  {
    name: "fee_reminder",
    text: "Reminder: the fee of {{3}} for {{1}} ({{2}}) has not been paid yet. Please pay at the school office. Please ignore this message if you have already paid. - {{4}}",
    sample: ["Ali Khan", "January 2027", "Rs 3,000", "Al-Noor School"],
  },
];

// School → Automatic WhatsApp: the school connects its own WhatsApp Business number.
export default function AdminWhatsApp() {
  const [d, setD] = useState(null);
  const [f, setF] = useState(null);
  const [token, setToken] = useState("");
  const [testPhone, setTestPhone] = useState("");
  const [msg, setMsg] = useState({ ok: "", error: "" });
  const [busy, setBusy] = useState("");
  const load = () => api.waSettings().then((x) => { setD(x); setF(x.settings); }).catch((e) => setMsg({ ok: "", error: e.message }));
  useEffect(() => { load(); }, []);
  if (!d || !f) return <div className="sta-card">{msg.error ? <div className="sta-error">{msg.error}</div> : <div className="sta-loading">Loading…</div>}</div>;
  if (!d.premium) return <PremiumCard feature="Automatic WhatsApp" />;

  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  async function run(what, fn, done) {
    setBusy(what); setMsg({ ok: "", error: "" });
    try { const r = await fn(); setMsg({ ok: done(r), error: "" }); await load(); }
    catch (e) { setMsg({ ok: "", error: e.message }); }
    finally { setBusy(""); }
  }
  const save = () => run("save", () => api.waSave({ ...f, monthlyLimit: Number(f.monthlyLimit), accessToken: token || undefined }), () => { setToken(""); return "Saved."; });
  const test = () => run("test", () => api.waTest(testPhone), () => `Test message sent to ${testPhone}. Check that phone's WhatsApp.`);
  const sendNow = () => run("send", () => api.waSendNow(), (r) => `${r.sent} sent${r.failed ? `, ${r.failed} failed` : ""}${r.skipped ? `, ${r.skipped} without a valid number` : ""}${r.stopped === "limit" ? ". The monthly limit was reached." : "."}`);

  const u = d.usage, rate = u.usdPkr;
  const limitPk = rs(Number(f.monthlyLimit || 0) * d.rates.utility, rate);
  return (
    <div>
      <div className="sta-card">
        <h3 style={{ marginBottom: 6 }}>This month ({u.month})</h3>
        <div className="sta-stat-grid">
          <div className="sta-stat"><div className="num">{u.whatsapp.sent}</div><div className="lbl">WhatsApp messages sent{f.monthlyLimit ? ` of ${f.monthlyLimit}` : ""}</div></div>
          <div className="sta-stat"><div className="num">{rs(u.whatsapp.costUsd, rate)}</div><div className="lbl">WhatsApp cost (paid to Meta)</div></div>
          <div className="sta-stat"><div className="num">{u.ai.requests}</div><div className="lbl">AI requests</div></div>
          <div className="sta-stat"><div className="num">{rs(u.ai.costUsd, rate)}</div><div className="lbl">AI cost</div></div>
        </div>
        {(u.whatsapp.failed > 0 || u.whatsapp.skipped > 0) && <div className="sta-small" style={{ marginTop: 8 }}>{u.whatsapp.failed} failed · {u.whatsapp.skipped} skipped (no valid number or limit reached). These parents can still be sent the message by hand under WhatsApp messages.</div>}
        <div className="sta-small" style={{ marginTop: 8 }}>Costs are estimates at {rs(d.rates.utility, rate)} per fee message (Meta's Pakistan rate). Meta sends the exact bill to the card added in your Meta account.</div>
      </div>

      <div className="sta-card">
        <h3 style={{ marginBottom: 6 }}>Your school's WhatsApp number</h3>
        <div className="sta-small" style={{ marginBottom: 10 }}>Fee vouchers and reminders go out automatically from your school's own WhatsApp Business number. Birthdays, events and receipts are cheaper to send by hand from the WhatsApp Business app (free), under Fees & Pay → WhatsApp messages.</div>
        <div className="sta-grid2">
          <div><span className="sta-label">Phone number ID</span><input className="sta-input" inputMode="numeric" value={f.phoneNumberId} onChange={set("phoneNumberId")} placeholder="e.g. 106540352242922" /></div>
          <div><span className="sta-label">WhatsApp number (shown to parents)</span><input className="sta-input" value={f.displayPhone} onChange={set("displayPhone")} placeholder="+92 300 1234567" /></div>
          <div><span className="sta-label">WhatsApp Business Account ID (optional)</span><input className="sta-input" inputMode="numeric" value={f.wabaId} onChange={set("wabaId")} /></div>
          <div><span className="sta-label">Access token {f.tokenSaved && <span className="sta-small">(saved ✓ — leave empty to keep it)</span>}</span><input className="sta-input" type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} placeholder={f.tokenSaved ? "••••••••" : "Paste the permanent token"} /></div>
          <div><span className="sta-label">Most messages per month</span><input className="sta-input" type="number" min="0" value={f.monthlyLimit} onChange={set("monthlyLimit")} /><div className="sta-small">At most about {limitPk} a month</div></div>
          <div><span className="sta-label">Template language code</span><input className="sta-input" value={f.lang} onChange={set("lang")} placeholder="en" /></div>
          <div><span className="sta-label">Voucher template name</span><input className="sta-input" value={f.tplVoucher} onChange={set("tplVoucher")} /></div>
          <div><span className="sta-label">Reminder template name</span><input className="sta-input" value={f.tplReminder} onChange={set("tplReminder")} /></div>
        </div>
        <label style={{ display: "flex", gap: 8, alignItems: "center", margin: "12px 0" }}>
          <input type="checkbox" checked={f.enabled} onChange={set("enabled")} /> <b>Send fee vouchers and reminders automatically</b>
        </label>
        <button className="sta-btn" onClick={save} disabled={!!busy}>{busy === "save" ? "Saving…" : "Save"}</button>
        {msg.error && <div className="sta-error">{msg.error}</div>}
        {msg.ok && <div className="sta-note" style={{ color: "var(--sage)" }}>{msg.ok}</div>}
      </div>

      <div className="sta-card">
        <h3 style={{ marginBottom: 6 }}>Check it works</h3>
        <div className="sta-small" style={{ marginBottom: 8 }}>1. Send Meta's free "hello world" test to your own phone. 2. Then send this month's waiting vouchers and reminders now (they also go out by themselves every day).</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <input className="sta-input" style={{ maxWidth: 220, marginBottom: 0 }} value={testPhone} onChange={(e) => setTestPhone(e.target.value)} placeholder="03001234567" />
          <button className="sta-btn secondary" onClick={test} disabled={!!busy || !testPhone || !f.tokenSaved}>{busy === "test" ? "Sending…" : "Send test"}</button>
          <button className="sta-btn" onClick={sendNow} disabled={!!busy || !f.enabled}>{busy === "send" ? "Sending…" : "Send waiting messages now"}</button>
        </div>
      </div>

      <Setup />
    </div>
  );
}

function Setup() {
  const [copied, setCopied] = useState("");
  const copy = (t) => { try { navigator.clipboard.writeText(t.text); setCopied(t.name); setTimeout(() => setCopied(""), 1500); } catch {} };
  return (
    <div className="sta-card">
      <details>
        <summary><b>How to connect your school's number (one time, about 30 minutes)</b></summary>
        <ol style={{ lineHeight: 1.7, paddingLeft: 20 }}>
          <li>Use a number for the school that you can keep on the <b>WhatsApp Business app</b>. You can keep using the app on your phone after connecting.</li>
          <li>Go to <b>business.facebook.com</b>, create the school's Meta Business account and verify the business.</li>
          <li>At <b>developers.facebook.com</b> create an app (type: Business) and add <b>WhatsApp</b>. Add your number; when asked, choose to connect your existing WhatsApp Business app number.</li>
          <li>In <b>Billing</b>, add a card. Meta charges it only for messages delivered (no monthly fee).</li>
          <li>In <b>WhatsApp Manager → Message templates</b>, create the two templates below, category <b>Utility</b>, language English. Wait for approval (usually minutes).</li>
          <li>In <b>Business settings → System users</b>, make a system user, give it the app and the WhatsApp account, and generate a <b>permanent token</b> with the whatsapp_business_messaging permission.</li>
          <li>Copy the <b>Phone number ID</b> (WhatsApp → API setup) and the token into the form above, tick automatic sending, and Save.</li>
        </ol>
        {TEMPLATES.map((t) => (
          <div key={t.name} style={{ border: "1px solid var(--rule)", borderRadius: 10, padding: 10, marginBottom: 8 }}>
            <b>{t.name}</b> <button className="sta-linkbtn" onClick={() => copy(t)}>{copied === t.name ? "Copied" : "Copy text"}</button>
            <div className="sta-small" style={{ margin: "6px 0" }}>{t.text}</div>
            <div className="sta-small">Sample values for Meta: {t.sample.map((s, i) => `{{${i + 1}}} ${s}`).join(" · ")}</div>
          </div>
        ))}
      </details>
    </div>
  );
}
