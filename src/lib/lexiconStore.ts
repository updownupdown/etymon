import type {
  CollectionsData,
  IndexEntry,
  KinshipPuzzle,
  LexiconManifest,
  OriginBucket,
  RawIndexTuple,
  RootEntry,
  WordDossier,
} from '../types/lexicon';

const BASE = import.meta.env.BASE_URL.endsWith('/')
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;

export interface LexiconCore {
  manifest: LexiconManifest;
  index: IndexEntry[];
  indexMap: Map<string, IndexEntry>;
  roots: RootEntry[];
  rootMap: Map<string, RootEntry>;
  collections: CollectionsData;
  isFullLoaded: boolean;
  noClozeSet: Set<string>;
  clozeReadySet: Set<string> | null;
}

function decodeClozeReadySet(b64: string | undefined, index: IndexEntry[]): Set<string> | null {
  if (!b64 || typeof atob !== 'function') return null;
  try {
    const bin = atob(b64);
    const ready = new Set<string>();
    const n = index.length;
    for (let i = 0; i < n; i++) {
      const byteIdx = i >> 3;
      if (byteIdx < bin.length && (bin.charCodeAt(byteIdx) & (1 << (i & 7))) !== 0) {
        ready.add(index[i].id);
      }
    }
    return ready;
  } catch {
    return null;
  }
}

export function hasClozePrompt(core: LexiconCore, wordId: string): boolean {
  const key = wordId.toLowerCase();
  if (core.clozeReadySet) {
    return core.clozeReadySet.has(key);
  }
  return !core.noClozeSet.has(key);
}

/** Names of the on-device copies. Raise the number, here and in vite.config.ts, when old copies must not be shown again. */
const CORE_CACHE = 'etymon-core-data-v3';
const SHARD_CACHE = 'etymon-lexicon-shards-v3';
const RETIRED_SHARDS = ['etymon-lexicon-shards-v1', 'etymon-lexicon-shards-v2'];
const RETIRED_CACHES = ['etymon-core-data-v1', 'etymon-core-data-v2', ...RETIRED_SHARDS];

const shardCache = new Map<string, Record<string, WordDossier>>();
const pendingShardFetches = new Map<string, Promise<Record<string, WordDossier>>>();

let bootPromise: Promise<LexiconCore> | null = null;
let corePromise: Promise<LexiconCore> | null = null;

function dataUrl(path: string): string {
  return `${BASE}data/${path}`;
}

function hydrateIndexTuples(rawIndex: RawIndexTuple[]): {
  index: IndexEntry[];
  indexMap: Map<string, IndexEntry>;
} {
  const index: IndexEntry[] = new Array(rawIndex.length);
  const indexMap = new Map<string, IndexEntry>();
  for (let i = 0; i < rawIndex.length; i++) {
    const t = rawIndex[i];
    const entry: IndexEntry = {
      id: t[0],
      word: t[1],
      pos: t[2],
      ipa: t[3],
      origin: t[4],
      tier: t[5],
      rootIds: t[6],
      shortGloss: t[7],
      shard: t[8],
    };
    index[i] = entry;
    indexMap.set(entry.id, entry);
  }
  return { index, indexMap };
}

/**
 * Fast-boot payload (~45 KB gz) for instant cellular first paint on Home & Sets.
 * Automatically falls back to full loadLexiconCore() if boot.json is unavailable.
 */
export function loadBootCore(): Promise<LexiconCore> {
  if (corePromise) return corePromise;
  if (!bootPromise) {
    bootPromise = (async () => {
      try {
        const res = await fetch(dataUrl('boot.json'));
        if (!res.ok) return loadLexiconCore();
        const data = (await res.json()) as {
          manifest: LexiconManifest;
          collections: CollectionsData;
          index: RawIndexTuple[];
        };
        const { index, indexMap } = hydrateIndexTuples(data.index);
        return {
          manifest: data.manifest,
          index,
          indexMap,
          roots: [],
          rootMap: new Map<string, RootEntry>(),
          collections: data.collections,
          isFullLoaded: false,
          noClozeSet: new Set(data.collections.noClozeIds || []),
          clozeReadySet: null,
        };
      } catch {
        return loadLexiconCore();
      }
    })();
  }
  return bootPromise;
}

