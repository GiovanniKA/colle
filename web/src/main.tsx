import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { PublicShop } from './components/PublicShop'
import { applyTheme, readTheme } from './lib/appearance'
import { shopToken } from './shop/api'

applyTheme(readTheme(), false)

// A shop link shows only the shop page: the app never renders, so none of its calls run.
const token = shopToken(window.location.pathname)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {token ? <PublicShop token={token} /> : <App />}
  </StrictMode>,
)
