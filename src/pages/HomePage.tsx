import { Link } from 'react-router-dom';
import { useAppData } from '../store/AppStore';
import {
  getAquarium,
  getLastReadAquariumId,
  getRecentReadings,
} from '../store/selectors';
import { PARAMETERS } from '../lib/parameters';
import { formatDateTime } from '../lib/format';
import { ParameterChart } from '../components/ParameterChart';

export function HomePage() {
  const { data } = useAppData();
  const lastAquariumId = getLastReadAquariumId(data);
  const aquarium = lastAquariumId
    ? getAquarium(data, lastAquariumId)
    : undefined;
  const readings = aquarium
    ? getRecentReadings(data, aquarium.id, 5)
    : [];
  const latest = readings[readings.length - 1];

  if (data.aquariums.length === 0) {
    return (
      <>
        <div className="page-heading">
          <div>
            <p className="eyebrow">Panel</p>
            <h1>Tu acuario, bajo control</h1>
            <p className="page-subtitle">
              Registra Kh, Ca, Mg, PO4 y NO3 y observa su evolución en el
              tiempo.
            </p>
          </div>
        </div>

        <section className="card empty-state">
          <span className="empty-icon" aria-hidden="true">
            🐠
          </span>
          <h2>Empieza creando tu primer acuario</h2>
          <p>
            Ponle un nombre y después añade lecturas con la fecha y la hora en
            que las hagas. Todo quedará guardado en este navegador y podrás
            sincronizarlo con Google Drive desde Acuarios.
          </p>
          <Link to="/acuarios" className="btn btn-primary">
            Crear mi primer acuario
          </Link>
        </section>
      </>
    );
  }

  if (!aquarium || readings.length === 0) {
    return (
      <>
        <div className="page-heading">
          <div>
            <p className="eyebrow">Panel</p>
            <h1>Últimas lecturas</h1>
            <p className="page-subtitle">
              En cuanto guardes una lectura, aquí verás las gráficas de los
              parámetros.
            </p>
          </div>
        </div>

        <section className="card empty-state">
          <span className="empty-icon" aria-hidden="true">
            📈
          </span>
          <h2>Todavía no hay lecturas</h2>
          <p>
            Elige uno de tus acuarios y registra sus parámetros. La portada
            mostrará automáticamente las últimas cinco lecturas del último
            acuario en el que hayas medido.
          </p>
          <Link to="/acuarios" className="btn btn-primary">
            Ir a mis acuarios
          </Link>
        </section>
      </>
    );
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Panel</p>
          <h1>Últimas lecturas</h1>
          <p className="page-subtitle">
            Las cinco últimas lecturas de{' '}
            <Link to={`/acuarios/${aquarium.id}`}>{aquarium.name}</Link>, el
            último acuario en el que has medido.
          </p>
        </div>
        <div className="heading-actions">
          <Link
            to={`/acuarios/${aquarium.id}/lecturas/nueva`}
            className="btn btn-primary"
          >
            Nueva lectura
          </Link>
          <Link
            to={`/acuarios/${aquarium.id}`}
            className="btn btn-secondary"
          >
            Ver acuario
          </Link>
        </div>
      </div>

      <div className="context-strip card">
        <span className="status-dot" aria-hidden="true" />
        <p>
          Último registro en <strong>{aquarium.name}</strong>
        </p>
        {latest && (
          <time dateTime={latest.measuredAt}>
            {formatDateTime(latest.measuredAt)}
          </time>
        )}
      </div>

      <div className="charts-grid">
        {PARAMETERS.map((parameter) => (
          <ParameterChart
            key={parameter.key}
            parameter={parameter}
            readings={readings}
          />
        ))}
      </div>
    </>
  );
}
