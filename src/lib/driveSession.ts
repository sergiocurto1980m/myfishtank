import type { DriveSession } from './googleIdentity';
import type { StorageLike } from './storage';

export const DRIVE_SESSION_KEY = 'myfishtank:drive:session:v1';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getDefaultStorage(): StorageLike | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

export function loadDriveSession(
  storage?: StorageLike,
): DriveSession | null {
  const target = storage ?? getDefaultStorage();

  if (!target) {
    return null;
  }

  let raw: string | null;

  try {
    raw = target.getItem(DRIVE_SESSION_KEY);
  } catch {
    return null;
  }

  if (!raw) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(raw);

    if (!isRecord(parsed)) {
      clearDriveSession(target);
      return null;
    }

    const accessToken = parsed.accessToken;
    const expiresAt = parsed.expiresAt;

    if (
      typeof accessToken !== 'string' ||
      accessToken.trim() === '' ||
      typeof expiresAt !== 'number' ||
      !Number.isFinite(expiresAt) ||
      expiresAt <= Date.now()
    ) {
      clearDriveSession(target);
      return null;
    }

    return { accessToken, expiresAt };
  } catch {
    clearDriveSession(target);
    return null;
  }
}

export function saveDriveSession(
  session: DriveSession,
  storage?: StorageLike,
): void {
  const target = storage ?? getDefaultStorage();

  if (!target) {
    return;
  }

  try {
    target.setItem(DRIVE_SESSION_KEY, JSON.stringify(session));
  } catch {
    // sessionStorage puede estar deshabilitado o lleno; la app sigue funcionando.
  }
}

export function clearDriveSession(storage?: StorageLike): void {
  const target = storage ?? getDefaultStorage();

  if (!target) {
    return;
  }

  try {
    target.removeItem(DRIVE_SESSION_KEY);
  } catch {
    // Limpieza best-effort.
  }
}
