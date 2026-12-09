import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'blobatar/motion.css'
import 'blobatar/gaze.css'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
