// src/lib/at-the-table.ts
//
// The guests who sat at 福和會's table: speakers, panellists and officials that
// an event's own report names, with the role the report gives them.
//
// **This is a curated list, not a guess.** Every entry was copied by hand from
// one event's zh-tw.md. `source` is an exact piece of that text, and
// tests/at-the-table.test.ts checks, for every entry:
//
//   - the event exists, and `source` appears in its zh-tw prose;
//   - `name` and every piece of `role` appear inside `source`;
//   - `latin`, when given, appears inside `source` too;
//   - the place is named in `source` (美 for the US, 日 for Japan, and so on).
//
// So nothing here can say more than the report says. The role is the report's
// wording at the time of the event, not a title today.
//
// Two kinds of entry:
//
//   guest   — somebody who came to an event 福和會 held in Taiwan. The source
//             never says 拜訪 or 拜會.
//   abroad  — somebody a 福和會 delegation met abroad: a host it called on
//             (the source says 拜訪 or 拜會), or a fellow player at an event
//             abroad that 福和會 joined as a delegation (the report says 率團).
//
// The two are shown apart, so nobody a delegation called on is presented as
// a guest at 福和會's table. Somebody the report only mentions is not listed.
//
// The names and roles are TW Mandarin in all three locales. The en and ja
// pages print them with lang="zh-Hant", the same treatment an untranslated
// event gets.
import type { Locale } from './locale';

export type Place = 'tw' | 'us' | 'jp' | 'kr' | 'ph' | 'eu';
export type GuestKind = 'guest' | 'abroad';

export interface Guest {
  /** The event directory name, as in src/content/events/. */
  event: string;
  /** The name as the report writes it. */
  name: string;
  /** The name in Latin letters, only where the report itself gives it. */
  latin?: string;
  /** The role, in pieces that each appear in `source`. Printed joined. */
  role: readonly string[];
  /** Where the guest came from, as the report says. */
  place: Place;
  /** A guest at 福和會's own event, or somebody met abroad. See above. */
  kind: GuestKind;
  /** The words of the report this entry is taken from. */
  source: string;
}

/** The words that show a place is named in a source. See the test. */
export const PLACE_EVIDENCE: Record<Place, readonly string[]> = {
  tw: ['台灣', '臺灣', '台大', '總統府', '立法委員', '內政部', '外交部', '國安會', '國防研究院', '遠景基金會', '副總統'],
  us: ['美'],
  jp: ['日本', '京都', '滋賀', '大臣'],
  kr: ['韓'],
  ph: ['菲律賓'],
  eu: ['歐洲', '歐盟', '荷蘭', '烏克蘭'],
};

export const PLACE_LABEL: Record<Place, Record<Locale, string>> = {
  tw: { 'zh-tw': '台灣', ja: '台湾', en: 'Taiwan' },
  us: { 'zh-tw': '美國', ja: 'アメリカ', en: 'United States' },
  jp: { 'zh-tw': '日本', ja: '日本', en: 'Japan' },
  kr: { 'zh-tw': '韓國', ja: '韓国', en: 'South Korea' },
  ph: { 'zh-tw': '菲律賓', ja: 'フィリピン', en: 'Philippines' },
  eu: { 'zh-tw': '歐洲', ja: 'ヨーロッパ', en: 'Europe' },
};

/** The order places are shown in: Taiwan's partners first, Taiwan last. */
export const PLACE_ORDER: readonly Place[] = ['us', 'jp', 'kr', 'ph', 'eu', 'tw'];

const S_20191214_JP =
  '日本講者有：日本國際問題研究專家藤井嚴喜教授、前海上自衛隊護衛艦隊司令官金田秀昭將軍、前仙台市長梅原克彥';
const S_20191214_TW =
  '台灣講者包括：台灣駐歐盟前任大使高英茂、前無任所大使楊黃美幸、國安會前副秘書長張旭成';
const S_20250106 =
  '二度邀請美國前國務卿龐培歐來台發表專題演講，並請來台大政治系明居正教授、立法委員陳冠廷、歐洲價值安全中心執行長楊雅嚳(Jakub Janda)';
const S_20260411 =
  '邀集美國、日本、韓國、菲律賓等國國防戰略專家，包括前美國印太司令部陸軍司令佛林（Charles A. Flynn）、前日本自衛隊統合幕僚長岩崎茂、前韓美聯合司令部副司令任浩永、前菲律賓陸軍副司令李奧戴夫圭尼德';
const S_20250426 =
  '聯訓活動並邀請到多位國際友人蒞臨，包括日本台灣交流協會台北事務所大橋秀夫主任、荷蘭駐台辦事處Jikkie Verlare、加拿大駐台北貿易辦事處、烏克蘭自由民主聯盟東亞主席馬幕楊';
