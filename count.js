// Writes counts.json: { "<id from index.json>": [tracks, exclusives] }
// Parser copied from the website (index.html). Change both together.
const fs = require('fs');
function tlStamp(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return isFinite(v) && v >= 0 ? v : null;
  const m = /^\s*(?:(\d{1,2}):)?(\d{1,3}):(\d{2})(?:\.\d+)?\s*$/.exec(String(v)); if (!m) return null;
  return (m[1] ? +m[1] * 3600 : 0) + (+m[2]) * 60 + (+m[3]);
}
function tlSplitStamp(raw) {
  let start = null, r = raw;
  const A = /^[\[(]?\s*(\d{1,2}:\d{2}(?::\d{2})?)\s*[\])]?\s*[-\u2013\u2014:|]?\s+(.+)$/.exec(r);
  if (A) { start = tlStamp(A[1]); r = A[2]; }
  else { const B = /^(.*?)\s*[\[(@]\s*(\d{1,2}:\d{2}(?::\d{2})?)\s*[\])]?\s*$/.exec(r); if (B) { start = tlStamp(B[2]); r = B[1]; } }
  return { start, rest: r };
}
function tlParseText(txt, title) {
  txt = String(txt || '').replace(/\r/g, '');
  const mk = raw0 => {
    const sp = tlSplitStamp(raw0), raw = sp.rest;
    const isExclusive = /exclusive/i.test(raw);
    const label = raw.replace(/\(\s*[^)]*\bexclusive\b[^)]*\)|\*[^*]*exclusive[^*]*\*|\[\s*[^\]]*\bexclusive\b[^\]]*\]/gi, '').replace(/\s+[\u2013\u2014]\s+/g, ' - ').replace(/\s{2,}/g, ' ').trim();
    return { label, isExclusive, artworkUrl: null, start: sp.start };
  };
  let tracks = txt.split(/(?=\d{1,3}[.):]\s+)/).map(l => l.split('\n')[0].trim().slice(0, 150)).filter(l => /^\d{1,3}[.):]\s+/.test(l)).map(l => mk(l.replace(/^\d{1,3}[.):]\s+/, ''))).filter(t => t.label);
  if (!tracks.length) tracks = txt.split('\n').map(l => l.trim().slice(0, 150)).filter(l => /^[\[(]?\d{1,2}:\d{2}/.test(l)).map(mk).filter(t => t.label && !/^(tifs\s+)?intro$/i.test(t.label));
  return tracks.length ? { title: title || '', tracks } : null;
}

const decode = b => new TextDecoder(b[0] === 0xFF && b[1] === 0xFE ? 'utf-16le' : 'utf-8').decode(b);
const out = {};
let missing = 0;
for (const e of JSON.parse(fs.readFileSync('index.json', 'utf8').replace(/^\uFEFF/, '')).sets) {
  const files = e.files && e.files.length ? e.files : [e.file];
  const found = files.filter(f => f && fs.existsSync(f));
  if (found.length !== files.length) { missing++; console.log('Missing file:', e.id); continue; }
  const tl = tlParseText(found.map(f => decode(fs.readFileSync(f))).join('\n'), e.title);
  if (tl) out[e.id] = [tl.tracks.length, tl.tracks.filter(t => t.isExclusive).length];
  else console.log('No tracks found:', e.id);
}
fs.writeFileSync('counts.json', JSON.stringify(out));
console.log(Object.keys(out).length + ' sets counted, ' + missing + ' missing');
