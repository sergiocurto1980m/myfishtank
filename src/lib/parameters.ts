import type { ParameterKey } from '../types';

export interface ParameterDefinition {
  key: ParameterKey;
  label: string;
  decimals: number;
  placeholder: string;
  color: string;
}

export const PARAMETERS: readonly ParameterDefinition[] = [
  {
    key: 'kh',
    label: 'Kh',
    decimals: 1,
    placeholder: '8,5',
    color: '#67e8f9',
  },
  {
    key: 'ca',
    label: 'Ca',
    decimals: 0,
    placeholder: '420',
    color: '#34d399',
  },
  {
    key: 'mg',
    label: 'Mg',
    decimals: 0,
    placeholder: '1350',
    color: '#a78bfa',
  },
  {
    key: 'po4',
    label: 'PO4',
    decimals: 2,
    placeholder: '0,03',
    color: '#fbbf24',
  },
  {
    key: 'no3',
    label: 'NO3',
    decimals: 2,
    placeholder: '5,00',
    color: '#fb7185',
  },
];

export function getParameter(key: ParameterKey): ParameterDefinition {
  const parameter = PARAMETERS.find((item) => item.key === key);

  if (!parameter) {
    throw new Error(`Parámetro desconocido: ${key}`);
  }

  return parameter;
}

export function describeDecimals(decimals: number): string {
  if (decimals === 0) {
    return 'Número entero';
  }

  if (decimals === 1) {
    return 'Máximo 1 decimal';
  }

  return `Máximo ${decimals} decimales`;
}
