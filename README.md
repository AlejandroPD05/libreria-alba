# La librería de Alba

Base de datos personal de libros con estanterías, libro en 3D y progreso de lectura.

**Publicada en <https://libreria-alba.web.app>** (proyecto de Firebase `libreria-alba`, plan Spark gratuito, Firestore en `europe-southwest1` Madrid). Se puede instalar como app en el móvil o el ordenador.

Código en un repositorio privado de GitHub: <https://github.com/AlejandroPD05/libreria-alba>. Para retomar el proyecto, lee también [`PROGRESS.md`](PROGRESS.md) (estado y decisiones) y [`AGENTS.md`](AGENTS.md) (normas para trabajar en él).

## Uso

```bash
npm install
npm run dev        # http://127.0.0.1:5187 (con .env.local si existe)
npm run build      # comprueba tipos y genera dist/ (sitio estático con service worker)
npm run preview    # sirve dist/ en http://127.0.0.1:4173: aquí se prueba la app instalable y sin conexión

# Probar las cuentas sin tocar la nube (necesita Java 21+):
npm run emulators  # Auth + Firestore locales, panel en http://127.0.0.1:4000
npm run dev:emu    # la app conectada a los emuladores (usa .env.emulators)
```

## Qué hace

Inspirada en el funcionamiento de apps de seguimiento de lectura (tipo Bookmory), con estética de biblioteca antigua: «Biblioteca al atardecer», con una luz de lámpara que cambia con la hora del día, papel con grano, sombras suaves, estanterías de madera iluminadas y modo noche.

