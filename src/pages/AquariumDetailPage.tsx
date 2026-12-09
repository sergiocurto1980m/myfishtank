import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAppData } from '../store/AppStore';
import {
  getAquarium,
  getReadingsForAquarium,
} from '../store/selectors';
import { PARAMETERS } from '../lib/parameters';
import { formatDate, formatDateTime, formatNumber } from '../lib/format';
import { AquariumNameEditor } from '../components/AquariumNameEditor';
import type { Reading } from '../types';

export function AquariumDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, deleteAquarium, deleteReading } = useAppData();
  const navigate = useNavigate();
  const location = useLocation();
  const flash = (location.state as { flash?: string } | null)?.flash ?? null;
  const [feedback, setFeedback] = useState<string | null>(flash);
  const aquarium = id ? getAquarium(data, id) : undefined;

  if (!aquarium) {
    return (
      <section className="card empty-state">
        <span className="empty-icon" aria-hidden="true">
          🐠
        </span>
        <h1>Acuario no encontrado</h1>
        <p>Puede que se haya eliminado o que el enlace no sea correcto.</p>
        <Link to="/acuarios" className="btn btn-primary">
          Volver a acuarios
        </Link>
      </section>
    );
  }

  const readings = getReadingsForAquarium(data, aquarium.id);
  const latest = readings[0];

  function handleDeleteAquarium() {
    const detail =
      readings.length === 0
        ? 'No tiene lecturas guardadas.'
        : `Se eliminarán también ${readings.length} ${
            readings.length === 1 ? 'lectura' : 'lecturas'
          }.`;

    if (
      !window.confirm(
        `¿Eliminar el acuario «${aquarium?.name}»? ${detail} Esta acción no se puede deshacer.`,
      )
    ) {
      return;
    }

    if (aquarium) {
      deleteAquarium(aquarium.id);
      navigate('/acuarios', {
        state: { flash: `Acuario «${aquarium.name}» eliminado.` },
      });
    }
  }

  function handleDeleteReading(reading: Reading) {
    if (
      !window.confirm(
        `¿Eliminar la lectura del ${formatDateTime(
          reading.measuredAt,
        )}? Esta acción no se puede deshacer.`,
      )
    ) {
      return;
    }

    deleteReading(reading.id);
    setFeedback('Lectura eliminada.');
  }

  return (
    <>
      <div className="page-heading detail-heading">
        <div>
          <p className="eyebrow">Acuario</p>
          <AquariumNameEditor aquarium={aquarium} level="h1" />
          <p className="page-subtitle">
            Creado el {formatDate(aquarium.createdAt)} · {readings.length}{' '}
            {readings.length === 1 ? 'lectura' : 'lecturas'}
          </p>
        </div>
        <div className="heading-actions">
          <Link
            to={`/acuarios/${aquarium.id}/lecturas/nueva`}
            className="btn btn-primary"
          >
            Nueva lectura
          </Link>
          <button
            type="button"
            className="btn btn-danger"
            onClick={handleDeleteAquarium}
          >
            Eliminar acuario
          </button>
        </div>
      </div>

      {feedback && (
        <div className="banner banner-success" role="status">
          {feedback}
        </div>
      )}

      <section className="latest-section">
        <div className="section-head">
          <div>
            <p className="eyebrow">Estado actual</p>
            <h2>Última lectura</h2>
          </div>
          {latest && (
            <time dateTime={latest.measuredAt}>
              {formatDateTime(latest.measuredAt)}
            </time>
          )}
        </div>

        <div className="latest-grid">
          {PARAMETERS.map((parameter) => (
            <div className="card latest-card" key={parameter.key}>
              <span className="latest-label">{parameter.label}</span>
              <strong
                className="latest-value"
                style={{ color: parameter.color }}
              >
                {latest
                  ? formatNumber(latest[parameter.key], parameter.decimals)
                  : '—'}
              </strong>
            </div>
          ))}
        </div>
      </section>

      <section className="card panel table-panel">
        <div className="section-head">
          <div>
            <p className="eyebrow">Historial</p>
            <h2>Lecturas guardadas</h2>
            <p className="muted">
              Ordenadas de la más reciente a la más antigua.
            </p>
          </div>
          <Link
            to={`/acuarios/${aquarium.id}/lecturas/nueva`}
            className="btn btn-secondary btn-sm"
          >
            Añadir lectura
          </Link>
        </div>

        {readings.length === 0 ? (
          <div className="inline-empty">
            <p>Este acuario todavía no tiene lecturas.</p>
            <Link
              to={`/acuarios/${aquarium.id}/lecturas/nueva`}
              className="btn btn-primary btn-sm"
            >
              Registrar la primera
            </Link>
          </div>
        ) : (
          <div className="table-wrap">
            <table aria-label={`Lecturas de ${aquarium.name}`}>
              <thead>
                <tr>
                  <th scope="col">Fecha y hora</th>
                  {PARAMETERS.map((parameter) => (
                    <th scope="col" className="num" key={parameter.key}>
                      {parameter.label}
                    </th>
                  ))}
                  <th scope="col" aria-label="Acciones" />
                </tr>
              </thead>
              <tbody>
                {readings.map((reading) => (
                  <tr key={reading.id}>
                    <td>
                      <time dateTime={reading.measuredAt}>
                        {formatDateTime(reading.measuredAt)}
                      </time>
                    </td>
                    {PARAMETERS.map((parameter) => (
                      <td className="num" key={parameter.key}>
                        {formatNumber(
                          reading[parameter.key],
                          parameter.decimals,
                        )}
                      </td>
                    ))}
                    <td className="actions-cell">
                      <Link
                        to={`/acuarios/${aquarium.id}/lecturas/${reading.id}/editar`}
                        className="btn btn-ghost btn-sm"
                      >
                        Editar
                      </Link>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDeleteReading(reading)}
                      >
                        Borrar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
