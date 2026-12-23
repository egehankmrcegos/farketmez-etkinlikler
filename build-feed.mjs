import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { buildFeed, createClient } from './feed.mjs';

// The published feed tells which older pages still hold a running event. A first run has none (404).
async function previousFeed(url) {
  if (!url) return null;
  const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Önceki liste okunamadı: ${response.status}`);
  return response.json();
}

const coverage = JSON.parse(await readFile(new URL('./coverage.json', import.meta.url), 'utf8'));
const previous = await previousFeed(process.env.FEED_URL);
// Any failure above or below stops the run, so the last complete feed stays online.
const feed = await buildFeed({ getText: createClient(), previous });
await mkdir(new URL('./public/', import.meta.url), { recursive: true });
await writeFile(new URL('./public/events.json', import.meta.url), JSON.stringify(feed));

const counts = Object.groupBy(feed.events, ({ city, district }) => `${city} / ${district}`);
for (const [city, districts] of Object.entries(coverage)) {
  for (const district of districts) console.log(`${city} / ${district}: ${counts[`${city} / ${district}`]?.length ?? 0}`);
}
