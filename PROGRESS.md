# PROGRESS — La librería de Alba

> Documento de continuidad para retomar el proyecto sin perder contexto.

- **Fecha de corte:** 2026-12-16
- **Proyecto:** `C:\Users\OneCu\Desktop\Personal\Yo\Profesional\Proyectos personales\libreria-alba`
- **Último commit funcional:** `f96dd80 Adornos: conservan su sitio al subir la biblioteca a la cuenta, caben en el móvil y el diálogo se maneja bien con el teclado` (versión 2.7)
- **Estado:** completa, publicada en <https://libreria-alba.web.app> e instalable. Código en el repositorio privado <https://github.com/AlejandroPD05/libreria-alba> (rama `master`).
- **En curso:** versión 2.8 (estrellas al terminar un libro) en la rama `feat/valorar-al-terminar`, sin publicar. La publicada es la 2.7, del 16 de diciembre de 2026.
- **Falta:** probarla en un teléfono de verdad y la primera prueba de Alba (ver § 5).

---

## 1. Objetivo

Una librería personal para Alba, en español y con estética de biblioteca antigua, inspirada en cómo funcionan las apps de seguimiento de lectura tipo Bookmory:

- Estanterías por género o por etiqueta libre (un libro puede estar en varias; al crear estanterías por género se pueden marcar varios a la vez y se crea una por cada género).
- Ficha con un libro en 3D que se gira (portada, lomo y contraportada), estado, progreso, páginas leídas que se acumulan hasta el 100 % y relecturas.
- Registro de lectura, cronómetro, calendario, estadísticas y cuaderno de notas.
- Cuentas gratuitas para tener la biblioteca en varios dispositivos, con una base de datos que no se apague por inactividad.

---

## 2. Estado actual

| Commit | Qué entró |
| --- | --- |
| `2a6f6ed` | La librería completa en el navegador: estanterías, libro 3D, progreso, registros, cronómetro, calendario, estadísticas, notas y copia de seguridad. |
| `032ffd5` | Cuentas y sincronización con Firebase (correo y contraseña o Google), importar lo del navegador a la cuenta, borrar la cuenta. |
| `2a4e156` | Rediseño completo con Hallmark (tema Solstice) y ficha automática desde Open Library y Wikipedia al escribir un título, autor o ISBN. |
| `268339e` | App instalable: manifiesto, iconos, service worker con modo sin conexión y aviso de versión nueva. |
| `feat/valorar-al-terminar` | Versión 2.8: al terminar un libro, desde donde sea, se preguntan sus estrellas; «Ahora no» lo deja para luego y en una relectura sale la nota que ya tenía. |
| `feat/adornos-y-logros` | Versión 2.7: 20 logros más (40) con 10 objetos, 5 marcapáginas y 5 acabados nuevos; objetos encima del mueble, entre libros o en los extremos, hasta seis por estantería, con vista previa; 32 colores de lomo sin tocar los ya puestos; el registro se abre en «Hasta la página»; el libro más corto del año en Estadísticas. |
| `feat/portadas` | Versión 2.6: los tomos de una saga encuentran su portada aunque el título esté escrito de otra manera y, si hay duda, la ficha enseña las portadas parecidas para elegir. En las estanterías solo se inclinan los libros por leer. |
| `feat/orden` | Versión 2.5: cada estantería ordena sus libros a su manera (por autor por defecto, por apellido; título, puntuación, recién añadidos, año, páginas, estado de lectura o color), guardado en la cuenta; los libros se recolocan uno tras otro. Portadas de otras ediciones cuando la elegida no tiene, botón «Buscar portada» en «Editar libro» y barra de progreso solo visual. |
| `feat/logros` | Versión 2.4: carné de lectora con 20 logros calculados con los datos; cada sello regala un objeto para las estanterías, un marcapáginas o un acabado de lomo, guardados en la cuenta. |
| `feat/navidad-novedades` | Versión 2.3: tema Navidad (mañana nevada y Nochebuena), página de Novedades con aviso tras actualizar, y textos sin nombres de servicios. |
| `feat/temas` | Temas visuales: selector en Ajustes con vista previa (claro y oscuro), guardado por dispositivo, letras bajo demanda; temas ACOTAR (Corte Primavera de día, Corte Noche de noche) y Los chicos de Tommen (Tommen College de día, Ballylaggin bajo la lluvia de noche). |
| `feat/atardecer` | «Biblioteca al atardecer»: luz de lámpara según la hora, grano de papel, sombras suaves, esquinas redondeadas, estanterías de madera iluminadas; modo noche; ajustes de tema y de animaciones; transiciones de página y vuelo del libro 3D; animaciones en cada zona; CSS partido por zonas en `src/styles/`. |

Comprobado: compilación sin errores, `sloplint` de Hallmark con 0 FAIL, modo sin conexión y flujo de actualización en `npm run preview`, cabeceras, manifiesto y service worker en la web publicada.

No comprobado: la instalación en un Android o un iPhone reales (solo en el navegador del ordenador) y el correo de «¿Has olvidado la contraseña?» en la web publicada.

