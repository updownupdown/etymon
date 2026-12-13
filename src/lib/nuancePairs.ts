export interface NuanceGroup {
  id: string;
  words: { word: string; note: string }[];
}

const NUANCE_BY_WORD = new Map<string, NuanceGroup>();
let hydratedCount = 0;

export function hydrateNuanceGroups(groups: NuanceGroup[]): void {
  if (!Array.isArray(groups) || groups.length === 0 || groups.length === hydratedCount) return;
  NUANCE_BY_WORD.clear();
  for (const group of groups) {
    for (const item of group.words) {
      NUANCE_BY_WORD.set(item.word.toLowerCase(), group);
    }
  }
  hydratedCount = groups.length;
}

export function getNuanceGroupForWord(wordId: string): NuanceGroup | null {
  return NUANCE_BY_WORD.get(wordId.toLowerCase()) || null;
}
