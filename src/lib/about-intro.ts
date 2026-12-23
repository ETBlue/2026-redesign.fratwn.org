// src/lib/about-intro.ts
//
// The introduction on the first page of 關於本會: five short parts.
//
//   who    the name, the legal form, the members
//   why    the purpose
//   when   the founding
//   how    the kinds of work, each linked to its part of the site
//   what   the six points of 保守價值. The points are in ./value-points.ts and
//          the slogan before them in ./slogan.ts; this file holds only the
//          sentence that names their source
//
// Every sentence is made from texts the organisation has published: the
// 福和會章程 (src/assets/publications/FRAregulation2024.pdf, articles 1, 2, 6
// and 7 and its head lines), the page of the founding press conference
// (src/content/events/20181210/), the timeline (src/content/pages/about/),
// the 十分鐘知天下 page (src/content/pages/daily-news/) and the slogan
// (./slogan.ts). The sentences shorten those texts and add no fact.
//
// The ja and en texts follow the TW Mandarin text sentence for sentence.
import type { Locale } from './locale';

export const INTRO_PARTS = ['who', 'why', 'when', 'how', 'what'] as const;
export type IntroPart = (typeof INTRO_PARTS)[number];

export interface IntroText {
  /** The short heading of the part. */
  label: string;
  /** The sentences, one paragraph each. */
  text: readonly string[];
}

export const ABOUT_INTRO: Record<Locale, Record<IntroPart, IntroText>> = {
  'zh-tw': {
    who: {
      label: '本會',
      text: [
        '福和會（Formosa Republican Association）為依法設立、非以營利為目的之社會團體，主管機關為內政部。',
        '會員分為個人會員與團體會員，皆須贊同本會宗旨。',
      ],
    },
    why: {
      label: '宗旨',
      text: [
        '福和會希望對外成為台灣與國際保守社會溝通的橋樑，對內推動減少政府管制、降低不必要稅負、勞動鬆綁等促進自由市場運作的政策。',
        '章程所載宗旨為：宣揚美國等自由民主國家傳統價值理念；提倡基督精神與企業治國理念；振興經濟繁榮台灣，邁向富裕國家。',
      ],
    },
    when: {
      label: '創立',
      text: [
        '2018年12月10日，福和會舉行宣布創立記者會，自此開始進行籌備。',
        '福和會章程於民國108年（2019年）7月11日經內政部准予備查。',
      ],
    },
    how: {
      label: '會務',
      text: [
        '福和會舉辦論壇與座談會，參與國際保守組織的會議與交流，發表保守觀點與聲明，並發行會刊與論壇文集。',
        '另有「十分鐘知天下」：每天十分鐘，洞悉國際脈動。',
      ],
    },
    what: {
      label: '主張',
      text: ['以下六點摘自本會〈保守價值〉。'],
    },
  },
  ja: {
    who: {
      label: '本会',
      text: [
        '福和会（Formosa Republican Association）は、法に基づいて設立された非営利の社会団体で、主管機関は内政部です。',
        '会員には個人会員と団体会員があり、いずれも本会の趣旨に賛同することが条件です。',
      ],
    },
    why: {
      label: '趣旨',
      text: [
        '福和会は、対外的には台湾と国際保守社会をつなぐ架け橋となること、国内では政府規制の削減、不要な税負担の軽減、労働規制の緩和など、自由市場の働きを促す政策を進めることを目指しています。',
        '会則に定める趣旨は、米国など自由民主国家の伝統的な価値理念を広めること、キリスト教精神と企業による治国の理念を提唱すること、経済を振興して台湾を繁栄させ、豊かな国へ進むことです。',
      ],
    },
    when: {
      label: '設立',
      text: [
        '2018年12月10日、福和会は創設発表の記者会見を開き、ここから準備を始めました。',
        '福和会の会則は、2019年7月11日に内政部の備査を受けました。',
      ],
    },
    how: {
      label: '活動',
      text: [
        '福和会は、フォーラムや座談会を開催し、各国の保守団体の会議や交流に参加し、保守の視点と声明を発表し、会報とフォーラム文集を発行しています。',
        'また「十分鐘知天下」では、毎日10分で国際情勢を伝えています。',
      ],
    },
    what: {
      label: '主張',
      text: ['以下の6点は、本会の「保守的価値」からの抜粋です。'],
    },
  },
  en: {
    who: {
      label: 'Who we are',
      text: [
        'Formosa Republican Association (FRA, 福和會) is a social organisation established under the law and not for profit. Its supervising authority is the Ministry of the Interior.',
        'Its members are individuals and organisations. All of them agree with its purpose.',
      ],
    },
    why: {
      label: 'Purpose',
      text: [
        'FRA hopes to be a bridge between Taiwan and the international conservative society. At home it promotes policies that help the free market work: less government control, lower unnecessary taxes and looser labour rules.',
        'Its charter names three purposes: to spread the traditional values of free and democratic countries such as the United States; to advocate the Christian spirit and the idea of running the country in an enterprise spirit; and to revive the economy, so that Taiwan prospers and becomes a wealthy country.',
      ],
    },
    when: {
      label: 'Founding',
      text: [
        'On 10 December 2018 FRA held the press conference that declared its founding. Preparation began from that day.',
        'The Ministry of the Interior put the FRA charter on record on 11 July 2019.',
      ],
    },
    how: {
      label: 'Work',
      text: [
        'FRA holds forums and seminars, takes part in the meetings and exchanges of conservative organisations in other countries, publishes points of view and statements, and issues a magazine and forum papers.',
        'It also publishes 十分鐘知天下: the news of the world in ten minutes a day.',
      ],
    },
    what: {
      label: 'Values',
      text: ['The six points below are taken from FRA’s page on conservative values.'],
    },
  },
};
