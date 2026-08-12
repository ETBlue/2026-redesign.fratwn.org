import { describe, it, expect } from 'vitest';
import {
  parseEvents, parseChineseDate, parseChineseDates, assignSlugs, yamlEscape,
} from '../scripts/migrate-legacy.mjs';

describe('assignSlugs', () => {
  // The real collision: both start 2026-04-11, in different sections and files.
  const corpus = () => [
    { legacyId: '2026041113', section: 'domestic', date: '2026-04-11', title: '福和會2026民防聯合演訓' },
    { legacyId: '20260411', section: 'international', date: '2026-04-11', title: '「民主之盾」論壇' },
    { legacyId: null, section: 'domestic', date: '2025-07-04', title: '甲活動' },
    { legacyId: null, section: 'domestic', date: '2025-07-04', title: '乙活動' },
  ];

  it('lets the event whose legacy id is its start date keep the unsuffixed slug', () => {
    const events = corpus();
    assignSlugs(events);
    // International.html#20260411 is a real inbound deep link. If this ever flips,
    // that link silently lands on the wrong event.
    expect(events.find((e) => e.legacyId === '20260411').slug).toBe('20260411');
  });

  it('suffixes the other same-day event and records an alias for it', () => {
    const events = corpus();
    const aliases = assignSlugs(events);
    expect(events.find((e) => e.legacyId === '2026041113').slug).toBe('20260411-2');
    expect(aliases).toEqual({ '2026041113': '20260411-2' });
  });

  it('records no alias when every legacy id is already its start date', () => {
    const events = [{ legacyId: '20260502', section: 'domestic', date: '2026-05-02', title: 'x' }];
    expect(assignSlugs(events)).toEqual({});
  });

  it('assigns the same slugs regardless of input order', () => {
    const fingerprint = (evs) =>
      evs.slice().sort((a, b) => a.title.localeCompare(b.title))
        .map((e) => `${e.title}=${e.slug}`).join('|');

    const forward = corpus();
    const backward = corpus().reverse();
    assignSlugs(forward);
    assignSlugs(backward);
    expect(fingerprint(backward)).toBe(fingerprint(forward));
  });
});

describe('parseChineseDate', () => {
  it('parses a zero-padded date', () => {
    expect(parseChineseDate('2026年05月02日')).toBe('2026-05-02');
  });
  it('parses an unpadded date', () => {
    expect(parseChineseDate('2025年3月7日')).toBe('2025-03-07');
  });
  it('returns null when there is no date', () => {
    expect(parseChineseDate('近期舉辦')).toBeNull();
  });
});

// Range forms taken verbatim from the legacy files.
describe('parseChineseDates', () => {
  it('returns no end for a single date', () => {
    expect(parseChineseDates('2026年05月02日')).toEqual({ date: '2026-05-02', dateEnd: null });
  });

  it('parses a tilde range with both years written out', () => {
    expect(parseChineseDates('2019年2月27日~2019年3月2日')).toEqual({
      date: '2019-02-27', dateEnd: '2019-03-02',
    });
  });

  it('parses a 、 range', () => {
    expect(parseChineseDates('2019年8月31日、2019年9月1日')).toEqual({
      date: '2019-08-31', dateEnd: '2019-09-01',
    });
  });

  it('parses a 至 range whose end omits the year', () => {
    expect(parseChineseDates('2019年2月17日 至3月2日')).toEqual({
      date: '2019-02-17', dateEnd: '2019-03-02',
    });
  });

  it('parses a range whose end omits both year and month', () => {
    expect(parseChineseDates('2026年4月11日至13日')).toEqual({
      date: '2026-04-11', dateEnd: '2026-04-13',
    });
  });

  // The compact form, where 日 appears only once after the second day. All five
  // of these are real lines from the legacy files, and an earlier draft of the
  // regex matched none of them — silently dropping the events as undated.
  it.each([
    ['2026年04月11-13日', '2026-04-11', '2026-04-13'],
    ['2021年3月27~28日', '2021-03-27', '2021-03-28'],
    ['2023年8月24~28日', '2023-08-24', '2023-08-28'],
    ['2025年4月26-27日', '2025-04-26', '2025-04-27'],
    ['2021年3月27、28兩日', '2021-03-27', '2021-03-28'],
  ])('parses the compact range %s', (text, date, dateEnd) => {
    expect(parseChineseDates(text)).toEqual({ date, dateEnd });
  });

  it('does not mistake a trailing time for an end date', () => {
    expect(parseChineseDates('2019年8月31日 11:30')).toEqual({
      date: '2019-08-31', dateEnd: null,
    });
  });

  it('ignores a later date that is not adjacent to the first', () => {
    expect(parseChineseDates('2019年8月31日兩日，邀集亞太各國於2020年1月1日再度集會')).toEqual({
      date: '2019-08-31', dateEnd: null,
    });
  });

  it('drops an end that is not after the start', () => {
    expect(parseChineseDates('2019年8月31日~2019年8月31日')).toEqual({
      date: '2019-08-31', dateEnd: null,
    });
  });

  // Translated (EN/JP) pages never use 年月日 — they write dates as
  // "YYYY.M.D", sometimes zero-padded, sometimes with a trailing dot, and
  // sometimes with a compact same-month end day. Real lines from the legacy
  // EN/JP files; an earlier draft only tried FULL_DATE, which matches none
  // of them, so every translated page parsed to zero events.
  it.each([
    ['2025.10.18', '2025-10-18', null],
    ['2025.1.6.', '2025-01-06', null], // trailing dot ignored
    ['2019.02.27', '2019-02-27', null], // zero-padded
    ['2025.4.26-27', '2025-04-26', '2025-04-27'], // compact range
    ['2022.3.2.', '2022-03-02', null],
  ])('parses the dot-format date %s', (text, date, dateEnd) => {
    expect(parseChineseDates(text)).toEqual({ date, dateEnd });
  });

  it('does not mistake a version-like string for a dot-format date', () => {
    expect(parseChineseDates('1.2.3')).toBeNull();
  });
});

