export const DRIVE_FILE_NAME = 'myfishtank-datos.json';
export const DRIVE_MIME_TYPE = 'application/json';

const DRIVE_FILES_ENDPOINT = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_ENDPOINT =
  'https://www.googleapis.com/upload/drive/v3/files';
const DRIVE_APP_PROPERTY = 'myfishtank';

export const DRIVE_FILE_QUERY =
  "appProperties has { key='app' and value='" +
  DRIVE_APP_PROPERTY +
  "' } and trashed = false";

export type FetchLike = (
  url: string,
  init?: RequestInit,
) => Promise<Response>;

export interface DriveFile {
  id: string;
  name: string;
  modifiedTime?: string;
  size?: string;
}

export type DriveApiErrorCode =
  | 'unauthorized'
  | 'forbidden'
  | 'not-found'
  | 'network'
  | 'server';

export class DriveApiError extends Error {
  readonly code: DriveApiErrorCode;
  readonly status?: number;

  constructor(code: DriveApiErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'DriveApiError';
    this.code = code;
    this.status = status;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function request(
  url: string,
  init: RequestInit,
  fetchImpl: FetchLike,
): Promise<Response> {
  let response: Response;

  try {
    response = await fetchImpl(url, init);
  } catch {
    throw new DriveApiError(
      'network',
      'No se pudo conectar con Google Drive. Revisa tu conexión a internet e inténtalo de nuevo.',
    );
  }

  if (response.ok) {
    return response;
  }

  let detail = '';

  try {
    const body: unknown = await response.json();

    if (
      isRecord(body) &&
      isRecord(body.error) &&
      typeof body.error.message === 'string'
    ) {
      detail = body.error.message;
    }
  } catch {
    // La respuesta de error no contiene JSON; usamos el mensaje genérico.
  }

  switch (response.status) {
    case 401:
      throw new DriveApiError(
        'unauthorized',
        'La sesión de Google Drive ha caducado. Vuelve a conectar con Google.',
        401,
      );
    case 403:
      throw new DriveApiError(
        'forbidden',
        detail ||
          'Google Drive ha denegado el acceso. Vuelve a conectar con Google.',
        403,
      );
    case 404:
      throw new DriveApiError(
        'not-found',
        'El archivo de datos ya no existe en Google Drive.',
        404,
      );
    default:
      throw new DriveApiError(
        'server',
        detail ||
          `Google Drive respondió con un error (${response.status}).`,
        response.status,
      );
  }
}

async function readJson<T>(response: Response): Promise<T> {
  try {
    return (await response.json()) as T;
  } catch {
    throw new DriveApiError(
      'server',
      'Google Drive devolvió una respuesta inesperada.',
    );
  }
}

export async function findDataFile(
  accessToken: string,
  fetchImpl: FetchLike = fetch,
): Promise<DriveFile | null> {
  const params = new URLSearchParams({
    q: DRIVE_FILE_QUERY,
    spaces: 'drive',
    fields: 'files(id,name,modifiedTime,size)',
    orderBy: 'modifiedTime desc',
    pageSize: '10',
  });

  const response = await request(
    `${DRIVE_FILES_ENDPOINT}?${params.toString()}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    fetchImpl,
  );

  const body = await readJson<{ files?: unknown }>(response);

  if (!Array.isArray(body.files)) {
    return null;
  }

  const file = body.files.find(
    (item): item is DriveFile =>
      isRecord(item) &&
      typeof item.id === 'string' &&
      item.id.trim() !== '' &&
      typeof item.name === 'string',
  );

  return file ?? null;
}

export async function downloadDataFile(
  fileId: string,
  accessToken: string,
  fetchImpl: FetchLike = fetch,
): Promise<string> {
  const response = await request(
    `${DRIVE_FILES_ENDPOINT}/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    fetchImpl,
  );

  return response.text();
}

export async function createDataFile(
  payload: string,
  accessToken: string,
  fetchImpl: FetchLike = fetch,
): Promise<DriveFile> {
  const boundary = `myfishtank-${Date.now().toString(16)}-${Math.random()
    .toString(16)
    .slice(2)}`;

  const metadata = {
    name: DRIVE_FILE_NAME,
    mimeType: DRIVE_MIME_TYPE,
    appProperties: {
      app: DRIVE_APP_PROPERTY,
      schema: '1',
    },
  };

  const body = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    `Content-Type: ${DRIVE_MIME_TYPE}`,
    '',
    payload,
    `--${boundary}--`,
    '',
  ].join('\r\n');

  const params = new URLSearchParams({
    uploadType: 'multipart',
    fields: 'id,name,modifiedTime',
  });

  const response = await request(
    `${DRIVE_UPLOAD_ENDPOINT}?${params.toString()}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    },
    fetchImpl,
  );

  const file = await readJson<DriveFile>(response);

  if (typeof file.id !== 'string' || file.id.trim() === '') {
    throw new DriveApiError(
      'server',
      'Google Drive no devolvió el identificador del archivo creado.',
    );
  }

  return file;
}

export async function updateDataFile(
  fileId: string,
  payload: string,
  accessToken: string,
  fetchImpl: FetchLike = fetch,
): Promise<DriveFile> {
  const params = new URLSearchParams({
    uploadType: 'media',
    fields: 'id,name,modifiedTime',
  });

  const response = await request(
    `${DRIVE_UPLOAD_ENDPOINT}/${encodeURIComponent(
      fileId,
    )}?${params.toString()}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': DRIVE_MIME_TYPE,
      },
      body: payload,
    },
    fetchImpl,
  );

  const file = await readJson<DriveFile>(response);

  if (typeof file.id !== 'string' || file.id.trim() === '') {
    throw new DriveApiError(
      'server',
      'Google Drive no devolvió el identificador del archivo actualizado.',
    );
  }

  return file;
}
