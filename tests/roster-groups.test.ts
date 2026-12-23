// The roster in groups by role.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rosterGroup, groupRuns, ROSTER_GROUPS, ROSTER_GROUP_LABEL } from '../src/lib/roster-groups';

const root = fileURLToPath(new URL('../src/content/people/', import.meta.url));

describe('rosterGroup', () => {
  it('reads the group from the TW Mandarin role', () => {
    expect(rosterGroup('理事長', false)).toBe('chair');
    expect(rosterGroup('終身榮譽理事長‧常務理事', false)).toBe('chair');
    expect(rosterGroup('副理事長', false)).toBe('vice');
    expect(rosterGroup('常務理事', false)).toBe('executive');
    expect(rosterGroup('副秘書長‧理事', false)).toBe('director');
    expect(rosterGroup('理事', false)).toBe('director');
    expect(rosterGroup('常務監事', false)).toBe('supervisor');
    expect(rosterGroup('監事', false)).toBe('supervisor');
  });
  it('a member who died is in the memory group, whatever the role', () => {
    expect(rosterGroup('發起人', true)).toBe('memory');
    expect(rosterGroup('榮譽常務理事', true)).toBe('memory');
  });
  it('refuses a role it does not know', () => {
    expect(() => rosterGroup('顧問', false)).toThrow(/no group/);
  });
});

describe('groupRuns', () => {
  it('joins neighbours of one group', () => {
    expect(groupRuns(['chair', 'chair', 'memory', 'vice', 'vice', 'vice'])).toEqual([['chair', 0, 1], ['memory', 2, 2], ['vice', 3, 5]]);
  });
});

describe('the 22 people', () => {
  const people = readdirSync(root).filter((d) => /^\d+$/.test(d)).sort().map((id) => {
    const role = readFileSync(`${root}${id}/zh-tw.md`, 'utf8').match(/^role:\s*"(.*)"/m)![1];
    const died = /^died:/m.test(readFileSync(`${root}${id}/person.yaml`, 'utf8'));
    return rosterGroup(role, died);
  });
  it('every person has a group, and each group sits together at the table', () => {
    const runs = groupRuns(people);
    expect(runs.map((r) => r[0])).toEqual(['chair', 'memory', 'vice', 'executive', 'director', 'supervisor']);
    expect(runs.map((r) => r[2] - r[1] + 1)).toEqual([2, 2, 2, 3, 10, 3]);
  });
  it('every group has a label in each language', () => {
    for (const g of ROSTER_GROUPS) for (const l of ['zh-tw', 'ja', 'en'] as const) expect(ROSTER_GROUP_LABEL[g][l]).toBeTruthy();
  });
});
