// src/lib/not-found.ts
//
// The words and the links of the 404 page (src/pages/404.astro).
//
// The host serves one file, `404.html`, for every unknown address, in any
// language and at any depth. So the page holds its message in all three
// languages, and each link is written in full from the base path.
//
// The sentences here are new interface text. The names of the pages are not
// new: they come from the tables the rest of the site uses, so the 404 page
// cannot call a page by another name than the menu does.
import { HOME_LABEL } from './breadcrumb';
import type { Locale } from './locale';
import { SITE_NAV } from './site-nav';
import { VALUES_TAB_LABEL, VALUES_TAB_PATH } from './values-tabs';

export interface NotFoundText {
  /** The page's title: the `h1`, and the first part of `<title>`. */
  title: string;
  /** One sentence: what happened. */
  lede: string;
  /** The line above the links. */
  hint: string;
}

export const NOT_FOUND: Record<Locale, NotFoundText> = {
  'zh-tw': {
    title: '找不到這個頁面',
    lede: '這個網址沒有對應的頁面。頁面可能已經搬移，或是網址有誤。',
    hint: '可以從這些頁面繼續：',
  },
  ja: {
    title: 'ページが見つかりません',
    lede: 'このアドレスにはページがありません。ページが移動したか、アドレスが正しくない可能性があります。',
    hint: '次のページからご覧ください。',
  },
  en: {
    title: 'Page not found',
    lede: 'There is no page at this address. The page may have moved, or the address may be wrong.',
    hint: 'You can go on from one of these pages:',
  },
};

/** The name of the organisation in `<title>`, as on every other page. */
export const NOT_FOUND_SITE_NAME = '福和會';

/** `<title>` of the 404 page in one language. */
export function notFoundTitle(locale: Locale): string {
  return `${NOT_FOUND[locale].title} — ${NOT_FOUND_SITE_NAME}`;
}

export interface NotFoundLink {
  /** Path under the locale root, with its trailing slash; `''` is the home page. */
  path: string;
  label: string;
  /** Set when the label is TW Mandarin on a ja or en page. */
  lang?: 'zh-Hant';
}

/**
 * The pages the 404 page offers: the home page, 十分鐘知天下, the two event
 * sections and 關於本會.
 */
export function notFoundLinks(locale: Locale): NotFoundLink[] {
  const nav = (href: string) => {
    const item = SITE_NAV[locale].find((i) => i.href === href);
    if (!item) throw new Error(`not-found: the main menu has no item ${href}`);
    return { path: item.href, label: item.label };
  };
  return [
    { path: '', label: HOME_LABEL[locale] },
    // 十分鐘知天下 keeps its TW Mandarin name in every language.
    {
      path: VALUES_TAB_PATH.dailyNews,
      label: VALUES_TAB_LABEL.dailyNews[locale],
      ...(locale !== 'zh-tw' && VALUES_TAB_LABEL.dailyNews[locale] === VALUES_TAB_LABEL.dailyNews['zh-tw'] ? { lang: 'zh-Hant' as const } : {}),
    },
    nav('domestic/'),
    nav('international/'),
    nav('about/'),
  ];
}

/**
 * The language of an unknown address: the first part of the path after the
 * base path, when it is `ja` or `en`. Any other address is TW Mandarin, the
 * default language of the site.
 *
 * The 404 page runs the same rule in the browser (the script in
 * src/pages/404.astro); this copy is here so the rule has tests.
 */
export function localeOfPath(pathname: string, basePrefix = ''): Locale {
  const rest = basePrefix && pathname.startsWith(`${basePrefix}/`) ? pathname.slice(basePrefix.length) : pathname;
  const first = rest.split('/')[1];
  return first === 'ja' || first === 'en' ? first : 'zh-tw';
}
