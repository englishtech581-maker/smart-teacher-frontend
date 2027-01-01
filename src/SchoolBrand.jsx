import { useState, useEffect } from "react";
import { api } from "./api";

// The school's logo, city and phone, fetched once and shared by the result card, ID cards, slips and vouchers.
let cached = null;
let pending = null;
export function resetBrand() { cached = null; pending = null; }
export function setBrand(s) { cached = s; }

export function useBrand() {
  const [b, setB] = useState(cached);
  useEffect(() => {
    if (cached) return;
    pending = pending || api.getSchool().then((s) => { cached = s || {}; return cached; }).catch(() => { pending = null; return {}; });
    let live = true;
    pending.then((s) => { if (live) setB(s); });
    return () => { live = false; };
  }, []);
  return b || {};
}
