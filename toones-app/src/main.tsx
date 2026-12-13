import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/tokens.css'
import './styles/brand.css'
import './index.css'
import App from './App.tsx'
import { installUiZoom } from './components/lib/uiZoom'

installUiZoom()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