---

## 3. Decisiones

- **Firebase Spark y no Supabase.** Se pidió una base de datos gratuita que no fuera Supabase y que no se apagara. Spark no pide tarjeta, no pausa los proyectos inactivos y nunca cobra: si se pasa un límite diario, deja de guardar hasta que se renueva la cuota. Firestore está en `europe-southwest1` (Madrid).
- **Portadas dentro de Firestore.** Spark no incluye Storage, así que cada portada se reduce (≤640 px, ≤300 KB) y se guarda en base64 en `users/{uid}/covers/{bookId}`, aparte del libro para no leerla en cada cambio.
- **Guardado por diferencias.** Solo se escriben los documentos y campos que cambian; `sessions` y `finishes` usan `arrayUnion`/`arrayRemove`. Caché local persistente con varias pestañas, así que funciona sin conexión y sube al volver. Ojo: `sessions` y `finishes` se tratan como conjuntos identificados por `id`; para cambiar un registro hay que quitarlo y añadir uno con id nuevo, y en la nube no se conserva el orden (hay que ordenar al leer).
- **Sin cuenta también funciona.** Sin `.env.local` o en modo invitado, todo va a IndexedDB. Al entrar en una cuenta vacía se ofrece subir lo del navegador.
- **Open Library + Google Books + Wikipedia para el autorrelleno.** Open Library no tenía los libros en español recientes (ni «Pecados 6. Rey de la gula», de octubre de 2026, ni por su ISBN), así que se añadió Google Books con una clave propia restringida a la Books API y a las webs de la app (sin clave devuelve 429). Las dos fuentes se consultan a la vez y se juntan con las ediciones en español primero; los resultados que no se parecen a lo escrito se descartan, y si no hay nada se ofrece rellenarlo a mano. Las portadas de Google Books se guardan como enlace porque no permiten CORS. Open Library es lenta (3 a 11 s) pero no pide clave y permite CORS. Se prefieren ediciones en español. Si la sinopsis no está en español, se busca en Wikipedia en español: por Wikidata si la obra de Open Library lo enlaza y, si no, buscando el título y el apellido del autor. Si tampoco aparece, se deja la descripción en otro idioma.
- **Lomo y contraportada generados.** Ninguna API gratuita los ofrece (solo DILVE, de pago y para profesionales). El lomo lleva título, autor y editorial; al completar la ficha desde Open Library, su color se propone a partir del borde izquierdo de la portada descargada (se puede cambiar por otra muestra; una portada subida a mano no lo cambia). La contraportada lleva la sinopsis, la editorial y el código de barras EAN-13 calculado del ISBN. La portada y la contraportada se pueden sustituir por una foto real al añadir o al editar el libro; el lomo siempre es generado.
- **Diseño con Hallmark, tema Solstice, ampliado a «Biblioteca al atardecer».** El dueño pidió algo «moderno pero cozy» y animaciones en todo «sin que molesten», y eligió esta dirección entre tres (las otras: «Papel moderno» y «Cuaderno de cuento»). Referencias, solo estéticas: la biblioteca de «Susurros del corazón», la luz de «Coffee Talk», los estantes de Apple Books, «Unpacking», los sellos de fecha de las bibliotecas, Things 3 y Linear para el movimiento. Tokens en `tokens.css` y `src/styles/app-tokens.css`; `src/styles.css` guarda el sello y el registro de decisiones de Hallmark e importa un archivo por zona.
- **Temas visuales por dispositivo.** Alba pidió temas que cambien colores y formas, con uno de ACOTAR y otro de Los chicos de Tommen. Cada uno tiene versión clara y oscura (ACOTAR: Corte Primavera y Corte Noche; Tommen: día de instituto y noche lluviosa en Ballylaggin), se elige en Ajustes y se guarda en cada dispositivo, sin tocar la base de datos. Los adornos son originales (espinas, rosas, estrellas, rayas de rugby, el 13): nada de portadas ni logotipos de los libros. Las letras de cada tema solo se descargan al usarlo.
- **Modo noche automático.** Oscuro de 21:00 a 6:59 o si el dispositivo está en modo oscuro; se puede fijar en Ajustes. `index.html` aplica el tema antes del primer pintado para que no haya un fogonazo claro.
- **Animaciones como ajuste de la app, no solo del sistema.** El PC del dueño tiene desactivados los efectos de animación de Windows, y el navegador lo traduce como «reducir movimiento». Respetarlo a secas habría dejado la app quieta en su ordenador, así que hay un ajuste (Completas, Reducidas o Automático) y las reglas reducidas se escriben contra `data-motion`.
- **Un momento propio por zona.** El vuelo del libro (estantería o portada → libro 3D, con View Transitions y Web Animations), el lomo que se asoma en la estantería, la libreta de Inicio que se enciende la primera vez de cada visita, el sello de «Terminado» en la ficha y el autorrelleno que ilumina los campos. El resto del movimiento es corto (150–300 ms) porque es una app de uso diario.
- **Actualización con aviso.** El service worker no recarga la app por su cuenta: avisa y deja elegir, para no cortar a nadie a mitad de escribir una nota. Si se actualiza desde otra pestaña, las demás avisan en lugar de recargarse.
- **Un orden por estantería, por autor por defecto.** Alba pidió ordenar los libros dentro de las estanterías (por puntuación, nombre…) y por autor de forma predeterminada; se eligió que cada estantería tenga el suyo (la lista de deseos por recientes, la de fantasía por autor). Se guarda con la estantería en la cuenta; el orden por autor es por apellido, como en una librería, con una regla para los dos apellidos españoles que puede fallar con nombres compuestos poco comunes.
- **Rutas con `#`.** La navegación va en el hash (`src/App.tsx`), así que los enlaces funcionan sin depender del servidor. Aun así, `firebase.json` reescribe cualquier ruta a `/index.html` y el service worker usa `navigateFallback: '/index.html'`.

