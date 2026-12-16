import { get } from 'idb-keyval'

/**
 * Novedades de cada versión, de la más nueva a la más antigua. Se enseñan en Ajustes y, la primera
 * vez que se abre una versión nueva, en un aviso. Al publicar una versión, añade su entrada arriba
 * (y sube `version` en package.json). Textos para Alba: qué cambia para ella, sin detalles técnicos
 * ni nombres de servicios.
 */
export interface Release {
  version: string
  /** AAAA-MM-DD */
  date: string
  title: string
  items: string[]
}

export const CHANGELOG: Release[] = [
  {
    version: '2.8',
    date: '2026-12-16',
    title: 'Las estrellas, al cerrar el libro',
    items: [
      'Cuando terminas un libro, la librería te pregunta cuántas estrellas le das, lo termines desde donde lo termines: un registro, el cronómetro, la ficha o al añadirlo ya leído.',
      'Si todavía no lo tienes claro, pulsa «Ahora no» y ponle las estrellas cuando quieras en su ficha.',
      'En una relectura salen las estrellas que ya tenía, por si has cambiado de opinión.',
    ],
  },
  {
    version: '2.7',
    date: '2026-12-16',
    title: 'Veinte sellos nuevos y adornos donde quieras',
    items: [
      'Tu carné de lectora tiene 20 sellos más, 40 en total, y cada uno regala algo: diez objetos para las estanterías, cinco marcapáginas y cinco acabados para los lomos. Los que ya te has ganado con lo que llevas leído te esperan en el carné.',
      'Los adornos se colocan donde tú digas: encima de la estantería, al principio de la balda, entre dos libros o al final. Caben seis por estantería y, al decorarla, ves en pequeño cómo va quedando.',
      'Hay 32 colores para los lomos. Los de tus libros no cambian: los nuevos están en Editar libro, en el color del lomo.',
      'Al registrar una lectura se abre directamente en «Hasta la página». Si prefieres sumar páginas, «Páginas leídas» sigue al lado.',
      'En Estadísticas, junto al libro más largo del año, está también el más corto.',
    ],
  },
  {
    version: '2.6',
    date: '2026-12-04',
    title: 'Portadas sin buscar fotos',
    items: [
      'Los tomos de una saga encuentran su portada solos aunque el título esté escrito de otra manera: «Blue Lock 10», «Crepúsculo 2» o «Heartstopper 2».',
      'Si no está claro cuál es la tuya, la ficha te enseña las portadas parecidas y solo tienes que tocar la buena.',
      '¿Ha puesto una que no es? Pulsa «No es esta» debajo de la portada y elige otra.',
      'En las estanterías, los libros por leer se apoyan inclinados en el de al lado y todos los demás están rectos: así ves de un vistazo lo que te espera.',
    ],
  },
  {
    version: '2.5',
    date: '2026-12-04',
    title: 'Ordenar las estanterías',
    items: [
      'Cada estantería ordena sus libros a su manera: por autor, título, puntuación, los más recientes, año, páginas, estado de lectura o color del lomo, para tener una balda arcoíris. Se elige junto al nombre de la estantería y se guarda en tu cuenta.',
      'Por autor ordena como en una librería, por el apellido, y los libros de una misma autora van por el año que tienen en su ficha.',
      'Al cambiar el orden, los libros se recolocan en la balda uno tras otro.',
      'Si la edición que eliges no tiene portada, se usa la de otra edición del mismo libro. Para un libro que ya tienes sin portada: Editar libro, Buscar portada.',
      'La barra de progreso de cada libro ya no se mueve al tocarla: cambia al sumar páginas o al editar el libro.',
    ],
  },
  {
    version: '2.4',
    date: '2026-12-03',
    title: 'Carné de lectora',
    items: [
      'Logros: cada uno es un sello en tu carné de lectora y se ganan solos al leer (tu primer libro terminado, una semana leyendo, mil páginas, leer de madrugada…). Lo tienes en Estadísticas y en Inicio.',
      'Cada sello regala algo: objetos para decorar las estanterías (una vela, un gato dormido, un globo terráqueo…), marcapáginas que asoman de los libros y acabados de lomo como pan de oro o terciopelo.',
      'Decora cada estantería desde la Biblioteca y personaliza cada libro desde su ficha. Se guarda en tu cuenta.',
    ],
  },
  {
    version: '2.3',
    date: '2026-12-03',
    title: 'Tema Navidad',
    items: [
      'Nuevo tema Navidad: de día, una mañana nevada; de noche, Nochebuena con luces y nieve. Elígelo en Ajustes, Apariencia, Tema.',
      'Esta página de novedades, para ver qué cambia en cada versión. Cuando llegue una versión nueva, la librería te lo contará al abrirla.',
      'La búsqueda de libros habla más claro: «Buscando libros…» y mensajes más sencillos.',
    ],
  },
  {
    version: '2.2',
    date: '2026-12-02',
    title: 'Temas',
    items: [
      'Nuevo apartado Tema en Ajustes, con vista previa de día y de noche.',
      'Tema ACOTAR: la Corte Primavera de día y la Corte Noche de noche, con estrellas que titilan.',
      'Tema Los chicos de Tommen: Tommen College de día y Ballylaggin bajo la lluvia de noche.',
    ],
  },
  {
    version: '2.1',
    date: '2026-12-02',
    title: 'Más libros en la búsqueda',
    items: [
      'Encuentra muchos más libros, sobre todo novedades en español.',
      'Si un libro no aparece, puedes rellenar la ficha a mano con lo que escribiste.',
      'Si la búsqueda no se completa, te lo dice y puedes volver a probar con Intro.',
    ],
  },
  {
    version: '2.0',
    date: '2026-11-26',
    title: 'Biblioteca al atardecer',
    items: [
      'Una luz de lámpara que cambia con la hora del día, papel con grano y sombras suaves.',
      'Modo noche automático, y ajustes para elegir el modo y las animaciones.',
      'Animaciones por toda la librería: el libro vuela desde la estantería hasta su ficha, el sello de «Terminado», las estanterías que se colocan solas al filtrar.',
    ],
  },
  {
    version: '1.3',
    date: '2026-11-25',
    title: 'App instalable',
    items: [
      'Se instala en el móvil y en el ordenador, con su propio icono.',
      'Funciona sin conexión.',
      'Avisa cuando hay una versión nueva.',
    ],
  },
  {
    version: '1.2',
    date: '2026-11-25',
    title: 'Ficha automática',
    items: [
      'Al escribir un título, un autor o un ISBN, rellena la ficha sola: portada, sinopsis, páginas y más.',
      'Diseño nuevo, con el lomo y la contraportada compuestos con los datos de cada libro.',
    ],
  },
  {
    version: '1.1',
    date: '2026-11-25',
    title: 'Cuentas',
    items: [
      'Cuentas con correo o con Google: la biblioteca se guarda en la nube y está igual en todos tus dispositivos.',
      'También se puede seguir usando sin cuenta.',
    ],
  },
  {
    version: '1.0',
    date: '2026-11-22',
    title: 'La librería de Alba',
    items: [
      'Estanterías por género o por etiqueta, el libro en 3D, el progreso de lectura y las relecturas.',
      'Calendario, estadísticas y un cuaderno para las notas.',
    ],
  },
]

