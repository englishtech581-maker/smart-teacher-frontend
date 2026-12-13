import React, { useState, useEffect } from "react";

// True on phone-sized screens.
export function useIsPhone(max = 700) {
  const q = `(max-width:${max}px)`;
  const get = () => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(q).matches : false);
  const [m, setM] = useState(get);
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia(q);
    const f = () => setM(mq.matches);
    f();
    if (mq.addEventListener) mq.addEventListener("change", f); else mq.addListener(f);
    return () => { if (mq.removeEventListener) mq.removeEventListener("change", f); else mq.removeListener(f); };
  }, [q]);
  return m;
}

const COLORS = {
  navy: "linear-gradient(145deg,#2F5597,#12284A)",
  burgundy: "linear-gradient(145deg,#B5485C,#7A2535)",
  emerald: "linear-gradient(145deg,#3FA37B,#1D6A4C)",
  gold: "linear-gradient(145deg,#E3BF69,#A9812A)",
  teal: "linear-gradient(145deg,#38A2B3,#1A6272)",
  plum: "linear-gradient(145deg,#8E62AD,#56336F)",
  sky: "linear-gradient(145deg,#5B86C9,#2F4F8A)",
  copper: "linear-gradient(145deg,#D58A55,#94502A)",
};

// items: [{ key, label, icon, color, parts: [{ key, label, render }] }]
// Phone: a home screen of rounded-square app icons; tapping one opens it with a back button.
// Bigger screens: the usual tab bar. A tile with several parts shows small pills for them.
export default function AppSections({ items, homeLabel = "Home", topTabs = false }) {
  const phone = useIsPhone();
  const [open, setOpen] = useState(null);
  const [subs, setSubs] = useState({});

  useEffect(() => {
    const f = () => setOpen(null);
    window.addEventListener("popstate", f);
    return () => window.removeEventListener("popstate", f);
  }, []);

  const current = items.find((i) => i.key === open) || (phone ? null : items[0]);

  function openTile(k) {
    if (phone) { try { window.history.pushState({ sta: k }, ""); } catch (e) { /* ignore */ } }
    setOpen(k);
    try { window.scrollTo(0, 0); } catch (e) { /* ignore */ }
  }
  function goHome() {
    if (window.history.state && window.history.state.sta) window.history.back();
    else setOpen(null);
  }

  if (phone && !current) {
    return (
      <div className="sta-appgrid sta-noprint">
        {items.map((it) => (
          <button key={it.key} className="sta-tile" onClick={() => openTile(it.key)}>
            <span className="sta-tile-ic" style={{ background: COLORS[it.color] || COLORS.navy }}>{it.icon}</span>
            <span className="sta-tile-lb">{it.label}</span>
          </button>
        ))}
      </div>
    );
  }

  const part = current.parts.find((p) => p.key === subs[current.key]) || current.parts[0];
  const subs_ui = current.parts.length > 1 && (
    <div className="sta-subtabs sta-noprint">
      {current.parts.map((p) => (
        <button key={p.key} className={part.key === p.key ? "active" : ""} onClick={() => setSubs({ ...subs, [current.key]: p.key })}>{p.label}</button>
      ))}
    </div>
  );

  if (!phone && !topTabs) {
    return (
      <div className="sta-desk">
        <aside className="sta-side sta-noprint">
          {items.map((it) => (
            <button key={it.key} className={`sta-side-item ${current.key === it.key ? "active" : ""}`} onClick={() => setOpen(it.key)}>
              <span className="sta-side-ic" style={{ background: COLORS[it.color] || COLORS.navy }}>{it.icon}</span>
              <span>{it.label}</span>
            </button>
          ))}
        </aside>
        <section className="sta-main">
          <h2 className="sta-main-title sta-noprint">{current.icon} {current.label}</h2>
          {subs_ui}
          {part.render()}
        </section>
      </div>
    );
  }

  return (
    <>
      {phone ? (
        <div className="sta-appbar sta-noprint">
          <button className="sta-appback" onClick={goHome} aria-label={homeLabel}>‹ {homeLabel}</button>
          <span className="sta-apptitle">
            <span className="sta-apptitle-ic" style={{ background: COLORS[current.color] || COLORS.navy }}>{current.icon}</span>
            {current.label}
          </span>
        </div>
      ) : (
        <div className="sta-tabs sta-noprint">
          {items.map((it) => (
            <button key={it.key} className={`sta-tab ${current.key === it.key ? "active" : ""}`} onClick={() => setOpen(it.key)}>
              {it.icon} {it.label}
            </button>
          ))}
        </div>
      )}
      {subs_ui}
      {part.render()}
    </>
  );
}
