import { DEFAULT_LOCALE, htmlLang, type Locale } from './locale';

export type ProseState = 'native' | 'ai' | 'fallback';

export interface ResolvedProse {
  state: ProseState;
  locale: Locale;
  lang: string;
  entryId: string;
}

export function resolveProse(
  eventId: string,
  requested: Locale,
  availableIds: ReadonlySet<string>,
  translationOf: (entryId: string) => 'human' | 'ai' | undefined,
): ResolvedProse {
  const wanted = `${eventId}/${requested}`;

  if (availableIds.has(wanted)) {
    const kind = translationOf(wanted) ?? 'human';
    return {
      state: kind === 'ai' ? 'ai' : 'native',
      locale: requested,
      lang: htmlLang(requested),
      entryId: wanted,
    };
  }

  const fallback = `${eventId}/${DEFAULT_LOCALE}`;
  if (!availableIds.has(fallback)) {
    throw new Error(
      `Event "${eventId}" has no zh-tw prose. Every event must have zh-tw.md; ` +
        `it is the source every other locale falls back to.`,
    );
  }

  return {
    state: 'fallback',
    locale: DEFAULT_LOCALE,
    lang: htmlLang(DEFAULT_LOCALE),
    entryId: fallback,
  };
}
