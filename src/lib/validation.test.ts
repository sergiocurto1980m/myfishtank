import { describe, expect, it } from 'vitest';
import {
  parseParameterInput,
  validateAquariumName,
  validateReadingInput,
} from './validation';

const validReadingValues = {
  measuredAt: '2026-12-08T18:30',
  kh: '8,5',
  ca: '420',
  mg: '1350',
  po4: '0,03',
  no3: '5,50',
};

describe('parseParameterInput', () => {
  it('acepta coma y punto como separador decimal', () => {
    expect(parseParameterInput('8,5', 'kh')).toEqual({ ok: true, value: 8.5 });
    expect(parseParameterInput('8.5', 'kh')).toEqual({ ok: true, value: 8.5 });
  });

  it('permite escribir Kh sin parte decimal', () => {
    expect(parseParameterInput('8', 'kh')).toEqual({ ok: true, value: 8 });
  });

  it('rechaza más de un decimal en Kh', () => {
    const result = parseParameterInput('8,55', 'kh');
    expect(result.ok).toBe(false);
  });

  it('rechaza decimales en Ca y Mg', () => {
    expect(parseParameterInput('420,5', 'ca').ok).toBe(false);
    expect(parseParameterInput('1350.2', 'mg').ok).toBe(false);
  });

  it('acepta dos decimales en PO4 y NO3', () => {
    expect(parseParameterInput('0,03', 'po4')).toEqual({ ok: true, value: 0.03 });
    expect(parseParameterInput('5.50', 'no3')).toEqual({ ok: true, value: 5.5 });
  });

  it('rechaza más de dos decimales', () => {
    expect(parseParameterInput('0,034', 'po4').ok).toBe(false);
    expect(parseParameterInput('5,505', 'no3').ok).toBe(false);
  });

  it('rechaza valores negativos, vacíos o no numéricos', () => {
    expect(parseParameterInput('-1', 'kh').ok).toBe(false);
    expect(parseParameterInput('', 'ca').ok).toBe(false);
    expect(parseParameterInput('abc', 'no3').ok).toBe(false);
  });
});

describe('validateReadingInput', () => {
  it('convierte una lectura completa a valores numéricos', () => {
    const result = validateReadingInput(validReadingValues);

    expect(result.ok).toBe(true);

    if (result.ok) {
      expect(result.values.kh).toBe(8.5);
      expect(result.values.ca).toBe(420);
      expect(result.values.mg).toBe(1350);
      expect(result.values.po4).toBe(0.03);
      expect(result.values.no3).toBe(5.5);
      expect(Number.isNaN(Date.parse(result.values.measuredAt))).toBe(false);
    }
  });

  it('devuelve errores por campo sin bloquear los válidos', () => {
    const result = validateReadingInput({
      ...validReadingValues,
      measuredAt: '',
      kh: '',
      ca: '420,5',
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.errors.measuredAt).toBeDefined();
      expect(result.errors.kh).toBeDefined();
      expect(result.errors.ca).toBeDefined();
      expect(result.errors.mg).toBeUndefined();
      expect(result.errors.po4).toBeUndefined();
    }
  });
});

describe('validateAquariumName', () => {
  it('recorta espacios y acepta nombres válidos', () => {
    expect(validateAquariumName('  Marino 200 L  ')).toEqual({
      ok: true,
      name: 'Marino 200 L',
    });
  });

  it('rechaza nombres vacíos o demasiado largos', () => {
    expect(validateAquariumName('   ').ok).toBe(false);
    expect(validateAquariumName('a'.repeat(81)).ok).toBe(false);
  });
});
