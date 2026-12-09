import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Reading } from '../types';
import {
  describeDecimals,
  PARAMETERS,
  type ParameterDefinition,
} from '../lib/parameters';
import {
  parseParameterInput,
  validateReadingInput,
  type ReadingFormErrors,
  type ReadingFormValues,
  type ParsedReadingValues,
  type ParameterErrors,
} from '../lib/validation';
import { nowDateTimeInputValue, toDateTimeInputValue } from '../lib/format';

interface ReadingFormProps {
  aquariumName: string;
  initialReading?: Reading;
  submitLabel: string;
  cancelTo: string;
  onSubmit: (values: ParsedReadingValues) => void;
}

function createInitialValues(initialReading?: Reading): ReadingFormValues {
  return {
    measuredAt: initialReading
      ? toDateTimeInputValue(initialReading.measuredAt)
      : nowDateTimeInputValue(),
    kh: initialReading
      ? initialReading.kh.toFixed(1).replace('.', ',')
      : '',
    ca: initialReading ? String(initialReading.ca) : '',
    mg: initialReading ? String(initialReading.mg) : '',
    po4: initialReading
      ? initialReading.po4.toFixed(2).replace('.', ',')
      : '',
    no3: initialReading
      ? initialReading.no3.toFixed(2).replace('.', ',')
      : '',
  };
}

export function ReadingForm({
  aquariumName,
  initialReading,
  submitLabel,
  cancelTo,
  onSubmit,
}: ReadingFormProps) {
  const [values, setValues] = useState<ReadingFormValues>(() =>
    createInitialValues(initialReading),
  );
  const [errors, setErrors] = useState<ReadingFormErrors>({});

  function updateField(
    key: keyof ReadingFormValues,
    value: string,
  ) {
    setValues((previous) => ({ ...previous, [key]: value }));

    if (errors[key]) {
      setErrors((previous) => {
        const next = { ...previous };
        delete next[key];
        return next;
      });
    }
  }

  function validateField(key: keyof ReadingFormValues) {
    if (key === 'measuredAt') {
      const error = !values.measuredAt
        ? 'Introduce la fecha y la hora de la lectura.'
        : Number.isNaN(new Date(values.measuredAt).getTime())
          ? 'La fecha y la hora no son válidas.'
          : null;

      setErrors((previous) => {
        const next = { ...previous };

        if (error) {
          next.measuredAt = error;
        } else {
          delete next.measuredAt;
        }

        return next;
      });

      return;
    }

    const result = parseParameterInput(values[key], key);

    setErrors((previous) => {
      const next: ReadingFormErrors = { ...previous };

      if (result.ok) {
        delete next[key];
      } else {
        next[key] = result.error;
      }

      return next;
    });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const result = validateReadingInput(values);

    if (!result.ok) {
      setErrors(result.errors);

      const firstError = Object.keys(result.errors)[0];
      if (firstError) {
        const focusId =
          firstError === 'measuredAt'
            ? 'reading-measured-at'
            : `reading-${firstError}`;

        requestAnimationFrame(() => {
          document.getElementById(focusId)?.focus();
        });
      }

      return;
    }

    setErrors({});
    onSubmit(result.values);
  }

  function renderParameterField(parameter: ParameterDefinition) {
    const id = `reading-${parameter.key}`;
    const error = (errors as ParameterErrors)[parameter.key];
    const helperId = `${id}-hint`;
    const errorId = `${id}-error`;

    return (
      <div className="field" key={parameter.key}>
        <label htmlFor={id}>
          {parameter.label}
          <span className="field-requirement">
            {describeDecimals(parameter.decimals)}
          </span>
        </label>
        <input
          id={id}
          className="input"
          type="text"
          inputMode={parameter.decimals === 0 ? 'numeric' : 'decimal'}
          autoComplete="off"
          placeholder={parameter.placeholder}
          value={values[parameter.key]}
          onChange={(event) =>
            updateField(parameter.key, event.target.value)
          }
          onBlur={() => validateField(parameter.key)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${helperId} ${errorId}` : helperId}
        />
        <p id={helperId} className="hint">
          {parameter.decimals === 0
            ? 'Sin decimales'
            : parameter.decimals === 1
              ? 'Puedes usar coma o punto'
              : 'Hasta 2 decimales'}
        </p>
        {error && (
          <p id={errorId} className="error-text">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <form className="reading-form" onSubmit={handleSubmit} noValidate>
      <div className="card panel">
        <div className="form-section-head">
          <div>
            <p className="eyebrow">Lectura</p>
            <h2>Fecha y parámetros</h2>
            <p className="muted">
              Registro para <strong>{aquariumName}</strong>
            </p>
          </div>
        </div>

        <div className="field field-full">
          <label htmlFor="reading-measured-at">Fecha y hora de la lectura</label>
          <input
            id="reading-measured-at"
            className="input"
            type="datetime-local"
            value={values.measuredAt}
            onChange={(event) =>
              updateField('measuredAt', event.target.value)
            }
            onBlur={() => validateField('measuredAt')}
            aria-invalid={Boolean(errors.measuredAt)}
            aria-describedby={
              errors.measuredAt
                ? 'reading-measured-at-hint reading-measured-at-error'
                : 'reading-measured-at-hint'
            }
          />
          <p id="reading-measured-at-hint" className="hint">
            Por defecto se usa el momento actual; puedes cambiarlo.
          </p>
          {errors.measuredAt && (
            <p id="reading-measured-at-error" className="error-text">
              {errors.measuredAt}
            </p>
          )}
        </div>

        <div className="parameter-grid">
          {PARAMETERS.map(renderParameterField)}
        </div>
      </div>

      <div className="form-actions">
        <button type="submit" className="btn btn-primary">
          {submitLabel}
        </button>
        <Link to={cancelTo} className="btn btn-secondary">
          Cancelar
        </Link>
      </div>
    </form>
  );
}
