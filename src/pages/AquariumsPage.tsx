import { useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAppData } from '../store/AppStore';
import {
  getLatestReading,
  getReadingsCount,
} from '../store/selectors';
import { validateAquariumName } from '../lib/validation';
import {
  downloadData,
  parseAppDataText,
} from '../lib/storage';
import { formatDate, formatDateTime } from '../lib/format';
import { AquariumNameEditor } from '../components/AquariumNameEditor';
import { DrivePanel } from '../components/DrivePanel';

interface Feedback {
  type: 'success' | 'error';
  text: string;
}

export function AquariumsPage() {
  const { data, addAquarium, deleteAquarium, replaceData } = useAppData();
  const location = useLocation();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(() => {
    const state = location.state as { flash?: string } | null;
    return state?.flash ? { type: 'success', text: state.flash } : null;
  });

  function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const result = validateAquariumName(name);

    if (!result.ok) {
      setNameError(result.error);
      return;
    }

    const aquarium = addAquarium(result.name);
    setName('');
    setNameError(null);
    setFeedback({
      type: 'success',
      text: `Acuario «${aquarium.name}» creado. Ya puedes añadir su primera lectura.`,
    });
  }

  function handleDelete(id: string, aquariumName: string) {
    const count = getReadingsCount(data, id);
    const detail =
      count === 0
        ? 'No tiene lecturas guardadas.'
        : `Se eliminarán también ${count} ${
            count === 1 ? 'lectura' : 'lecturas'
          }.`;

    if (
      !window.confirm(
        `¿Eliminar el acuario «${aquariumName}»? ${detail} Esta acción no se puede deshacer.`,
      )
    ) {
      return;
    }

    deleteAquarium(id);
    setFeedback({
      type: 'success',
      text: `Acuario «${aquariumName}» eliminado.`,
    });
  }

  async function handleImport(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    try {
      const text = await file.text();
      const result = parseAppDataText(text);

      if (!result.ok) {
        setFeedback({
          type: 'error',
          text: `No se pudo importar el archivo: ${result.error}`,
        });
        return;
      }

      const { aquariums, readings } = result.data;
      const confirmed = window.confirm(
        `Se reemplazarán los datos actuales por ${aquariums.length} ${
          aquariums.length === 1 ? 'acuario' : 'acuarios'
        } y ${readings.length} ${
          readings.length === 1 ? 'lectura' : 'lecturas'
        }. ¿Quieres continuar?`,
      );

      if (!confirmed) {
        return;
      }

      replaceData(result.data);
      setFeedback({
        type: 'success',
        text: 'Datos importados correctamente.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'No se pudo leer el archivo seleccionado.',
      });
    } finally {
      event.target.value = '';
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Acuarios</p>
          <h1>Tus acuarios</h1>
          <p className="page-subtitle">
            Crea un acuario por cada sistema que quieras controlar y guarda sus
            lecturas de parámetros.
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className={`banner ${
            feedback.type === 'success' ? 'banner-success' : 'banner-error'
          }`}
          role={feedback.type === 'error' ? 'alert' : 'status'}
        >
          {feedback.text}
        </div>
      )}

      <section className="card panel create-panel">
        <div className="form-section-head">
          <div>
            <p className="eyebrow">Nuevo acuario</p>
            <h2>Da de alta un acuario</h2>
            <p className="muted">
              Elige el nombre que quieras; podrás cambiarlo más adelante.
            </p>
          </div>
        </div>

        <form className="create-form" onSubmit={handleCreate} noValidate>
          <div className="field">
            <label htmlFor="aquarium-name">Nombre del acuario</label>
            <input
              id="aquarium-name"
              className="input"
              type="text"
              value={name}
              maxLength={80}
              placeholder="Ej. Marino 200 L"
              onChange={(event) => {
                setName(event.target.value);
                setNameError(null);
              }}
              aria-invalid={Boolean(nameError)}
              aria-describedby={nameError ? 'aquarium-name-error' : undefined}
            />
            {nameError && (
              <p id="aquarium-name-error" className="error-text">
                {nameError}
              </p>
            )}
          </div>
          <button type="submit" className="btn btn-primary">
            Crear acuario
          </button>
        </form>
      </section>

      {data.aquariums.length === 0 ? (
        <section className="card empty-state empty-state-compact">
          <span className="empty-icon" aria-hidden="true">
            🐟
          </span>
          <h2>Aún no tienes acuarios</h2>
          <p>Usa el formulario de arriba para crear el primero.</p>
        </section>
      ) : (
        <div className="aquarium-grid">
          {data.aquariums.map((aquarium) => {
            const latest = getLatestReading(data, aquarium.id);
            const count = getReadingsCount(data, aquarium.id);

            return (
              <article className="card aquarium-card" key={aquarium.id}>
                <header className="aquarium-card-head">
                  <AquariumNameEditor aquarium={aquarium} />
                  <span className="badge">
                    {count} {count === 1 ? 'lectura' : 'lecturas'}
                  </span>
                </header>

                <dl className="aquarium-meta">
                  <div>
                    <dt>Última medición</dt>
                    <dd>
                      {latest ? formatDateTime(latest.measuredAt) : 'Sin lecturas'}
                    </dd>
                  </div>
                  <div>
                    <dt>Creado</dt>
                    <dd>{formatDate(aquarium.createdAt)}</dd>
                  </div>
                </dl>

                <div className="card-actions">
                  <Link
                    to={`/acuarios/${aquarium.id}`}
                    className="btn btn-secondary btn-sm"
                  >
                    Abrir
                  </Link>
                  <Link
                    to={`/acuarios/${aquarium.id}/lecturas/nueva`}
                    className="btn btn-primary btn-sm"
                  >
                    Nueva lectura
                  </Link>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm card-delete"
                    onClick={() => handleDelete(aquarium.id, aquarium.name)}
                  >
                    Eliminar
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <section className="card panel data-panel">
        <div>
          <p className="eyebrow">Datos</p>
          <h2>Copia de seguridad</h2>
          <p className="muted">
            Los datos se guardan en este navegador como caché. Exporta un JSON
            para llevarlos a otro dispositivo o importa una copia existente; si
            conectas Google Drive, tendrás además una copia automática en la
            nube.
          </p>
        </div>
        <div className="data-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              downloadData(data);
              setFeedback({
                type: 'success',
                text: 'Copia de los datos exportada como JSON.',
              });
            }}
          >
            Exportar JSON
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => fileInputRef.current?.click()}
          >
            Importar JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={handleImport}
          />
        </div>
      </section>

      <DrivePanel />
    </>
  );
}
