/** Düz metni sayfalara böler: paragrafları korur, sert satır sonlarını birleştirir. */
export function paginate(text: string, charsPerPage = 1050): string[] {
  const clean = text.replace(/\r/g, '').replace(/\u00a0/g, ' ');
  const paras = clean.split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, ' ').replace(/[ \t]{2,}/g, ' ').trim()).filter(Boolean);
  const pages: string[] = [];
  let cur = '';
  const push = () => { if (cur.trim()) pages.push(cur.trim()); cur = ''; };
  for (const p of paras) {
    if (p.length > charsPerPage) {
      // uzun paragrafı cümle/kelime sınırından böl
      push();
      let rest = p;
      while (rest.length > charsPerPage) {
        let cut = rest.lastIndexOf('. ', charsPerPage); if (cut < charsPerPage * 0.5) cut = rest.lastIndexOf(' ', charsPerPage);
        if (cut < 1) cut = charsPerPage;
        pages.push(rest.slice(0, cut + 1).trim()); rest = rest.slice(cut + 1).trim();
      }
      cur = rest; continue;
    }
    if (cur.length + p.length + 2 > charsPerPage) push();
    cur += (cur ? '\n\n' : '') + p;
  }
  push();
  return pages.length ? pages : [''];
}

export function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
