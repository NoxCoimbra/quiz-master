import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/titan-one'
import '@fontsource/nunito/400.css'
import '@fontsource/nunito/700.css'
import '@fontsource/nunito/900.css'
import './index.css'
import { setLang } from './i18n'
import { initRoom } from './net/room'

// O idioma vem do servidor (QUIZ_LANG) e tem de estar definido ANTES de a
// árvore da app ser importada: t() é chamado em constantes de módulo. Por isso
// a app entra por import dinâmico, depois do /api/server-info. Se o pedido
// falhar ou demorar, arranca em português (o comportamento de sempre).
async function fetchServerInfo() {
  try {
    const res = await fetch('/api/server-info', { signal: AbortSignal.timeout(3000) })
    return await res.json()
  } catch {
    return { lang: 'pt', online: new URLSearchParams(window.location.search).has('room') }
  }
}

async function boot() {
  const info = await fetchServerInfo()
  setLang(info.lang)
  initRoom(info)
  const [{ bindSocket }, { bindClock }, { socket }, { default: App }] = await Promise.all([
    import('./state/bindSocket'),
    import('./net/clock'),
    import('./net/socket'),
    import('./App.jsx'),
  ])
  bindSocket()
  bindClock()
  socket.connect()
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

boot()
