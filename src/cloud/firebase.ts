/**
 * Todo lo que toca Firebase vive aquí y se carga bajo demanda (import dinámico),
 * así quien use la app sin cuenta no descarga el SDK.
 */
import { initializeApp } from 'firebase/app'
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  deleteUser,
  getAuth,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth'
import {
  arrayRemove,
  arrayUnion,
  clearIndexedDbPersistence,
  collection,
  connectFirestoreEmulator,
  deleteField,
  doc,
  getDocsFromServer,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  terminate,
  waitForPendingWrites,
  writeBatch,
  type DocumentData,
  type DocumentReference,
  type Firestore,
} from 'firebase/firestore'
import type { Book, Goals, LibraryState, Note, Shelf } from '../types'
import { firebaseConfig, useEmulators } from './config'

const app = initializeApp(firebaseConfig)

export const auth = getAuth(app)
auth.languageCode = 'es'

export const db: Firestore = initializeFirestore(app, {
  ignoreUndefinedProperties: true,
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
})

if (useEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
}

/**
 * true mientras esta pestaña cierra sesión o borra la cuenta: así el cambio de usuario
 * no recarga la página a mitad de la limpieza (ver auth.tsx).
 */
export const session = { leaving: false }

const COLLECTIONS = ['shelves', 'books', 'covers', 'notes'] as const

// ---------------------------------------------------------------- Cuentas

export type { User }

export const watchUser = (cb: (u: User | null) => void) => onAuthStateChanged(auth, cb)

export async function signUp(name: string, email: string, password: string) {
  const cred = await createUserWithEmailAndPassword(auth, email, password)
  if (name) await updateProfile(cred.user, { displayName: name })
  // Forzar que el nombre llegue a quien escucha onAuthStateChanged.
  await cred.user.reload()
  return cred.user
}

export const signIn = (email: string, password: string) => signInWithEmailAndPassword(auth, email, password)

export const signInWithGoogle = () => signInWithPopup(auth, new GoogleAuthProvider())

export const resetPassword = (email: string) => sendPasswordResetEmail(auth, email)

/** Error propio: hay cambios guardados en este dispositivo que aún no han llegado a la nube. */
export const PENDING_WRITES = 'app/pending-writes'

/** ¿Ha llegado todo a la nube? Espera como mucho `ms`. */
const allSynced = (ms: number) =>
  Promise.race([waitForPendingWrites(db).then(() => true), new Promise<boolean>((r) => setTimeout(() => r(false), ms))])

/**
 * Cierra sesión y borra la copia local de Firestore de este dispositivo.
 * Si quedan cambios sin subir (p. ej. sin conexión) lanza PENDING_WRITES, salvo con force,
 * porque borrar la copia local también borraría esos cambios.
 */
export async function logOut(force = false) {
  if (!force && !(await allSynced(4000))) throw Object.assign(new Error('Cambios sin subir'), { code: PENDING_WRITES })
  session.leaving = true
  await signOut(auth)
  await terminate(db)
  await clearIndexedDbPersistence(db).catch(() => undefined)
}

export const usesPassword = (u: User) => u.providerData.some((p) => p.providerId === 'password')

/**
 * Borra todos los datos del usuario y su cuenta. Pide reautenticación y lista los documentos
 * en el servidor (no en la copia local), para no dejar nada huérfano.
 */
export async function deleteAccount(password?: string) {
  const user = auth.currentUser
  if (!user) throw new Error('No hay sesión')
  if (usesPassword(user)) {
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email ?? '', password ?? ''))
  } else {
    await reauthenticateWithPopup(user, new GoogleAuthProvider())
  }
  const snaps = await Promise.all(COLLECTIONS.map((c) => getDocsFromServer(collection(db, 'users', user.uid, c))))
  const refs: DocumentReference[] = [...snaps.flatMap((s) => s.docs.map((d) => d.ref)), doc(db, 'users', user.uid)]
  for (let i = 0; i < refs.length; i += MAX_OPS) {
    const batch = writeBatch(db)
    refs.slice(i, i + MAX_OPS).forEach((r) => batch.delete(r))
    await batch.commit()
  }
  session.leaving = true
  await deleteUser(user)
  await terminate(db)
  await clearIndexedDbPersistence(db).catch(() => undefined)
}

