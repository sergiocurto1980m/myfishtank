import { describe, expect, it } from 'vitest';
import {
  clearDriveSession,
  loadDriveSession,
  saveDriveSession,
  DRIVE_SESSION_KEY,
} from './driveSession';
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

describe('driveSession', () => {
  it('guarda y recupera una sesión válida', () => {
    const storage = new MemoryStorage();
    const session = {
      accessToken: 'token-1',
      expiresAt: Date.now() + 60_000,
    };

    saveDriveSession(session, storage);

    expect(loadDriveSession(storage)).toEqual(session);
  });

  it('descarta y limpia una sesión caducada', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      DRIVE_SESSION_KEY,
      JSON.stringify({
        accessToken: 'token-1',
        expiresAt: Date.now() - 1_000,
      }),
    );

    expect(loadDriveSession(storage)).toBeNull();
    expect(storage.getItem(DRIVE_SESSION_KEY)).toBeNull();
  });

  it('descarta y limpia contenido inválido', () => {
    const storage = new MemoryStorage();
    storage.setItem(DRIVE_SESSION_KEY, '{esto no es json');

    expect(loadDriveSession(storage)).toBeNull();
    expect(storage.getItem(DRIVE_SESSION_KEY)).toBeNull();

    storage.setItem(DRIVE_SESSION_KEY, JSON.stringify({ accessToken: 3 }));

    expect(loadDriveSession(storage)).toBeNull();
    expect(storage.getItem(DRIVE_SESSION_KEY)).toBeNull();
  });

  it('borra la sesión al desconectar', () => {
    const storage = new MemoryStorage();

    saveDriveSession(
      { accessToken: 'token-1', expiresAt: Date.now() + 60_000 },
      storage,
    );
    clearDriveSession(storage);

    expect(storage.getItem(DRIVE_SESSION_KEY)).toBeNull();
    expect(loadDriveSession(storage)).toBeNull();
  });
});
