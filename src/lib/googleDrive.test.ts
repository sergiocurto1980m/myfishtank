import { describe, expect, it, vi } from 'vitest';
import {
  DRIVE_FILE_NAME,
  DriveApiError,
  createDataFile,
  downloadDataFile,
  findDataFile,
  updateDataFile,
} from './googleDrive';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('googleDrive', () => {
  it('busca el archivo de la app por appProperties', async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toContain('spaces=drive');
      expect(url).toContain('appProperties');
      expect(url).toContain('trashed');
      const headers = init?.headers as Record<string, string> | undefined;
      expect(headers?.Authorization).toBe('Bearer token');
      return jsonResponse({
        files: [{ id: 'file-1', name: DRIVE_FILE_NAME }],
      });
    });

    const file = await findDataFile('token', fetchMock);

    expect(file).toEqual({ id: 'file-1', name: DRIVE_FILE_NAME });
  });

  it('devuelve null si no hay archivo', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ files: [] }));

    expect(await findDataFile('token', fetchMock)).toBeNull();
  });

  it('descarga el contenido del archivo', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      expect(url).toBe(
        'https://www.googleapis.com/drive/v3/files/file-1?alt=media',
      );
      return new Response('{"version":1}', { status: 200 });
    });

    const text = await downloadDataFile('file-1', 'token', fetchMock);

    expect(text).toBe('{"version":1}');
  });

  it('crea el archivo con metadatos y contenido multipart', async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toContain('uploadType=multipart');
      expect(init?.method).toBe('POST');
      const headers = init?.headers as Record<string, string> | undefined;
      expect(headers?.['Content-Type']).toMatch(
        /^multipart\/related; boundary=/,
      );

      const body = String(init?.body);
      expect(body).toContain(DRIVE_FILE_NAME);
      expect(body).toContain('appProperties');
      expect(body).toContain('"version":1');

      return jsonResponse({
        id: 'new-file',
        name: DRIVE_FILE_NAME,
        modifiedTime: '2026-12-10T10:00:00.000Z',
      });
    });

    const file = await createDataFile('{"version":1}', 'token', fetchMock);

    expect(file.id).toBe('new-file');
  });

  it('actualiza el contenido con una subida media', async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toContain('/file-1?');
      expect(url).toContain('uploadType=media');
      expect(init?.method).toBe('PATCH');
      expect(init?.body).toBe('{"version":1}');
      return jsonResponse({ id: 'file-1', name: DRIVE_FILE_NAME });
    });

    const file = await updateDataFile(
      'file-1',
      '{"version":1}',
      'token',
      fetchMock,
    );

    expect(file.id).toBe('file-1');
  });

  it('traduce los errores de autenticación, archivo inexistente y red', async () => {
    const unauthorized = vi.fn(async () =>
      jsonResponse({ error: { message: 'Invalid Credentials' } }, 401),
    );

    await expect(findDataFile('token', unauthorized)).rejects.toMatchObject({
      code: 'unauthorized',
    });

    const notFound = vi.fn(async () => jsonResponse({}, 404));

    await expect(
      downloadDataFile('missing', 'token', notFound),
    ).rejects.toMatchObject({ code: 'not-found' });

    const network = vi.fn(async () => {
      throw new Error('offline');
    });

    await expect(findDataFile('token', network)).rejects.toMatchObject({
      code: 'network',
    });
  });

  it('falla si Google Drive no devuelve el id del archivo', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ name: DRIVE_FILE_NAME }),
    );

    await expect(
      createDataFile('{}', 'token', fetchMock),
    ).rejects.toBeInstanceOf(DriveApiError);
  });
});
