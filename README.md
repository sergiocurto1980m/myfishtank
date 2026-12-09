# MyFishTank

SPA para registrar y visualizar los parámetros de tus acuarios: **Kh**, **Ca**, **Mg**, **PO4** y **NO3**. Funciona sin backend: todos los datos se guardan como JSON en el `localStorage` del navegador.

## Funcionalidades

- Alta de acuarios con el nombre que elija el usuario.
- Renombrado y eliminación de acuarios (con borrado en cascada de sus lecturas).
- Registro de lecturas con fecha y hora (por defecto, el momento actual).
- Parámetros con validación de precisión:
  - Kh: máximo 1 decimal (`8,5`).
  - Ca y Mg: números enteros.
  - PO4 y NO3: máximo 2 decimales (`0,03`).
  - Se acepta coma o punto como separador decimal.
- Portada con las gráficas de las **últimas 5 lecturas del último acuario leído**.
- Historial de lecturas por acuario, con edición y borrado.
- Exportación e importación de todos los datos en JSON.
- Diseño responsive con estados vacíos y avisos de error.

## Puesta en marcha

Requisitos: Node.js 20 o superior.

```bash
npm install
npm run dev
```

La app se abre en `http://localhost:5173`.

### Build de producción

```bash
npm run build
npm run preview
```

El resultado queda en `dist/` y puede publicarse en cualquier hosting estático. Se usa `HashRouter`, por lo que no hace falta configurar redirecciones del servidor.

### Tests

```bash
npm test        # una pasada
npm run test:watch
```

## Datos y persistencia

Clave de `localStorage`: `myfishtank:data:v1`.

```json
{
  "version": 1,
  "aquariums": [
    {
      "id": "uuid",
      "name": "Marino 200 L",
      "createdAt": "2026-12-08T18:30:00.000Z"
    }
  ],
  "readings": [
    {
      "id": "uuid",
      "aquariumId": "uuid",
      "measuredAt": "2026-12-08T18:30:00.000Z",
      "kh": 8.5,
      "ca": 420,
      "mg": 1350,
      "po4": 0.03,
      "no3": 5,
      "createdAt": "2026-12-08T18:31:00.000Z"
    }
  ]
}
```

- `measuredAt` es la fecha y hora de la medición; `createdAt` es el momento en que se guardó.
- El “último acuario” de la portada se decide por la lectura guardada más recientemente (`createdAt`).
- Las cinco lecturas de las gráficas se ordenan por fecha de medición (`measuredAt`).
- Si el JSON guardado está corrupto o no es válido, se conserva una copia en una clave `myfishtank:data:corrupt:*` y la app arranca vacía avisando al usuario.

## Estructura

```
src/
  components/      Layout, formularios, gráficas y edición de nombre
  lib/             Formato, validación, almacenamiento e IDs
  pages/           Inicio, acuarios, detalle y formulario de lectura
  store/           Contexto global, reducer y selectores
  types.ts         Modelo de datos
  styles.css       Estilos globales y responsive
```

Stack: React 19, TypeScript, Vite, React Router y Recharts. Tests con Vitest.
