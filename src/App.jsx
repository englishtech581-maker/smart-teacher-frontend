import React, { useState, useEffect } from "react";
import { api, getToken, getUser, setSession, clearSession } from "./api";
import AccountantApp from "./AccountantApp.jsx";
import TeacherApp from "./TeacherApp.jsx";
import AdminApp from "./AdminApp.jsx";
import ParentApp from "./ParentApp.jsx";
import { ForgotForm, ResetForm } from "./ResetPassword.jsx";
import OwnerPage from "./OwnerPage.jsx";
import SyncBar from "./SyncBar.jsx";
import Landing from "./Landing.jsx";
import { PasswordBar } from "./PasswordBar.jsx";

export default function App() {
  const [user, setUser] = useState(getUser());
  // the front page is shown first; links such as ?reset=... go straight to the sign-in screen
  const [view, setView] = useState(() => { const q = new URLSearchParams(window.location.search); return q.has("reset") || q.has("login") ? { page: "auth", mode: "login" } : { page: "home" }; });
  if (new URLSearchParams(window.location.search).has("owner")) return <div className="sta"><div className="sta-shell wide"><OwnerPage /></div></div>;

  function handleAuthed(u) {
    setUser(u);
  }
  function handleLogout() {
    clearSession();
    setUser(null);
    setView({ page: "home" });
  }

  if (!user && view.page === "home") {
    return <div className="sta"><Landing onLogin={() => setView({ page: "auth", mode: "login" })} onRegister={() => setView({ page: "auth", mode: "register", role: "admin" })} /></div>;
  }

  return (
    <div className="sta">
      <div className={"sta-shell" + (user ? (user.role === "admin" ? " wide" : " mid") : "")}>
        {!user && <AuthScreen onAuthed={handleAuthed} initialMode={view.mode} initialRole={view.role} onBack={() => setView({ page: "home" })} />}
        {user && <SyncBar />}
        {user && <PasswordBar user={user} onChanged={setUser} />}
        {user && user.role === "teacher" && <TeacherApp user={user} onLogout={handleLogout} />}
        {user && user.role === "admin" && <AdminApp user={user} onLogout={handleLogout} />}
        {user && user.role === "parent" && <ParentApp user={user} onLogout={handleLogout} />}
        {user && user.role === "accountant" && <AccountantApp user={user} onLogout={handleLogout} />}
      </div>
    </div>
  );
}