/** Mensajes en español para los errores de Firebase Auth. */
export function authMessage(err: unknown): string | null {
  const code = (err as { code?: string })?.code ?? ''
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
    case 'auth/user-cancelled':
      return null
    case 'auth/invalid-email':
      return 'Ese correo no parece válido.'
    case 'auth/missing-password':
    case 'auth/weak-password':
    case 'auth/password-does-not-meet-requirements':
      return 'La contraseña debe tener al menos 6 caracteres.'
    case 'auth/email-already-in-use':
      return 'Ya hay una cuenta con ese correo. Prueba a entrar.'
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Correo o contraseña incorrectos.'
    case 'auth/too-many-requests':
      return 'Demasiados intentos. Espera un poco y vuelve a probar.'
    case 'auth/network-request-failed':
    case 'unavailable':
      return 'No hay conexión con el servidor. Revisa tu internet.'
    case 'auth/popup-blocked':
      return 'El navegador ha bloqueado la ventana de Google. Permite las ventanas emergentes y vuelve a probar.'
    case 'auth/operation-not-allowed':
      return 'Este método de acceso no está disponible ahora mismo. Prueba con otro.'
    case 'auth/account-exists-with-different-credential':
      return 'Ese correo ya está registrado con otro método. Entra con correo y contraseña.'
    case 'auth/requires-recent-login':
      return 'Por seguridad, vuelve a entrar y repite la operación.'
    case 'auth/user-mismatch':
      return 'Elige la misma cuenta de Google con la que entraste.'
    case 'auth/user-disabled':
      return 'Esta cuenta está desactivada.'
    case 'auth/unauthorized-domain':
      return 'No se puede iniciar sesión desde esta dirección. Abre la librería desde su dirección de siempre.'
    default:
      if (code) console.warn('Acceso:', code)
      return 'No se pudo completar. Vuelve a probar en un rato.'
  }
}

// ---------------------------------------------------------------- Datos

/**
 * Estructura en Firestore (todo bajo el uid del usuario; las reglas solo dejan entrar al dueño):
 *   users/{uid}                 → { version, goals }
 *   users/{uid}/shelves/{id}    → Shelf
 *   users/{uid}/books/{id}      → Book sin portadas
 *   users/{uid}/covers/{bookId} → { coverFront?, coverBack? } (imágenes en base64, documento aparte)
 *   users/{uid}/notes/{id}      → Note
 */
const MAX_OPS = 400
/** Firestore rechaza peticiones de más de 10 MiB: se deja margen. */
const MAX_BATCH_BYTES = 8_000_000
/** Campos que son listas a las que se añade desde varios dispositivos: se fusionan, no se pisan. */
const MERGED_ARRAYS = new Set(['sessions', 'finishes'])

type CoverDoc = { coverFront?: string; coverBack?: string }
type Plain = Record<string, unknown>

const splitBook = (b: Book): [Plain, CoverDoc] => {
  const { coverFront, coverBack, ...rest } = b
  return [rest, { coverFront, coverBack }]
}
const hasCover = (c: CoverDoc) => !!(c.coverFront || c.coverBack)

/** JSON con claves ordenadas: Firestore no conserva el orden de los campos. */
const stable = (v: unknown): string =>
  JSON.stringify(v, (_k, x) =>
    x && typeof x === 'object' && !Array.isArray(x)
      ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, (x as Plain)[k]]))
      : x,
  )
const same = (a: unknown, b: unknown) => a === b || stable(a) === stable(b)
const sizeOf = (v: unknown) => (v === undefined ? 8 : JSON.stringify(v).length)
const itemKey = (x: unknown) => (x && typeof x === 'object' && 'id' in x ? `id:${(x as { id: string }).id}` : stable(x))

type Op =
  | { kind: 'set'; path: [string, string]; data: Plain; size: number }
  | { kind: 'update'; path: [string, string]; data: Plain; size: number }
  | { kind: 'delete'; path: [string, string]; size: number }

/**
 * Operaciones para pasar un documento de `old` a `cur`: si no existía, se crea entero;
 * si existía, solo se actualizan los campos que cambian (así dos dispositivos que tocan
 * campos distintos del mismo libro no se pisan) y las listas de sesiones se fusionan.
 */
function docOps(path: [string, string], old: Plain | undefined, cur: Plain): Op[] {
  if (!old) return [{ kind: 'set', path, data: cur, size: sizeOf(cur) }]
  const patch: Plain = {}
  let size = 0
  const extra: Op[] = []
  for (const k of new Set([...Object.keys(old), ...Object.keys(cur)])) {
    const a = old[k]
    const b = cur[k]
    if (same(a, b)) continue
    if (MERGED_ARRAYS.has(k) && Array.isArray(a) && Array.isArray(b)) {
      const before = new Set(a.map(itemKey))
      const after = new Set(b.map(itemKey))
      const added = b.filter((x) => !before.has(itemKey(x)))
      const removed = a.filter((x) => !after.has(itemKey(x)))
      if (added.length) {
        patch[k] = arrayUnion(...added)
        size += sizeOf(added)
      }
      if (removed.length) extra.push({ kind: 'update', path, data: { [k]: arrayRemove(...removed) }, size: sizeOf(removed) })
      continue
    }
    patch[k] = b === undefined ? deleteField() : b
    size += sizeOf(b) + k.length
  }
  return [...(Object.keys(patch).length ? [{ kind: 'update' as const, path, data: patch, size }] : []), ...extra]
}

