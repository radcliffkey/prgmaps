import { colorizeAll } from './colors';
import { makeDistrict } from './plan';
import { EMPTY_PLAN, type Geo, type KuCode, type Plan } from './types';

/** Presets in menu order. */
export const PRESET_IDS = ['empty', 'currentMc', 'onePerKu'] as const;
export type PresetId = (typeof PRESET_IDS)[number];

const collator = new Intl.Collator('cs', { numeric: true });

/** "Praha 1" … "Praha 22" first (numerically), then "Praha-Běchovice" … alphabetically. */
export function compareMcNames(a: string, b: string): number {
  const na = /^Praha \d+$/.test(a);
  const nb = /^Praha \d+$/.test(b);
  return na === nb ? collator.compare(a, b) : na ? -1 : 1;
}

/** One district per group (named by its key), in `order`, coloured so that neighbours differ. */
function fromGroups(groups: Map<string, KuCode[]>, geo: Geo, order: (a: string, b: string) => number): Plan {
  const names = [...groups.keys()].sort(order);
  const districts = names.map((name, i) => makeDistrict(i + 1, name, '#000000'));
  const assign: Record<KuCode, string> = {};
  names.forEach((name, i) => {
    for (const kod of groups.get(name) ?? []) assign[kod] = districts[i]!.id;
  });
  return colorizeAll({ districts, assign }, geo);
}

export function presetPlan(id: PresetId, geo: Geo): Plan {
  switch (id) {
    case 'empty':
      return EMPTY_PLAN;
    case 'currentMc': {
      // Today's MČ, approximated: each k.ú. goes to the MČ covering most of its area.
      const groups = new Map<string, KuCode[]>();
      for (const ku of geo.kus) {
        const list = groups.get(ku.mcMajority);
        if (list) list.push(ku.kod);
        else groups.set(ku.mcMajority, [ku.kod]);
      }
      return fromGroups(groups, geo, compareMcNames);
    }
    case 'onePerKu':
      return fromGroups(new Map(geo.kus.map((ku) => [ku.nazev, [ku.kod]])), geo, collator.compare);
  }
}
