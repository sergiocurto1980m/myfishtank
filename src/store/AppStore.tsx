import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
  type ReactNode,
} from 'react';
import type { AppData, Aquarium, Reading } from '../types';
import { createId } from '../lib/id';
import { loadData, saveData } from '../lib/storage';
import type { ParsedReadingValues } from '../lib/validation';

interface StoreState {
  data: AppData;
  storageWarning: string | null;
}

type StoreAction =
  | { type: 'addAquarium'; aquarium: Aquarium }
  | { type: 'renameAquarium'; id: string; name: string }
  | { type: 'deleteAquarium'; id: string }
  | { type: 'addReading'; reading: Reading }
  | { type: 'updateReading'; id: string; values: ParsedReadingValues }
  | { type: 'deleteReading'; id: string }
  | { type: 'replaceData'; data: AppData };

function reducer(state: StoreState, action: StoreAction): StoreState {
  switch (action.type) {
    case 'addAquarium':
      return {
        ...state,
        data: {
          ...state.data,
          aquariums: [...state.data.aquariums, action.aquarium],
        },
      };

    case 'renameAquarium':
      return {
        ...state,
        data: {
          ...state.data,
          aquariums: state.data.aquariums.map((aquarium) =>
            aquarium.id === action.id
              ? { ...aquarium, name: action.name }
              : aquarium,
          ),
        },
      };

    case 'deleteAquarium':
      return {
        ...state,
        data: {
          ...state.data,
          aquariums: state.data.aquariums.filter(
            (aquarium) => aquarium.id !== action.id,
          ),
          readings: state.data.readings.filter(
            (reading) => reading.aquariumId !== action.id,
          ),
        },
      };

    case 'addReading':
      return {
        ...state,
        data: {
          ...state.data,
          readings: [...state.data.readings, action.reading],
        },
      };

    case 'updateReading':
      return {
        ...state,
        data: {
          ...state.data,
          readings: state.data.readings.map((reading) =>
            reading.id === action.id
              ? { ...reading, ...action.values }
              : reading,
          ),
        },
      };

    case 'deleteReading':
      return {
        ...state,
        data: {
          ...state.data,
          readings: state.data.readings.filter(
            (reading) => reading.id !== action.id,
          ),
        },
      };

    case 'replaceData':
      return {
        ...state,
        data: action.data,
      };

    default:
      return state;
  }
}

interface StoreValue {
  data: AppData;
  storageWarning: string | null;
  saveError: string | null;
  addAquarium: (name: string) => Aquarium;
  renameAquarium: (id: string, name: string) => void;
  deleteAquarium: (id: string) => void;
  addReading: (aquariumId: string, values: ParsedReadingValues) => Reading;
  updateReading: (id: string, values: ParsedReadingValues) => void;
  deleteReading: (id: string) => void;
  replaceData: (data: AppData) => void;
}

const StoreContext = createContext<StoreValue | null>(null);

function initializeState(): StoreState {
  const result = loadData();

  return {
    data: result.data,
    storageWarning: result.warning ?? null,
  };
}

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, initializeState);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    const result = saveData(state.data);
    setSaveError(result.ok ? null : result.error);
  }, [state.data]);

  const value = useMemo<StoreValue>(
    () => ({
      data: state.data,
      storageWarning: state.storageWarning,
      saveError,
      addAquarium(name: string) {
        const aquarium: Aquarium = {
          id: createId(),
          name: name.trim(),
          createdAt: new Date().toISOString(),
        };
        dispatch({ type: 'addAquarium', aquarium });
        return aquarium;
      },
      renameAquarium(id: string, name: string) {
        dispatch({ type: 'renameAquarium', id, name: name.trim() });
      },
      deleteAquarium(id: string) {
        dispatch({ type: 'deleteAquarium', id });
      },
      addReading(aquariumId: string, values: ParsedReadingValues) {
        const reading: Reading = {
          id: createId(),
          aquariumId,
          ...values,
          createdAt: new Date().toISOString(),
        };
        dispatch({ type: 'addReading', reading });
        return reading;
      },
      updateReading(id: string, values: ParsedReadingValues) {
        dispatch({ type: 'updateReading', id, values });
      },
      deleteReading(id: string) {
        dispatch({ type: 'deleteReading', id });
      },
      replaceData(data: AppData) {
        dispatch({ type: 'replaceData', data });
      },
    }),
    [state.data, state.storageWarning, saveError],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useAppData(): StoreValue {
  const context = useContext(StoreContext);

  if (!context) {
    throw new Error('useAppData debe utilizarse dentro de AppStoreProvider.');
  }

  return context;
}
