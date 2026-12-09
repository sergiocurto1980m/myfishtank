export const PARAMETER_KEYS = ['kh', 'ca', 'mg', 'po4', 'no3'] as const;

export type ParameterKey = (typeof PARAMETER_KEYS)[number];

export interface Aquarium {
  id: string;
  name: string;
  createdAt: string;
}

export interface Reading {
  id: string;
  aquariumId: string;
  measuredAt: string;
  kh: number;
  ca: number;
  mg: number;
  po4: number;
  no3: number;
  createdAt: string;
}

export interface AppData {
  version: 1;
  aquariums: Aquarium[];
  readings: Reading[];
}