export interface CloudLibrary {
  subscribe(onState: (s: LibraryState) => void, onError: (e: Error) => void): () => void
  save(prev: LibraryState, next: LibraryState): Promise<void>
}

export function cloudLibrary(uid: string): CloudLibrary {
  const col = (name: string) => collection(db, 'users', uid, name)
  const ref = (name: string, id: string) => doc(db, 'users', uid, name, id)
  const metaRef = doc(db, 'users', uid)

  return {
    subscribe(onState, onError) {
      let goals: Goals = {}
      let shelves: Shelf[] | null = null
      let books: Book[] | null = null
      let notes: Note[] | null = null
      let covers: Map<string, CoverDoc> | null = null
      let metaSeen = false

      const emit = () => {
        if (!metaSeen || !shelves || !books || !notes || !covers) return
        const c = covers
        onState({
          version: 2,
          goals,
          shelves: [...shelves].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
          books: books.map((b) => ({ ...b, ...c.get(b.id) })),
          notes: [...notes].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        })
      }
      const fail = (e: Error) => onError(e)
      const data = <T,>(d: { id: string; data(): DocumentData }) => ({ ...d.data(), id: d.id }) as T

      const unsubs = [
        onSnapshot(
          metaRef,
          (d) => {
            goals = (d.data()?.goals as Goals) ?? {}
            metaSeen = true
            emit()
          },
          fail,
        ),
        onSnapshot(col('shelves'), (s) => ((shelves = s.docs.map((d) => data<Shelf>(d))), emit()), fail),
        onSnapshot(col('books'), (s) => ((books = s.docs.map((d) => data<Book>(d))), emit()), fail),
        onSnapshot(col('notes'), (s) => ((notes = s.docs.map((d) => data<Note>(d))), emit()), fail),
        onSnapshot(col('covers'), (s) => ((covers = new Map(s.docs.map((d) => [d.id, d.data() as CoverDoc]))), emit()), fail),
      ]
      return () => unsubs.forEach((u) => u())
    },

    async save(prev, next) {
      const writes: Op[] = []
      const deletes: Op[] = []
      const del = (path: [string, string]) => deletes.push({ kind: 'delete', path, size: 64 })

      const diff = <T extends { id: string }>(name: string, a: T[], b: T[]) => {
        const before = new Map(a.map((x) => [x.id, x]))
        for (const item of b) {
          const old = before.get(item.id)
          before.delete(item.id)
          if (old !== item) writes.push(...docOps([name, item.id], old as unknown as Plain, item as unknown as Plain))
        }
        for (const id of before.keys()) del([name, id])
      }

      diff('shelves', prev.shelves, next.shelves)
      diff('notes', prev.notes, next.notes)

      const prevBooks = new Map(prev.books.map((b) => [b.id, b]))
      for (const book of next.books) {
        const old = prevBooks.get(book.id)
        prevBooks.delete(book.id)
        if (old === book) continue
        const [data, cover] = splitBook(book)
        const [oldData, oldCover] = old ? splitBook(old) : [undefined, {} as CoverDoc]
        writes.push(...docOps(['books', book.id], oldData, data))
        if (!same(oldCover, cover)) {
          if (hasCover(cover)) writes.push({ kind: 'set', path: ['covers', book.id], data: cover, size: sizeOf(cover) })
          else del(['covers', book.id])
        }
      }
      // Al borrar un libro se borra siempre su portada: otro dispositivo pudo ponerle una.
      for (const id of prevBooks.keys()) {
        del(['books', id])
        del(['covers', id])
      }

      const ops = [...writes, ...deletes]
      const metaChanged = !same(prev.goals, next.goals)
      if (!ops.length && !metaChanged) return

      // Lotes de como mucho 400 operaciones y ~8 MB (las portadas pesan).
      const batches: Op[][] = [[]]
      let bytes = 0
      for (const op of ops) {
        const cur = batches[batches.length - 1]
        if (cur.length && (cur.length >= MAX_OPS || bytes + op.size > MAX_BATCH_BYTES)) {
          batches.push([])
          bytes = 0
        }
        batches[batches.length - 1].push(op)
        bytes += op.size
      }

      const commit = (list: Op[], withMeta: boolean) => {
        const batch = writeBatch(db)
        // Sin merge: así una meta borrada desaparece también del servidor.
        if (withMeta) batch.set(metaRef, { version: 2, goals: next.goals })
        for (const op of list) {
          const r = ref(...op.path)
          if (op.kind === 'set') batch.set(r, op.data)
          else if (op.kind === 'update') batch.update(r, op.data)
          else batch.delete(r)
        }
        return batch.commit()
      }

      if (batches.length === 1) return commit(batches[0], metaChanged)
      // Cargas grandes (subir o restaurar una biblioteca): de una en una, primero las escrituras
      // y al final los borrados, y parando al primer fallo para no dejarla a medias.
      for (let i = 0; i < batches.length; i++) await commit(batches[i], i === 0 && metaChanged)
    },
  }
}
