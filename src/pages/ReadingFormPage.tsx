import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAppData } from '../store/AppStore';
import { getAquarium } from '../store/selectors';
import { ReadingForm } from '../components/ReadingForm';
import type { ParsedReadingValues } from '../lib/validation';

export function ReadingFormPage() {
  const { id, readingId } = useParams<{ id: string; readingId?: string }>();
  const { data, addReading, updateReading } = useAppData();
  const navigate = useNavigate();
  const aquarium = id ? getAquarium(data, id) : undefined;
  const reading = readingId
    ? data.readings.find(
        (item) => item.id === readingId && item.aquariumId === aquarium?.id,
      )
    : undefined;
  const isEditing = Boolean(readingId);

  if (!aquarium || (isEditing && !reading)) {
    return (
      <section className="card empty-state">
        <span className="empty-icon" aria-hidden="true">
          🐠
        </span>
        <h1>{isEditing ? 'Lectura no encontrada' : 'Acuario no encontrado'}</h1>
        <p>
          Puede que se haya eliminado o que el enlace no sea correcto.
        </p>
        <Link to="/acuarios" className="btn btn-primary">
          Volver a acuarios
        </Link>
      </section>
    );
  }

  function handleSubmit(values: ParsedReadingValues) {
    if (!aquarium) {
      return;
    }

    if (reading) {
      updateReading(reading.id, values);
    } else {
      addReading(aquarium.id, values);
    }

    navigate(`/acuarios/${aquarium.id}`, {
      state: {
        flash: reading ? 'Lectura actualizada.' : 'Lectura guardada.',
      },
    });
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">{isEditing ? 'Editar lectura' : 'Nueva lectura'}</p>
          <h1>{aquarium.name}</h1>
          <p className="page-subtitle">
            {isEditing
              ? 'Corrige la fecha, la hora o cualquiera de los valores guardados.'
              : 'Anota la fecha, la hora y los cinco parámetros de la medición.'}
          </p>
        </div>
        <div className="heading-actions">
          <Link
            to={`/acuarios/${aquarium.id}`}
            className="btn btn-secondary"
          >
            Volver al acuario
          </Link>
        </div>
      </div>

      <ReadingForm
        aquariumName={aquarium.name}
        initialReading={reading}
        submitLabel={isEditing ? 'Guardar cambios' : 'Guardar lectura'}
        cancelTo={`/acuarios/${aquarium.id}`}
        onSubmit={handleSubmit}
      />
    </>
  );
}