export function loadLexiconCore(): Promise<LexiconCore> {
  if (!corePromise) {
    corePromise = (async () => {
      const [manifestRes, indexRes, rootsRes, collectionsRes] = await Promise.all([
        fetch(dataUrl('manifest.json')),
        fetch(dataUrl('index.json')),
        fetch(dataUrl('roots.json')),
        fetch(dataUrl('collections.json')),
      ]);

      if (!manifestRes.ok || !indexRes.ok || !rootsRes.ok || !collectionsRes.ok) {
        throw new Error('Failed to load Etymon lexicon dataset. Make sure public/data/ is built.');
      }

      const [manifest, rawIndex, roots, collections] = (await Promise.all([
        manifestRes.json(),
        indexRes.json(),
        rootsRes.json(),
        collectionsRes.json(),
      ])) as [LexiconManifest, RawIndexTuple[], RootEntry[], CollectionsData];

      const { index, indexMap } = hydrateIndexTuples(rawIndex);

      const rootMap = new Map<string, RootEntry>();
      for (const r of roots) {
        rootMap.set(r.id, r);
      }

      return {
        manifest,
        index,
        indexMap,
        roots,
        rootMap,
        collections,
        isFullLoaded: true,
        noClozeSet: new Set(collections.noClozeIds || []),
        clozeReadySet: decodeClozeReadySet(manifest.clozeBits, index),
      };
    })();
  }
  return corePromise;
}

export async function loadShard(shardKey: string): Promise<Record<string, WordDossier>> {
  const cached = shardCache.get(shardKey);
  if (cached) return cached;

  let pending = pendingShardFetches.get(shardKey);
  if (!pending) {
    const fetchOnce = async (): Promise<Record<string, WordDossier>> => {
      const res = await fetch(dataUrl(`shards/${shardKey}.json`));
      if (!res.ok) throw new Error(`HTTP ${res.status} loading shard ${shardKey}`);
      const raw = (await res.json()) as Record<string, WordDossier>;
      return Object.assign(Object.create(null), raw);
    };

    pending = fetchOnce()
      .catch(() => fetchOnce())
      .then((data) => {
        shardCache.set(shardKey, data);
        pendingShardFetches.delete(shardKey);
        return data;
      })
      .catch((err) => {
        pendingShardFetches.delete(shardKey);
        throw err;
      });
    pendingShardFetches.set(shardKey, pending);
  }
  return pending;
}

export async function loadWordDossier(core: LexiconCore, wordId: string): Promise<WordDossier | null> {
  const key = wordId.toLowerCase();
  let entry = core.indexMap.get(key);
  if (!entry && !core.isFullLoaded) {
    const full = await loadLexiconCore();
    entry = full.indexMap.get(key);
  }
  if (!entry) return null;
  const shard = await loadShard(entry.shard);
  if (shard[key]) return shard[key];
  // The list of words is newer than this device's copy of the shard: fetch the shard again, past that copy.
  try {
    const url = dataUrl(`shards/${entry.shard}.json`);
    const res = await fetch(`${url}?fresh=${encodeURIComponent(core.manifest.builtAt)}`);
    if (!res.ok) return null;
    if (typeof caches !== 'undefined') await (await caches.open(SHARD_CACHE)).put(url, res.clone());
    const fresh = Object.assign(Object.create(null), await res.json()) as Record<string, WordDossier>;
    shardCache.set(entry.shard, fresh);
    return fresh[key] || null;
  } catch {
    return null;
  }
}

/**
 * Removes copies kept by older versions, whose origins or families were wrong. If the whole offline pack was on
 * the device, the new one is fetched first, so the app keeps working offline.
 */
