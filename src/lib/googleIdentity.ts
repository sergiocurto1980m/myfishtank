export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';

const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const GIS_SCRIPT_SELECTOR = 'script[data-gis-client="true"]';

let loaderPromise: Promise<void> | null = null;

export interface DriveSession {
  accessToken: string;
  expiresAt: number;
}

export type DriveAuthPrompt = '' | 'none' | 'consent' | 'select_account';

export interface DriveAuthOptions {
  prompt?: DriveAuthPrompt;
}

export class GoogleAuthError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'GoogleAuthError';
    this.code = code;
  }
}

const SILENT_AUTH_FAILURE_CODES = new Set([
  'interaction_required',
  'login_required',
  'access_denied',
  'popup_closed',
  'popup_failed_to_open',
  'unknown',
]);

export function isSilentAuthFailure(error: unknown): boolean {
  return (
    error instanceof GoogleAuthError &&
    SILENT_AUTH_FAILURE_CODES.has(error.code)
  );
}

export function isGoogleIdentityAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.google?.accounts?.oauth2)
  );
}

export function loadGoogleIdentityServices(): Promise<void> {
  if (isGoogleIdentityAvailable()) {
    return Promise.resolve();
  }

  if (typeof document === 'undefined') {
    return Promise.reject(
      new Error('Google Identity Services solo está disponible en el navegador.'),
    );
  }

  if (loaderPromise) {
    return loaderPromise;
  }

  loaderPromise = new Promise<void>((resolve, reject) => {
    const handleLoad = () => {
      if (isGoogleIdentityAvailable()) {
        resolve();
        return;
      }

      loaderPromise = null;
      reject(
        new Error('Google Identity Services no se ha inicializado correctamente.'),
      );
    };

    const handleError = () => {
      loaderPromise = null;
      reject(
        new Error(
          'No se pudo cargar Google Identity Services. Revisa tu conexión a internet.',
        ),
      );
    };

    const existing = document.querySelector<HTMLScriptElement>(
      GIS_SCRIPT_SELECTOR,
    );

    if (existing) {
      existing.addEventListener('load', handleLoad, { once: true });
      existing.addEventListener('error', handleError, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = GIS_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.dataset.gisClient = 'true';
    script.addEventListener('load', handleLoad, { once: true });
    script.addEventListener('error', handleError, { once: true });
    document.head.appendChild(script);
  });

  return loaderPromise;
}

function describeOAuthError(code: string, detail?: string): string {
  switch (code) {
    case 'access_denied':
      return 'Has cancelado el acceso a Google Drive.';
    case 'popup_closed':
      return 'Se cerró la ventana de Google antes de completar la conexión.';
    case 'popup_failed_to_open':
      return 'El navegador ha bloqueado la ventana de Google. Permite las ventanas emergentes e inténtalo de nuevo.';
    case 'interaction_required':
      return 'Google necesita que vuelvas a autorizar el acceso a Drive.';
    case 'login_required':
      return 'Tu sesión de Google ha caducado. Vuelve a iniciar sesión para conectar con Drive.';
    default:
      return (
        detail ||
        `No se pudo conectar con Google Drive (${code || 'error desconocido'}).`
      );
  }
}

export async function requestDriveAccessToken(
  clientId: string,
  options: DriveAuthOptions = {},
): Promise<DriveSession> {
  await loadGoogleIdentityServices();

  const oauth2 = window.google?.accounts?.oauth2;

  if (!oauth2) {
    throw new Error('Google Identity Services no está disponible.');
  }

  return new Promise<DriveSession>((resolve, reject) => {
    let settled = false;

    const config: GoogleTokenClientConfig = {
      client_id: clientId,
      scope: DRIVE_SCOPE,
      callback: (response) => {
        if (settled) {
          return;
        }

        settled = true;

        if (response.error) {
          reject(
            new GoogleAuthError(
              response.error,
              describeOAuthError(response.error, response.error_description),
            ),
          );
          return;
        }

        if (!response.access_token) {
          reject(
            new GoogleAuthError(
              'unknown',
              'Google no devolvió un token de acceso.',
            ),
          );
          return;
        }

        const expiresIn = Number(response.expires_in);
        const lifetimeSeconds =
          Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn : 3600;

        resolve({
          accessToken: response.access_token,
          expiresAt: Date.now() + lifetimeSeconds * 1000,
        });
      },
      error_callback: (error) => {
        if (settled) {
          return;
        }

        settled = true;
        reject(
          new GoogleAuthError(
            error.type,
            describeOAuthError(error.type, error.message),
          ),
        );
      },
    };

    if (options.prompt !== undefined) {
      config.prompt = options.prompt;
    }

    const client = oauth2.initTokenClient(config);

    try {
      client.requestAccessToken();
    } catch (failure) {
      settled = true;
      reject(
        failure instanceof Error
          ? failure
          : new GoogleAuthError(
              'unknown',
              'No se pudo abrir la ventana de conexión con Google.',
            ),
      );
    }
  });
}

export function revokeDriveAccessToken(accessToken: string): void {
  const oauth2 = window.google?.accounts?.oauth2;

  if (!oauth2) {
    return;
  }

  try {
    oauth2.revoke(accessToken, () => undefined);
  } catch {
    // Revocar el token es una limpieza best-effort.
  }
}