---

## 4. Mapa del código

- `src/main.tsx`, `src/Root.tsx`, `src/App.tsx`: arranque, elección entre acceso, carga y app, y navegación por `#`.
- `src/store.tsx`: estado de la biblioteca, guardado local o en la nube, migraciones (también para validar una copia) y fusión de bibliotecas. La descarga y restauración de la copia están en `src/pages/Settings.tsx`.
- `src/cloud/`: configuración de Firebase, sesión (`auth.tsx`), pantalla de acceso, importación a la cuenta y acceso a Firestore (`firebase.ts`).
- `src/books-api.ts`: búsqueda y ficha desde Open Library, Google Books y Wikipedia.
- `src/pwa.tsx`: captura del aviso de instalación (`useInstall`, que usa el botón de Ajustes) y aviso de versión nueva (`UpdatePrompt`).
- `src/theme.ts`: tema, luz por momento del día y ajuste de animaciones (`data-theme`, `data-daypart`, `data-motion`).
- `src/motion.ts`: View Transitions entre pantallas, nombres temporales de transición y el vuelo del libro (`noteOrigin`, `takeFlight`, `landFlight`).
- `src/styles/`: un archivo de estilos por zona; `src/components/ficha/`, `src/components/inicio/` y `src/components/formularios/`: ganchos de animación de cada zona (tinta de pestañas, contadores, píldora de los controles segmentados, autorrelleno).
- `src/pages/`: Inicio, Biblioteca, Calendario, Estadísticas, Cuaderno y Ajustes.
- `src/components/`: libro 3D, código de barras, formulario de libro, ficha, estanterías, cronómetro, registros, notas y diálogos.
- `src/derive.ts`, `src/utils.ts`, `src/types.ts`: cálculos, utilidades y tipos. `src/sorting.ts`: órdenes de las estanterías.
- `firestore.rules`, `firestore.indexes.json`, `firebase.json`, `.firebaserc`: reglas, índices, hosting con cabeceras de caché y emuladores.
- `public/`: favicon e iconos de la app (192, 512, 512 enmascarable y el de Apple).

---

## 5. Pendiente

**De Alba y del dueño del proyecto:**
1. Instalarla en un teléfono real: Android con el botón de Ajustes, iPhone desde Safari con Compartir.
2. Primera prueba de Alba: crear la cuenta, añadir un libro y, si es con correo, probar «¿Has olvidado la contraseña?».

**Mejoras posibles (cada una necesita el visto bueno del dueño):**
3. ~~Google Books como segunda fuente~~: hecho (rama `feat/google-books`), con la clave «Google Books (web de la librería)».
4. Publicación automática al subir a `master` con GitHub Actions: requiere una cuenta de servicio de Firebase guardada como secreto en GitHub.
5. App Check contra el abuso de la cuota gratuita. Con dos personas no es urgente.
6. Borrar las ramas ya fusionadas: `feat/cuentas-firebase`, `feat/rediseno-y-autorrelleno` y `feat/app-instalable` (esta también en GitHub).

7. Cerrar la rama `feat/atardecer`: commit, fusión en `master`, `npm run deploy` y ver las animaciones en un móvil real (sobre todo el vuelo del libro, las hojas inferiores y el giro del libro 3D con el dedo). Sin probar en Firefox ni en Safari: solo en Edge/Chromium.

**Mantenimiento:**
- Spark no hace copias automáticas: descargar una copia de vez en cuando desde Ajustes.
- Publicar con `npm run deploy` desde un equipo con `.env.local`.

---

## 6. Límites y riesgos

- Firestore gratis: 1 GiB guardado, 50.000 lecturas, 20.000 escrituras y 20.000 borrados al día. Hosting: 10 GB guardados y 360 MB de transferencia al día.
- Open Library y Wikipedia son servicios públicos: pueden ir lentos o caerse. La búsqueda muestra el error y no rellena nada inventado.
- En iPhone la app instalada tiene su propio almacenamiento, separado del de Safari: sin cuenta empieza vacía (Ajustes lo avisa).
