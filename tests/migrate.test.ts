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

  it('keeps a press link out of the prose, so its label is not printed twice', () => {
    expect(events[0].body).not.toContain('自由時報');
  });

  it('keeps a <p><a>label</a></p> press link out of the prose too', () => {
    const [e] = parseEvents(
      `<div id="20260503"><p class="title">t</p><article><b>2026年05月03日<br></b>` +
        `<p>正文。</p><p><a href="https://example.com/b">中央社報導</a></p>` +
        `<p>見 <a href="https://example.com/c">此處</a> 說明。</p></article>` +
        `<img src="images/20260503_01.jpg"/></div>`,
      'domestic',
    );
    expect(e.body).toBe('正文。\n\n見 此處 說明。');
    expect(e.links.map((l) => l.source)).toEqual(['中央社報導', '此處']);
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

// The real bug: 2022-03-02's desktop and mobile copies both lack an id, and
// their titles drifted by one character ("龐培歐" vs "培歐"), so the old
// `${date}::${title}` dedup key hashed them to two different events and
// minted a spurious 20220302-2. Neither block has a legacyId here either, so
// the fallback key must fall through to the shared gallery image instead.
const driftedTitleHtml = `
<div><p class="title">福和會歡迎美國前國務卿龐培歐訪台</p>
<article><b>2022年3月2日<br></b><p>正文一。</p></article>
<img src="images/20220303_07.jpg" style="float: left;"/>
</div>
<div><p class="title">福和會歡迎美前國務卿培歐訪台</p>
<article><b>2022年3月2日<br></b><p>正文一。</p></article>
<img src="images/20220303_07.jpg" style="float: left;"/>
</div>
`;

describe('parseEvents (dedup on drifted titles)', () => {
  const events = parseEvents(driftedTitleHtml, 'domestic');

  it('merges same-date same-section same-gallery blocks into one event, keyed by the shared image rather than the drifted title', () => {
    expect(events).toHaveLength(1);
  });

  it('flags the merged event as drifted', () => {
    expect(events[0].drift).toBe(true);
  });
});

// The real bug: "PCT" and "mobileT" are the ids of the desktop/mobile layout
// *containers*, not events — but every event block nested directly inside one
// picked up that same id as its own legacyId (no more-specific id was set),
// so translations for unrelated events all collided into byLegacyId.get('PCT')
// and byLegacyId.get('mobileT'). A plausible legacy event id always starts
// with a run of digits (the date); a bare word must not be treated as one.
const containerIdHtml = `
<div id="PCT"><p class="title">場站活動</p>
<article><b>2022年1月27日<br></b><p>正文。</p></article>
<img src="images/20220127_01.jpg" style="float: left;"/>
</div>
`;

describe('parseEvents (layout container ids are not legacy ids)', () => {
  const events = parseEvents(containerIdHtml, 'domestic');

  it('does not treat a non-numeric container id as the legacyId', () => {
    expect(events[0].legacyId).toBeNull();
  });
});

// The real bug: 2020-04-28's two copies share an identical title and body,
// but reference *different* lead images (20190428_1.jpg vs 20190428_3.jpg —
// an apparent legacy filename typo carried into both). Neither copy has a
// legacyId, so the gallery-based fallback key alone hashes them to two
// different events. An exact title match within the same date+section is
// also sufficient evidence of identity, and must merge them even though the
// gallery signal disagrees.
const matchingTitleDifferentGalleryHtml = `
<div><p class="title">福和會捐贈防護衣及防護面罩助日本防疫</p>
<article><b>2020年4月28日<br></b><p>正文。</p></article>
<img src="images/20190428_1.jpg" style="float: left;"/>
</div>
<div><p class="title">福和會捐贈防護衣及防護面罩助日本防疫</p>
<article><b>2020年4月28日<br></b><p>正文。</p></article>
<img src="images/20190428_3.jpg" style="float: left;"/>
</div>
`;

describe('parseEvents (dedup on matching title despite differing gallery)', () => {
  const events = parseEvents(matchingTitleDifferentGalleryHtml, 'domestic');

  it('merges same-date same-section same-title blocks into one event even though the lead image differs', () => {
    expect(events).toHaveLength(1);
  });

  it('does not flag identical title+body copies as drifted', () => {
    expect(events[0].drift).toBeFalsy();
  });
});

// A variant of the "asymmetric legacy id" case: only one copy carries the
// legacy id (the other has none at all, e.g. no id attribute), and the two
// copies also disagree on their lead image — so the id-bearing copy and the
// id-less copy can only be linked via their matching title. The merge must
// still happen, and the surviving event must keep the real legacy id.
const asymmetricIdDifferentGalleryHtml = `
<div id="20220115"><p class="title">場站活動</p>
<article><b>2022年1月15日<br></b><p>正文。</p></article>
<img src="images/20220115_a.jpg" style="float: left;"/>
</div>
<div><p class="title">場站活動</p>
<article><b>2022年1月15日<br></b><p>正文。</p></article>
<img src="images/20220115_b.jpg" style="float: left;"/>
</div>
`;

describe('parseEvents (asymmetric legacy id, differing gallery, linked by title)', () => {
  const events = parseEvents(asymmetricIdDifferentGalleryHtml, 'domestic');

  it('merges the id-bearing and id-less copies into one event', () => {
    expect(events).toHaveLength(1);
  });

  it('keeps the real legacy id on the surviving event', () => {
    expect(events[0].legacyId).toBe('20220115');
  });
});

// Two genuinely different events sharing a date, section, and even a title
// prefix pattern must NOT merge just because they are close in the file.
// Different titles and different galleries mean no signal links them.
const legitimateSameDayHtml = `
<div><p class="title">福和會10月憲政研討會</p>
<article><b>2019年10月27日<br></b><p>正文一。</p></article>
<img src="images/d01.jpg" style="float: left;"/>
</div>
<div><p class="title">福和會慶祝晚宴</p>
<article><b>2019年10月27日<br></b><p>正文二。</p></article>
<img src="images/n01.jpg" style="float: left;"/>
</div>
`;

describe('parseEvents (legitimate distinct events sharing a date are not merged)', () => {
  const events = parseEvents(legitimateSameDayHtml, 'domestic');

  it('keeps both events separate', () => {
    expect(events).toHaveLength(2);
  });
});

// ---------------------------------------------------------------------------
// The flat shape.
//
// Real markup from legacy/International2019EN.html and legacy/Domestic2019.html:
// no wrapper around an event at all. The title, the article and the photos are
// siblings, and a div styled lightseagreen is the only thing between one event
// and the next. The second event's lead photo sits BEFORE its title.
//
// Everything sits inside one container div, and that container has a p.title as
// a direct child, so it looks exactly like a wrapper. Reading it as one told us
// the page held a single event with every photo on it.
const flatHtml = `
<div id="Dtitle"><div id="PCT">
<img src="images/FRAlogo.png"/>
<p class="title" id="F1214">「強化日本與台灣策略夥伴關係」國際論壇</p>
<article><b>2019.12.14<br></b><p>正文一。</p></article>
<img src="images/20191214_SB.jpg"/>
<a href="images/20191214_2.jpg"><img class="thumbnail" src="images/20191214_2.jpg"/></a>
<div style="clear:both; background-color: lightseagreen; width: 100%;height: 5px;"></div>
<img src="images/JCAPC2019_01.jpg"/>
<p class="title" id="J2019">J-CPAC 2019</p>
<article><b>2019.8.31 ~ 2019.9.1<br></b><p>正文二。</p></article>
<a href="images/JCPAC2019_04.jpg"><img class="thumbnail" src="images/JCPAC2019_04.jpg"/></a>
</div></div>
`;

describe('parseEvents (the flat shape, with no wrapper per event)', () => {
  const events = parseEvents(flatHtml, 'international');

  it('splits the run into one event per lightseagreen rule', () => {
    expect(events.map((e) => e.date)).toEqual(['2019-12-14', '2019-08-31']);
  });

  it('does not read the container as one event holding every photo', () => {
    // The container div has a p.title as a direct child. Before the fix it
    // parsed as a single event whose gallery was the whole page.
    expect(events).toHaveLength(2);
    expect(events[0].gallery).toEqual(['20191214_SB.jpg', '20191214_2.jpg']);
  });

  it('gives the second event the lead photo printed before its title', () => {
    expect(events[1].hero).toBe('JCAPC2019_01.jpg');
  });

  it('leaves the page furniture above the first title out of every gallery', () => {
    // FRAlogo.png is the site logo. It belongs to no event, and as gallery[0]
    // it would be rendered as the hero photo.
    for (const e of events) expect(e.gallery).not.toContain('FRAlogo.png');
  });

  it('takes the anchor from the title, since there is no wrapper to carry it', () => {
    expect(events.map((e) => e.anchor)).toEqual(['F1214', 'J2019']);
  });

  it('does not turn a non-numeric anchor into a legacy id', () => {
    // A legacy id becomes a slug and a redirect target. "F1214" is neither.
    for (const e of events) expect(e.legacyId).toBeNull();
  });
});

// The old pages put the anchor on the p.title even when a wrapper exists.
const wrapperWithTitleAnchorHtml = `
<div><p class="title" id="FRA1027d">福和會10月憲政研討會</p>
<article><b>2019年10月27日<br></b><p>正文。</p></article>
<img src="images/d01.jpg"/>
</div>
`;

describe('parseEvents (a wrapper with no id of its own)', () => {
  it('falls back to the title’s id, so the event is not left anchorless', () => {
    const [event] = parseEvents(wrapperWithTitleAnchorHtml, 'domestic');
    expect(event.anchor).toBe('FRA1027d');
  });
});

// Real markup from legacy/Domestic2019.html: the wrapper closes after the first
// two photos, and the rest of the photos sit in a sibling div before the rule.
// The second photo has no class="thumbnail". The social icons follow the last
// event with no rule in between.
const photosAfterWrapperHtml = `
<div><p class="title" id="FRA0822GG">怪怪貿易有限公司參訪</p>
<article><b>2019年8月22日<br></b><p>正文。</p></article>
<img src="images/G&GLOGO.jpg"/>
<img src="images/20190822_1.jpg"/> </div>
<div>
<img src="images/20190822_12.jpg"/>
<a href="images/20190822_2.jpg"><img src="images/20190822_2.jpg" class="thumbnail"/></a> </div>
<div style="background-color: lightseagreen; width: 100%;height: 5px;"></div>
<div><p class="title" id="FRA0317">「迷失的台灣財經政策」座談會</p>
<article><b>2019年3月17日<br></b><p>正文。</p></article>
<img src="images/20190317_1.jpg"/> </div>
<div><a href="images/20190317_2.jpg"><img src="images/20190317_2.jpg" class="thumbnail"/></a></div>
<div class="footlogo"><img src="images/FRAlogo.png"/></div>
<img src="images/facebook.svg"/>
`;

describe('parseEvents (photos outside the wrapper, and photos that are not thumbnails)', () => {
  const events = parseEvents(photosAfterWrapperHtml, 'domestic');

  it('keeps every photo of the event, in page order, the hero first', () => {
    expect(events[0].hero).toBe('G&GLOGO.jpg');
    expect(events[0].gallery).toEqual([
      'G&GLOGO.jpg', '20190822_1.jpg', '20190822_12.jpg', '20190822_2.jpg',
    ]);
  });

  it('stops at the rule, so the next event keeps its own photos only', () => {
    expect(events[1].gallery).toEqual(['20190317_1.jpg', '20190317_2.jpg']);
  });

  it('leaves the icons and the logo at the foot of the page out', () => {
    for (const e of events) {
      expect(e.gallery).not.toContain('facebook.svg');
      expect(e.gallery).not.toContain('FRAlogo.png');
    }
  });
});

// Real markup from legacy/Domestic2023.html: two different events carry the
// same id. The first one's id is wrong (its date is 1 July), the second one's
// is right.
const sharedIdHtml = `
<div id="20230413"><p class="title">福和會2023國安論壇</p>
<article><b>2023年7月1日<br></b><p>正文一。</p></article>
<img src="images/20230701_04.jpg"/></div>
<div id="20230413"><p class="title">福和會能源戰略參訪</p>
<article><b>2023年4月13日<br></b><p>正文二。</p></article>
<img src="images/20230413_03.jpg"/></div>
`;

describe('parseEvents (one id on two events of different dates)', () => {
  const events = parseEvents(sharedIdHtml, 'domestic');

  it('keeps both events', () => {
    expect(events.map((e) => e.date)).toEqual(['2023-07-01', '2023-04-13']);
  });

  it('gives the plain date slug to the event whose date matches the id', () => {
    const aliases = assignSlugs(events);
    expect(events.map((e) => e.slug)).toEqual(['20230701', '20230413']);
    // The old page's #20230413 lands on the first block that carries it.
    expect(aliases).toEqual({ '20230413': '20230701' });
  });
});
