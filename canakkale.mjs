// Reads the monthly culture programme that Çanakkale Belediyesi publishes as a page.
// Each entry is a paragraph group with "Tarih:", "Saat:" and "Yer:" lines. An entry without a
// readable title, date, time and place is left out: nothing here is guessed.
import { decode, fold, formatOf, isCancelled, shorten } from './text.mjs';

const site = 'https://www.canakkale.bel.tr';
const pagePattern = /^https:\/\/www\.canakkale\.bel\.tr\/tr\/sayfa\/1140-[a-z-]+\/(\d+)-[a-z]+-ayi-kultur-sanat-etkinlikleri$/;
const months = ['ocak', 'şubat', 'mart', 'nisan', 'mayıs', 'haziran', 'temmuz', 'ağustos', 'eylül', 'ekim', 'kasım', 'aralık'];
const month = `(${months.join('|')})`;

// Street addresses as printed on the municipality's own venue pages (tr/sayfa/1137-kulturel-ve-sosyal-mekanlar).
// A venue that is not listed there is shown by name only.
const addresses = [
  [/kent müzesi/, 'Kemalpaşa Mahallesi Fetvane Sokak No: 31'],
  [/seramik müzesi/, 'Cevatpaşa Mahallesi Kaya Sokak No: 33-35'],
  [/yazar ve sanatçı evi/, 'İsmetpaşa Mahallesi Hasan Mevsuf Sokak No: 39'],
  [/çocuk kültür evi/, 'Cevatpaşa Mahallesi Bayrak Sokak No: 26/A'],
];

const pad = (value) => String(value).padStart(2, '0');
const instant = (date, time) => {
  const value = new Date(`${date}T${time}:00+03:00`);
  // The round trip rejects dates such as 31 Şubat.
  return Number.isFinite(value.getTime()) && new Date(value.getTime() + 10800000).toISOString().startsWith(date) ? value.toISOString() : null;
};

// "5 Aralık 2026 Cumartesi", "25 Aralık Cuma 2026", "27-28-29-30 Aralık 2026", "1Aralık 2026– 4 Mart 2027"
export function readDates(text) {
  const found = [...fold(text).matchAll(new RegExp(`(\\d{1,2}(?:\\s*[-–]\\s*\\d{1,2})*)\\s*${month}(?:\\s+\\p{L}+)?(?:\\s+(\\d{4}))?`, 'gu'))];
  const year = found.at(-1)?.[3];
  if (!year) return null;
  const days = found.flatMap(([, list, name, own]) => list.split(/[-–]/)
    .map((day) => `${own ?? year}-${pad(months.indexOf(name) + 1)}-${pad(day.trim())}`));
  return days.some((day, index) => index && day < days[index - 1]) ? null : { first: days[0], last: days.at(-1) };
}

export const readTimes = (text) => [...text.matchAll(/(?<!\d)([01]?\d|2[0-3])[.:]([0-5]\d)(?!\d)/g)].map(([, hour, minute]) => `${pad(hour)}:${minute}`);

