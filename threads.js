// Ringkasan untuk Threads: maksimal 500 karakter per post, sisanya jadi utas lanjutan.
(function (g) {
  const LIMIT = 500, RESERVE = 18, SEP = '\n\n';
  const len = s => [...s].length;
  const titleCase = s => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase());
  const pageTitle = st => (st.header || '').trim() || titleCase(st.title);

  // Pendekkan teks panjang: kalimat pertama jika muat, kalau tidak dipotong di koma/kata
  function shorten(text, max = 150) {
    const t = String(text || '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
    if (len(t) <= max) return t;
    const m = t.match(/^(.+?[.!?])(\s|$)/);
    if (m && len(m[1]) <= max) return m[1];
    let cut = [...t].slice(0, max - 1).join('');
    const comma = Math.max(cut.lastIndexOf(', '), cut.lastIndexOf('; '));
    if (comma > max * 0.5) cut = cut.slice(0, comma);
    else { const sp = cut.lastIndexOf(' '); if (sp > max * 0.5) cut = cut.slice(0, sp); }
    return cut.replace(/[\s,;:.-]+$/, '') + '…';
  }
  function chunk(text, cap) { // blok yang lebih panjang dari satu post dipecah per kata
    const out = []; let cur = '';
    for (const w of text.split(/\s+/)) {
      if (cur && len(cur + ' ' + w) > cap) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w;
    }
    if (cur) out.push(cur); return out;
  }
  // st = data proyek; opts.overrides = { id: teks ringkas } (mis. dari AI)
  function build(st, opts = {}) {
    const ov = opts.overrides || {}, max = opts.maxLine || 150;
    const blocks = [];
    let head = pageTitle(st);
    if (st.format === 'tiktok' && (st.part || '').trim()) head += ` (${st.part.trim()})`;
    if (head) blocks.push(head);
    for (const [id, sign] of Object.entries(st.signs || {})) {
      const name = titleCase(sign.name);
      const raw = String(ov[id] ?? shorten(sign.text, max)).trim();
      if (!raw) continue;
      blocks.push(raw.toLowerCase().startsWith(name.toLowerCase()) ? raw : `${name}: ${raw}`);
    }
    const tail = (st.tail || '').trim(); if (tail) blocks.push(tail);

    const all = blocks.join(SEP);
    if (len(all) <= LIMIT) return { posts: [{ text: all, len: len(all), kind: 'main' }], single: true };

    const cap = LIMIT - RESERVE, parts = [];
    let cur = '';
    for (const b of blocks.flatMap(b => len(b) > cap ? chunk(b, cap) : [b])) {
      if (cur && len(cur + SEP + b) > cap) { parts.push(cur); cur = b; } else cur = cur ? cur + SEP + b : b;
    }
    if (cur) parts.push(cur);
    const n = parts.length;
    const posts = parts.map((t, i) => {
      const text = i < n - 1 ? `${t}${SEP}(${i + 1}/${n}) Next ↓` : `${t}${SEP}(${n}/${n})`;
      return { text, len: len(text), kind: i ? 'cont' : 'main' };
    });
    return { posts, single: false };
  }
  const api = { LIMIT, build, shorten, titleCase, len };
  g.Threads = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