/* ---------- Auth ---------- */
function AuthScreen({ onAuthed, initialMode, initialRole, onBack }) {
  const [mode, setMode] = useState(initialMode || "login"); // login | register
  const [role, setRole] = useState(initialRole || "teacher");
  const [form, setForm] = useState({ name: "", email: "", password: "", schoolName: "", genderType: "", schoolId: "", inviteCode: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [justRegisteredAdmin, setJustRegisteredAdmin] = useState(null);
  const [forgot, setForgot] = useState(false);
  const [resetToken, setResetToken] = useState(() => new URLSearchParams(window.location.search).get("reset"));

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      let result;
      if (mode === "login") {
        result = await api.login({ email: form.email, password: form.password });
      } else {
        const payload = { name: form.name, email: form.email, password: form.password, role };
        if (role === "admin") { payload.schoolName = form.schoolName; payload.inviteCode = form.inviteCode; if (form.genderType) payload.genderType = form.genderType; }
        else payload.schoolId = form.schoolId;
        result = await api.register(payload);
      }
      setSession(result.token, result.user);
      if (mode === "register" && role === "admin") {
        setJustRegisteredAdmin(result.user);
      } else {
        onAuthed(result.user);
      }
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  if (resetToken) {
    return (
      <>
        <div className="sta-hero"><h1>Smart Teacher &amp;<br />Institute Assistant</h1><div className="underline" /></div>
        <ResetForm token={resetToken} onDone={() => { window.history.replaceState({}, "", window.location.pathname); setResetToken(null); setMode("login"); }} />
      </>
    );
  }
  if (forgot) {
    return (
      <>
        <div className="sta-hero"><h1>Smart Teacher &amp;<br />Institute Assistant</h1><div className="underline" /></div>
        <ForgotForm onBack={() => setForgot(false)} />
      </>
    );
  }

  if (justRegisteredAdmin) {
    return (
      <>
        <div className="sta-hero">
          <h1>School created 🎉</h1>
          <div className="underline" />
        </div>
        <div className="sta-card">
          <span className="sta-label">Your School ID — share this with teachers and parents so they can join</span>
          <div className="sta-schoolid">{justRegisteredAdmin.school_id}</div>
          <button className="sta-btn" style={{ marginTop: 14 }} onClick={() => onAuthed(justRegisteredAdmin)}>
            Continue to dashboard
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      {onBack && <button type="button" className="sta-linkbtn sta-backlink" onClick={onBack}>← Back to home</button>}
      <div className="sta-hero">
        <h1>Smart Teacher &amp;<br />Institute Assistant</h1>
        <div className="underline" />
        <p>Lesson guides, performance tracking &amp; attendance — in one place.</p>
      </div>

      <div className="sta-authtabs">
        <button className={mode === "login" ? "active" : ""} onClick={() => setMode("login")}>Log in</button>
        <button className={mode === "register" ? "active" : ""} onClick={() => setMode("register")}>Create account</button>
      </div>

      <form className="sta-card" onSubmit={handleSubmit}>
        {mode === "register" && (
          <>
            <span className="sta-label">I am a</span>
            <div className="sta-role-pick">
              <button type="button" className={role === "teacher" ? "active" : ""} onClick={() => setRole("teacher")}>👩‍🏫 Teacher</button>
              <button type="button" className={role === "admin" ? "active" : ""} onClick={() => setRole("admin")}>🏫 Admin</button>
              <button type="button" className={role === "parent" ? "active" : ""} onClick={() => setRole("parent")}>👪 Parent</button>
            </div>
            <span className="sta-label">Your name</span>
            <input className="sta-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </>
        )}

        <span className="sta-label">{mode === "login" || role === "parent" ? "Email or phone number" : "Email"}</span>
        <input
          type={mode === "login" || role === "parent" ? "text" : "email"}
          className="sta-input"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          placeholder={mode === "register" && role === "parent" ? "e.g. 03001234567" : ""}
          required
        />

        <span className="sta-label">Password</span>
        <input type="password" className="sta-input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={6} />

        {mode === "register" && role === "admin" && (
          <>
            <span className="sta-label">Invitation code (given to you by the app owner)</span>
            <input className="sta-input" value={form.inviteCode} placeholder="e.g. K7QM-3XPA" onChange={(e) => setForm({ ...form, inviteCode: e.target.value })} required />
            <span className="sta-label">School name</span>
            <input className="sta-input" value={form.schoolName} onChange={(e) => setForm({ ...form, schoolName: e.target.value })} required />
            <span className="sta-label">Who studies at your school?</span>
            <select className="sta-select" value={form.genderType} onChange={(e) => setForm({ ...form, genderType: e.target.value })}>
              <option value="">Choose</option>
              <option value="boys">Boys only</option>
              <option value="girls">Girls only</option>
              <option value="coed">Co-education (boys and girls)</option>
            </select>
          </>
        )}
        {mode === "register" && role !== "admin" && (
          <>
            <span className="sta-label">School ID (ask your school admin for this)</span>
            <input className="sta-input" value={form.schoolId} onChange={(e) => setForm({ ...form, schoolId: e.target.value })} required />
          </>
        )}

        <button className="sta-btn" disabled={loading} type="submit">
          {loading ? "Please wait..." : mode === "login" ? "Log in" : "Create account"}
        </button>
        {error && <div className="sta-error">{error}</div>}
        {mode === "login" && <div style={{ marginTop: 12, textAlign: "center" }}><button type="button" className="sta-linkbtn" onClick={() => setForgot(true)}>Forgot password?</button></div>}
      </form>
    </>
  );
}
