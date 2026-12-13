import React from "react";

const FEATURES = [
  { icon: "✅", title: "Attendance, even offline", text: "Teachers mark attendance in seconds. With no internet it is saved on the phone and sent when the connection returns." },
  { icon: "📝", title: "Exams, results and report cards", text: "Teachers enter marks, and the app works out percentages, grades and positions, and prints a report card for every student." },
  { icon: "💰", title: "Fees and automatic vouchers", text: "Monthly fee vouchers are made for you, sent to parents, and followed by a reminder if not paid in a week." },
  { icon: "👥", title: "Staff, salary and leave", text: "Staff attendance, leave requests, salary sheets and performance reviews, all in one place." },
  { icon: "📅", title: "Timetable, homework and calendar", text: "A clash-free timetable, homework for every class, notices and the whole year's calendar." },
  { icon: "✨", title: "AI lesson plans from your own books", text: "Upload your textbook and get lesson plans that follow it, then ask follow-up questions about any lesson." },
];

const WHO = [
  { icon: "🏫", title: "Principals and admins", text: "See the whole school at once: students, staff, fees, results and announcements. Bring existing data in from Excel." },
  { icon: "👩‍🏫", title: "Teachers", text: "Take attendance, enter marks, set homework and prepare lessons from a phone, in class." },
  { icon: "👪", title: "Parents", text: "Follow a child's attendance, results, homework and fee vouchers, using just a phone number." },
];

const STEPS = [
  { n: "1", title: "Get an invitation code", text: "Schools join by invitation, so only real schools register." },
  { n: "2", title: "Register and bring your data", text: "Create the school, choose boys, girls or co-education, and upload students and staff from Excel." },
  { n: "3", title: "Invite teachers and parents", text: "Share your School ID. They create their own accounts and see only what is theirs." },
];

function SchoolArt() {
  return (
    <svg viewBox="50 8 320 190" className="sta-land-art" aria-hidden="true">
      <defs>
        <linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#E3BF69" stopOpacity=".95" /><stop offset="1" stopColor="#C9A24B" stopOpacity=".55" /></linearGradient>
      </defs>
      <circle cx="320" cy="60" r="38" fill="url(#sk)" />
      <g fill="#F5F2EA" opacity=".95">
        <rect x="90" y="96" width="240" height="96" rx="3" />
        <polygon points="80,96 210,40 340,96" fill="#C9A24B" />
        <rect x="190" y="130" width="40" height="62" fill="#12284A" />
        <rect x="108" y="116" width="30" height="26" fill="#3C5478" /><rect x="152" y="116" width="26" height="26" fill="#3C5478" />
        <rect x="242" y="116" width="26" height="26" fill="#3C5478" /><rect x="282" y="116" width="30" height="26" fill="#3C5478" />
        <rect x="108" y="154" width="30" height="26" fill="#3C5478" /><rect x="282" y="154" width="30" height="26" fill="#3C5478" />
        <rect x="207" y="14" width="3" height="30" /><polygon points="210,14 236,22 210,30" fill="#C9A24B" />
      </g>
      <rect x="40" y="192" width="340" height="4" rx="2" fill="#F5F2EA" opacity=".5" />
    </svg>
  );
}

// The page people see first. "Log in" and "Register" hand over to the sign-in screen.
export default function Landing({ onLogin, onRegister }) {
  return (
    <div className="sta-land">
      <header className="sta-land-nav">
        <div className="sta-land-brand"><span className="sta-land-logo">ST</span> Smart Teacher</div>
        <div className="sta-land-navbtns">
          <button className="sta-land-btn ghost" onClick={onLogin}>Log in</button>
          <button className="sta-land-btn" onClick={onRegister}>Register your school</button>
        </div>
      </header>

      <section className="sta-land-hero">
        <div className="sta-land-herotext">
          <h1>Run your whole school from one simple app</h1>
          <p>Attendance, marks and report cards, fees, timetable and AI lesson plans, for principals, teachers and parents. Works on any phone.</p>
          <div className="sta-land-cta">
            <button className="sta-land-btn big" onClick={onRegister}>Register your school</button>
            <button className="sta-land-btn big ghost-light" onClick={onLogin}>Log in</button>
          </div>
          <div className="sta-land-note">For boys, girls and co-education schools. New schools register with an invitation code from the app owner.</div>
        </div>
        <SchoolArt />
      </section>

      <section className="sta-land-section">
        <h2>Everything a school needs</h2>
        <div className="sta-land-grid">
          {FEATURES.map((f) => (
            <div key={f.title} className="sta-land-card"><div className="ico">{f.icon}</div><h3>{f.title}</h3><p>{f.text}</p></div>
          ))}
        </div>
      </section>

      <section className="sta-land-section alt">
        <h2>Made for everyone at school</h2>
        <div className="sta-land-grid three">
          {WHO.map((f) => (
            <div key={f.title} className="sta-land-card"><div className="ico">{f.icon}</div><h3>{f.title}</h3><p>{f.text}</p></div>
          ))}
        </div>
      </section>

      <section className="sta-land-section">
        <h2>Start in three steps</h2>
        <div className="sta-land-grid three">
          {STEPS.map((s) => (
            <div key={s.n} className="sta-land-card step"><div className="num">{s.n}</div><h3>{s.title}</h3><p>{s.text}</p></div>
          ))}
        </div>
        <div className="sta-land-cta center">
          <button className="sta-land-btn big" onClick={onRegister}>Register your school</button>
          <button className="sta-land-btn big ghost" onClick={onLogin}>Log in</button>
        </div>
      </section>

      <footer className="sta-land-foot">
        <div><b>Use it like an app.</b> Open this page on your phone and choose “Install app” or “Add to Home Screen”. It then opens full screen with its own icon.</div>
        <div className="small">Smart Teacher &amp; Institute Assistant</div>
      </footer>
    </div>
  );
}
