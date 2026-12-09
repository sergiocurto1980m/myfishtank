import { PARAMETER_KEYS, type AppData, type Aquarium, type Reading } from '../types';

export const STORAGE_KEY = 'myfishtank:data:v1';
export const CORRUPT_BACKUP_KEY = 'myfishtank:data:corrupt';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type ParseResult =
  | { ok: true; data: AppData }
  | { ok: false; error: string };

export interface LoadResult {
  data: AppData;
  warning?: string;
  backupKey?: string;
}

export function emptyData(): AppData {
  return { version: 1, aquariums: [], readings: [] };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function isDateString(value: unknown): value is string {
  return isNonEmptyString(value) && !Number.isNaN(Date.parse(value));
}

function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

export function parseAppData(raw: unknown): ParseResult {
  if (!isRecord(raw)) {
    return { ok: false, error: 'El contenido no es un objeto de datos válido.' };
  }

  if (raw.version !== 1) {
    return { ok: false, error: 'La versión de los datos no es compatible.' };
  }

  if (!Array.isArray(raw.aquariums)) {
    return { ok: false, error: 'Falta la lista de acuarios.' };
  }

  if (!Array.isArray(raw.readings)) {
    return { ok: false, error: 'Falta la lista de lecturas.' };
  }

  const aquariums: Aquarium[] = [];
  const aquariumIds = new Set<string>();

  for (const [index, item] of raw.aquariums.entries()) {
    if (!isRecord(item)) {
      return { ok: false, error: `El acuario ${index + 1} no tiene un formato válido.` };
    }

    if (!isNonEmptyString(item.id)) {
      return { ok: false, error: `El acuario ${index + 1} no tiene un identificador válido.` };
    }

    if (aquariumIds.has(item.id)) {
      return { ok: false, error: `El acuario ${index + 1} está duplicado.` };
    }

    if (!isNonEmptyString(item.name)) {
      return { ok: false, error: `El acuario ${index + 1} no tiene un nombre válido.` };
    }

    if (!isDateString(item.createdAt)) {
      return { ok: false, error: `El acuario ${index + 1} no tiene una fecha de alta válida.` };
    }

    aquariumIds.add(item.id);
    aquariums.push({
      id: item.id,
      name: item.name.trim(),
      createdAt: item.createdAt,
    });
  }

  const readings: Reading[] = [];
  const readingIds = new Set<string>();

  for (const [index, item] of raw.readings.entries()) {
    if (!isRecord(item)) {
      return { ok: false, error: `La lectura ${index + 1} no tiene un formato válido.` };
    }

    if (!isNonEmptyString(item.id)) {
      return { ok: false, error: `La lectura ${index + 1} no tiene un identificador válido.` };
    }

    if (readingIds.has(item.id)) {
      return { ok: false, error: `La lectura ${index + 1} está duplicada.` };
    }

    if (!isNonEmptyString(item.aquariumId) || !aquariumIds.has(item.aquariumId)) {
      return {
        ok: false,
        error: `La lectura ${index + 1} apunta a un acuario que no existe.`,
      };
    }

    if (!isDateString(item.measuredAt)) {
      return { ok: false, error: `La lectura ${index + 1} no tiene una fecha válida.` };
    }

    if (!isDateString(item.createdAt)) {
      return { ok: false, error: `La lectura ${index + 1} no tiene una fecha de guardado válida.` };
    }

    for (const key of PARAMETER_KEYS) {
      if (!isNonNegativeNumber(item[key])) {
        return {
          ok: false,
          error: `La lectura ${index + 1} tiene un valor no válido en ${key.toUpperCase()}.`,
        };
      }
    }

    readingIds.add(item.id);
    readings.push({
      id: item.id,
      aquariumId: item.aquariumId,
      measuredAt: item.measuredAt,
      kh: item.kh as number,
      ca: item.ca as number,
      mg: item.mg as number,
      po4: item.po4 as number,
      no3: item.no3 as number,
      createdAt: item.createdAt,
    });
  }

  return {
    ok: true,
    data: {
      version: 1,
      aquariums,
      readings,
    },
  };
}

export function parseAppDataText(text: string): ParseResult {
  let raw: unknown;

  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'El archivo no contiene un JSON válido.' };
  }

  return parseAppData(raw);
}

function backupInvalidData(
  storage: StorageLike,
  raw: string,
  reason: string,
): LoadResult {
  const backupKey = `${CORRUPT_BACKUP_KEY}:${Date.now()}`;
  let backupSaved = false;

  try {
    storage.setItem(backupKey, raw);
    backupSaved = true;
  } catch {
    backupSaved = false;
  }

  return {
    data: emptyData(),
    backupKey: backupSaved ? backupKey : undefined,
    warning: `No se pudieron leer los datos guardados (${reason}).${
      backupSaved ? ' Se ha conservado una copia del contenido original.' : ''
    }`,
  };
}

export function loadData(storage: StorageLike = window.localStorage): LoadResult {
  let raw: string | null;

  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      data: emptyData(),
      warning: 'Este navegador no permite leer el almacenamiento local.',
    };
  }

  if (raw === null) {
    return { data: emptyData() };
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch {
    return backupInvalidData(storage, raw, 'el contenido no es JSON');
  }

  const result = parseAppData(parsed);

  if (!result.ok) {
    return backupInvalidData(storage, raw, result.error);
  }

  return { data: result.data };
}

export function saveData(
  data: AppData,
  storage: StorageLike = window.localStorage,
): { ok: true } | { ok: false; error: string } {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error:
        'No se pudieron guardar los cambios en este navegador. Revisa el espacio disponible o los permisos de almacenamiento.',
    };
  }
}

export function downloadData(data: AppData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const date = new Date().toISOString().slice(0, 10);

  anchor.href = url;
  anchor.download = `myfishtank-${date}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
