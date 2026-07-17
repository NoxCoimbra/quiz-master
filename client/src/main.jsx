import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/titan-one'
import '@fontsource/nunito/400.css'
import '@fontsource/nunito/700.css'
import '@fontsource/nunito/900.css'
import './index.css'
import { bindSocket } from './state/bindSocket'
import App from './App.jsx'

bindSocket()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
