import { describe, it, expect } from 'vitest';
import { eventSchema, proseSchema } from '../src/content/schema';

const valid = {
  date: '2026-05-02',
  section: 'domestic',
  gallery: ['20260502_01.jpg', '20260502_02.jpg'],
  links: [{ url: 'https://example.com/a', source: '自由時報' }],
};

describe('eventSchema', () => {
  it('accepts a well-formed event', () => {
    expect(eventSchema.parse(valid)).toMatchObject({ date: '2026-05-02' });
  });

  it('defaults hero to the first gallery image', () => {
    expect(eventSchema.parse(valid).hero).toBe('20260502_01.jpg');
  });

  it('defaults links to an empty array', () => {
    const { links, ...noLinks } = valid;
    expect(eventSchema.parse(noLinks).links).toEqual([]);
  });

  it('rejects a date that is not YYYY-MM-DD', () => {
    expect(() => eventSchema.parse({ ...valid, date: '2026/05/02' })).toThrow();
  });

  it('rejects a Date object, so no timezone coercion can occur', () => {
    expect(() => eventSchema.parse({ ...valid, date: new Date() })).toThrow();
  });

  it('accepts an optional dateEnd for a multi-day event', () => {
    expect(eventSchema.parse({ ...valid, dateEnd: '2026-05-04' }).dateEnd).toBe('2026-05-04');
  });

  it('leaves dateEnd undefined for a single-day event', () => {
    expect(eventSchema.parse(valid).dateEnd).toBeUndefined();
  });

  it('rejects a dateEnd before date', () => {
    expect(() => eventSchema.parse({ ...valid, dateEnd: '2026-05-01' })).toThrow();
  });

  it('rejects a dateEnd equal to date, which should simply be omitted', () => {
    expect(() => eventSchema.parse({ ...valid, dateEnd: '2026-05-02' })).toThrow();
  });

  it('rejects an unknown section', () => {
    expect(() => eventSchema.parse({ ...valid, section: 'about' })).toThrow();
  });

  it('rejects an empty gallery', () => {
    expect(() => eventSchema.parse({ ...valid, gallery: [] })).toThrow();
  });

  it('rejects a relative report link', () => {
    expect(() =>
      eventSchema.parse({ ...valid, links: [{ url: '/local', source: 'x' }] })
    ).toThrow();
  });
});

describe('proseSchema', () => {
  it('defaults translation to human', () => {
    expect(proseSchema.parse({ title: '福和會七週年年會' }).translation).toBe('human');
  });

  it('accepts the ai state', () => {
    expect(proseSchema.parse({ title: 'x', translation: 'ai' }).translation).toBe('ai');
  });

  it('rejects an unknown translation state', () => {
    expect(() => proseSchema.parse({ title: 'x', translation: 'machine' })).toThrow();
  });
});
