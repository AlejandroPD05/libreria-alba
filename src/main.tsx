import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/yeseva-one/400.css'
import '@fontsource-variable/archivo/wght.css'
import '@fontsource-variable/archivo/wght-italic.css'
import '@fontsource/archivo-narrow/600.css'
import './styles.css'
import { AuthProvider } from './cloud/auth'
import { Root } from './Root'
import { initInstall } from './pwa'
import { initTheme } from './theme'

initTheme()
initInstall()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <Root />
    </AuthProvider>
  </StrictMode>,
)
