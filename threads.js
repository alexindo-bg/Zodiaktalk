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
  // Satu zodiak = satu post (teks utuh, tidak dipotong). Hanya jika satu zodiak lebih dari
  // 500 karakter, dipecah per kalimat menjadi post lanjutan: (1/2) Next ↓, (2/2).
  function splitSign(text) {
    if (len(text) <= LIMIT) return [text];
    const cap = LIMIT - RESERVE, parts = []; let cur = '';
    const units = text.split(/(?<=[.!?])\s+/).flatMap(u => len(u) > cap ? chunk(u, cap) : [u]);
    for (const u of units) {
      if (cur && len(cur + ' ' + u) > cap) { parts.push(cur); cur = u; } else cur = cur ? cur + ' ' + u : u;
    }
    if (cur) parts.push(cur);
    const n = parts.length;
    return parts.map((t, i) => i < n - 1 ? `${t}${SEP}(${i + 1}/${n}) Next ↓` : `${t}${SEP}(${n}/${n})`);
  }
  // st = data proyek; opts.overrides = { id: teks pengganti }; opts.title = false untuk tanpa post judul
  function build(st, opts = {}) {
    const ov = opts.overrides || {}, posts = [];
    const add = (text, label, id) => posts.push({ text, len: len(text), kind: posts.length ? 'cont' : 'main', label, id });
    if (opts.title !== false) {
      let head = pageTitle(st);
      if (st.format === 'tiktok' && (st.part || '').trim()) head += ` (${st.part.trim()})`;
      if (head) add(head, 'Judul');
    }
    for (const [id, sign] of Object.entries(st.signs || {})) {
      const raw = String(ov[id] ?? sign.text ?? '').replace(/\*\*/g, '').replace(/[ \t]+\n/g, '\n').trim();
      if (!raw) continue;
      const name = titleCase(sign.name);
      splitSign(raw).forEach(t => add(t, name, id));
    }
    const tail = (st.tail || '').trim(); if (tail) add(tail, 'Penutup');
    return { posts, single: posts.length <= 1 };
  }
  const api = { LIMIT, build, shorten, titleCase, len };
  g.Threads = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