const S_20230701 =
  '由總統府秘書長林佳龍博士開幕致詞，邀請戰略學者：明居正教授、賴怡忠博士、郭育仁教授，美籍訪問學者吉耐獅';
const S_20230824 = '再前往東京拜訪經濟保障大臣高市早苗與參眾議員';

export const GUESTS: readonly Guest[] = [
  // 2026-04-11 「民主之盾：第一島鏈全社會韌性合作」國際論壇
  { event: '20260411', name: '佛林', latin: 'Charles A. Flynn', role: ['前美國印太司令部陸軍司令'], place: 'us', kind: 'guest', source: S_20260411 },
  { event: '20260411', name: '岩崎茂', role: ['前日本自衛隊統合幕僚長'], place: 'jp', kind: 'guest', source: S_20260411 },
  { event: '20260411', name: '任浩永', role: ['前韓美聯合司令部副司令'], place: 'kr', kind: 'guest', source: S_20260411 },
  { event: '20260411', name: '李奧戴夫圭尼德', role: ['前菲律賓陸軍副司令'], place: 'ph', kind: 'guest', source: S_20260411 },
  { event: '20260411', name: '林佳龍', role: ['外交部長'], place: 'tw', kind: 'guest', source: '外交部長林佳龍於開幕致詞指出' },

  // 2026-02-05 台灣民防架構探討論壇
  { event: '20260205', name: '林右昌', role: ['前內政部長'], place: 'tw', kind: 'guest', source: '論壇中邀請前內政部長林右昌' },

  // 2025-04-26 福和會2025民防聯合演訓
  { event: '20250426', name: '馬士元', role: ['內政部', '次長'], place: 'tw', kind: 'guest', source: '聯訓開訓典禮由內政部馬士元次長、福和會理事長陳彥升博士致詞' },
  { event: '20250426', name: '大橋秀夫', role: ['日本台灣交流協會台北事務所', '主任'], place: 'jp', kind: 'guest', source: S_20250426 },
  { event: '20250426', name: 'Jikkie Verlare', role: ['荷蘭駐台辦事處'], place: 'eu', kind: 'guest', source: S_20250426 },
  { event: '20250426', name: '馬幕楊', role: ['烏克蘭自由民主聯盟東亞主席'], place: 'eu', kind: 'guest', source: S_20250426 },

  // 2025-01-06 「邁向世界永久和平：美台的共同使命」論壇
  { event: '20250106', name: '龐培歐', role: ['美國前國務卿'], place: 'us', kind: 'guest', source: S_20250106 },
  { event: '20250106', name: '楊雅嚳', latin: 'Jakub Janda', role: ['歐洲價值安全中心執行長'], place: 'eu', kind: 'guest', source: S_20250106 },
  { event: '20250106', name: '明居正', role: ['台大政治系', '教授'], place: 'tw', kind: 'guest', source: S_20250106 },
  { event: '20250106', name: '陳冠廷', role: ['立法委員'], place: 'tw', kind: 'guest', source: S_20250106 },

  // 2024-07-12 日本戰略研究論壇「台灣海峽危機政策模擬」兵棋推演
  { event: '20240712', name: '賴怡忠', role: ['遠景基金會執行長'], place: 'tw', kind: 'abroad', source: '遠景基金會執行長賴怡忠扮演台灣總統的角色' },
  { event: '20240712', name: '李喜明', role: ['國防研究院戰略諮詢委員'], place: 'tw', kind: 'abroad', source: '國防研究院戰略諮詢委員李喜明代表台灣主推' },

  // 2024-04-13 台灣關係法45週年福和會論壇
  { event: '20240413', name: '蕭美琴', role: ['副總統'], place: 'tw', kind: 'guest', source: '副總統蕭美琴表示' },
  { event: '20240413', name: '余茂春', role: ['美國前國務卿中國政策顧問'], place: 'us', kind: 'guest', source: '美國前國務卿中國政策顧問余茂春以預錄影片演說和回覆福和會事前提問' },

  // 2023-08-24 福和會2023訪日
  { event: '20230824', name: '高市早苗', role: ['經濟保障大臣'], place: 'jp', kind: 'abroad', source: S_20230824 },
  { event: '20230824', name: '門川大作', role: ['京都市', '市長'], place: 'jp', kind: 'abroad', source: '24日拜會京都市，門川大作市長身著和服正裝接待' },
  { event: '20230824', name: '三日月大造', role: ['滋賀縣', '知事'], place: 'jp', kind: 'abroad', source: '前往拜會滋賀縣三日月大造知事' },

  // 2023-07-01 福和會2023國安論壇
  { event: '20230701', name: '吉耐獅', role: ['美籍訪問學者'], place: 'us', kind: 'guest', source: S_20230701 },
  { event: '20230701', name: '郭育仁', role: ['教授'], place: 'tw', kind: 'guest', source: S_20230701 },

  // 2019-12-14 「強化日本與台灣策略夥伴關係」國際論壇
  { event: '20191214', name: '藤井嚴喜', role: ['日本國際問題研究專家'], place: 'jp', kind: 'guest', source: S_20191214_JP },
  { event: '20191214', name: '金田秀昭', role: ['前海上自衛隊護衛艦隊司令官'], place: 'jp', kind: 'guest', source: S_20191214_JP },
  { event: '20191214', name: '高英茂', role: ['台灣駐歐盟前任大使'], place: 'tw', kind: 'guest', source: S_20191214_TW },
  { event: '20191214', name: '張旭成', role: ['國安會前副秘書長'], place: 'tw', kind: 'guest', source: S_20191214_TW },
];

