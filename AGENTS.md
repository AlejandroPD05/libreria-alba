# AGENTS.md

Librería personal de lectura para Alba: estanterías, libro en 3D, registro de lectura, notas y estadísticas. Publicada en <https://libreria-alba.web.app>. Lee `README.md` (qué hace) y `PROGRESS.md` (estado, decisiones y pendientes) antes de tocar nada.

## Stack y comandos

- React 19 + TypeScript estricto + Vite 8. CSS propio con variables; no Tailwind ni CSS Modules. Interfaz y textos en español.
- Estilos: `src/styles.css` solo lleva el sello de Hallmark y los `@import` en orden: `tokens.css`, `base.css` y un archivo por zona en `src/styles/` (`app-tokens`, `app-base`, `structure`, `controls`, `forms`, `covers`, `home`, `library`, `dialogs`, `book`, `notes`, `book3d`, `timer`, `calendar`, `stats`, `auth`, `pwa`…). El orden importa (la cascada). Un `@import` dentro de `src/styles/*.css` no funciona en este Vite: un archivo nuevo se importa desde `src/styles.css`.
- Firebase (plan Spark, gratuito): Auth, Firestore y Hosting. Sin cuenta, los datos van a IndexedDB con `idb-keyval`.
- App instalable con `vite-plugin-pwa` (Workbox). Navegación por el hash (`src/App.tsx`).

```bash
npm install
npm run dev        # http://127.0.0.1:5187 (usa .env.local: el proyecto real)
npm run build      # tsc --noEmit + vite build; es la comprobación antes de commitear
npm run preview    # http://127.0.0.1:4173, la única forma de probar el service worker
npm run emulators  # Auth + Firestore locales (Java 21+), panel en http://127.0.0.1:4000
npm run dev:emu    # la app contra los emuladores (.env.emulators, proyecto demo-libreria)
npm run deploy     # build + firebase deploy --only hosting,firestore
```

- No hay pruebas automáticas ni linter. Antes de commitear: `npm run build` sin errores y, si cambia la interfaz, comprobarla en el navegador.
- **Este PC pide «reducir movimiento»** (Windows con los efectos de animación desactivados), así que en Automático casi no se ve ninguna animación: elige Ajustes, Apariencia, Animaciones, «Completas» para probarlas. En navegadores sin cabeza, emula `prefers-reduced-motion: no-preference`.
- **No pruebes contra la cuenta real.** `npm run dev` y `npm run preview` cogen `.env.local`, es decir, el proyecto `libreria-alba` con los datos de Alba. Para probar con cuentas usa `npm run emulators` + `npm run dev:emu`. Para ver la app sin Firebase (sin pantalla de acceso) usa la configuración `libreria-local` de `.claude/launch.json` (puerto 5188, variables de Firebase vacías), o entra con «Usar sin cuenta».
- Si está instalada la skill Hallmark, tras tocar estilos: `node C:/Users/OneCu/.claude/skills/hallmark/scripts/sloplint.mjs src --genre editorial --scope app` debe dar 0 FAIL.
- En Windows el vigilante de Vite a veces no ve archivos editados por scripts: si el navegador muestra código viejo, reinicia el servidor de desarrollo.

## Normas

