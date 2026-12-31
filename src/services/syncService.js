/**
 * Sakhi Offline Cache & Automatic Synchronization Engine
 *
 * Manages local offline caching & queues offline mutations with automatic
 * camelCase -> snake_case schema mapping and UUID validation so cloud
 * sync works cleanly against PostgreSQL/Supabase.
 */

import { supabase, isSupabaseConfigured } from '../db/supabaseClient.js';
import { db } from '../db/databaseManager.js';
import { recordToSnake, isCloudSyncableRecord, isValidUuid } from '../db/schemaMap.js';

class SyncService {
  constructor() {
    this.isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    this.pendingSyncQueueKey = 'sakhi_pending_sync_queue';
    this.legacyPendingSyncQueueKey = 'aura_pending_sync_queue';
    this.initListeners();
  }

  initListeners() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        this.isOnline = true;
        this.flushPendingSyncQueue();
      });

      window.addEventListener('offline', () => {
        this.isOnline = false;
      });
    }
  }

  async forceSync() {
    this.isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    const initialQueue = this.getPendingQueue();
    await this.flushPendingSyncQueue();
    const remainingQueue = this.getPendingQueue();

    return {
      success: true,
      syncedCount: Math.max(0, initialQueue.length - remainingQueue.length),
      remainingCount: remainingQueue.length
    };
  }

  async getTravelPack(tripId) {
    if (this.isOnline && isSupabaseConfigured && isValidUuid(tripId)) {
      try {
        const { data, error } = await supabase
          .from('travel_pack')
          .select('*')
          .eq('trip_id', tripId)
          .single();

        if (!error && data) {
          db.saveTable('cached_travel_pack_' + tripId, [data]);
          return { data, isOffline: false };
        }
      } catch (err) {
        console.warn('[Sakhi Sync Engine] Supabase fetch failed, using local travel pack:', err.message);
      }
    }

    const cached = db.getTable('cached_travel_pack_' + tripId);
    if (cached && cached.length > 0) {
      return { data: cached[0], isOffline: true };
    }

    const defaultPack = {
      trip_id: tripId,
      destination_id: 'prague-czech',
      vector_map_cached: true,
      emergency_contacts: [
        { title: 'Integrated Emergency Services', number: '112' },
        { title: 'Local Medical Emergency', number: '155' }
      ],
      offline_flashcards: [
        { text: 'Help me, please', translation: 'Help me, please' }
      ],
      is_downloaded: true,
      last_updated_at: new Date().toISOString()
    };

    return { data: defaultPack, isOffline: true };
  }

  queueMutation(tableName, action, record) {
    const queue = this.getPendingQueue();
    queue.push({
      id: `queue-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      tableName,
      action,
      record,
      timestamp: new Date().toISOString()
    });
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(this.pendingSyncQueueKey, JSON.stringify(queue));
    }

    if (this.isOnline && isSupabaseConfigured) {
      this.flushPendingSyncQueue();
    }
  }

  getPendingQueue() {
    try {
      if (typeof localStorage === 'undefined') return [];
      const data = localStorage.getItem(this.pendingSyncQueueKey) || localStorage.getItem(this.legacyPendingSyncQueueKey);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  async flushPendingSyncQueue() {
    if (!isSupabaseConfigured) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return; // Preserve queue strictly while offline
    }
    const queue = this.getPendingQueue();
    if (queue.length === 0) return;

    const remaining = [];
    for (const item of queue) {
      if (!isCloudSyncableRecord(item.tableName, item.record)) {
        continue; // Drop un-syncable legacy demo records cleanly
      }
      const mapped = recordToSnake(item.record);
      try {
        if (item.action === 'insert') {
          const { error } = await supabase.from(item.tableName).upsert(mapped);
          if (error) remaining.push(item);
        } else if (item.action === 'update') {
          const { error } = await supabase.from(item.tableName).update(mapped).eq('id', mapped.id);
          if (error) remaining.push(item);
        } else if (item.action === 'delete') {
          const { error } = await supabase.from(item.tableName).delete().eq('id', mapped.id);
          if (error) remaining.push(item);
        }
      } catch {
        remaining.push(item);
      }
    }

    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(this.pendingSyncQueueKey, JSON.stringify(remaining));
      if (remaining.length === 0) {
        localStorage.removeItem(this.legacyPendingSyncQueueKey);
      }
    }
  }
}

export const syncService = new SyncService();
