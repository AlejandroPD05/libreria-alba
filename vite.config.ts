import { readFileSync } from 'node:fs'
import { CHANGELOG } from './src/changelog'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// La versión de package.json tiene que tener su entrada en las novedades (src/changelog.ts).
const pkgVersion = (JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }).version
if (!pkgVersion.startsWith(`${CHANGELOG[0].version}.`)) {
  throw new Error(`package.json dice ${pkgVersion} y la última novedad es la ${CHANGELOG[0].version}: añade su entrada en src/changelog.ts`)
}

export default defineConfig({
  plugins: [
    react(),
    // App instalable: manifiesto, iconos y un service worker que guarda la app para abrirla sin conexión.
    // Los datos no pasan por aquí: Firestore ya guarda su propia copia en el dispositivo.
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'La librería de Alba',
        short_name: 'Librería',
        description: 'Tu biblioteca personal: estanterías, registro de lectura, notas y estadísticas.',
        lang: 'es',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#f6e9d5',
        theme_color: '#f6e9d5',
        categories: ['books', 'lifestyle', 'productivity'],
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Solo las letras latinas de las fuentes: el resto no se usa y pesaría en la primera instalación.
        // Las letras de los temas no van en el precaché: solo se bajan (y se guardan) si se usa el tema.
        globIgnores: ['**/*cyrillic*', '**/*vietnamese*', '**/*greek*', '**/cormorant-garamond-*', '**/oswald-*'],
        navigateFallback: '/index.html',
        // Rutas reservadas de Firebase (inicio de sesión): nunca desde la caché.
        navigateFallbackDenylist: [/^\/__\//],
        cleanupOutdatedCaches: true,
        // Las portadas de Google Books se guardan como enlace (no dejan copiarse) y se cachean al verlas.
        // Solo las de libros guardados (llevan libreria=1, ver SAVED_COVER_MARK); no las miniaturas de búsqueda.
        // Son respuestas opacas: el navegador cuenta varios MB por cada una, de ahí el tope.
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.origin === self.location.origin && /\/assets\/(cormorant-garamond|oswald)-.*\.(woff2|css)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'letras-de-temas',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          {
            urlPattern: ({ url }) => url.hostname === 'books.google.com' && url.searchParams.has('libreria'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'portadas-google-books',
              expiration: { maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 365, purgeOnQuotaError: true },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
        // La primera visita queda bajo el service worker sin tener que recargar.
        clientsClaim: true,
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
    }),
  ],
  build: {
    // El SDK de Firebase va en su propio trozo y solo se descarga al usar cuentas.
    chunkSizeWarningLimit: 700,
  },
})
