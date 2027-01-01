// Shrinks a chosen picture to a small passport-style JPEG (about 300 px wide, 20-60 KB) before it is sent,
// so photos stay fast on slow internet and the free database does not fill up.
export function shrinkPhoto(file, size = 300) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) return reject(new Error("Please choose a picture (JPG or PNG)"));
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      try {
        // centre-crop to a 3:4 portrait, like a passport photo
        const ratio = 3 / 4;
        let sw = img.width, sh = img.height;
        if (sw / sh > ratio) sw = Math.round(sh * ratio); else sh = Math.round(sw / ratio);
        const sx = Math.round((img.width - sw) / 2), sy = Math.round((img.height - sh) / 6);
        const c = document.createElement("canvas");
        c.width = size; c.height = Math.round(size / ratio);
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, sx, Math.max(0, Math.min(sy, img.height - sh)), sw, sh, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", 0.8));
      } catch { reject(new Error("This picture could not be read")); }
      finally { URL.revokeObjectURL(url); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("This picture could not be read")); };
    img.src = url;
  });
}

// Saves rows as an Excel-readable file. CSV opens in Excel with no extra library; the BOM keeps Urdu names correct.
export function downloadCsv(name, rows) {
  const esc = (v) => { const s = v === null || v === undefined ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const text = "\ufeff" + rows.map((r) => r.map(esc).join(",")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  a.download = name; a.click(); URL.revokeObjectURL(a.href);
}

// For scanning a paper: keeps the whole page, at a size where small writing is still clear (longest side 1800 px).
export function shrinkForScan(file, max = 1800) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) return reject(new Error("Please choose a picture (JPG or PNG)"));
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", 0.85));
      } catch { reject(new Error("This picture could not be read")); }
      finally { URL.revokeObjectURL(url); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("This picture could not be read")); };
    img.src = url;
  });
}