/** The people one event's report names, in the order of the list above. */
export function guestsForEvent(event: string, list: readonly Guest[] = GUESTS): Guest[] {
  return list.filter((g) => g.event === event);
}

/** Only one kind of entry. */
export function ofKind(kind: GuestKind, list: readonly Guest[] = GUESTS): Guest[] {
  return list.filter((g) => g.kind === kind);
}

/** The role as printed: the pieces joined with nothing between them. */
export function roleText(g: Guest): string {
  return g.role.join('');
}

/**
 * The guests grouped by place, in PLACE_ORDER, each person once. A person who
 * came to more than one event keeps the newest event (the list is newest first).
 */
export function guestsByPlace(list: readonly Guest[] = ofKind('guest')): { place: Place; guests: Guest[] }[] {
  const seen = new Set<string>();
  const unique = list.filter((g) => (seen.has(g.name) ? false : (seen.add(g.name), true)));
  return PLACE_ORDER.map((place) => ({ place, guests: unique.filter((g) => g.place === place) }))
    .filter((group) => group.guests.length > 0);
}

/** The heading of the people block on an event page, per kind. */
export const EVENT_GUESTS_HEADING: Record<GuestKind, Record<Locale, string>> = {
  guest: { 'zh-tw': '在座來賓', ja: '主な来賓', en: 'At the table' },
  abroad: { 'zh-tw': '出訪交流', ja: '訪問先での交流', en: 'Met on this visit' },
};

/** The line under it. True for every entry: the roles are the report's words. */
export const EVENT_GUESTS_NOTE: Record<Locale, string> = {
  'zh-tw': '姓名與職稱依本會活動報導。',
  ja: '氏名と肩書は本会の活動報告の記載どおりです（台湾華語）。',
  en: 'Names and titles as written in our event report, in Taiwanese Mandarin.',
};

/** The home page section. */
export const HOME_GUESTS_HEADING: Record<Locale, string> = {
  'zh-tw': '座上賓',
  ja: '円卓の来賓',
  en: 'Guests at our table',
};

export const HOME_GUESTS_LEDE: Record<Locale, string> = {
  'zh-tw': '來到本會論壇、演講與演訓的國內外政策專家、退役將領與官員。姓名與職稱依各場活動報導，旁註活動日期。',
  ja: '本会のフォーラム、講演、演習に参加した国内外の政策専門家、退役将官、政府関係者です。氏名と肩書は各活動の報告の記載どおりで（台湾華語）、活動の日付を添えています。',
  en: 'Policy experts, retired generals and officials from Taiwan and abroad who came to our forums, talks and drills. Names and titles are as written in each event report, in Taiwanese Mandarin, with the date of the event.',
};

/** The smaller group under it: people met on delegation visits abroad. */
export const HOME_ABROAD_HEADING: Record<Locale, string> = {
  'zh-tw': '出訪交流',
  ja: '訪問先での交流',
  en: 'Met on our visits abroad',
};

export const HOME_ABROAD_LEDE: Record<Locale, string> = {
  'zh-tw': '本會代表團出訪時拜會或同場交流的對象。',
  ja: '本会の代表団が海外で訪問した方、同じ場で交流した方です。',
  en: 'People our delegations called on, or worked beside, abroad.',
};

/** The label before the names on a listing row, per kind. */
export const GUEST_LINE_LABEL: Record<GuestKind, Record<Locale, string>> = {
  guest: { 'zh-tw': '在座', ja: '来賓', en: 'With' },
  abroad: { 'zh-tw': '出訪', ja: '訪問', en: 'Met' },
};
