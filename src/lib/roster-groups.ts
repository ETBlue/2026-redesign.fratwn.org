// src/lib/roster-groups.ts
// The roster in groups by role. The group comes from each person's role in
// the TW Mandarin file and from `died`; nothing is added to the data.
import type { Locale } from './locale';

export const ROSTER_GROUPS = ['chair', 'vice', 'executive', 'director', 'supervisor', 'memory'] as const;
export type RosterGroup = (typeof ROSTER_GROUPS)[number];

export const ROSTER_GROUP_LABEL: Record<RosterGroup, Record<Locale, string>> = {
  chair: { 'zh-tw': '理事長', ja: '会長', en: 'Chairman' },
  vice: { 'zh-tw': '副理事長', ja: '副会長', en: 'Vice Chairmen' },
  executive: { 'zh-tw': '常務理事', ja: '常務理事', en: 'Executive Directors' },
  director: { 'zh-tw': '理事', ja: '理事', en: 'Directors' },
  supervisor: { 'zh-tw': '監事', ja: '監事', en: 'Supervisors' },
  memory: { 'zh-tw': '追思', ja: '追悼', en: 'In memory' },
};

/**
 * The group of one person. `role` is the TW Mandarin role, for example
 * 理事長, 終身榮譽理事長‧常務理事, 副秘書長‧理事, 常務監事.
 */
export function rosterGroup(role: string, died: boolean): RosterGroup {
  if (died) return 'memory';
  if (role.includes('監事')) return 'supervisor';
  if (role.includes('副理事長')) return 'vice';
  if (role.includes('理事長')) return 'chair';
  if (role.includes('常務理事')) return 'executive';
  if (role.includes('理事')) return 'director';
  throw new Error(`roster: no group for the role "${role}". Add a rule to rosterGroup().`);
}

/** Runs of neighbours with the same group, in the given order: `[group, first index, last index]`. */
export function groupRuns(groups: readonly RosterGroup[]): [RosterGroup, number, number][] {
  const runs: [RosterGroup, number, number][] = [];
  groups.forEach((g, i) => {
    const last = runs[runs.length - 1];
    if (last && last[0] === g) last[2] = i;
    else runs.push([g, i, i]);
  });
  return runs;
}