export const APP_VERSION = CHANGELOG[0].version

const SEEN_KEY = 'libreria.seen-version'

/** Fecha larga en español: «3 de diciembre de 2026». */
export const releaseDate = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })

/** ¿Se había usado ya la librería en este dispositivo (antes de que existieran las novedades)? */
async function usedBefore(): Promise<boolean> {
  try {
    if (Object.keys(localStorage).some((k) => k.startsWith('libreria.') && k !== SEEN_KEY)) return true
    // La base del navegador existe en cuanto se abre la app: lo que cuenta es que tenga una biblioteca guardada.
    if ((await get('libreria.v2')) || (await get('libreria.v1'))) return true
    const dbs = (await indexedDB.databases?.()) ?? []
    return dbs.some((d) => d.name?.startsWith('firestore/'))
  } catch {
    return false
  }
}

/**
 * ¿Hay novedades sin ver? En un dispositivo que estrena la librería no se avisa (todo es nuevo):
 * solo se apunta la versión. Si ya se usaba, o había otra versión apuntada, se avisa una vez.
 * La versión queda vista en cuanto se enseña el aviso.
 */
export async function unseenRelease(): Promise<Release | null> {
  try {
    const seen = localStorage.getItem(SEEN_KEY)
    if (seen === APP_VERSION) return null
    if (seen === null && !(await usedBefore())) {
      localStorage.setItem(SEEN_KEY, APP_VERSION)
      return null
    }
    return CHANGELOG[0]
  } catch {
    return null
  }
}

export function markReleaseSeen() {
  try {
    localStorage.setItem(SEEN_KEY, APP_VERSION)
  } catch {
    /* sin almacenamiento: no pasa nada */
  }
}
