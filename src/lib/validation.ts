import type { ParameterKey } from '../types';
import { getParameter } from './parameters';

export interface ReadingFormValues {
  measuredAt: string;
  kh: string;
  ca: string;
  mg: string;
  po4: string;
  no3: string;
}

export interface ParsedReadingValues {
  measuredAt: string;
  kh: number;
  ca: number;
  mg: number;
  po4: number;
  no3: number;
}

export type ParameterErrors = Partial<Record<ParameterKey, string>>;
export type ReadingFormErrors = ParameterErrors & { measuredAt?: string };

export type ParseResult =
  | { ok: true; value: number }
  | { ok: false; error: string };

export function parseParameterInput(rawValue: string, key: ParameterKey): ParseResult {
  const parameter = getParameter(key);
  const value = rawValue.trim();

  if (value === '') {
    return { ok: false, error: 'Introduce un valor.' };
  }

  const pattern =
    parameter.decimals === 0
      ? /^\d+$/
      : new RegExp(`^\\d+(?:[.,]\\d{1,${parameter.decimals}})?$`);

  if (!pattern.test(value)) {
    if (parameter.decimals === 0) {
      return {
        ok: false,
        error: `${parameter.label} debe ser un número entero.`,
      };
    }

    const unit = parameter.decimals === 1 ? 'decimal' : 'decimales';
    return {
      ok: false,
      error: `${parameter.label} admite como máximo ${parameter.decimals} ${unit}.`,
    };
  }

  const parsed = Number(value.replace(',', '.'));

  if (!Number.isFinite(parsed) || parsed < 0) {
    return {
      ok: false,
      error: `${parameter.label} debe ser un número positivo.`,
    };
  }

  return { ok: true, value: parsed };
}

export function validateReadingInput(
  values: ReadingFormValues,
): { ok: true; values: ParsedReadingValues } | { ok: false; errors: ReadingFormErrors } {
  const errors: ReadingFormErrors = {};

  if (!values.measuredAt) {
    errors.measuredAt = 'Introduce la fecha y la hora de la lectura.';
  } else if (Number.isNaN(new Date(values.measuredAt).getTime())) {
    errors.measuredAt = 'La fecha y la hora no son válidas.';
  }

  const parsed: Partial<ParsedReadingValues> = {};

  for (const key of ['kh', 'ca', 'mg', 'po4', 'no3'] as const) {
    const result = parseParameterInput(values[key], key);

    if (result.ok) {
      parsed[key] = result.value;
    } else {
      errors[key] = result.error;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    values: {
      measuredAt: new Date(values.measuredAt).toISOString(),
      kh: parsed.kh as number,
      ca: parsed.ca as number,
      mg: parsed.mg as number,
      po4: parsed.po4 as number,
      no3: parsed.no3 as number,
    },
  };
}

export function validateAquariumName(
  rawName: string,
): { ok: true; name: string } | { ok: false; error: string } {
  const name = rawName.trim();

  if (name === '') {
    return { ok: false, error: 'El acuario necesita un nombre.' };
  }

  if (name.length > 80) {
    return { ok: false, error: 'El nombre no puede superar los 80 caracteres.' };
  }

  return { ok: true, name };
}
