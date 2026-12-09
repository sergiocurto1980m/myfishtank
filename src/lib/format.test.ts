import { describe, expect, it } from 'vitest';
import {
  formatDateTime,
  formatNumber,
  getChartDateParts,
  toDateTimeInputValue,
} from './format';

describe('format', () => {
  it('formatea números con los decimales del parámetro', () => {
    expect(formatNumber(0.03, 2)).toBe('0,03');
    expect(formatNumber(8, 1)).toBe('8,0');
    expect(formatNumber(1350, 0)).toBe('1350');
    expect(formatNumber(Number.NaN, 1)).toBe('—');
  });

  it('formatea fechas sin romperse con valores inválidos', () => {
    expect(formatDateTime('2026-12-08T18:30:00.000Z')).toContain('2026');
    expect(formatDateTime('invalida')).toBe('—');
  });

  it('separa día y hora para las etiquetas de las gráficas', () => {
    const parts = getChartDateParts('2026-12-08T18:30:00.000Z');

    expect(parts.day).not.toBe('');
    expect(parts.time).toMatch(/\d{1,2}:\d{2}/);
  });

  it('convierte una fecha ISO al formato del input local sin perder el instante', () => {
    const isoDate = '2026-12-08T18:30:00.000Z';
    const inputValue = toDateTimeInputValue(isoDate);

    expect(new Date(inputValue).toISOString()).toBe(isoDate);
  });
});
