import React, { useState, useEffect } from "react";
import { api } from "./api";
import { UPGRADE_WHATSAPP } from "./config.js";

export const FEATURES = [
  {
    icon: "📷", title: "Scan a paper, skip the typing",
    text: "Photograph a result sheet, attendance register or student list. The app reads it and fills the table. You check it and press Save. 100 scans every month.",
    details: [
      ["What you can scan", "Result sheets, attendance registers, student and staff lists, fee registers — printed or neatly handwritten, in English or Urdu."],
      ["How it works", "Take a photo with your phone (or upload one). In a few seconds the table fills itself. You check each row, fix anything, and press Save. Nothing is saved until you press it."],
      ["Time saved", "A class of 40 students' marks takes about 20 minutes to type. A scan takes under a minute to check."],
      ["Fewer mistakes", "No copying errors between the register and the app. The original photo stays with the upload so you can compare."],
      ["Monthly allowance", "100 scans every month for the whole school. The count starts again on the 1st."],
      ["Tip", "Lay the page flat in good light, with the whole page inside the picture."],
    ],
  },
  {
    icon: "🤖", title: "Ask the AI more about any lesson",
    text: "Every teacher gets a free lesson plan. With Premium they can also chat with the AI about it: ask for more examples, a simpler explanation, extra questions or a worksheet, in English or Urdu.",
    details: [
      ["Keep talking to your lesson plan", "After the lesson plan is ready, ask follow-up questions in plain words — the AI remembers the topic and class."],
      ["Things teachers ask", "“Give me 5 more examples.” “Explain this for weak students.” “Make a 10-question quiz with answers.” “Turn this into a worksheet.” “Translate the summary into Urdu.”"],
      ["Ready to print", "Worksheets, quizzes and homework come out clean and ready to copy or print."],
      ["English and Urdu", "Ask in either language and get the answer in either language."],
      ["For every teacher", "Each teacher in your school can use it with their own login, with a fair daily limit per person."],
      ["Privacy", "Students' names and marks are not needed for lesson help, so they are not sent."],
    ],
  },
  {
    icon: "💬", title: "Automatic WhatsApp alerts",
    text: "Fee receipts, reminders, welcome and birthday messages sent by themselves, with no tapping. Set up for your school on request.",
    preview: true,
    details: [
      ["Fee slips and reminders", "On the 1st of every month each parent receives the fee voucher as a PDF on WhatsApp. A polite reminder goes a few days before the due date — only to parents who have not paid — and a receipt as soon as a payment is entered."],
      ["Birthdays", "On a student's birthday, the parent receives a warm wish from the school at 8 am, in English and Urdu."],
      ["Events and holidays", "Sports day, parent–teacher meetings, exams and holidays: a reminder 2 days before and on the morning of the day."],
      ["Welcome messages", "New admissions get a welcome message with the class, class teacher and school timings."],
      ["No tapping at all", "Everything is sent by the system every morning — no one has to open WhatsApp. On Basic you tap each message yourself."],
      ["Official WhatsApp Business", "Sent from your school's verified WhatsApp Business account through the official WhatsApp service, so your number is safe from bans."],
      ["Setup", "We set it up for your school on request: your school's business number, your logo and your message wording."],
    ],
  },
];

// One Premium feature: short text always visible, full benefits behind a button.
function WaPreview() {
  const bubble = { background: "#fff", border: "1px solid var(--rule)", borderRadius: 10, padding: "8px 10px", fontSize: 12.5, lineHeight: 1.5 };
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 8, background: "#e7efe9", borderRadius: 10, padding: 10, margin: "10px 0 4px" }}>
      <div style={bubble}><b>🎂 Happy birthday!</b><br />Today is Ayesha's 10th birthday. Everyone at school wishes her a happy, healthy year ahead.<div style={{ direction: "rtl", textAlign: "right", color: "var(--ink-soft)" }}>آج عائشہ کی سالگرہ ہے۔</div></div>
      <div style={bubble}><b>📅 Reminder: Sports Day</b><br />Saturday 10 January, 9 am – 1 pm, school ground. Please send Hamza in sports uniform.</div>
      <div style={bubble}><b>🧾 January fee</b><br />📄 Fee-Voucher-Jan.pdf<br />Ali Raza (6-B): Rs 8,500, due 10 January.</div>
    </div>
  );
}

export function FeatureItem({ f, open: startOpen = false }) {
  const [open, setOpen] = useState(startOpen);
  const id = "prem-" + f.title.replace(/\W+/g, "-").toLowerCase();
  return (
    <div style={{ display: "flex", gap: 10, margin: "12px 0", paddingBottom: 12, borderBottom: "1px solid var(--rule)" }}>
      <div style={{ fontSize: 24 }}>{f.icon}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <b>{f.title}</b>
        <div className="sta-small">{f.text}</div>
        {f.details && (
          <button className="sta-linkbtn" style={{ marginTop: 6, fontWeight: 600, color: "var(--ink)" }} aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
            {open ? "Hide details ▲" : "See all benefits ▼"}
          </button>
        )}
        {open && f.details && (
          <div id={id} className="sta-note" style={{ marginTop: 8 }}>
            {f.preview && <WaPreview />}
            {f.details.map(([h, t]) => (
              <div key={h} style={{ margin: "8px 0" }}><b style={{ color: "var(--ink)" }}>✓ {h}</b><div>{t}</div></div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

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
      {!compact && FEATURES.map((f) => <FeatureItem key={f.title} f={f} open={!!feature && f.title.toLowerCase().includes(feature.toLowerCase().split(" ")[0])} />)}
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
          {FEATURES.map((f) => <FeatureItem key={f.title} f={f} />)}
        </div>
      )}
    </div>
  );
}
