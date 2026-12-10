import { describe, expect, it } from 'vitest';
import type { AppData } from '../types';
import {
  backupLocalData,
  emptyDriveMeta,
  loadDriveMeta,
  parseDriveMeta,
  saveDriveMeta,
  DRIVE_BACKUP_PREFIX,
  DRIVE_META_KEY,
} from './driveMeta';
import type { StorageLike } from './storage';

class MemoryStorage implements StorageLike {
  private readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }
}

const sampleData: AppData = {
  version: 1,
  aquariums: [
    {
      id: 'a1',
      name: 'Marino 200 L',
      createdAt: '2026-12-01T10:00:00.000Z',
    },
  ],
  readings: [],
};

describe('driveMeta', () => {
  it('empieza con metadatos vacíos y tolera contenido inválido', () => {
    const storage = new MemoryStorage();

    expect(loadDriveMeta(storage)).toEqual(emptyDriveMeta());
    expect(parseDriveMeta('no es un objeto')).toEqual(emptyDriveMeta());
    expect(parseDriveMeta({ fileId: 3, lastSyncedAt: 'x' })).toEqual(
      emptyDriveMeta(),
    );
  });

  it('guarda y recupera los metadatos', () => {
    const storage = new MemoryStorage();
    const meta = {
      fileId: 'file-1',
      lastSyncedAt: '2026-12-10T10:00:00.000Z',
      wasConnected: true,
      dirty: true,
    };

    saveDriveMeta(meta, storage);

    expect(storage.getItem(DRIVE_META_KEY)).toBe(JSON.stringify(meta));
    expect(loadDriveMeta(storage)).toEqual(meta);
  });

  it('hace una copia local antes de reemplazar los datos', () => {
    const storage = new MemoryStorage();

    const key = backupLocalData(sampleData, storage);

    expect(key).toContain(DRIVE_BACKUP_PREFIX);
    expect(storage.getItem(key as string)).toBe(JSON.stringify(sampleData));
  });
});
