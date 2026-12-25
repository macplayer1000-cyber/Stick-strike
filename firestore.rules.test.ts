// Security Rules Specification Matrix for Stick Strike Ranked & Seasons
// Corresponds to the 12 Dirty Dozen Payloads documented in security_spec.md

export interface DirtyPayloadCase {
  id: number;
  name: string;
  collection: 'seasons' | 'rankedProfiles' | 'matches';
  operation: 'create' | 'update' | 'get' | 'list';
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyPayloadCase[] = [
  { id: 1, name: 'Non-admin season create', collection: 'seasons', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified admin email spoof', collection: 'seasons', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Ghost field shadow write', collection: 'seasons', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Malformed season document ID', collection: 'seasons', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Spoofed backdated timestamp', collection: 'seasons', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Orphan ranked profile without season', collection: 'rankedProfiles', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Cross-user ranked profile hijack', collection: 'rankedProfiles', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Artificial MMR jump > 60', collection: 'rankedProfiles', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Immutable seasonId mutation on update', collection: 'rankedProfiles', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Unauthenticated list query', collection: 'rankedProfiles', operation: 'list', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Cross-user match record read', collection: 'matches', operation: 'get', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Negative losses / oversized displayName', collection: 'rankedProfiles', operation: 'create', expected: 'PERMISSION_DENIED' },
];
