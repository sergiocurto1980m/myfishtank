import { describe, expect, it } from 'vitest';
import type { AppData, Reading } from '../types';
import {
  getLastReadAquariumId,
  getLatestReading,
  getReadingsCount,
  getReadingsForAquarium,
  getRecentReadings,
} from './selectors';

function reading(
  values: Pick<
    Reading,
    'id' | 'aquariumId' | 'measuredAt' | 'createdAt'
  >,
): Reading {
  return {
    kh: 8,
    ca: 420,
    mg: 1350,
    po4: 0.03,
    no3: 5,
    ...values,
  };
}

const data: AppData = {
  version: 1,
  aquariums: [
    { id: 'a1', name: 'Marino', createdAt: '2026-01-01T00:00:00.000Z' },
    { id: 'a2', name: 'Plantado', createdAt: '2026-01-02T00:00:00.000Z' },
  ],
  readings: [
    reading({
      id: 'r1',
      aquariumId: 'a1',
      measuredAt: '2026-12-01T09:00:00.000Z',
      createdAt: '2026-12-01T10:00:00.000Z',
    }),
    reading({
      id: 'r2',
      aquariumId: 'a2',
      measuredAt: '2026-12-01T08:00:00.000Z',
      createdAt: '2026-12-01T11:00:00.000Z',
    }),
    reading({
      id: 'r3',
      aquariumId: 'a1',
      measuredAt: '2026-12-01T12:00:00.000Z',
      createdAt: '2026-12-01T12:00:00.000Z',
    }),
    reading({
      id: 'r4',
      aquariumId: 'a1',
      measuredAt: '2026-12-01T10:00:00.000Z',
      createdAt: '2026-12-01T13:00:00.000Z',
    }),
    reading({
      id: 'r5',
      aquariumId: 'a2',
      measuredAt: '2026-12-01T11:00:00.000Z',
      createdAt: '2026-12-01T14:00:00.000Z',
    }),
    reading({
      id: 'r6',
      aquariumId: 'a2',
      measuredAt: '2026-12-01T07:00:00.000Z',
      createdAt: '2026-12-01T15:00:00.000Z',
    }),
    reading({
      id: 'r7',
      aquariumId: 'a1',
      measuredAt: '2026-12-01T06:00:00.000Z',
      createdAt: '2026-12-01T09:00:00.000Z',
    }),
    reading({
      id: 'r8',
      aquariumId: 'a1',
      measuredAt: '2026-12-01T05:00:00.000Z',
      createdAt: '2026-12-01T08:00:00.000Z',
    }),
  ],
};

describe('selectors', () => {
  it('detecta el último acuario sobre el que se guardó una lectura', () => {
    expect(getLastReadAquariumId(data)).toBe('a2');
    expect(getLastReadAquariumId({ ...data, readings: [] })).toBeNull();
  });

  it('ordena las lecturas de un acuario de más reciente a más antigua', () => {
    expect(
      getReadingsForAquarium(data, 'a1').map((item) => item.id),
    ).toEqual(['r3', 'r4', 'r1', 'r7', 'r8']);
  });

  it('devuelve las últimas cinco lecturas en orden cronológico', () => {
    expect(getRecentReadings(data, 'a1', 5).map((item) => item.id)).toEqual([
      'r8',
      'r7',
      'r1',
      'r4',
      'r3',
    ]);
  });

  it('obtiene la última lectura por fecha de medición y el recuento', () => {
    expect(getLatestReading(data, 'a1')?.id).toBe('r3');
    expect(getReadingsCount(data, 'a1')).toBe(5);
    expect(getReadingsCount(data, 'a2')).toBe(3);
  });
});
