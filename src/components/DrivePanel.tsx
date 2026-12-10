import { useEffect } from 'react';
import {
  useDriveSync,
  type DriveStatus,
} from '../store/DriveSync';
import { formatDateTime } from '../lib/format';
import { DRIVE_FILE_NAME } from '../lib/googleDrive';

const STATUS_LABELS: Record<DriveStatus, string> = {
  disconnected: 'Sin conectar',
  connecting: 'Conectando…',
  downloading: 'Descargando…',
  syncing: 'Guardando…',
  synced: 'Al día',
  'needs-auth': 'Reconexión necesaria',
  error: 'Error',
};

const STATUS_TONES: Record<DriveStatus, string> = {
  disconnected: 'muted',
  connecting: 'info',
  downloading: 'info',
  syncing: 'info',
  synced: 'success',
  'needs-auth': 'warning',
  error: 'danger',
};

export function DrivePanel() {
  const {
    configured,
    status,
    error,
    notice,
    isConnected,
    wasConnected,
    dirty,
    lastSyncedAt,
    connect,
    disconnect,
    syncNow,
    pullFromDrive,
    clearNotice,
  } = useDriveSync();

  const busy =
    status === 'connecting' ||
    status === 'downloading' ||
    status === 'syncing';

  useEffect(() => {
    if (!notice) {
      return;
    }

    const timer = window.setTimeout(clearNotice, 7000);

    return () => window.clearTimeout(timer);
  }, [notice, clearNotice]);

  return (
    <section
      className="card panel drive-panel"
      aria-labelledby="drive-heading"
    >
      <div className="drive-panel-head">
        <div>
          <p className="eyebrow">Google Drive</p>
          <h2 id="drive-heading">Copia en la nube</h2>
          <p className="muted">
            Guarda tus acuarios y lecturas en tu Google Drive. Al conectar se
            descargan los datos existentes y, desde ese momento, cada cambio se
            sube automáticamente. La app intentará reconectarse sola al abrirse;
            este navegador sigue actuando como caché.
          </p>
        </div>
        <span
          className={`drive-status drive-status-${STATUS_TONES[status]}`}
          role="status"
        >
          <span className="drive-dot" aria-hidden="true" />
          {STATUS_LABELS[status]}
        </span>
      </div>

      {!configured && (
        <div className="banner banner-warning" role="alert">
          Falta configurar <code>VITE_GOOGLE_CLIENT_ID</code>. Añade tu Client
          ID de Google Cloud en un archivo <code>.env.local</code> y vuelve a
          compilar la aplicación.
        </div>
      )}

      {status === 'needs-auth' && !error && (
        <div className="banner banner-warning" role="status">
          No se ha podido reconectar automáticamente con Google Drive. Pulsa
          «Reconectar» para renovar el acceso.
        </div>
      )}

      {error && (
        <div className="banner banner-error" role="alert">
          {error}
        </div>
      )}

      {notice && (
        <div className="banner banner-success" role="status">
          {notice}
        </div>
      )}

      <dl className="drive-meta">
        <div>
          <dt>Archivo en Drive</dt>
          <dd className="drive-file-name">{DRIVE_FILE_NAME}</dd>
        </div>
        <div>
          <dt>Última sincronización</dt>
          <dd>{lastSyncedAt ? formatDateTime(lastSyncedAt) : '—'}</dd>
        </div>
        <div>
          <dt>Cambios pendientes</dt>
          <dd>{dirty ? 'Sí, se guardarán en Drive' : 'No'}</dd>
        </div>
        <div>
          <dt>Sesión</dt>
          <dd>
            {isConnected
              ? 'Conectada'
              : wasConnected
                ? 'Necesita reconexión'
                : 'Sin conectar'}
          </dd>
        </div>
      </dl>

      <div className="data-actions drive-actions">
        {isConnected ? (
          <>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void syncNow()}
              disabled={busy}
            >
              {busy ? STATUS_LABELS[status] : 'Guardar ahora'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void pullFromDrive()}
              disabled={busy}
            >
              Traer de Drive
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={disconnect}
              disabled={busy}
            >
              Desconectar
            </button>
          </>
        ) : (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void connect()}
            disabled={busy || !configured}
          >
            {busy
              ? STATUS_LABELS[status]
              : wasConnected
                ? 'Reconectar con Google Drive'
                : 'Conectar con Google Drive'}
          </button>
        )}
      </div>
    </section>
  );
}
