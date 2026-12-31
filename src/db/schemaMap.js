/**
 * Canonical Database Schema Map (22 Tables)
 *
 * Bridges client-side local-first storage (camelCase) and
 * PostgreSQL / Supabase / self-hosted pgvector (snake_case).
 */

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

export function generateUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export const TABLE_SCHEMA_MAP = {
  // Business Domain (15)
  users: { domain: 'business', pk: 'id', isUuidPk: true, cloudSynced: true },
  destinations: { domain: 'business', pk: 'id', isUuidPk: false, cloudSynced: true },
  destination_areas: { domain: 'business', pk: 'id', isUuidPk: true, cloudSynced: true },
  trips: { domain: 'business', pk: 'id', isUuidPk: true, cloudSynced: true },
  accommodations: { domain: 'business', pk: 'id', isUuidPk: true, cloudSynced: true },
  trip_accommodations: { domain: 'business', pk: 'id', isUuidPk: true, cloudSynced: true },
  itineraries: { domain: 'business', pk: 'id', isUuidPk: true, cloudSynced: true },
  itinerary_days: { domain: 'business', pk: 'id', isUuidPk: true, cloudSynced: true },
  activities: { domain: 'business', pk: 'id', isUuidPk: true, cloudSynced: true },
  places_of_interest: { domain: 'business', pk: 'id', isUuidPk: true, cloudSynced: true },
  travel_pack: { domain: 'business', pk: 'id', isUuidPk: true, cloudSynced: true },
  chat_conversations: { domain: 'business', pk: 'id', isUuidPk: true, cloudSynced: true },
  chat_messages: { domain: 'business', pk: 'id', isUuidPk: true, cloudSynced: true },
  api_cache: { domain: 'business', pk: 'id', isUuidPk: true, cloudSynced: false },
  arrival_sessions: { domain: 'business', pk: 'id', isUuidPk: true, cloudSynced: true },

  // AI Domain (4)
  traveller_memory: { domain: 'ai', pk: 'id', isUuidPk: true, cloudSynced: true },
  recommendations: { domain: 'ai', pk: 'id', isUuidPk: true, cloudSynced: true },
  recommendation_sources: { domain: 'ai', pk: 'id', isUuidPk: true, cloudSynced: true },
  knowledge_documents: { domain: 'ai', pk: 'id', isUuidPk: true, cloudSynced: true },

  // User Workspace Domain (3 - newly mapped for complete persistence)
  packing_checklists: { domain: 'workspace', pk: 'id', isUuidPk: true, cloudSynced: true },
  journal_entries: { domain: 'workspace', pk: 'id', isUuidPk: true, cloudSynced: true },
  journal_photos: { domain: 'workspace', pk: 'id', isUuidPk: true, cloudSynced: true }
};

export function toSnakeKey(key) {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[-\s]+/g, '_')
    .toLowerCase();
}

export function toCamelKey(key) {
  return key.replace(/_([a-z0-9])/g, (_, ch) => ch.toUpperCase());
}

/**
 * Convert a JS record object from camelCase to PostgreSQL snake_case columns
 */
export function recordToSnake(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return record;
  const out = {};
  for (const [key, value] of Object.entries(record)) {
    if (value === undefined) continue;
    out[toSnakeKey(key)] = value;
  }
  return out;
}

/**
 * Convert a PostgreSQL row from snake_case to JS camelCase properties
 */
export function recordToCamel(row) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return row;
  const out = {};
  for (const [key, value] of Object.entries(row)) {
    out[toCamelKey(key)] = value;
  }
  return out;
}

/**
 * Determine if a record can be safely synced to strict UUID PostgreSQL tables
 */
export function isCloudSyncableRecord(tableName, record) {
  const schema = TABLE_SCHEMA_MAP[tableName];
  if (!schema || !schema.cloudSynced || !record) return false;
  if (schema.isUuidPk && record.id && !isValidUuid(record.id)) return false;
  const userId = record.userId || record.user_id;
  if (userId && !isValidUuid(userId)) return false;
  return true;
}

/**
 * Export all Sakhi localStorage tables & workspace keys into a portable JSON backup
 */
export function exportWorkspaceBackup() {
  if (typeof localStorage === 'undefined') return null;
  const backup = {
    app: 'Sakhi Solo Female Travel',
    schemaVersion: '2026.12',
    exportedAt: new Date().toISOString(),
    data: {}
  };
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (key && key.startsWith('sakhi_')) {
      try {
        backup.data[key] = JSON.parse(localStorage.getItem(key));
      } catch {
        backup.data[key] = localStorage.getItem(key);
      }
    }
  }
  return backup;
}

/**
 * Restore a previously exported JSON backup into localStorage
 */
export function importWorkspaceBackup(backupObj) {
  if (typeof localStorage === 'undefined') return { ok: false, error: 'localStorage unavailable' };
  if (!backupObj || typeof backupObj !== 'object' || !backupObj.data || typeof backupObj.data !== 'object') {
    return { ok: false, error: 'Invalid backup file format.' };
  }
  let restoredKeys = 0;
  for (const [key, val] of Object.entries(backupObj.data)) {
    if (!key.startsWith('sakhi_')) continue;
    localStorage.setItem(key, typeof val === 'string' ? val : JSON.stringify(val));
    restoredKeys += 1;
  }
  return { ok: true, restoredKeys };
}
