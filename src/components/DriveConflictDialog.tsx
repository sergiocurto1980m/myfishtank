import type {
  DriveConflictChoice,
  DriveConflictInfo,
} from '../store/DriveSync';
import { formatDateTime } from '../lib/format';

interface DriveConflictDialogProps {
  conflict: DriveConflictInfo | null;
  onResolve: (choice: DriveConflictChoice) => void;
}

export function DriveConflictDialog({
  conflict,
  onResolve,
}: DriveConflictDialogProps) {
  if (!conflict) {
    return null;
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <div
        className="card modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="drive-conflict-title"
        aria-describedby="drive-conflict-description"
      >
        <p className="eyebrow">Google Drive</p>
        <h2 id="drive-conflict-title">
          Hay datos distintos en Drive y en este navegador
        </h2>
        <p id="drive-conflict-description">
          Elige qué datos quieres conservar. Si descargas los de Drive, antes se
          guardará una copia de seguridad de los datos locales en este
          navegador.
        </p>

        <dl className="modal-summary">
          <div>
            <dt>En este navegador</dt>
            <dd>
              {conflict.localAquariums}{' '}
              {conflict.localAquariums === 1 ? 'acuario' : 'acuarios'} ·{' '}
              {conflict.localReadings}{' '}
              {conflict.localReadings === 1 ? 'lectura' : 'lecturas'}
            </dd>
          </div>
          <div>
            <dt>En Google Drive</dt>
            <dd>
              {conflict.remoteAquariums}{' '}
              {conflict.remoteAquariums === 1 ? 'acuario' : 'acuarios'} ·{' '}
              {conflict.remoteReadings}{' '}
              {conflict.remoteReadings === 1 ? 'lectura' : 'lecturas'}
            </dd>
            {conflict.remoteModifiedAt && (
              <dd className="muted">
                Modificado el {formatDateTime(conflict.remoteModifiedAt)}
              </dd>
            )}
          </div>
        </dl>

        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onResolve('local')}
          >
            Subir mis datos locales
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onResolve('remote')}
            autoFocus
          >
            Descargar los de Drive
          </button>
        </div>
      </div>
    </div>
  );
}