- **Inicio**: saludo, racha de días leyendo, meta diaria de páginas y reto anual de libros, libros "sobre la mesa" con registro rápido y cronómetro, libro al azar de "Por leer", nota al azar y terminados recientes.
- **Biblioteca**: estanterías (por género o etiqueta libre; un libro puede estar en varias) o vista en cuadrícula, búsqueda y filtros por estado (lista de deseos, por leer, leyendo, en pausa, abandonado, terminado). Cada estantería ordena sus libros a su manera (por autor, que es lo de siempre, título, puntuación, recién añadidos, año de publicación, páginas, estado de lectura o color del lomo) y lo guarda en la cuenta.
- **Ficha del libro**: libro 3D que se gira (portada, lomo, contraportada), valoración en medias estrellas (se pregunta al terminar el libro), barra de progreso (solo informa, no se arrastra), "He leído N páginas", registro completo ("hasta la página", que es como se abre, o páginas leídas, minutos, fecha), cronómetro, ritmo y tiempo restante estimado, relecturas. Pestañas de registros, notas, reseña y datos.
- **Cronómetro**: sigue en marcha al cambiar de pantalla o recargar; al pararlo pide las páginas y guarda los minutos.
- **Calendario**: mes con las portadas de lo leído cada día, cinta en los días en que se terminó un libro y resumen mensual.
- **Estadísticas**: por año: terminados, páginas, tiempo, días con lectura, valoración media, páginas y libros por mes, por estantería, autores, formato, valoraciones y el libro más largo y el más corto.
- **Cuaderno**: citas, resúmenes, pensamientos y preguntas de todos los libros, con favoritas y búsqueda.
- **Cuentas** (opcional): crear cuenta con correo y contraseña o con Google, recuperar contraseña, cerrar sesión y borrar la cuenta. Con sesión iniciada la biblioteca se guarda en la nube y se sincroniza al momento entre dispositivos; sin conexión sigue funcionando y sube los cambios al volver. También se puede usar sin cuenta.
- **Ajustes**: apariencia (tema visual, modo Claro, Oscuro o Automático, y animaciones Completas, Reducidas o Automático), cuenta, instalar la app, metas y copia de seguridad (descargar/restaurar JSON).
- **Temas**: «Biblioteca al atardecer» (el de siempre), **ACOTAR** (de día, la Corte Primavera: marfil, rosas y espinas doradas; de noche, la Corte Noche: medianoche, plata y estrellas que titilan) **Navidad** (de día, una mañana nevada; de noche, Nochebuena con luces y nieve) y **Los chicos de Tommen** (de día, Tommen College: azul marino, verde y rayas de camiseta de rugby con el 13; de noche, Ballylaggin bajo la lluvia y la luz de las farolas). Cambian colores, formas, letras y adornos; cada dispositivo guarda el suyo.
- **Carné de lectora**: logros que se ganan solos al leer (primer libro, rachas, páginas, madrugadas, ladrillos…). Son 40 y cada sello regala un objeto para decorar las estanterías, un marcapáginas o un acabado de lomo (pan de oro, mármol, terciopelo…). Los objetos se colocan encima de la estantería, entre dos libros o en los extremos de la balda, hasta seis por estantería. Lo que se elige se guarda en la cuenta.
- **Novedades**: en Ajustes se ve la versión instalada y qué ha cambiado en cada una; al abrir una versión nueva, un aviso lo cuenta una vez.
- **Animaciones**: al abrir un libro, sale de la estantería (o de su portada) y vuela girando hasta el libro 3D de la ficha, y al volver se encoge hasta su sitio; las páginas se deslizan hacia la sección elegida; los lomos se asoman al pasar el ratón; al terminar un libro se estampa un sello de «Terminado»; los contadores de Inicio se llenan la primera vez de cada visita; al autorrellenar una ficha los campos se iluminan uno tras otro. Con «Reducidas» nada se desplaza. Si el dispositivo pide reducir el movimiento, «Automático» lo respeta.
- **App instalable**: se instala con su propio icono, abre a pantalla completa y funciona sin conexión. Cuando se publica una versión nueva avisa arriba con «Actualizar» o «Ahora no»; solo se recarga la pestaña que lo pide.
- **Añadir un libro escribiendo su título, autor o ISBN** (por ejemplo «Don Quijote»): busca a la vez en Open Library y en Google Books mientras escribes (Google Books encuentra los libros en español recientes que Open Library aún no tiene), descarta los resultados que no se parecen a lo escrito, prefiere ediciones en español y, al elegir una, rellena título, autor, páginas, editorial, año, ISBN, idioma, sinopsis (de la fuente o, si no está en español, de Wikipedia) y las estanterías cuyo género encaja. La portada de Open Library se descarga y se guarda con el libro; la de Google Books se guarda como enlace (Google no deja copiarla) y la app la conserva para verla sin conexión. Si esa edición no trae portada, la toma de otra edición del mismo libro o, si hay duda, enseña las parecidas para elegir. Si no encuentra el libro, ofrece rellenarlo a mano con lo que se escribió.
- **Lomo y contraportada:** ninguna API gratuita los ofrece para ediciones modernas (solo DILVE, de pago y para profesionales), así que se componen con los datos reales: al elegir el libro en la búsqueda, el lomo toma el color de la portada (si la subes a mano, el color se elige en «Color del lomo»); lleva título, autor y editorial; la contraportada lleva la sinopsis, la editorial y el código de barras EAN-13 real del ISBN. Se puede subir una foto de la contraportada en «Editar».

## Instalar en el móvil o el ordenador

- **Android, Windows o Mac con Chrome o Edge**: en Ajustes aparece «Instalar la app». Si no sale, el menú del navegador tiene «Instalar app» o «Añadir a pantalla de inicio».
- **iPhone o iPad**: abre la web en Safari, toca Compartir y elige «Añadir a pantalla de inicio».
- **Sin cuenta, en iPhone** la app instalada no ve lo guardado en Safari y empieza vacía. Antes de instalarla, crea una cuenta en Safari y acepta «Subir a mi cuenta» cuando la app lo ofrezca (o usa «Subir lo guardado en este navegador…» en Ajustes), o descarga una copia y restáurala dentro de la app.

El service worker solo existe en la versión compilada: con `npm run dev` no hay instalación ni modo sin conexión. Para probarlos, `npm run build` y `npm run preview`.

## Datos

