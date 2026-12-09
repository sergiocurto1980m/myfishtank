import { useState } from 'react';
import type { Aquarium } from '../types';
import { validateAquariumName } from '../lib/validation';
import { useAppData } from '../store/AppStore';

interface AquariumNameEditorProps {
  aquarium: Aquarium;
  level?: 'h1' | 'h2';
}

export function AquariumNameEditor({
  aquarium,
  level = 'h2',
}: AquariumNameEditorProps) {
  const { renameAquarium } = useAppData();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(aquarium.name);
  const [error, setError] = useState<string | null>(null);
  const Heading = level;

  function startEditing() {
    setName(aquarium.name);
    setError(null);
    setEditing(true);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const result = validateAquariumName(name);

    if (!result.ok) {
      setError(result.error);
      return;
    }

    renameAquarium(aquarium.id, result.name);
    setEditing(false);
    setError(null);
  }

  if (editing) {
    return (
      <form className="inline-rename" onSubmit={handleSubmit} noValidate>
        <input
          className="input"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setError(null);
          }}
          aria-label="Nuevo nombre del acuario"
          aria-invalid={Boolean(error)}
          autoFocus
          maxLength={80}
        />
        <div className="inline-rename-actions">
          <button type="submit" className="btn btn-primary btn-sm">
            Guardar nombre
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setEditing(false);
              setError(null);
            }}
          >
            Cancelar
          </button>
        </div>
        {error && <p className="error-text">{error}</p>}
      </form>
    );
  }

  return (
    <div className="aquarium-name-row">
      <Heading className="aquarium-name">{aquarium.name}</Heading>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={startEditing}
      >
        Renombrar
      </button>
    </div>
  );
}