describe('parseChineseDate (dot format)', () => {
  it('parses a dot-format date via the same fallback as parseChineseDates', () => {
    expect(parseChineseDate('2025.10.18')).toBe('2025-10-18');
  });
});

describe('yamlEscape', () => {
  it('leaves a plain string unquoted', () => {
    expect(yamlEscape('自由時報')).toBe('自由時報');
  });

  it('quotes a string containing a colon', () => {
    expect(yamlEscape('報導: 標題')).toBe(JSON.stringify('報導: 標題'));
  });

  // The real bug: a link label that wraps across a line break in the source
  // markup, e.g. Domestic.html's id="2026041113" block, which has
  // "新唐人電視台報導·\n之一". Writing that raw into a YAML scalar produces
  // a malformed event.yaml. yamlEscape must detect and quote/escape it
  // regardless of whether the caller already normalised the whitespace.
  it('quotes a string containing an embedded newline', () => {
    const label = '新唐人電視台報導·\n之一';
    expect(yamlEscape(label)).toBe(JSON.stringify(label));
  });
});

const html = `
<div class="comming" id="recent">近期舉辦</div>
<!--■■■
<div id="2026____"><p class="title">______________</p>
<article><b>2026年_月_日<br></b><p></p></article></div>
-->
<div id="20260502"><p class="title" style="line-height:120%;">數位平台反詐欺治理國是論壇</p>
<article><b>2026年05月02日<br></b>
<p>第一段。</p><p>第二段。</p>
<a target="_blank" href="https://example.com/a"><p>自由時報</p></a>
</article>
<img src="images/20260502_01.jpg" alt="x" style="float: left;"/>
<a href="images/20260502_02.jpg"><img src="images/20260502_02.jpg" class="thumbnail"/></a>
</div>
<div id="20260502"><p class="title">數位平台反詐欺治理國是論壇</p>
<article><b>2026年05月02日<br></b><p>第一段。</p></article>
<img src="images/20260502_01.jpg" style="float: left;"/>
</div>
`;

describe('parseEvents', () => {
  const events = parseEvents(html, 'domestic');

  it('skips blocks inside HTML comments', () => {
    expect(events.find((e) => e.slug.includes('____'))).toBeUndefined();
  });

  it('deduplicates the desktop/mobile copies', () => {
    expect(events).toHaveLength(1);
  });

  it('keeps the first occurrence', () => {
    expect(events[0].body).toContain('第二段。');
  });

  it('reports drift between copies', () => {
    expect(events[0].drift).toBe(true);
  });

  it('derives the slug from the start date, not the legacy id', () => {
    expect(events[0].slug).toBe('20260502');
    expect(events[0].legacyId).toBe('20260502');
  });

  it('extracts the date', () => {
    expect(events[0].date).toBe('2026-05-02');
  });

  it('extracts the title', () => {
    expect(events[0].title).toBe('數位平台反詐欺治理國是論壇');
  });

  it('extracts the hero as the non-thumbnail image', () => {
    expect(events[0].hero).toBe('20260502_01.jpg');
  });

  it('puts the hero first in the gallery, then thumbnails in order', () => {
    expect(events[0].gallery).toEqual(['20260502_01.jpg', '20260502_02.jpg']);
  });

  it('extracts external links with their label as source', () => {
    expect(events[0].links).toEqual([{ url: 'https://example.com/a', source: '自由時報' }]);
  });

  it('does not treat gallery anchors as report links', () => {
    expect(events[0].links.every((l) => !l.url.includes('images/'))).toBe(true);
  });
});

// The real markup, verbatim from Domestic.html's id="2026041113" block: the
// link label wraps across a line break, "新唐人電視台報導·\n之一".
const wrappedLabelHtml = `
<div id="20260411"><p class="title">福和會2026民防聯合演訓</p>
<article><b>2026年04月11日<br></b>
<p>正文。</p>
<a target="_blank" href="https://example.com/report"><p>新唐人電視台報導·
之一</p></a>
</article>
<img src="images/20260411_01.jpg" style="float: left;"/>
</div>
`;

describe('parseEvents (link label normalization)', () => {
  const events = parseEvents(wrappedLabelHtml, 'domestic');

  it('collapses a link label that wraps across a line break into one line', () => {
    expect(events[0].links).toEqual([
      { url: 'https://example.com/report', source: '新唐人電視台報導· 之一' },
    ]);
  });
});
