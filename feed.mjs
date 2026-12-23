// Merges the public sources into the small feed the app reads.
import { readCanakkale } from './canakkale.mjs';
import { readIzmir } from './izmir.mjs';

export const sources = [readCanakkale, readIzmir];

// Without an end time an event leaves the list when it starts.
export const isOver = ({ startAt, endAt }, now) => Date.parse(endAt ?? startAt) <= now;

export function createClient(fetcher = fetch) {
  return async function getText(url, { missingOk = false } = {}) {
    const response = await fetcher(url, { headers: { 'User-Agent': 'etkinlik-listesi/1.0' }, signal: AbortSignal.timeout(20000) });
    if (missingOk && [404, 410].includes(response.status)) return null;
    if (!response.ok) throw new Error(`${url} yanıtı: ${response.status}`);
    return response.text();
  };
}

// A failing source stops the run, so the last complete feed stays online.
export async function buildFeed({ getText, readers = sources, previous = null, now = Date.now() }) {
  const current = (previous?.events ?? []).filter((event) => !isOver(event, now));
  const lists = await Promise.all(readers.map((read) => read({ getText, previous: current })));
  const events = new Map(lists.flat().filter((event) => !isOver(event, now)).map((event) => [event.id, event]));
  return {
    version: 1,
    generatedAt: new Date(now).toISOString(),
    events: [...events.values()].sort((a, b) => a.startAt.localeCompare(b.startAt) || a.id.localeCompare(b.id)),
  };
}
