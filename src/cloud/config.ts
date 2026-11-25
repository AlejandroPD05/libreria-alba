/** Configuración de Firebase leída de las variables VITE_FIREBASE_* (ver .env.example). */
const env = import.meta.env

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  appId: env.VITE_FIREBASE_APP_ID as string | undefined,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
}

/** Usar los emuladores locales de Firebase (npm run emulators). */
export const useEmulators = env.VITE_FIREBASE_EMULATORS === 'true'

/** Sin configuración, la app funciona como antes: solo en este navegador y sin cuentas. */
export const cloudEnabled = !!(firebaseConfig.apiKey && firebaseConfig.projectId)
