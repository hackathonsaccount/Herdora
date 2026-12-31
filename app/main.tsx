import './globals.css'
import './launch.css'
import './grove.css'
import './one.css'
import './desk.css'
import './advanced.css'
import './hackathon.css'
import './clinic.css'
import './v9.css'

import './whole.css'
import { createRoot } from 'react-dom/client'
import App from './client-app'
createRoot(document.getElementById('root')!).render(
  <App initialPath={location.pathname + location.search} />,
)
