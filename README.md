# Campus Loop

Plataforma de intercambio de recursos para la comunidad de ITESA. Incluye registro y acceso, catálogo, publicaciones, préstamos, donaciones, mensajes, notificaciones y administración.

## Requisitos

- Node.js 22.13 o posterior y npm.
- Internet para descargar las dependencias la primera vez.

## Iniciar en Windows

Abrir `Abrir Campus Loop.cmd`. El lanzador instala las dependencias si faltan y abre el navegador cuando el servidor está listo. Mantener la ventana abierta durante el uso.

También se puede iniciar desde una terminal en esta carpeta:

```sh
npm run install:ci
npm run dev
```

Abrir http://localhost:5173. Detener con Ctrl+C.

## Compilar y probar la compilación

```sh
npm run build
npm start
```

Usar la dirección que indique la terminal. El despliegue en Cloudflare se explica en `DEPLOY_CLOUDFLARE.md`.

## Base de datos y configuración

`hosting.config.json` declara el enlace D1 `DB`. `vite.config.ts` configura Cloudflare y admite `CAMPUS_LOOP_D1_DATABASE_ID` y `CAMPUS_LOOP_D1_DATABASE_NAME` para producción. Se conserva el identificador de desarrollo existente para mantener la compatibilidad con los datos locales.

Los datos locales se guardan en `.wrangler/state`. No borrar esta carpeta si se desea conservarlos. No se incluyen datos locales ni credenciales en la entrega ZIP. Las migraciones están en `drizzle/`; consultar las instrucciones de despliegue antes de aplicarlas a una base existente.

## Organización

- `app/`: páginas y rutas de la API.
- `components/`, `hooks/`, `lib/`: interfaz y lógica del sistema.
- `db/`, `drizzle/`: esquema y migraciones.
- `public/`, `vendor/`: recursos visuales y estilos con sus licencias.
- `scripts/`: ejecución, instalación y pruebas.
- `docs/`: requisitos, cuentas ficticias y notas funcionales.

## Verificación

```sh
npx tsc --noEmit --incremental false
node scripts/test-registration.cjs
node scripts/test-catalog-messages.cjs
node scripts/test-demo-accounts.cjs
node scripts/test-donations.cjs
node scripts/test-loan-returns.cjs
node scripts/test-profile-password.cjs
node scripts/test-public-donations.cjs
node scripts/test-shared-marketplace.cjs
node scripts/test-session-watch.cjs
```

Las pruebas anteriores usan datos ficticios y bases en memoria. `test-shared-http.cjs` requiere el servidor local y crea registros de prueba; usar una base de pruebas.

Las pruebas de navegador requieren Playwright y Chromium instalados por separado (`npm install --no-save --package-lock=false playwright` y `npx playwright install chromium`). También admiten `PLAYWRIGHT_MODULE` para indicar una instalación existente. Revisar cada script antes de ejecutarlo, ya que algunos modifican datos de prueba.

`npm run lint` ejecuta la revisión estática de estilo y reglas de React.
