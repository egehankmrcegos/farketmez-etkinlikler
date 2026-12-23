export const fold = (value) => String(value ?? '').trim().toLocaleLowerCase('tr-TR');

const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…', ndash: '–', mdash: '—' };
const letters = { Uuml: 'Ü', uuml: 'ü', Ouml: 'Ö', ouml: 'ö', Ccedil: 'Ç', ccedil: 'ç', Acirc: 'Â', acirc: 'â', Icirc: 'Î', icirc: 'î' };

export const decode = (text) => text.replace(/&(#x?[\da-f]+|[a-z]+);/gi, (match, code) => {
  if (code[0] !== '#') return letters[code] ?? entities[code.toLowerCase()] ?? match;
  const point = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
  return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : ' ';
});

export function plainText(html) {
  return decode(String(html ?? '')
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

export function shorten(text, limit = 280) {
  if (text.length <= limit) return text || null;
  const cut = text.slice(0, limit);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), limit - 40)).replace(/[\s,;:.–-]+$/, '')}…`;
}

export const isCancelled = (text) => /(^|[^\p{L}])(iptal|ertelendi|ertelenmiştir)([^\p{L}]|$)/u.test(fold(text));

// First match wins, so "tiyatro atölyesi" is a workshop and "sergi açılış konseri" a concert.
const formats = [
  [/atölye|workshop/, 'Atölye'], [/konser(?!vatu)|resital|koro|orkestra/, 'Konser'],
  [/tiyatro|oyun|bale|dans gösteri|opera|sahne|sinema|film/, 'Sahne Sanatları'],
  [/söyleşi/, 'Söyleşi'], [/imza günü/, 'İmza Günü'], [/panel/, 'Panel'], [/konferans/, 'Konferans'],
  [/sergi/, 'Sergi'], [/festival|şenlik|şenliğ/, 'Festival'], [/fuar|pazarı/, 'Fuar'], [/turnuva|yarış|koşu/, 'Yarışma'],
];
export const formatOf = (text) => formats.find(([pattern]) => pattern.test(fold(text)))?.[1] ?? null;
