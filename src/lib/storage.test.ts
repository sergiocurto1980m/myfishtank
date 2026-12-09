import { describe, expect, it } from 'vitest';
import type { AppData } from '../types';
import {
  emptyData,
  loadData,
  parseAppData,
  parseAppDataText,
  saveData,
  STORAGE_KEY,
  type StorageLike,
} from './storage';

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
  readings: [
    {
      id: 'r1',
      aquariumId: 'a1',
      measuredAt: '2026-12-05T18:00:00.000Z',
      kh: 8.5,
      ca: 420,
      mg: 1350,
      po4: 0.03,
      no3: 5,
      createdAt: '2026-12-05T18:01:00.000Z',
    },
  ],
};

describe('storage', () => {
  it('guarda y recupera los datos íntegros', () => {
    const storage = new MemoryStorage();

    expect(saveData(sampleData, storage)).toEqual({ ok: true });

    const result = loadData(storage);

    expect(result.warning).toBeUndefined();
    expect(result.data).toEqual(sampleData);
  });

  it('devuelve datos vacíos si no hay nada guardado', () => {
    const result = loadData(new MemoryStorage());

    expect(result.data).toEqual(emptyData());
    expect(result.warning).toBeUndefined();
  });

  it('hace copia de seguridad cuando el JSON está corrupto', () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, '{esto no es json');

    const result = loadData(storage);

    expect(result.data).toEqual(emptyData());
    expect(result.warning).toContain('No se pudieron leer');
    expect(result.backupKey).toBeDefined();
    expect(storage.getItem(result.backupKey as string)).toBe('{esto no es json');
  });

  it('hace copia de seguridad cuando los datos no son válidos', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        ...sampleData,
        readings: [{ ...sampleData.readings[0], aquariumId: 'desconocido' }],
      }),
    );

    const result = loadData(storage);

    expect(result.data).toEqual(emptyData());
    expect(result.backupKey).toBeDefined();
  });

  it('avisa si el navegador no puede guardar', () => {
    const failingStorage: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error('Sin espacio');
      },
      removeItem: () => undefined,
    };

    const result = saveData(sampleData, failingStorage);

    expect(result.ok).toBe(false);
  });
});

describe('parseAppData', () => {
  it('acepta datos válidos y descarta propiedades desconocidas', () => {
    const result = parseAppData({
      ...sampleData,
      extra: true,
      aquariums: [{ ...sampleData.aquariums[0], extra: 'x' }],
    });

    expect(result.ok).toBe(true);

    if (result.ok) {
      expect(result.data.aquariums[0]).toEqual(sampleData.aquariums[0]);
      expect('extra' in result.data.aquariums[0]).toBe(false);
    }
  });

  it('rechaza versiones desconocidas y valores negativos', () => {
    expect(parseAppData({ ...sampleData, version: 2 }).ok).toBe(false);
    expect(
      parseAppData({
        ...sampleData,
        readings: [{ ...sampleData.readings[0], kh: -1 }],
      }).ok,
    ).toBe(false);
  });

  it('rechaza identificadores duplicados', () => {
    expect(
      parseAppData({
        ...sampleData,
        aquariums: [sampleData.aquariums[0], sampleData.aquariums[0]],
      }).ok,
    ).toBe(false);
  });

  it('detecta JSON inválido al importar', () => {
    expect(parseAppDataText('no es json').ok).toBe(false);
    expect(parseAppDataText(JSON.stringify(sampleData)).ok).toBe(true);
  });
});