const heading = '\u0001';
export function readBlocks(html) {
  const text = decode(html.replace(/\s+/g, ' ')
    .replace(/<(script|style)\b.*?<\/\1>/gi, '')
    .replace(/<img\b[^>]*>/gi, '\n\n')
    .replace(/<u>/gi, heading)
    .replace(/<br[^>]*>|<\/(p|div|li|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, ''));
  return text.split('\n').map((line) => line.replace(/\s+/g, ' ').trim())
    .reduce((blocks, line) => {
      if (!line.replaceAll(heading, '')) blocks.push([]);
      else blocks.at(-1).push(line);
      return blocks;
    }, [[]]).filter((lines) => lines.length);
}

const isUpper = (line) => /\p{L}{3}/u.test(line) && line === line.toLocaleUpperCase('tr-TR');
const isFree = (text) => /ücretsiz/.test(fold(text)) && !/ücretsiz değil/.test(fold(text));
const dateLine = /^(tarih|açılış|atölye tarihi|etkinlik tarihi)\s*:/;
const label = /^[^:]{2,28}:/;
const typeWord = '(?:ÇOCUK OYUNU|DOĞAÇLAMA TİYATRO|TİYATRO|MÜZİKAL|SERGİ|SÖYLEŞİ|KONSER|ATÖLYE|PANEL|BALE GÖSTERİSİ|KONFERANS)';

const cleanTitle = (line) => line.replace(new RegExp(`^${typeWord}\\s*[-–:]\\s*`, 'u'), '').replace(/^[“"]([^“”"]+)[”"]$/, '$1').trim();
const slug = (text) => fold(text).normalize('NFKD').replace(/ı/g, 'i').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);

export function parseProgramme(html, sourceUrl) {
  const stamp = html.match(/(\d{2})\.(\d{2})\.(\d{4}) (\d{2}:\d{2})/g)?.at(-1);
  const updatedAt = stamp ? instant(stamp.slice(0, 10).split('.').reverse().join('-'), stamp.slice(11)) : null;
  const events = [];
  let section = { free: false };
  let group = null;
  let pending = [];
  let groupBefore = null;

  const add = ({ title, format, start, end = null, endIsDay = false, venue, summary = null, free = false }) => {
    if (!title || !start || !venue || (end && end <= start)) return;
    events.push({
      id: `canakkale-${start.slice(0, 16).replace(/\D/g, '')}-${slug(title)}`,
      title, format, category: null, summary, startAt: start, endAt: end, ...(endIsDay && { endIsDay }),
      venue, address: addresses.find(([pattern]) => pattern.test(fold(venue)))?.[1] ?? null, neighborhood: null,
      district: 'Merkez', city: 'Çanakkale', point: null, isFree: free, ticketUrl: null,
      sourceName: 'Çanakkale Belediyesi', sourceUrl, updatedAt,
    });
  };

  for (const raw of readBlocks(html)) {
    const underlined = raw[0].startsWith(heading);
    let lines = raw.map((line) => line.replaceAll(heading, '').trim());
    // Some entries have an empty line between the title and the date.
    if (dateLine.test(fold(lines[0]))) {
      const from = pending.findLastIndex(([first]) => !label.test(first) || isUpper(first));
      if (from === -1) continue;
      lines = [...pending.slice(from).flat(), ...lines];
      group = groupBefore;
    }
    const at = lines.findIndex((line) => dateLine.test(fold(line)));
    if (at === -1) {
      if (underlined || !pending.length) groupBefore = group;
      pending = underlined ? [] : [...pending, lines];
      if (underlined) {
        section = { free: lines.some(isFree) };
        group = lines[1] && isUpper(lines[1]) ? { title: lines[1], free: false } : null;
      } else if (isUpper(lines[0])) group = { title: lines[0], free: lines.some(isFree) };
      continue;
    }
    pending = [];
    if (isCancelled(lines.join(' '))) continue;
    const value = (pattern) => lines.find((line) => pattern.test(fold(line)))?.replace(/^[^:]*:\s*/, '') ?? null;
    const dates = readDates(lines[at]);
    if (!dates) continue;

    const ownFormat = formatOf(lines.slice(0, at).filter((line) => !label.test(line) || isUpper(line)).join(' '));
    let title = cleanTitle(lines[0]);
    let subtitles = lines.slice(1, at).filter((line) => !label.test(line));
    // "SÖYLEŞİ & İMZA GÜNÜ" says what it is, the next line says which one.
    if (/^((söyleşi|imza günü|kitap tanıtımı|sergi|konser|panel|atölye)( ve |\s*[&-]\s*)?)+$/.test(fold(title)) && subtitles.length) {
      [title, ...subtitles] = subtitles;
    }
    if (!ownFormat && group) title = `${group.title}: ${title}`;
    const format = ownFormat ?? formatOf(group?.title);
    const free = section.free || Boolean(!ownFormat && group?.free) || lines.some(isFree);
    const notes = lines.slice(at + 1).filter((line) => !label.test(line));
    const summary = shorten([...subtitles, ...notes].join(' · '));

    const venue = value(/^yer\s*:/);
    const seances = value(/^seanslar?\s*:/);
    const times = readTimes(seances ?? value(/^saat\s*:/) ?? '');
    const run = value(/^sergi süresi\s*:/);
    if (seances) {
      for (const time of times) add({ title, format, start: instant(dates.first, time), venue, summary, free });
    } else if (times.length) {
      const until = run ? readDates(run)?.last : null;
      if (run && !until) continue;
      add({
        title, format, venue, summary, free, start: instant(dates.first, times[0]),
        // The programme gives an exhibition's last day but no closing hour.
        end: until ? instant(until, '23:59') : times[1] ? instant(dates.last, times[1]) : null, endIsDay: Boolean(until),
      });
    } else if (!venue) {
      // Street concerts: a performer line followed by "21.30 - İskele Meydanı".
      lines.slice(at + 1).forEach((line, index, rest) => {
        const stage = line.match(/^(\d{1,2}[.:]\d{2})\s*[-–]\s*(\p{L}.+)$/u);
        const performer = rest[index - 1];
        if (stage && performer && !readTimes(performer).length) {
          add({ title: `${title}: ${performer}`, format, start: instant(dates.first, readTimes(stage[1])[0]), venue: stage[2], free });
        }
      });
    }
  }
  return events;
}

export const programmeUrls = (sitemap) => [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url.trim())
  .filter((url) => pagePattern.test(url))
  .sort((a, b) => Number(b.match(pagePattern)[1]) - Number(a.match(pagePattern)[1]));

export async function readCanakkale({ getText, previous = [] }) {
  const listed = programmeUrls(await getText(`${site}/sitemap.xml`)).slice(0, 2);
  // Pages of earlier months are read again while one of their exhibitions is still open.
  const pages = [...new Set([...listed, ...previous.map(({ sourceUrl }) => sourceUrl).filter((url) => pagePattern.test(url))])];
  if (!pages.length) throw new Error('Çanakkale programı bulunamadı.');
  const events = [];
  for (const url of pages) {
    const html = await getText(url, { missingOk: !listed.includes(url) });
    if (html === null) continue;
    const found = parseProgramme(html, url);
    if (!found.length) throw new Error(`Program okunamadı, sayfa düzeni değişmiş olabilir: ${url}`);
    events.push(...found);
  }
  return events;
}
