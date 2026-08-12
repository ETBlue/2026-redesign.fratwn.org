import { DEFAULT_LOCALE, htmlLang, type Locale } from './locale';

export type ProseState = 'native' | 'ai' | 'fallback';

export interface ResolvedProse {
  state: ProseState;
  locale: Locale;
  lang: string;
  entryId: string;
}

export function resolveProse(
  id: string,
  requested: Locale,
  availableIds: ReadonlySet<string>,
  translationOf: (entryId: string) => 'human' | 'ai' | undefined,
): ResolvedProse {
  const wanted = `${id}/${requested}`;

  if (availableIds.has(wanted)) {
    const kind = translationOf(wanted) ?? 'human';
    return {
      state: kind === 'ai' ? 'ai' : 'native',
      locale: requested,
      lang: htmlLang(requested),
      entryId: wanted,
    };
  }

  const fallback = `${id}/${DEFAULT_LOCALE}`;
  if (!availableIds.has(fallback)) {
    throw new Error(
      `"${id}" has no zh-tw source. Every event and page needs a zh-tw.md; ` +
        `it is what every other locale falls back to.`,
    );
  }

  return {
    state: 'fallback',
    locale: DEFAULT_LOCALE,
    lang: htmlLang(DEFAULT_LOCALE),
    entryId: fallback,
  };
}
