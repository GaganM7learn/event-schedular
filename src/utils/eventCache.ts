import type { PublicEvent } from '../types/event';

interface CacheEntry {
  data: PublicEvent[];
  expiresAt: number;
}

const DEFAULT_TTL_MS = 25_000;
const MAX_CACHE_ENTRIES = 40;

const cache = new Map<string, CacheEntry>();

export function getCachedEvents(key: string): PublicEvent[] | null {
  const entry = cache.get(key);
  if (!entry) return null;

  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }

  // Refresh LRU order
  cache.delete(key);
  cache.set(key, entry);
  return entry.data;
}

export function setCachedEvents(
  key: string,
  data: PublicEvent[],
  ttlMs = DEFAULT_TTL_MS,
): void {
  if (cache.has(key)) {
    cache.delete(key);
  } else if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) {
      cache.delete(oldestKey);
    }
  }

  cache.set(key, {
    data,
    expiresAt: Date.now() + ttlMs,
  });
}

export function invalidatePublicEventCache(): void {
  cache.clear();
}