export async function retireOldCopies(): Promise<void> {
  if (typeof caches === 'undefined') return;
  const old = await caches.keys().then((names) => names.filter((n) => RETIRED_CACHES.includes(n)));
  if (!old.length) return;
  const core = await loadLexiconCore();
  let oldShards = 0;
  for (const name of old.filter((n) => RETIRED_SHARDS.includes(n))) {
    oldShards = Math.max(oldShards, (await (await caches.open(name)).keys()).length);
  }
  if (oldShards >= core.manifest.shardCount) {
    const { succeeded, total } = await downloadFullOfflinePack(core.manifest, () => {});
    if (succeeded < total) return; // offline or interrupted: try again next time
  }
  await Promise.all(old.map((n) => caches.delete(n)));
}

/** Compact tuple: [langCode, langName, form, optionalGloss] */
export type CognateTuple = [string, string, string, string?];

export interface CognatesData {
  byRoot: Record<string, CognateTuple[]>;
  byWord: Record<string, CognateTuple[]>;
}

export type FormKind = 'past' | 'plural' | 'comparison' | 'form' | 'spelling' | 'misspelling' | 'contraction';

let formsPromise: Promise<Record<string, [string, FormKind]>> | null = null;

/** Other forms and spellings that lead to a word page: { "children": ["child", "plural"] }. */
export function loadForms(): Promise<Record<string, [string, FormKind]>> {
  if (!formsPromise) {
    formsPromise = fetch(dataUrl('forms.json'))
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return Object.assign(Object.create(null), await res.json());
      })
      .catch(() => {
        formsPromise = null;
        return Object.create(null);
      });
  }
  return formsPromise;
}

let attestationsPromise: Promise<Record<string, string>> | null = null;
let cognatesPromise: Promise<CognatesData> | null = null;

export function loadAttestations(): Promise<Record<string, string>> {
  if (!attestationsPromise) {
    attestationsPromise = fetch(dataUrl('attestations.json'))
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return Object.assign(Object.create(null), await res.json());
      })
      .catch(() => {
        attestationsPromise = null;
        return Object.create(null);
      });
  }
  return attestationsPromise;
}

export function loadCognates(): Promise<CognatesData> {
  if (!cognatesPromise) {
    cognatesPromise = fetch(dataUrl('cognates.json'))
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const raw = (await res.json()) as CognatesData;
        return {
          byRoot: Object.assign(Object.create(null), raw.byRoot || {}),
          byWord: Object.assign(Object.create(null), raw.byWord || {}),
        };
      })
      .catch(() => {
        cognatesPromise = null;
        return { byRoot: Object.create(null), byWord: Object.create(null) };
      });
  }
  return cognatesPromise;
}

import type { DoubletPair } from './doubletsData';
import { hydrateNuanceGroups, type NuanceGroup } from './nuancePairs';
import { hydrateLiteraryQuotes, type CuratedQuote } from './literaryQuotes';

/** Compact tuple: [literal meaning, today's meaning, the older form it translates] */
export type WordFormulaTuple = [string, string, string?];

let formulasPromise: Promise<Record<string, WordFormulaTuple>> | null = null;
let doubletsPromise: Promise<DoubletPair[]> | null = null;
let nuancesPromise: Promise<NuanceGroup[]> | null = null;
let quotesPromise: Promise<Record<string, CuratedQuote>> | null = null;

export function loadFormulas(): Promise<Record<string, WordFormulaTuple>> {
  if (!formulasPromise) {
    formulasPromise = fetch(dataUrl('formulas.json'))
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return Object.assign(Object.create(null), await res.json());
      })
      .catch(() => {
        formulasPromise = null;
        return Object.create(null);
      });
  }
  return formulasPromise;
}

export function loadDoublets(): Promise<DoubletPair[]> {
  if (!doubletsPromise) {
    doubletsPromise = fetch(dataUrl('doublets.json'))
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const list = (await res.json()) as DoubletPair[];
        return Array.isArray(list) && list.length >= 8 ? list : [];
      })
      .catch(() => {
        doubletsPromise = null;
        return [];
      });
  }
  return doubletsPromise;
}

