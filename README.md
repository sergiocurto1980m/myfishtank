# MyFishTank

SPA para registrar y visualizar los parámetros de tus acuarios: **Kh**, **Ca**, **Mg**, **PO4** y **NO3**. Funciona sin backend: los datos se guardan como JSON en el `localStorage` del navegador y, de forma opcional, se sincronizan con **Google Drive**.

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
- **Sincronización opcional con Google Drive**:
  - Al conectar se descargan los datos existentes en Drive.
  - Cada cambio se sube automáticamente (con un pequeño debounce).
  - El `localStorage` sigue actuando como caché y modo sin conexión.
  - Diálogo para resolver conflictos entre los datos locales y los de Drive.
- Diseño responsive con estados vacíos y avisos de error.

## Puesta en marcha

Requisitos: Node.js 20 o superior.

```bash
npm install
npm run dev
```

La app se abre en `http://localhost:5173`.

Para usar Google Drive, crea un archivo `.env.local` a partir de `.env.example` y rellena tu Client ID:

```bash
# macOS / Linux
cp .env.example .env.local

# Windows PowerShell
Copy-Item .env.example .env.local
```

```dotenv
VITE_GOOGLE_CLIENT_ID=tu-client-id.apps.googleusercontent.com
```

Sin esa variable la app funciona igual, pero el panel de Google Drive aparece deshabilitado.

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

## Configurar Google Drive

1. Entra en [Google Cloud Console](https://console.cloud.google.com/) y crea (o elige) un proyecto.
2. Habilita la **Google Drive API** en *APIs y servicios → Biblioteca*.
3. Configura la pantalla de consentimiento OAuth:
   - Tipo *External* (o *Internal* si usas Google Workspace).
   - En modo *Testing*, añade tu cuenta de Google como usuario de prueba.
4. Crea una credencial *OAuth Client ID* de tipo **Web application**.
5. Añade los orígenes JavaScript autorizados:
   - `http://localhost:5173`
   - El origen de producción, por ejemplo `https://sergiocurto1980m.github.io`
6. Copia el Client ID en `.env.local` y reinicia el servidor de desarrollo.

No se necesita Client Secret. El scope solicitado es `https://www.googleapis.com/auth/drive.file`, que solo permite a la app acceder a los archivos que ella misma crea. El archivo resultante se llama `myfishtank-datos.json` y es visible en tu Drive.

## Cómo funciona la sincronización

- **Conectar**: se pide permiso a Google, se busca el archivo por sus `appProperties` y:
  - si existe, se descarga y se valida antes de reemplazar los datos locales;
  - si no existe, se sube la información local como archivo nuevo.
- **Conflictos**: si el archivo de Drive y los datos locales son distintos, se muestra un diálogo para elegir entre descargar Drive o subir los locales. Antes de descargar se guarda una copia de los datos locales en `localStorage`.
- **Cada cambio**: se guarda primero en `localStorage` y, tras ~1,5 s, se sube el JSON completo a Drive. Si llegan más cambios mientras se sube, se encola la última versión.
- **Token**: se guarda en `sessionStorage` mientras dura (~1 hora). Al recargar la app se reutiliza; si ha caducado, se intenta reconectar en silencio con `prompt: 'none'`. Si Google exige interacción, aparece el botón *Reconectar*. Al desconectar o recibir un 401 se borra.
- **Botones manuales**: *Guardar ahora* fuerza la subida; *Traer de Drive* descarga y, si hay diferencias, vuelve a preguntar; *Desconectar* revoca el token y deja de sincronizar.
- **Varios dispositivos**: no hay merge automático. Al conectar manda el diálogo de conflicto y, mientras ambos estén conectados, gana el último cambio subido.

### Conexión automática

- La primera vez hay que pulsar *Conectar con Google Drive* y dar consentimiento.
- En recargas dentro de la misma pestaña se reutiliza el token de `sessionStorage`.
- En una pestaña nueva, o cuando el token ha caducado, se intenta una reconexión silenciosa (`prompt: 'none'`). Si la sesión de Google y el consentimiento siguen activos, no se muestra ninguna ventana.
- Si Google requiere interacción (sesión cerrada, permiso revocado, popup bloqueado), la app muestra el aviso y el botón *Reconectar*.

> Google Identity Services no emite refresh tokens para SPAs. Por eso la autoconexión es *best-effort*: para garantizar que nunca vuelva a pedir interacción después del primer consentimiento haría falta un backend (por ejemplo, un Worker de Cloudflare) que guarde un refresh token y lo canjee por access tokens.

## Datos y persistencia

Claves de `localStorage`:

- `myfishtank:data:v1`: datos de la app (caché principal).
- `myfishtank:drive:v1`: metadatos de sincronización (`fileId`, última sincronización, si estaba conectado y cambios pendientes).
- `myfishtank:drive:backup:<timestamp>`: copia local previa a reemplazar datos por los de Drive.
- `myfishtank:data:corrupt:<timestamp>`: copia de un JSON local inválido.

Clave de `sessionStorage`:

- `myfishtank:drive:session:v1`: access token y fecha de caducidad. Se borra al desconectar, al caducar o ante un 401.

Formato de `myfishtank:data:v1`:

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
- El archivo de Drive usa exactamente el mismo formato `AppData`.

### Limitaciones

- El archivo de Drive es JSON legible, no cifrado.
- Google Identity Services no emite refresh tokens para SPAs: al caducar el token se intenta una reconexión silenciosa y, si Google exige interacción, hay que pulsar *Reconectar*.
- Si el navegador bloquea las ventanas emergentes, el consentimiento de Google no se abrirá.

## Estructura

```
src/
  components/      Layout, formularios, gráficas, Drive (panel, indicador y diálogo)
  lib/             Formato, validación, almacenamiento, IDs, cliente de Drive, identidad y sesión
  pages/           Inicio, acuarios, detalle y formulario de lectura
  store/           Contexto global, reducer, selectores y sincronización con Drive
  types.ts         Modelo de datos
  types/           Tipos de Google Identity Services
  styles.css       Estilos globales y responsive
```

Stack: React 19, TypeScript, Vite, React Router y Recharts. Tests con Vitest. La integración con Google Drive usa la API REST mediante `fetch` y Google Identity Services, sin dependencias adicionales.
