// docs/concepts/tools/data.mjs
// Collects the real content the concepts use into docs/concepts/data/shared.json.
//   node --experimental-strip-types docs/concepts/tools/data.mjs
// Text is copied as found. Nothing is rewritten.
import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';
import { SLOGANS } from '../../../src/lib/slogan.ts';
import { VALUE_POINTS, VALUE_QUOTE } from '../../../src/lib/value-points.ts';

const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const CONTENT = join(REPO, 'src/content');
const LOCALES = ['zh-tw', 'ja', 'en'];

const readYaml = async (p) => yaml.load(await readFile(p, 'utf8'));
const tryRead = async (p) => { try { return await readFile(p, 'utf8'); } catch { return null; } };

// Split a Markdown file on its first two "---" lines: front matter, then body.
function splitMarkdown(text) {
  const lines = text.split('\n');
  if (lines[0].trim() !== '---') return { frontMatter: {}, body: text };
  const end = lines.findIndex((l, i) => i > 0 && l.trim() === '---');
  if (end < 0) return { frontMatter: {}, body: text };
  return {
    frontMatter: yaml.load(lines.slice(1, end).join('\n')) ?? {},
    body: lines.slice(end + 1).join('\n'),
  };
}
const readMarkdown = async (p) => {
  const text = await tryRead(p);
  return text === null ? null : splitMarkdown(text);
};
const byLocale = async (folder) => {
  const out = {};
  for (const loc of LOCALES) {
    const md = await readMarkdown(join(folder, `${loc}.md`));
    if (md) out[loc] = md;
  }
  return out;
};
const dirs = async (p) => (await readdir(p, { withFileTypes: true }))
  .filter((e) => e.isDirectory()).map((e) => e.name).sort();

// The one event shown in full.
const EVENT = '20250426';
const eventDir = join(CONTENT, 'events', EVENT);
const event = { dir: EVENT, ...(await readYaml(join(eventDir, 'event.yaml'))), text: await byLocale(eventDir) };

// Every event, newest first.
const events = [];
for (const name of await dirs(join(CONTENT, 'events'))) {
  const folder = join(CONTENT, 'events', name);
  const meta = await readYaml(join(folder, 'event.yaml'));
  const title = {};
  for (const [loc, md] of Object.entries(await byLocale(folder))) {
    if (md.frontMatter.title) title[loc] = md.frontMatter.title;
  }
  events.push({ dir: name, date: meta.date, section: meta.section, hero: meta.hero, title });
}
events.sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.dir.localeCompare(a.dir));

const day = await readYaml(join(CONTENT, 'daily-news/days/2026/20260110.yaml'));
const archive = await readYaml(join(CONTENT, 'daily-news/archive.yaml'));

const opinions = {};
for (const loc of LOCALES) opinions[loc] = await readYaml(join(CONTENT, 'opinions', `${loc}.yaml`));

const quiz = await readMarkdown(join(CONTENT, 'pages/left-or-right/zh-tw.md'));

const people = [];
for (const name of await dirs(join(CONTENT, 'people'))) {
  const folder = join(CONTENT, 'people', name);
  people.push({ dir: name, person: await readYaml(join(folder, 'person.yaml')), text: await byLocale(folder) });
}
const about = { pages: await byLocale(join(CONTENT, 'pages/about')), people };

const shared = {
  slogan: SLOGANS,
  valuePoints: { points: VALUE_POINTS, quote: VALUE_QUOTE },
  event,
  events,
  day,
  dailyCount: archive.items.length,
  opinions,
  quiz,
  about,
};

const out = fileURLToPath(new URL('../data/shared.json', import.meta.url));
await mkdir(fileURLToPath(new URL('../data/', import.meta.url)), { recursive: true });
await writeFile(out, JSON.stringify(shared, null, 2) + '\n');
console.log(`wrote ${out}`);