export function loadNuances(): Promise<NuanceGroup[]> {
  if (!nuancesPromise) {
    nuancesPromise = fetch(dataUrl('nuances.json'))
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const groups = (await res.json()) as NuanceGroup[];
        if (Array.isArray(groups)) {
          hydrateNuanceGroups(groups);
          return groups;
        }
        return [];
      })
      .catch(() => {
        nuancesPromise = null;
        return [];
      });
  }
  return nuancesPromise;
}

export function loadQuotes(): Promise<Record<string, CuratedQuote>> {
  if (!quotesPromise) {
    quotesPromise = fetch(dataUrl('quotes.json'))
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const map = Object.assign(
          Object.create(null) as Record<string, CuratedQuote>,
          await res.json()
        );
        hydrateLiteraryQuotes(map);
        return map;
      })
      .catch(() => {
        quotesPromise = null;
        return Object.create(null);
      });
  }
  return quotesPromise;
}

let ukIpaPromise: Promise<Record<string, string>> | null = null;
let ukIpaCache: Record<string, string> | null = null;

export function getCachedUkIpa(): Record<string, string> | null {
  return ukIpaCache;
}

export function loadUkIpa(): Promise<Record<string, string>> {
  if (ukIpaCache) return Promise.resolve(ukIpaCache);
  if (!ukIpaPromise) {
    ukIpaPromise = fetch(dataUrl('ipa_uk.json'))
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const map = Object.assign(
          Object.create(null) as Record<string, string>,
          await res.json()
        );
        ukIpaCache = map;
        return map;
      })
      .catch(() => {
        ukIpaPromise = null;
        return Object.create(null);
      });
  }
  return ukIpaPromise;
}

export function getEntryIpa(
  entry: Pick<IndexEntry, 'id' | 'ipa'>,
  accent: 'us' | 'uk' = 'us',
  ukMap?: Record<string, string> | null
): string {
  if (accent === 'uk') {
    const resolvedMap = ukMap ?? ukIpaCache;
    const uk = resolvedMap?.[entry.id];
    if (uk) return uk;
  }
  return entry.ipa;
}

export function searchLexicon(
  core: LexiconCore,
  query: string,
  options: {
    origin?: OriginBucket | 'All';
    tier?: 0 | 1 | 2 | 3;
    limit?: number;
    formulas?: Record<string, WordFormulaTuple> | null;
    accent?: 'us' | 'uk';
    ukIpa?: Record<string, string> | null;
  } = {}
): IndexEntry[] {
  const q = query.trim().toLowerCase();
  const qFolded = foldDiacritics(q);
  const { origin = 'All', tier = 0, limit = 40, formulas = null, accent = 'us', ukIpa = null } = options;

  const isIpaQuery = q.startsWith('/') || /[ˈˌəɜɪɛæʃʒθðŋɔʊɑɒ]/.test(q);
  const cleanIpa = q.replace(/^\/|\/$/g, '');

  const exact: IndexEntry[] = [];
  const prefix: IndexEntry[] = [];
  const contains: IndexEntry[] = [];
  const literalMatch: IndexEntry[] = [];
  const glossOrIpa: IndexEntry[] = [];

  for (let i = 0; i < core.index.length; i++) {
    const e = core.index[i];
    if (origin !== 'All' && e.origin !== origin) continue;
    if (tier !== 0 && e.tier !== tier) continue;

    if (!q) {
      if (exact.length < limit) exact.push(e);
      if (exact.length >= limit) break;
      continue;
    }

    if (isIpaQuery) {
      const targetIpa = getEntryIpa(e, accent, ukIpa);
      if ((targetIpa && targetIpa.toLowerCase().includes(cleanIpa)) || (e.ipa && e.ipa.toLowerCase().includes(cleanIpa))) {
        glossOrIpa.push(e);
        if (glossOrIpa.length >= limit) break;
      }
      continue;
    }

    if (e.id === q) {
      exact.push(e);
    } else if (e.id.startsWith(q)) {
      if (prefix.length < limit) prefix.push(e);
    } else if (e.id.includes(q)) {
      if (contains.length < limit) contains.push(e);
    } else if (
      formulas &&
      qFolded.length >= 3 &&
      formulas[e.id] &&
      foldDiacritics(formulas[e.id][0]).includes(qFolded)
    ) {
      if (literalMatch.length < limit) literalMatch.push(e);
    } else if (
      e.shortGloss.toLowerCase().includes(q) ||
      e.rootIds.some((r) => r.toLowerCase().includes(q) || foldDiacritics(r).includes(qFolded))
    ) {
      if (glossOrIpa.length < limit) glossOrIpa.push(e);
    }
  }

  return [...exact, ...prefix, ...contains, ...literalMatch, ...glossOrIpa].slice(0, limit);
}

