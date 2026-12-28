import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './fonts.css'
import './index.css'
import { setUpInstall } from './lib/install'

setUpInstall()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
