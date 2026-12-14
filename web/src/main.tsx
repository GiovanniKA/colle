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
    {import.meta.env.MODE === 'demo' && (
      <p className="bg-fill px-4 py-2 text-center text-footnote text-text">Demonstração: dados e preços inventados. Nada sai do seu navegador.</p>
    )}
    {token ? <PublicShop token={token} /> : <App />}
  </StrictMode>,
)
