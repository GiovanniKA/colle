import { useEffect, useRef, useState } from 'react'
import { ligaBookmarklet } from '../prices/liga'
import { Chevron } from './ui'

/** How to install the "Salvar preço" favorite that brings Liga prices into the app. */
export function LigaSetup() {
  const link = useRef<HTMLAnchorElement>(null)
  const code = ligaBookmarklet(window.location.origin)
  const [copied, setCopied] = useState(false)

  // React blocks javascript: links in JSX, so the favorite's address is set directly.
  useEffect(() => {
    link.current?.setAttribute('href', code)
  }, [code])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  return (
    <details className="group mt-8 rounded-2xl bg-surface px-4 py-3">
      <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-3 text-[17px] [&::-webkit-details-marker]:hidden">
        Favorito "Salvar preço"
        <Chevron />
      </summary>
      <div className="mt-2 space-y-2 text-[15px] text-muted">
        <p>
          A Liga não deixa robôs lerem os preços, então eles vêm pelo seu navegador: abra a página da carta (ou do lacrado) na
          Liga e toque no favorito <strong className="text-text">Salvar preço</strong>. Ele traz o menor preço das lojas.
        </p>
        <p>
          O mesmo favorito funciona na <strong className="text-text">MYP</strong>, para cartas sem preço na Liga: abra a carta no
          app, toque em "Abrir na MYP", ache a carta lá e toque no favorito. Conta só loja e vendedor certificado, em NM, inglês
          ou português.
        </p>
        <p>
          <strong className="text-text">No computador:</strong> arraste este botão para a barra de favoritos:{' '}
          <a ref={link} className="inline-block rounded-full bg-accent px-3.5 py-1.5 font-semibold text-on-accent" onClick={(e) => e.preventDefault()}>
            Salvar preço
          </a>
        </p>
        <p>
          <strong className="text-text">No celular:</strong> crie um favorito de qualquer página, edite-o, troque o nome para
          "Salvar preço" e cole no endereço o código copiado aqui:{' '}
          <button type="button" onClick={copy} className="rounded-full bg-fill px-3.5 py-1.5 font-semibold text-accent">
            {copied ? 'Copiado' : 'Copiar código'}
          </button>
        </p>
        <p>
          No iPhone, o favorito abre o app no Safari, que guarda a chave separado do app instalado na tela inicial: na
          primeira vez, digite a chave de novo por lá.
        </p>
      </div>
    </details>
  )
}
