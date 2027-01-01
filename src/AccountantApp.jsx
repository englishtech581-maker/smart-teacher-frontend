import React, { useState, useEffect } from "react";
import { api } from "./api";
import AdminFees from "./AdminFees.jsx";
import AdminMessages from "./AdminMessages.jsx";
import AppSections from "./AppSections.jsx";

// The accountant sees only fees and the WhatsApp fee messages. Nothing else in the school is opened to this login.
export default function AccountantApp({ user, onLogout }) {
  const [school, setSchool] = useState(null);
  useEffect(() => { api.getSchool().then(setSchool).catch(() => {}); }, []);
  return (
    <>
      <div className="sta-banner sta-noprint">
        <div className="name">{school ? school.name : "Your school"}</div>
        <div className="who">Accountant · {user.name}<button className="sta-logout" onClick={onLogout}>Log out</button></div>
      </div>
      <AppSections
        homeLabel="Home"
        items={[
          { key: "money", label: "Fees", icon: "💰", color: "gold", parts: [{ key: "fees", label: "Student fees", render: () => <AdminFees /> }] },
          { key: "msgs", label: "WhatsApp", icon: "💬", color: "emerald", parts: [{ key: "m", label: "Fee reminders", render: () => <AdminMessages /> }] },
        ]}
      />
    </>
  );
}
