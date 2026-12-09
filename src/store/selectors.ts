import type { AppData, Aquarium, Reading } from '../types';

function compareMeasuredDescending(a: Reading, b: Reading): number {
  const dateDiff = Date.parse(b.measuredAt) - Date.parse(a.measuredAt);

  if (dateDiff !== 0) {
    return dateDiff;
  }

  const createdDiff = Date.parse(b.createdAt) - Date.parse(a.createdAt);

  if (createdDiff !== 0) {
    return createdDiff;
  }

  return b.id.localeCompare(a.id);
}

export function getAquarium(data: AppData, aquariumId: string): Aquarium | undefined {
  return data.aquariums.find((aquarium) => aquarium.id === aquariumId);
}

export function getLastReadAquariumId(data: AppData): string | null {
  let latest: Reading | null = null;

  for (const reading of data.readings) {
    if (
      !latest ||
      Date.parse(reading.createdAt) >= Date.parse(latest.createdAt)
    ) {
      latest = reading;
    }
  }

  return latest?.aquariumId ?? null;
}

export function getReadingsForAquarium(
  data: AppData,
  aquariumId: string,
): Reading[] {
  return data.readings
    .filter((reading) => reading.aquariumId === aquariumId)
    .sort(compareMeasuredDescending);
}

export function getRecentReadings(
  data: AppData,
  aquariumId: string,
  limit = 5,
): Reading[] {
  return getReadingsForAquarium(data, aquariumId)
    .slice(0, limit)
    .reverse();
}

export function getLatestReading(
  data: AppData,
  aquariumId: string,
): Reading | undefined {
  return getReadingsForAquarium(data, aquariumId)[0];
}

export function getReadingsCount(data: AppData, aquariumId: string): number {
  return data.readings.filter((reading) => reading.aquariumId === aquariumId)
    .length;
}