export function getDayIndex(date = new Date()): number {
  const utcDays = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  return Math.abs(utcDays);
}

export function getDailyWordId(core: LexiconCore, date = new Date()): string {
  const pool = core.collections.dailyPool;
  if (!pool.length) return core.index[0]?.id || '';
  return pool[getDayIndex(date) % pool.length];
}

export function getDailyPuzzle(core: LexiconCore, date = new Date()): KinshipPuzzle | null {
  const puzzles = core.collections.kinshipPuzzles;
  if (!puzzles.length) return null;
  return puzzles[getDayIndex(date) % puzzles.length];
}

export function pickRandomFascinatingWord(core: LexiconCore, excludeId?: string): string {
  const pool = core.collections.dailyPool.length > 0 ? core.collections.dailyPool : core.index.map((e) => e.id);
  for (let i = 0; i < 8; i++) {
    const candidate = pool[Math.floor(Math.random() * pool.length)];
    if (candidate && candidate !== excludeId) return candidate;
  }
  return pool[0] || '';
}

export function foldDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[ʰʷʸʲ₁₂₃]/g, '')
    .toLowerCase();
}

export async function downloadFullOfflinePack(
  manifest: LexiconManifest,
  onProgress: (loaded: number, total: number) => void
): Promise<{ succeeded: number; total: number }> {
  const shards = manifest.shards;
  const total = shards.length;
  let loaded = 0;
  let succeeded = 0;
  onProgress(0, total);

  const shardCacheStore = typeof caches !== 'undefined' ? await caches.open(SHARD_CACHE) : null;
  const coreCacheStore = typeof caches !== 'undefined' ? await caches.open(CORE_CACHE) : null;

  // Also cache Tier B enrichment files so offline dossiers & games include attestations, cognates, formulas, doublets, nuances, quotes & UK IPA
  if (coreCacheStore) {
    await Promise.all(
      ['forms.json', 'attestations.json', 'cognates.json', 'formulas.json', 'doublets.json', 'nuances.json', 'quotes.json', 'ipa_uk.json'].map(async (fname) => {
        const url = dataUrl(fname);
        try {
          const res = await fetch(url);
          if (res.ok) await coreCacheStore.put(url, res.clone());
        } catch {
          // non-fatal
        }
      })
    );
  }

  const concurrency = 6;
  let cursor = 0;

  async function worker() {
    while (cursor < total) {
      const idx = cursor++;
      const sk = shards[idx];
      const url = dataUrl(`shards/${sk}.json`);
      try {
        const res = await fetch(url);
        if (res.ok) {
          if (shardCacheStore) {
            await shardCacheStore.put(url, res.clone());
          }
          const json = (await res.json()) as Record<string, WordDossier>;
          shardCache.set(sk, Object.assign(Object.create(null) as Record<string, WordDossier>, json));
          succeeded += 1;
        }
      } catch {
        // Leave shard uncached so caller sees accurate count
      }
      loaded += 1;
      onProgress(loaded, total);
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, total) }, () => worker()));
  return { succeeded, total };
}

export async function getCachedShardCount(manifest: LexiconManifest): Promise<number> {
  if (typeof caches === 'undefined') return shardCache.size;
  try {
    const cache = await caches.open(SHARD_CACHE);
    const keys = await cache.keys();
    return Math.min(manifest.shardCount, keys.length);
  } catch {
    return shardCache.size;
  }
}
