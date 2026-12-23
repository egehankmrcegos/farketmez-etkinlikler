// İzmir Büyükşehir Belediyesi open data, CC BY 4.0: https://acikveri.bizizmir.com/tr/license
// The record has no district field, so only events that name one of ours are taken.
import { fold, formatOf, isCancelled, plainText, shorten } from './text.mjs';

const api = 'https://openapi.izmir.bel.tr/api/ibb/kultursanat/etkinlikler';
const districts = ['Bergama', 'Dikili'];

const instant = (value) => {
  const time = Date.parse(/(Z|[+-]\d\d:\d\d)$/.test(value ?? '') ? value : `${value}+03:00`);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
};

export function normalizeIzmir(raw) {
  const title = plainText(raw?.Adi);
  const venue = plainText(raw?.EtkinlikMerkezi);
  const startAt = instant(raw?.EtkinlikBaslamaTarihi);
  const endAt = instant(raw?.EtkinlikBitisTarihi);
  const words = fold(`${title} ${venue}`).split(/[^\p{L}]+/u);
  const district = districts.find((name) => words.includes(fold(name)));
  if (!raw?.Id || !title || !venue || !startAt || !district || !/^[\w-]+$/.test(raw.EtkinlikUrl ?? '') || isCancelled(title)) return null;
  return {
    id: `izmir-${raw.Id}`, title, format: formatOf(raw.Tur) ?? formatOf(title), category: null,
    summary: shorten(plainText(raw.KisaAciklama)), startAt, endAt: endAt > startAt ? endAt : null,
    venue, address: null, neighborhood: null, district, city: 'İzmir', point: null,
    isFree: raw.UcretsizMi === true, ticketUrl: /^https:\/\//.test(raw.BiletSatisLinki ?? '') ? raw.BiletSatisLinki : null,
    sourceName: 'İzmir Büyükşehir Belediyesi (CC BY 4.0)', sourceUrl: `https://kultursanat.izmir.bel.tr/Etkinlikler/${raw.EtkinlikUrl}`, updatedAt: null,
  };
}

export async function readIzmir({ getText }) {
  const records = JSON.parse(await getText(api));
  if (!Array.isArray(records)) throw new Error('İzmir etkinlik verisi okunamadı.');
  return records.map(normalizeIzmir).filter(Boolean);
}
