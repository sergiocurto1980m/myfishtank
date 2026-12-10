import type { AppData } from '../types';
import type { StorageLike } from './storage';

export const DRIVE_META_KEY = 'myfishtank:drive:v1';
export const DRIVE_BACKUP_PREFIX = 'myfishtank:drive:backup';

export interface DriveMeta {
  fileId: string | null;
  lastSyncedAt: string | null;
  wasConnected: boolean;
  dirty: boolean;
}

export function emptyDriveMeta(): DriveMeta {
  return {
    fileId: null,
    lastSyncedAt: null,
    wasConnected: false,
    dirty: false,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isDateString(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.trim() !== '' &&
    !Number.isNaN(Date.parse(value))
  );
}

export function parseDriveMeta(raw: unknown): DriveMeta {
  if (!isRecord(raw)) {
    return emptyDriveMeta();
  }

  return {
    fileId:
      typeof raw.fileId === 'string' && raw.fileId.trim() !== ''
        ? raw.fileId
        : null,
    lastSyncedAt: isDateString(raw.lastSyncedAt) ? raw.lastSyncedAt : null,
    wasConnected: raw.wasConnected === true,
    dirty: raw.dirty === true,
  };
}

export function loadDriveMeta(
  storage: StorageLike = window.localStorage,
): DriveMeta {
  try {
    const raw = storage.getItem(DRIVE_META_KEY);

    if (!raw) {
      return emptyDriveMeta();
    }

    return parseDriveMeta(JSON.parse(raw));
  } catch {
    return emptyDriveMeta();
  }
}

export function saveDriveMeta(
  meta: DriveMeta,
  storage: StorageLike = window.localStorage,
): void {
  try {
    storage.setItem(DRIVE_META_KEY, JSON.stringify(meta));
  } catch {
    // La sincronización no debe romperse si el almacenamiento local está lleno.
  }
}

/**
 * Guarda una copia de los datos locales antes de reemplazarlos por los de
 * Drive. Devuelve la clave usada o null si no se pudo guardar.
 */
export function backupLocalData(
  data: AppData,
  storage: StorageLike = window.localStorage,
): string | null {
  const key = `${DRIVE_BACKUP_PREFIX}:${Date.now()}`;

  try {
    storage.setItem(key, JSON.stringify(data));
    return key;
  } catch {
    return null;
  }
}
