import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { AppData } from '../types';
import { useAppData } from './AppStore';
import { canonicalizeAppData, isAppDataEmpty } from '../lib/appData';
import { parseAppDataText } from '../lib/storage';
import {
  DriveApiError,
  createDataFile,
  downloadDataFile,
  findDataFile,
  updateDataFile,
  type DriveFile,
} from '../lib/googleDrive';
import {
  backupLocalData,
  loadDriveMeta,
  saveDriveMeta,
  type DriveMeta,
} from '../lib/driveMeta';
import {
  isSilentAuthFailure,
  loadGoogleIdentityServices,
  requestDriveAccessToken,
  revokeDriveAccessToken,
  type DriveSession,
} from '../lib/googleIdentity';
import {
  clearDriveSession,
  loadDriveSession,
  saveDriveSession,
} from '../lib/driveSession';
import { DriveConflictDialog } from '../components/DriveConflictDialog';

const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '').trim();
const SYNC_DEBOUNCE_MS = 1500;
const TOKEN_EXPIRY_MARGIN_MS = 30_000;

export type DriveStatus =
  | 'disconnected'
  | 'connecting'
  | 'downloading'
  | 'syncing'
  | 'synced'
  | 'needs-auth'
  | 'error';

export type DriveConflictChoice = 'remote' | 'local';

export interface DriveConflictInfo {
  localAquariums: number;
  localReadings: number;
  remoteAquariums: number;
  remoteReadings: number;
  remoteModifiedAt: string | null;
}

export interface DriveSyncValue {
  configured: boolean;
  status: DriveStatus;
  error: string | null;
  notice: string | null;
  isConnected: boolean;
  wasConnected: boolean;
  dirty: boolean;
  lastSyncedAt: string | null;
  conflict: DriveConflictInfo | null;
  connect: () => Promise<void>;
  disconnect: () => void;
  syncNow: () => Promise<void>;
  pullFromDrive: () => Promise<void>;
  resolveConflict: (choice: DriveConflictChoice) => void;
  clearNotice: () => void;
}

const DriveSyncContext = createContext<DriveSyncValue | null>(null);

function conflictInfo(
  localData: AppData,
  remoteData: AppData,
  remoteModifiedAt: string | null,
): DriveConflictInfo {
  return {
    localAquariums: localData.aquariums.length,
    localReadings: localData.readings.length,
    remoteAquariums: remoteData.aquariums.length,
    remoteReadings: remoteData.readings.length,
    remoteModifiedAt,
  };
}

