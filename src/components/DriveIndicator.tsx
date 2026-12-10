import { Link } from 'react-router-dom';
import { useDriveSync, type DriveStatus } from '../store/DriveSync';

const LABELS: Record<DriveStatus, string> = {
  disconnected: 'Conectar Drive',
  connecting: 'Conectando…',
  downloading: 'Descargando…',
  syncing: 'Guardando…',
  synced: 'Drive al día',
  'needs-auth': 'Reconectar Drive',
  error: 'Error de Drive',
};

const TONES: Record<DriveStatus, string> = {
  disconnected: 'muted',
  connecting: 'info',
  downloading: 'info',
  syncing: 'info',
  synced: 'success',
  'needs-auth': 'warning',
  error: 'danger',
};

export function DriveIndicator() {
  const { configured, status } = useDriveSync();

  if (!configured) {
    return null;
  }

  return (
    <Link
      to="/acuarios"
      className={`drive-indicator drive-indicator-${TONES[status]}`}
      title={LABELS[status]}
      aria-label={`Google Drive: ${LABELS[status]}. Ir a Acuarios`}
    >
      <span className="drive-dot" aria-hidden="true" />
      <span className="drive-indicator-label">{LABELS[status]}</span>
    </Link>
  );
}
