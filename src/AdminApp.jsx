import React, { useState, useEffect } from "react";
import { api } from "./api";
import AdminDashboard from "./AdminDashboard.jsx";
import AdminStudents from "./AdminStudents.jsx";
import AdminStaff from "./AdminStaff.jsx";
import AdminSections from "./AdminSections.jsx";
import AdminSchool from "./AdminSchool.jsx";
import AdminExams from "./AdminExams.jsx";
import AdminFees from "./AdminFees.jsx";
import AdminHR from "./AdminHR.jsx";
import AdminTimetable from "./AdminTimetable.jsx";
import BooksPanel from "./BooksPanel.jsx";
import SchoolBoard from "./Board.jsx";
import AdminAccounts from "./AdminAccounts.jsx";

import AppSections from "./AppSections.jsx";
import IdCardsAndLists from "./IdCards.jsx";
import AdminMessages from "./AdminMessages.jsx";
import AdminSafety from "./AdminSafety.jsx";
import PremiumPage from "./Premium.jsx";
import AdminWhatsApp from "./AdminWhatsApp.jsx";

export default function AdminApp({ user, onLogout }) {
  const [school, setSchool] = useState(null);

  useEffect(() => {
    api.getSchool().then(setSchool).catch(() => {});
  }, []);

  const photo = school && school.photo;
  return (
    <>
      <div
        className="sta-banner sta-noprint"
        style={photo ? { backgroundImage: `linear-gradient(rgba(14,24,21,.35), rgba(14,24,21,.72)), url("${photo}")` } : undefined}
      >
        <div className="name">{school ? school.name : "Your school"}</div>
        <div className="who">
          Admin · {user.name}
          <button className="sta-logout" onClick={onLogout}>Log out</button>
        </div>
      </div>

      <AppSections
        homeLabel="Home"
        items={[
          { key: "dash", label: "Dashboard", icon: "🏠", color: "navy", parts: [{ key: "d", label: "Dashboard", render: () => <AdminDashboard user={user} /> }] },
          { key: "people", label: "People", icon: "👥", color: "sky", parts: [
            { key: "students", label: "Students", render: () => <AdminStudents /> },
            { key: "staff", label: "Staff", render: () => <AdminStaff /> },
            { key: "cards", label: "ID cards & lists", render: () => <IdCardsAndLists school={school} /> },
          ] },
          { key: "classes", label: "Classes", icon: "🏫", color: "emerald", parts: [
            { key: "classes", label: "Classes", render: () => <AdminSections user={user} /> },
            { key: "time", label: "Timetable", render: () => <AdminTimetable /> },
          ] },
          { key: "exams", label: "Exams", icon: "📝", color: "plum", parts: [{ key: "e", label: "Exams", render: () => <AdminExams /> }] },
          { key: "money", label: "Fees & Pay", icon: "💰", color: "gold", parts: [
            { key: "fees", label: "Student fees", render: () => <AdminFees /> },
            { key: "msgs", label: "WhatsApp messages", render: () => <AdminMessages /> },
            { key: "waauto", label: "⭐ Automatic WhatsApp", render: () => <AdminWhatsApp /> },
            { key: "hr", label: "Staff HR & salary", render: () => <AdminHR /> },
          ] },
          { key: "books", label: "Books", icon: "📚", color: "teal", parts: [{ key: "b", label: "Books", render: () => <BooksPanel userId={user.id} /> }] },
          { key: "board", label: "Notices", icon: "📢", color: "burgundy", parts: [{ key: "n", label: "Notices", render: () => <SchoolBoard canEdit /> }] },
          { key: "school", label: "School", icon: "⚙️", color: "copper", parts: [{ key: "prem", label: "⭐ Premium", render: () => <PremiumPage school={school} /> }, { key: "safe", label: "Backup, year-end & logins", render: () => <AdminSafety /> }, { key: "s", label: "School", render: () => <><AdminSchool school={school} onSaved={setSchool} /><AdminAccounts /></> }] },
        ]}
      />
    </>
  );
}
