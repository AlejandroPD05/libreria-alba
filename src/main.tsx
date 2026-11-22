import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/cormorant-garamond'
import '@fontsource-variable/cormorant-garamond/wght-italic.css'
import '@fontsource-variable/eb-garamond'
import '@fontsource-variable/eb-garamond/wght-italic.css'
import './styles.css'
import App from './App'
import { LibraryProvider } from './store'
import { TimerProvider } from './components/Timer'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LibraryProvider>
      <TimerProvider>
        <App />
      </TimerProvider>
    </LibraryProvider>
  </StrictMode>,
)
