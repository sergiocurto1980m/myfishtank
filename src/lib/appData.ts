import type { AppData } from '../types';

/**
 * Serializa los datos de forma canónica (orden estable) para poder comparar
 * dos conjuntos sin depender del orden de los arrays ni de las claves.
 */
export function canonicalizeAppData(data: AppData): string {
  const aquariums = [...data.aquariums]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((aquarium) => ({
      id: aquarium.id,
      name: aquarium.name,
      createdAt: aquarium.createdAt,
    }));

  const readings = [...data.readings]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((reading) => ({
      id: reading.id,
      aquariumId: reading.aquariumId,
      measuredAt: reading.measuredAt,
      kh: reading.kh,
      ca: reading.ca,
      mg: reading.mg,
      po4: reading.po4,
      no3: reading.no3,
      createdAt: reading.createdAt,
    }));

  return JSON.stringify({ version: data.version, aquariums, readings });
}

export function isAppDataEmpty(data: AppData): boolean {
  return data.aquariums.length === 0 && data.readings.length === 0;
}