- **Variables de diseño.** Colores, tipografías, espacios, radios, sombras, capas, duraciones y curvas solo con variables CSS: las del tema en `src/tokens.css` y las propias de la app en `src/styles/app-tokens.css` (luz de lámpara por hora, sombras, madera, grano, cristal). Ningún color ni `font-family` literal fuera de esos dos bloques. Excepciones: los colores de lomo (`SPINE_COLORS` en `src/utils.ts`, se guardan en cada libro), el logotipo de Google en `src/cloud/AuthScreen.tsx` y el color de la barra del navegador (`#f6e9d5` claro, `#20160f` oscuro: el papel de cada tema en hexadecimal) en `index.html`, `BAR_COLOR` de `src/theme.ts` y el manifiesto de `vite.config.ts`; si cambias el papel, cámbialos a la vez.
- **Tema.** `<html data-theme="light|dark">` y `data-daypart="manana|tarde|atardecer|noche"` los pone `src/theme.ts` (y antes del primer pintado, el script de `index.html`, que repite la misma regla: si cambias una, cambia la otra). Automático = oscuro si el dispositivo está en modo oscuro o de 21:00 a 6:59 (la mañana empieza a las 7). Todo lo que se pinte tiene que verse bien en los dos temas; los retoques del oscuro van como `:root[data-theme='dark'] .selector`.
- **Movimiento.** Duraciones y curvas con los tokens (`--dur-micro` a `--dur-focal`, `--ease-out`, `--ease-spring`, `--ease-pop`, `--rise`, `--stagger`…). Nunca `transition: all`. Se anima con `transform` y `opacity` (y `filter`/`clip-path` en piezas pequeñas), nunca con propiedades de layout (`width`, `height`, `top`, `margin`…): las barras usan `scaleX`/`scaleY`. Los cambios de color en hover o foco sí pueden llevar transición. Todo control con `:focus-visible` instantáneo.
- **Movimiento reducido = ajuste de la app.** `<html data-motion="reduced|full">` (Ajustes, Apariencia, Animaciones; en Automático sigue al sistema). Las variantes reducidas se escriben `:root[data-motion='reduced'] .selector { … }`, no con `@media (prefers-reduced-motion)` (solo `base.css` la usa como respaldo sin JavaScript). En JS, `reducedMotion()` de `src/motion.ts`. Reducido = nada se desplaza, pero los fundidos y cambios de color que explican un estado se quedan.
- **Transiciones de página y vuelo del libro.** `src/App.tsx` navega con View Transitions (`transition()` de `src/motion.ts`). Cualquier elemento que abra un libro y lleve `data-vt-book={libro.id}` es el punto de salida del vuelo 3D (`.book3d__fly` en `Book3D.tsx`): los `.spine` salen de canto, el resto como portada. Los `view-transition-name` tienen que ser únicos en la página (hay fijos: `topbar`, `bottomnav`, `nav-ink`, `tab-ink`, `timer-pill`, `update-banner`, `library-view`, `book-fly`).
- **Entradas de página solo la primera vez.** Las animaciones de entrada de Calendario, Estadísticas y Cuaderno se apagan al volver a la página en la misma visita (`useCalmReturn` de `src/motion.ts` pone `data-calm` en la raíz de la página; vuelven a animarse si cambia el mes, el año o el filtro). Inicio hace lo mismo con `sessionStorage`. Las entradas de un solo uso van con `--ease-out`; los muelles (`--ease-spring`, `--ease-pop`) solo en respuestas a hover y pulsación y en los momentos propios. El movimiento rutinario usa `--dur-base` (260 ms) o menos.
- **Contraste.** Bordes de campos y chips con `--color-field-border`; el rojo como texto o icono sobre papel con `--color-accent-fg` (en oscuro es más claro que el de los botones). El texto sobre un color de lomo o de tapa lo elige `inkOn()` de `src/utils.ts` (variable `--ink`).
- **Diálogos.** `Modal` anima la entrada, es hoja inferior en el móvil y deja al cerrarse una copia que se desvanece (`leaveGhost`). Al cerrarse devuelve el foco a lo que lo abrió. No hace falta animarlos a mano.
- **Textos.** Sin etiquetas en mayúsculas espaciadas y sin textos unidos por guiones o puntos medios. Las líneas `/* Hallmark · … */` del principio de `styles.css` son el registro del diseño: no las borres.
- **Datos reales.** El autorrelleno usa Open Library y Wikipedia en español; nunca inventes sinopsis, portadas, páginas ni ISBN. El lomo y la contraportada se componen con datos reales del libro porque ninguna API gratuita los da. Google Books sin clave devuelve 429: no lo uses sin una clave propia.
- **Firebase se carga bajo demanda.** `src/cloud/firebase.ts` inicializa el SDK al importarse: úsalo solo con `import('./cloud/firebase')`, a través de `useAuth().api` o con `import type`. Importarlo de forma estática mete el SDK en el bundle principal y rompe el modo sin `.env.local`. Lo único que se importa de forma estática es `src/cloud/config.ts`.
- **Firestore.** Todo vive en `users/{uid}`. El documento `users/{uid}` solo guarda `{ version, goals }` y se reescribe entero al cambiar las metas. Una colección nueva necesita: su nombre en la lista `col in [...]` de `firestore.rules` (o las escrituras fallan), en `COLLECTIONS` de `src/cloud/firebase.ts` (o «Borrar cuenta» deja sus documentos) y su lectura y escritura en `cloudLibrary` (`subscribe` y `save`). Los lotes de escritura son de ≤400 operaciones y ≤8 MB.
- **Imágenes.** Spark no tiene Storage. `coverFront` y `coverBack` se apartan del libro a `covers/{bookId}` en `splitBook` y se reducen con `fileToDataUrl` (≤640 px y ~300 KB cada una, así que el documento ronda los 600 KB de un máximo de 1 MiB). Una imagen nueva debe añadirse a `CoverDoc` y `splitBook`; si no, va dentro del documento del libro, que se lee con cada cambio.
- **Listas que se fusionan.** `sessions` y `finishes` (`MERGED_ARRAYS` en `src/cloud/firebase.ts`) se sincronizan como conjuntos con `arrayUnion`/`arrayRemove`: un elemento se identifica por su `id`. Para cambiar un registro hay que quitarlo y añadir uno con id nuevo; editarlo con el mismo id no se sube. En la nube no se conserva el orden: ordena al leer.
- **Forma de los datos.** IndexedDB (base por defecto de `idb-keyval`): clave `libreria.v2`, que migra sola la antigua `libreria.v1`. En `localStorage`: `libreria.timer.v1[.uid]` (versionada) y `libreria.view`, `libreria.guest`, `libreria.import.{uid}`, `libreria.theme` y `libreria.motion` (marcas sin versión). En `sessionStorage`, `libreria.home.lit` (la animación de Inicio ya se vio en esta visita). Si cambias la forma de los datos, sube la versión y migra en `migrate()`, pero ojo: lo de la nube no pasa por `migrate()` (`subscribe` lee los documentos tal cual), así que todo campo nuevo debe ser opcional o tener un valor por defecto al leer. La versión 2 está fija en `types.ts`, `store.tsx` y `firebase.ts`.
- **Service worker.** `registerType: 'prompt'` y `clientsClaim: true` en `vite.config.ts`: la app avisa de la versión nueva y no se recarga sola. No quites las cabeceras sin caché de `firebase.json` (`/`, `index.html`, `sw.js`, `workbox-*.js`, manifiesto) o las versiones nuevas tardan en llegar.

## Secretos y git

- `.env.local` tiene la configuración de Firebase del proyecto real. No es secreta (la protegen las reglas), pero está en `.gitignore` y no se sube. `.env.emulators` sí se sube: es un proyecto `demo-*` que no existe en la nube.
- No subas `dist/`, `.firebase/`, logs de depuración ni las capturas de `.hallmark/`.
- Rama principal: `master`, en el repositorio privado `AlejandroPD05/libreria-alba`. Trabaja en ramas `feat/...` y fusiona cuando se pida.
- Al cerrar una fase, actualiza `PROGRESS.md`.