export function DriveSyncProvider({ children }: { children: ReactNode }) {
  const { data, replaceData } = useAppData();
  const [meta, setMeta] = useState<DriveMeta>(loadDriveMeta);
  const [session, setSession] = useState<DriveSession | null>(() =>
    meta.wasConnected ? loadDriveSession() : null,
  );
  const [status, setStatus] = useState<DriveStatus>(() =>
    session || (meta.wasConnected && CLIENT_ID)
      ? 'connecting'
      : meta.wasConnected
        ? 'needs-auth'
        : 'disconnected',
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [conflict, setConflict] = useState<DriveConflictInfo | null>(null);

  const metaRef = useRef(meta);
  const sessionRef = useRef<DriveSession | null>(session);
  const statusRef = useRef(status);
  const dataRef = useRef(data);
  const lastObservedRef = useRef(canonicalizeAppData(data));
  const fileIdRef = useRef(meta.fileId);
  const syncTimerRef = useRef<number | null>(null);
  const uploadingRef = useRef(false);
  const pendingRef = useRef(false);
  const mountedRef = useRef(true);
  const autoConnectAttemptedRef = useRef(false);
  const conflictResolveRef = useRef<
    ((choice: DriveConflictChoice) => void) | null
  >(null);

  const commitMeta = useCallback((next: DriveMeta) => {
    metaRef.current = next;
    saveDriveMeta(next);

    if (mountedRef.current) {
      setMeta(next);
    }
  }, []);

  const commitSession = useCallback((next: DriveSession | null) => {
    sessionRef.current = next;

    if (next) {
      saveDriveSession(next);
    } else {
      clearDriveSession();
    }

    if (mountedRef.current) {
      setSession(next);
    }
  }, []);

  const commitStatus = useCallback((next: DriveStatus) => {
    statusRef.current = next;

    if (mountedRef.current) {
      setStatus(next);
    }
  }, []);

  const clearError = useCallback(() => {
    if (mountedRef.current) {
      setError(null);
    }
  }, []);

  const showNotice = useCallback((message: string) => {
    if (mountedRef.current) {
      setNotice(message);
      setError(null);
    }
  }, []);

  const handleDriveFailure = useCallback(
    (failure: unknown, fallback: string) => {
      if (failure instanceof DriveApiError) {
        if (failure.code === 'unauthorized') {
          commitSession(null);
          commitStatus('needs-auth');

          if (mountedRef.current) {
            setError(failure.message);
          }

          return;
        }

        if (failure.code === 'not-found') {
          fileIdRef.current = null;
          commitMeta({ ...metaRef.current, fileId: null });
          commitStatus('error');

          if (mountedRef.current) {
            setError(failure.message);
          }

          return;
        }

        commitStatus('error');

        if (mountedRef.current) {
          setError(failure.message);
        }

        return;
      }

      commitStatus('error');

      if (mountedRef.current) {
        setError(
          failure instanceof Error ? failure.message : fallback,
        );
      }
    },
    [commitMeta, commitSession, commitStatus],
  );

  const getValidToken = useCallback((): string | null => {
    const current = sessionRef.current;

    if (!current) {
      return null;
    }

    if (Date.now() >= current.expiresAt - TOKEN_EXPIRY_MARGIN_MS) {
      commitSession(null);
      commitStatus('needs-auth');

      if (mountedRef.current) {
        setError(
          'La sesión de Google Drive ha caducado. Vuelve a conectar con Google.',
        );
      }

      return null;
    }

    return current.accessToken;
  }, [commitSession, commitStatus]);

  const applyRemoteData = useCallback(
    (remoteData: AppData, file: DriveFile) => {
      if (!isAppDataEmpty(dataRef.current)) {
        backupLocalData(dataRef.current);
      }

      const canonical = canonicalizeAppData(remoteData);
      lastObservedRef.current = canonical;
      dataRef.current = remoteData;
      replaceData(remoteData);
      fileIdRef.current = file.id;

      commitMeta({
        fileId: file.id,
        lastSyncedAt: file.modifiedTime ?? new Date().toISOString(),
        wasConnected: true,
        dirty: false,
      });
      commitStatus('synced');
    },
    [commitMeta, commitStatus, replaceData],
  );

  const flushUpload = useCallback(
    async (force = false): Promise<boolean> => {
      if (uploadingRef.current) {
        pendingRef.current = true;
        return false;
      }

      if (!metaRef.current.wasConnected) {
        return false;
      }

      const accessToken = getValidToken();

      if (!accessToken) {
        return false;
      }

      uploadingRef.current = true;
      commitStatus('syncing');
      clearError();

      let completed = false;

      try {
        for (;;) {
          if (
            !force &&
            !pendingRef.current &&
            !metaRef.current.dirty
          ) {
            break;
          }

          force = false;
          pendingRef.current = false;

          const currentData = dataRef.current;
          const serialized = JSON.stringify(currentData);
          const currentCanonical = canonicalizeAppData(currentData);
          let file: DriveFile;

          if (fileIdRef.current) {
            try {
              file = await updateDataFile(
                fileIdRef.current,
                serialized,
                accessToken,
              );
            } catch (failure) {
              if (
                failure instanceof DriveApiError &&
                failure.code === 'not-found'
              ) {
                fileIdRef.current = null;
                file = await createDataFile(serialized, accessToken);
              } else {
                throw failure;
              }
            }
          } else {
            file = await createDataFile(serialized, accessToken);
          }

          fileIdRef.current = file.id;
          commitMeta({
            fileId: file.id,
            lastSyncedAt: file.modifiedTime ?? new Date().toISOString(),
            wasConnected: true,
            dirty: false,
          });
          commitStatus('synced');

          if (canonicalizeAppData(dataRef.current) !== currentCanonical) {
            pendingRef.current = true;
          }
        }

        completed = true;
      } catch (failure) {
        handleDriveFailure(
          failure,
          'No se pudieron guardar los cambios en Google Drive.',
        );
      } finally {
        uploadingRef.current = false;
      }

      return completed;
    },
    [
      clearError,
      commitMeta,
      commitStatus,
      getValidToken,
      handleDriveFailure,
    ],
  );

  const scheduleUpload = useCallback(() => {
    if (!metaRef.current.wasConnected || !sessionRef.current) {
      return;
    }

    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
    }

    syncTimerRef.current = window.setTimeout(() => {
      syncTimerRef.current = null;
      void flushUpload(false);
    }, SYNC_DEBOUNCE_MS);
  }, [flushUpload]);

  const askConflict = useCallback(
    (info: DriveConflictInfo): Promise<DriveConflictChoice> => {
      if (mountedRef.current) {
        setConflict(info);
      }

      return new Promise<DriveConflictChoice>((resolve) => {
        conflictResolveRef.current = resolve;
      });
    },
    [],
  );

  const resolveConflict = useCallback((choice: DriveConflictChoice) => {
    const resolve = conflictResolveRef.current;
    conflictResolveRef.current = null;

    if (mountedRef.current) {
      setConflict(null);
    }

    resolve?.(choice);
  }, []);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }

      conflictResolveRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!CLIENT_ID) {
      return;
    }

    // Precarga el script de Google para que el popup se abra dentro del gesto
    // del usuario en el primer clic.
    void loadGoogleIdentityServices().catch(() => undefined);
  }, []);

  useEffect(() => {
    dataRef.current = data;
    const canonical = canonicalizeAppData(data);

    if (canonical === lastObservedRef.current) {
      return;
    }

    lastObservedRef.current = canonical;

    if (!metaRef.current.wasConnected) {
      return;
    }

    commitMeta({ ...metaRef.current, dirty: true });

    if (!sessionRef.current) {
      commitStatus('needs-auth');
      return;
    }

    if (uploadingRef.current) {
      pendingRef.current = true;
      return;
    }

    scheduleUpload();
  }, [data, commitMeta, commitStatus, scheduleUpload]);

  const runPostAuth = useCallback(
    async (nextSession: DriveSession) => {
      commitSession(nextSession);
      commitStatus('downloading');

      const file = await findDataFile(nextSession.accessToken);

      if (!file) {
        commitStatus('syncing');
        const created = await createDataFile(
          JSON.stringify(dataRef.current),
          nextSession.accessToken,
        );

        fileIdRef.current = created.id;
        commitMeta({
          fileId: created.id,
          lastSyncedAt: created.modifiedTime ?? new Date().toISOString(),
          wasConnected: true,
          dirty: false,
        });
        commitStatus('synced');
        showNotice('Datos guardados en Google Drive.');
        return;
      }

      const remoteText = await downloadDataFile(
        file.id,
        nextSession.accessToken,
      );
      const parsed = parseAppDataText(remoteText);

      if (!parsed.ok) {
        fileIdRef.current = file.id;
        commitMeta({ ...metaRef.current, fileId: file.id, wasConnected: true });

        throw new Error(
          `El archivo de Google Drive no es válido (${parsed.error}). No se han modificado los datos de este navegador; puedes sobrescribirlo con «Guardar ahora».`,
        );
      }

      const remoteData = parsed.data;
      const localData = dataRef.current;

      if (
        canonicalizeAppData(localData) === canonicalizeAppData(remoteData)
      ) {
        fileIdRef.current = file.id;
        commitMeta({
          fileId: file.id,
          lastSyncedAt: file.modifiedTime ?? new Date().toISOString(),
          wasConnected: true,
          dirty: false,
        });
        commitStatus('synced');
        showNotice('Datos sincronizados con Google Drive.');
        return;
      }

      if (isAppDataEmpty(localData)) {
        applyRemoteData(remoteData, file);
        showNotice('Datos descargados de Google Drive.');
        return;
      }

      const choice = await askConflict(
        conflictInfo(localData, remoteData, file.modifiedTime ?? null),
      );

      if (choice === 'remote') {
        applyRemoteData(remoteData, file);
        showNotice('Datos descargados de Google Drive.');
        return;
      }

      commitStatus('syncing');
      const updated = await updateDataFile(
        file.id,
        JSON.stringify(localData),
        nextSession.accessToken,
      );

      fileIdRef.current = updated.id;
      commitMeta({
        fileId: updated.id,
        lastSyncedAt: updated.modifiedTime ?? new Date().toISOString(),
        wasConnected: true,
        dirty: false,
      });
      commitStatus('synced');
      showNotice('Tus datos locales se han subido a Google Drive.');
    },
    [
      applyRemoteData,
      askConflict,
      commitMeta,
      commitSession,
      commitStatus,
      showNotice,
    ],
  );

  const connect = useCallback(async () => {
    if (!CLIENT_ID) {
      if (mountedRef.current) {
        setError(
          'Falta configurar VITE_GOOGLE_CLIENT_ID para conectar con Google Drive.',
        );
      }

      return;
    }

    if (
      statusRef.current === 'connecting' ||
      statusRef.current === 'downloading'
    ) {
      return;
    }

    clearError();

    if (mountedRef.current) {
      setNotice(null);
    }

    commitStatus('connecting');

    try {
      const nextSession = await requestDriveAccessToken(CLIENT_ID, {
        prompt: metaRef.current.wasConnected ? '' : 'select_account',
      });
      await runPostAuth(nextSession);
    } catch (failure) {
      handleDriveFailure(failure, 'No se pudo conectar con Google Drive.');
    }
  }, [clearError, commitStatus, handleDriveFailure, runPostAuth]);

  const autoConnect = useCallback(async () => {
    if (!CLIENT_ID || !metaRef.current.wasConnected) {
      return;
    }

    commitStatus('connecting');

    try {
      const nextSession = await requestDriveAccessToken(CLIENT_ID, {
        prompt: 'none',
      });
      await runPostAuth(nextSession);
    } catch (failure) {
      if (isSilentAuthFailure(failure)) {
        commitStatus('needs-auth');

        if (mountedRef.current) {
          setError(null);
        }

        return;
      }

      handleDriveFailure(
        failure,
        'No se pudo reconectar automáticamente con Google Drive.',
      );
    }
  }, [commitStatus, handleDriveFailure, runPostAuth]);

  useEffect(() => {
    if (autoConnectAttemptedRef.current) {
      return;
    }

    autoConnectAttemptedRef.current = true;

    if (!metaRef.current.wasConnected) {
      clearDriveSession();
      return;
    }

    const storedSession = sessionRef.current;

    if (
      storedSession &&
      storedSession.expiresAt - TOKEN_EXPIRY_MARGIN_MS > Date.now()
    ) {
      void runPostAuth(storedSession).catch((failure) => {
        handleDriveFailure(failure, 'No se pudo sincronizar con Google Drive.');
      });
      return;
    }

    if (!CLIENT_ID) {
      commitStatus('needs-auth');
      return;
    }

    void autoConnect();
  }, [
    autoConnect,
    commitStatus,
    handleDriveFailure,
    runPostAuth,
  ]);

  const disconnect = useCallback(() => {
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }

    const currentSession = sessionRef.current;

    if (currentSession) {
      revokeDriveAccessToken(currentSession.accessToken);
    }

    commitSession(null);
    fileIdRef.current = null;
    commitMeta({
      ...metaRef.current,
      fileId: null,
      wasConnected: false,
      dirty: false,
    });
    commitStatus('disconnected');
    conflictResolveRef.current = null;

    if (mountedRef.current) {
      setConflict(null);
    }

    showNotice(
      'Google Drive desconectado. Los datos siguen guardados en este navegador.',
    );
  }, [commitMeta, commitSession, commitStatus, showNotice]);

  const syncNow = useCallback(async () => {
    clearError();

    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }

    if (!metaRef.current.wasConnected) {
      if (mountedRef.current) {
        setError('Conecta Google Drive antes de guardar en la nube.');
      }

      return;
    }

    const accessToken = getValidToken();

    if (!accessToken) {
      return;
    }

    await flushUpload(true);
  }, [clearError, flushUpload, getValidToken]);

  const pullFromDrive = useCallback(async () => {
    const accessToken = getValidToken();

    if (!accessToken) {
      return;
    }

    clearError();

    if (mountedRef.current) {
      setNotice(null);
    }

    commitStatus('downloading');

    try {
      const file = await findDataFile(accessToken);

      if (!file) {
        commitStatus(metaRef.current.dirty ? 'error' : 'synced');
        showNotice(
          'Todavía no hay ningún archivo en Google Drive. Pulsa «Guardar ahora» para crearlo.',
        );
        return;
      }

      fileIdRef.current = file.id;
      const remoteText = await downloadDataFile(file.id, accessToken);
      const parsed = parseAppDataText(remoteText);

      if (!parsed.ok) {
        throw new Error(
          `El archivo de Google Drive no es válido (${parsed.error}). No se han modificado los datos de este navegador.`,
        );
      }

      const localData = dataRef.current;

      if (
        canonicalizeAppData(localData) === canonicalizeAppData(parsed.data)
      ) {
        fileIdRef.current = file.id;
        commitMeta({
          fileId: file.id,
          lastSyncedAt: file.modifiedTime ?? new Date().toISOString(),
          wasConnected: true,
          dirty: false,
        });
        commitStatus('synced');
        showNotice('Los datos ya estaban al día.');
        return;
      }

      const choice = await askConflict(
        conflictInfo(localData, parsed.data, file.modifiedTime ?? null),
      );

      if (choice === 'remote') {
        applyRemoteData(parsed.data, file);
        showNotice('Datos descargados de Google Drive.');
        return;
      }

      const uploaded = await flushUpload(true);

      if (uploaded) {
        showNotice('Se han subido los datos locales a Google Drive.');
      }
    } catch (failure) {
      handleDriveFailure(
        failure,
        'No se pudieron descargar los datos de Google Drive.',
      );
    }
  }, [
    applyRemoteData,
    askConflict,
    clearError,
    commitMeta,
    commitStatus,
    flushUpload,
    getValidToken,
    handleDriveFailure,
    showNotice,
  ]);

  const clearNotice = useCallback(() => {
    if (mountedRef.current) {
      setNotice(null);
    }
  }, []);

  const value = useMemo<DriveSyncValue>(
    () => ({
      configured: Boolean(CLIENT_ID),
      status,
      error,
      notice,
      isConnected: session !== null,
      wasConnected: meta.wasConnected,
      dirty: meta.dirty,
      lastSyncedAt: meta.lastSyncedAt,
      conflict,
      connect,
      disconnect,
      syncNow,
      pullFromDrive,
      resolveConflict,
      clearNotice,
    }),
    [
      status,
      error,
      notice,
      session,
      meta.wasConnected,
      meta.dirty,
      meta.lastSyncedAt,
      conflict,
      connect,
      disconnect,
      syncNow,
      pullFromDrive,
      resolveConflict,
      clearNotice,
    ],
  );

  return (
    <DriveSyncContext.Provider value={value}>
      {children}
      <DriveConflictDialog conflict={conflict} onResolve={resolveConflict} />
    </DriveSyncContext.Provider>
  );
}

export function useDriveSync(): DriveSyncValue {
  const context = useContext(DriveSyncContext);

  if (!context) {
    throw new Error(
      'useDriveSync debe utilizarse dentro de DriveSyncProvider.',
    );
  }

  return context;
}
