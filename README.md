# La librería de Alba

Base de datos personal de libros con estanterías, libro en 3D y progreso de lectura.

## Uso

```bash
npm install
npm run dev     # http://127.0.0.1:5187
npm run build   # comprueba tipos y genera dist/ (sitio estático)
```

## Qué hace

Inspirada en el funcionamiento de apps de seguimiento de lectura (tipo Bookmory), con estética de biblioteca antigua.

- **Inicio**: saludo, racha de días leyendo, meta diaria de páginas y reto anual de libros, libros "sobre la mesa" con registro rápido y cronómetro, libro al azar de "Por leer", nota al azar y terminados recientes.
- **Biblioteca**: estanterías (por género o etiqueta libre; un libro puede estar en varias) o vista en cuadrícula, búsqueda, filtros por estado (lista de deseos, por leer, leyendo, en pausa, abandonado, terminado) y orden.
- **Ficha del libro**: libro 3D que se gira (portada, lomo, contraportada), valoración en medias estrellas, barra de progreso, "He leído N páginas", registro completo (páginas o "hasta la página", minutos, fecha), cronómetro, ritmo y tiempo restante estimado, relecturas. Pestañas de registros, notas, reseña y datos.
- **Cronómetro**: sigue en marcha al cambiar de pantalla o recargar; al pararlo pide las páginas y guarda los minutos.
- **Calendario**: mes con las portadas de lo leído cada día, cinta en los días en que se terminó un libro y resumen mensual.
- **Estadísticas**: por año: terminados, páginas, tiempo, días con lectura, valoración media, páginas y libros por mes, por estantería, autores, formato y valoraciones.
- **Cuaderno**: citas, resúmenes, pensamientos y preguntas de todos los libros, con favoritas y búsqueda.
- **Ajustes**: metas y copia de seguridad (descargar/restaurar JSON).
- Búsqueda opcional en Open Library para rellenar datos y portada. Si no responde en 12 s, se avisa y se rellena a mano.

## Datos

Todo se guarda en IndexedDB del navegador (`keyval-store` → `libreria.v2`; los datos de la v1 se migran solos). No hay servidor: cada navegador/dispositivo tiene su propia librería. "Guardar copia" descarga un JSON y "Restaurar" lo carga.
