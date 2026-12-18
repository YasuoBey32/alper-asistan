// Gündem brifingi: açık Türkçe RSS kaynaklarından başlık toplar. Uydurma yok; sadece gelen başlıklar.
import { XMLParser } from 'fast-xml-parser';
import { fetchText, cached } from '../lib/http.js';

export const FEEDS = [
  { id: 'trt', name: 'TRT Haber', url: 'https://www.trthaber.com/manset_articles.rss' },
  { id: 'aa', name: 'Anadolu Ajansı', url: 'https://www.aa.com.tr/tr/rss/default?cat=guncel' },
  { id: 'bbc', name: 'BBC Türkçe', url: 'https://feeds.bbci.co.uk/turkce/rss.xml' },
  { id: 'dw', name: 'DW Türkçe', url: 'https://rss.dw.com/rdf/rss-tur-all' },
  { id: 'hurriyet', name: 'Hürriyet', url: 'https://www.hurriyet.com.tr/rss/gundem' },
];

const parser = new XMLParser({ ignoreAttributes: true, processEntities: true, htmlEntities: true, cdataPropName: false });

const clean = (s) => String(s ?? '')
  .replace(/<!\[CDATA\[|\]\]>/g, '')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ')
  .trim();

function itemsOf(doc) {
  const rss = doc.rss?.channel?.item;
  const rdf = doc['rdf:RDF']?.item;
  const atom = doc.feed?.entry;
  return [].concat(rss || rdf || atom || []);
}

async function readFeed(feed, perSource) {
  const xml = await fetchText(feed.url, { timeout: 8000 });
  const doc = parser.parse(xml);
  return itemsOf(doc)
    .map((it) => ({
      title: clean(it.title),
      link: clean(typeof it.link === 'object' ? it.link?.href ?? '' : it.link),
      published: clean(it.pubDate || it['dc:date'] || it.published || ''),
      source: feed.name,
    }))
    .filter((it) => it.title)
    .slice(0, perSource);
}

export async function getNewsBriefing({ perSource = 4, sources } = {}) {
  const n = Math.min(Math.max(Number(perSource) || 4, 1), 10);
  const chosen = sources?.length ? FEEDS.filter((f) => sources.includes(f.id)) : FEEDS;
  return cached(`news:${n}:${chosen.map((f) => f.id).join(',')}`, 10 * 60 * 1000, async () => {
    const results = await Promise.allSettled(chosen.map((f) => readFeed(f, n)));
    const headlines = [];
    const failed = [];
    results.forEach((r, i) => {
      if (r.status === 'fulfilled') headlines.push(...r.value);
      else failed.push(chosen[i].name);
    });
    return {
      fetchedAt: new Date().toISOString(),
      sources: chosen.filter((f) => !failed.includes(f.name)).map((f) => f.name),
      failedSources: failed,
      headlines,
    };
  });
}

// Anahtarsız (DEMO) özet: her kaynaktan ilk başlıkları okunabilir metne çevirir.
export function briefingText(data, perSource = 2) {
  if (!data.headlines.length) return 'Şu an haber kaynaklarına ulaşamadım.';
  const bySource = {};
  for (const h of data.headlines) (bySource[h.source] ||= []).push(h.title);
  const lines = Object.entries(bySource).map(([src, titles]) =>
    `${src}: ${titles.slice(0, perSource).join(' — ')}`);
  return `Gündemden başlıklar.\n${lines.join('\n')}`;
}
