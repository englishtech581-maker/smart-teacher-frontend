import React, { useState, useEffect } from "react";
import { api } from "./api";
import { UPGRADE_WHATSAPP } from "./config.js";

export const FEATURES = [
  { icon: "📷", title: "Scan a paper, skip the typing", text: "Photograph a result sheet, attendance register or student list. The app reads it and fills the table. You check it and press Save. 100 scans every month." },
  { icon: "🤖", title: "Ask the AI more about any lesson", text: "Every teacher gets a free lesson plan. With Premium they can also chat with the AI about it: ask for more examples, a simpler explanation, extra questions or a worksheet, in English or Urdu." },
  { icon: "💬", title: "Automatic WhatsApp alerts", text: "Fee receipts, reminders, welcome and birthday messages sent by themselves, with no tapping. Set up for your school on request." },
];

export function upgradeLink(schoolName, feature) {
  const text = `Assalam o Alaikum. I would like to upgrade ${schoolName || "our school"} to Premium${feature ? ` (${feature})` : ""} on Smart Teacher & Institute Assistant.`;
  return `https://wa.me/${UPGRADE_WHATSAPP}?text=${encodeURIComponent(text)}`;
}

// The card that sells Premium. `feature` is shown first when someone met a locked feature.
export function PremiumCard({ feature, schoolName, compact }) {
  return (
    <div className="sta-card" style={{ border: "2px solid var(--mustard)", background: "linear-gradient(180deg,#fffaf0,#fff)" }}>
      <div style={{ fontFamily: "Georgia,serif", fontSize: 19, fontWeight: 700, color: "var(--ink)" }}>⭐ Premium</div>
      {feature && <div className="sta-note" style={{ marginTop: 4 }}><b>{feature}</b> is part of Premium.</div>}
      {!compact && FEATURES.map((f) => (
        <div key={f.title} style={{ display: "flex", gap: 10, margin: "10px 0" }}>
          <div style={{ fontSize: 24 }}>{f.icon}</div>
          <div><b>{f.title}</b><div className="sta-small">{f.text}</div></div>
        </div>
      ))}
      <a className="sta-btn" href={upgradeLink(schoolName, feature)} target="_blank" rel="noreferrer" style={{ marginTop: 6 }}>Upgrade to Premium on WhatsApp</a>
      <div className="sta-small" style={{ marginTop: 6 }}>Your principal can also ask us directly. We switch it on for your school the same day.</div>
    </div>
  );
}

// Shows an error, or the upgrade card when the error means "this needs Premium".
export function ErrorOrUpgrade({ error, schoolName }) {
  if (!error) return null;
  if (/Premium feature/i.test(error)) {
    const m = /^(.*?) is a Premium feature/.exec(error);
    return <PremiumCard feature={m ? m[1] : ""} schoolName={schoolName} />;
  }
  return <div className="sta-error">{error}</div>;
}

// Principal's page: current plan, what Premium gives, how to upgrade.
export default function PremiumPage({ school }) {
  const [info, setInfo] = useState(school && school.plan ? school.plan : null);
  useEffect(() => { api.getSchool().then((s) => setInfo(s.plan)).catch(() => {}); }, []);
  const name = school ? school.name : "";
  if (!info) return <div className="sta-loading">Loading…</div>;
  return (
    <div>
      <div className="sta-card">
        <h3 style={{ marginBottom: 4 }}>Your plan: {info.premium ? "⭐ Premium" : "Basic"}</h3>
        {info.premium ? (
          <div className="sta-small">Premium is on{info.until ? ` until ${info.until}` : ""}. Photo scans left this month: <b>{info.scansLeft}</b> of {info.scanLimit}.</div>
        ) : <div className="sta-small">Basic includes everything for running the school. Premium adds the three features below.</div>}
      </div>
      {!info.premium && <PremiumCard schoolName={name} />}
      {info.premium && (
        <div className="sta-card">
          {FEATURES.map((f) => <div key={f.title} style={{ display: "flex", gap: 10, margin: "8px 0" }}><div style={{ fontSize: 22 }}>{f.icon}</div><div><b>{f.title}</b><div className="sta-small">{f.text}</div></div></div>)}
        </div>
      )}
    </div>
  );
}
