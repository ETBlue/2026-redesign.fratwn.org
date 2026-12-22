// Reads the shared content and the opinion authors, and joins them on href.
// Topic groups are our own proposal (示意), made from words in the titles.
import { readFileSync } from 'node:fs';
const root = new URL('../../data/', import.meta.url);
export const shared = JSON.parse(readFileSync(new URL('shared.json', root), 'utf8'));
export const authors = JSON.parse(readFileSync(new URL('opinion-authors.json', root), 'utf8'));
const byHref = new Map(authors.map((a) => [a.href, a]));

// Order matters: a piece goes to the first topic whose words match its title.
export const TOPICS = [
  { id: 'defense', zh: '國防與民防', en: 'Defense and civil defense',
    words: ['備戰', '兵役', '徵兵', '國防', '民防', '軍', '飛彈', '海馬士', '自衛', '戰爭', '槍枝', '自強', '能戰', '韌性', '斬首', '雖遠必誅', '不可攻', '自助'] },
  { id: 'sovereignty', zh: '主權與正名', en: 'Sovereignty and Taiwan’s name',
    words: ['正名', '主權', '獨立', '台灣之名', '紀年', '國慶', '一中', '中華民國', '聯合國', '二七五八', '台灣人', '九二', '一邊一國', '自決', '台獨', '奧運', '民國', '台語'] },
  { id: 'parties', zh: '國會與政黨', en: 'Parliament and parties',
    words: ['國民黨', '民眾黨', '在野', '立委', '國會', '罷免', '藍白', '韓國瑜', '鄭麗文', '朱立倫', '侯友宜', '侯趙', '馬英九', '馬辦', '柯文哲', '預算', '民進黨', '國、眾', '國眾', '翁曉玲', '公投', '四投', '選舉', '選民', '選後', '參選', '選對', '投給', '夏立言', '龍應台', '政院', '傅崐萁', '卓榮泰', '呂禮詩', '823', '民意', '少數執政', '單一選區'] },
  { id: 'government', zh: '總統與施政', en: 'The president and the government',
    words: ['賴總統', '賴清德', '蔡總統', '蔡英文', '小英', '總統', '執政', '新閣', '部長', '郭智輝', '吳釗燮', '舵手', '前朝官員', '政務官', '陸委會'] },
  { id: 'allies', zh: '美日與國際', en: 'The US, Japan and the world',
    words: ['美國', '美日', '美台', '台美', '美法', '美議員', '美中', '川普', '拜登', '川習', '拜習', '日本', '台日', '日華', '日韓', '安倍', '高市', '岸田', '石破', '台灣關係法', '歐', '英國', '德國', '澳', '以色列', '烏克蘭', '波蘭', '立陶宛', '龐皮歐', '魯比歐', '菲律賓', '索馬利蘭', '義大利', '荷蘭', '南韓', '李在明', '第一島鏈', '國際', '世界', '伊朗', '布林肯', '裴洛西', '孟加拉', '諾魯', '緬甸', '查理柯克', '賀錦麗', '南海', '麥克強生', '華盛頓', '歐巴馬', '喜馬拉雅'] },
  { id: 'china', zh: '中國威脅', en: 'The threat from China',
    words: ['中國', '中共', '習近平', '反共', '抗共', '防共', '親共', '統促會', '香港', '匪諜', '惡霸', '紙老虎', '滲透', '獨夫', '獨裁', '烏魯木齊', '敵國', '敵對', '民族團結法', '假專家'] },
  { id: 'society', zh: '經濟、能源與社會', en: 'Economy, energy and society',
    words: ['台積電', '半導體', '能源', '貿易', 'CPTPP', '萊豬', '豬', '核四', '藻礁', '減碳', '氣候', '年金', '勞動', '人才', '醫療', '健保', '防疫', '疫苗', '體育', '世界盃', '教育', '燃氣', '糧食', '醫', '媒體', '電視', '經濟', '財經', '企業', '環保', '大火', '強震', '救災', '郵票', '言論自由', '曹興誠'] },
];
// Titles where the first matching word gives the wrong topic.
const FIX = { '伊朗戰爭凸顯能源多元化': 'society', '總統為生存考量所有可能選項': 'government', '揮向內外敵對勢力的組合拳': 'government', '花蓮救災亂象': 'parties', '期待台灣有正當的右派': 'parties' };
export const OTHER = { id: 'other', zh: '其他', en: 'Other' };

export function topicOf(title) {
  const t = title.replace(/【[^】]*】/g, '');
  for (const [k, id] of Object.entries(FIX)) if (t.includes(k)) return TOPICS.find((x) => x.id === id);
  for (const topic of TOPICS) if (topic.words.some((w) => t.includes(w))) return topic;
  return OTHER;
}

export const host = (href) => { try { return new URL(href).host; } catch { return ''; } };
export const OUTLET = {
  'talk.ltn.com.tw': '自由時報 自由廣場',
  'news.ltn.com.tw': '自由時報',
  'ec.ltn.com.tw': '自由財經',
  'vigormedia.tw': '銳傳媒',
  'www.peoplenews.tw': '民報',
  'www.businesstoday.com.tw': '今周刊',
  'www.taipeitimes.com': 'Taipei Times',
};
export const OUTLET_EN = { 'talk.ltn.com.tw': 'Liberty Times', 'www.taipeitimes.com': 'Taipei Times' };

// One row per piece, in one language.
export function pieces(locale) {
  // The source lists one English piece twice. Keep the first copy of each link.
  const seen = new Set();
  const items = shared.opinions[locale].items.filter((i) => !i.href || (seen.has(i.href) ? false : seen.add(i.href)));
  return items.map((i) => {
    const a = byHref.get(i.href) || {};
    const ok = a.status === 'ok';
    const date = (ok && a.date) || i.date || a.date || null;
    return {
      title: i.title.trim(), cleanTitle: i.title.trim().replace(/^【福和觀點】/, '').trim(), href: i.href, kind: i.kind,
      image: i.image || null, date, author: ok ? a.author : null, role: ok ? a.role : null,
      host: host(i.href), outlet: OUTLET[host(i.href)] || null, topic: topicOf(i.title),
    };
  });
}

// ---- Events --------------------------------------------------------------
// shared.json lists every event (date, section, hero, titles). The report text
// of each event is read from src/content/events/<dir>/, the site's own files.
const EV_ROOT = new URL('../../../../src/content/events/', import.meta.url);
const read = (dir, file) => { try { return readFileSync(new URL(`${dir}/${file}`, EV_ROOT), 'utf8'); } catch { return null; } };
const unq = (s) => s.trim().replace(/^"(.*)"$/s, '$1').replace(/\\"/g, '"');
function md(dir, locale) {
  const t = read(dir, `${locale}.md`);
  if (!t) return null;
  const m = t.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  const fm = {};
  for (const line of m[1].split('\n')) { const k = line.match(/^(\w+):\s*(.*)$/); if (k) fm[k[1]] = unq(k[2]); }
  return { ...fm, paras: m[2].split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean) };
}
export function eventSource(dir) {
  const y = read(dir, 'event.yaml') || '';
  const links = [...y.matchAll(/- url: (\S+)\n\s+source: (.+)/g)].map((x) => ({ url: x[1], source: x[2].trim() }));
  const end = y.match(/^dateEnd: "?([\d-]+)/m);
  const gallery = [...y.matchAll(/^  - (\S+\.(?:jpe?g|png))$/gim)].map((x) => x[1]);
  return { dateEnd: end ? end[1] : null, links, gallery, zh: md(dir, 'zh-tw'), en: md(dir, 'en'), ja: md(dir, 'ja') };
}