- **Sin cuenta**: todo se guarda en IndexedDB del navegador (`keyval-store` → `libreria.v2`; los datos de la v1 se migran solos).
- **Con cuenta**: Cloud Firestore de Firebase, en `users/{uid}` con las subcolecciones `shelves`, `books`, `covers` (portadas en base64, un documento por libro) y `notes`. Solo se escriben los documentos que cambian. Las reglas de `firestore.rules` solo dejan a cada persona leer y escribir lo suyo.
- Al entrar por primera vez en una cuenta vacía, la app ofrece subir lo que hubiera en el navegador. Desde Ajustes se puede hacer en cualquier momento.
- "Descargar copia" baja un JSON y "Restaurar copia" lo carga (con cuenta, sustituye lo que hay en la nube).
- El plan gratuito de Firebase no hace copias automáticas: conviene descargar una de vez en cuando.
- En `localStorage` solo quedan preferencias del navegador: el tema (`libreria.theme`), las animaciones (`libreria.motion`), la vista de la biblioteca (`libreria.view`), el cronómetro en marcha (`libreria.timer.v1` sin cuenta y `libreria.timer.v1.{uid}` en cada cuenta), el modo sin cuenta (`libreria.guest`) y si ya se ofreció subir los datos a una cuenta (`libreria.import.{uid}`).

## Activar las cuentas (Firebase, gratis)

Se usa el plan **Spark** de Firebase: no pide tarjeta y el proyecto no se pausa por inactividad. Límites gratuitos de Firestore: 1 GiB guardado, 50.000 lecturas, 20.000 escrituras y 20.000 borrados al día. Firebase Storage no está disponible en Spark, por eso las portadas se guardan dentro de Firestore.

1. En <https://console.firebase.google.com> crea un proyecto (sin Google Analytics si no lo quieres).
2. **Authentication → Sign-in method**: activa *Correo electrónico/contraseña* y *Google*. En *Settings → Authorized domains* añade el dominio donde publiques la web (si usas Firebase Hosting ya viene puesto).
3. **Firestore Database → Crear base de datos**: edición *Standard*, ubicación en Europa (p. ej. `eur3` o `europe-southwest1`, Madrid) y **modo de producción**.
4. **Configuración del proyecto → Tus apps → Web (`</>`)**: registra la app y copia los valores de `firebaseConfig` a un archivo `.env.local` siguiendo `.env.example`.
5. Sube las reglas e índices (la primera vez pide iniciar sesión con tu cuenta de Google):

   ```bash
   npx firebase login
   npx firebase use --add          # elige el proyecto que has creado
   npx firebase deploy --only firestore
   ```

6. `npm run dev` y ya aparece la pantalla de acceso.

### Activar Google Books (opcional, gratis)

Sin clave, la búsqueda solo usa Open Library (Google Books sin clave responde siempre 429). Con una clave propia hay 1.000 búsquedas al día gratis:

1. En <https://console.cloud.google.com>, con el proyecto de Firebase elegido: **APIs y servicios → Biblioteca → Books API → Habilitar**.
2. **Credenciales → Crear credenciales → Clave de API**. Restricciones de API: solo **Books API**. Restricciones de aplicaciones: **Sitios web**, con `https://<tu-proyecto>.web.app/*`, `https://<tu-proyecto>.firebaseapp.com/*` y las direcciones locales de desarrollo (`http://127.0.0.1:5187/*`, `http://localhost:5188/*`, `http://127.0.0.1:4173/*`…).
3. Copia la clave en `.env.local` como `VITE_GOOGLE_BOOKS_KEY=…` (ver `.env.example`) y vuelve a arrancar el servidor o a publicar.

La clave va dentro de la web publicada, como cualquier clave de navegador: lo que la protege son esas dos restricciones. Si publicas en otro dominio, añádelo a la lista.

### Publicar la web gratis

```bash
npm run deploy   # compila y sube a Firebase Hosting + reglas de Firestore
```

Queda en `https://<tu-proyecto>.web.app`. Firebase Hosting en Spark incluye 10 GB de almacenamiento y 360 MB de transferencia al día.

Hay que publicar desde un equipo que tenga `.env.local`: sin él la web compilada no lleva la configuración de Firebase y funciona solo en el navegador, sin cuentas. `firebase.json` sirve sin caché `/`, `index.html`, `sw.js`, `workbox-*.js` y el manifiesto, y con caché de un año lo de `/assets/` (lleva hash en el nombre), para que las versiones nuevas lleguen enseguida.

Si alguna vez se supera un límite diario de Firestore, deja de guardar hasta que se renueva la cuota (hacia la medianoche, hora del Pacífico). En el plan Spark nunca se cobra nada.
