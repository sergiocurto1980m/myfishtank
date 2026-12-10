import { describe, expect, it } from 'vitest';
import type { AppData } from '../types';
import { canonicalizeAppData, isAppDataEmpty } from './appData';

const base: AppData = {
  version: 1,
  aquariums: [
    {
      id: 'a2',
      name: 'Marino 200 L',
      createdAt: '2026-12-01T10:00:00.000Z',
    },
    {
      id: 'a1',
      name: 'Nano 30 L',
      createdAt: '2026-12-02T10:00:00.000Z',
    },
  ],
  readings: [
    {
      id: 'r1',
      aquariumId: 'a2',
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

describe('appData', () => {
  it('genera la misma representación aunque cambie el orden', () => {
    const reordered: AppData = {
      ...base,
      aquariums: [...base.aquariums].reverse(),
    };

    expect(canonicalizeAppData(base)).toBe(canonicalizeAppData(reordered));
  });

  it('detecta cuándo no hay datos', () => {
    expect(
      isAppDataEmpty({ version: 1, aquariums: [], readings: [] }),
    ).toBe(true);
    expect(isAppDataEmpty(base)).toBe(false);
  });
});
