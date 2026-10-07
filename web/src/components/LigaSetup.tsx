import { useEffect, useRef, useState } from 'react'
import { ligaBookmarklet } from '../prices/liga'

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
    <details className="mt-8 rounded-2xl bg-surface p-4">
      <summary className="cursor-pointer font-display text-lg font-semibold">Favorito "Salvar preço" (Liga e MYP)</summary>
      <div className="mt-2 space-y-2 text-sm text-muted">
        <p>
          A Liga não deixa robôs lerem os preços, então eles vêm pelo seu navegador: abra a página da carta na Liga e toque no
          favorito <strong className="text-text">Salvar preço</strong>. Ele traz o menor, o médio e o maior preço das lojas de
          cada versão, os mesmos que aparecem na tela da Liga.
        </p>
        <p>
          O mesmo favorito funciona na <strong className="text-text">MYP</strong>, para cartas sem preço na Liga: abra a carta no
          app, toque em "Ver na MYP", ache a carta lá e toque no favorito. Conta só loja e vendedor certificado, em NM, inglês
          ou português.
        </p>
        <p>
          <strong className="text-text">No computador:</strong> arraste este botão para a barra de favoritos:{' '}
          <a ref={link} className="inline-block rounded-lg bg-accent px-3 py-1.5 font-semibold text-on-accent" onClick={(e) => e.preventDefault()}>
            Salvar preço
          </a>
        </p>
        <p>
          <strong className="text-text">No celular:</strong> crie um favorito de qualquer página, edite-o, troque o nome para
          "Salvar preço" e cole no endereço o código copiado aqui:{' '}
          <button type="button" onClick={copy} className="rounded-lg border border-border px-3 py-1.5 font-semibold text-accent">
            {copied ? 'Copiado ✓' : 'Copiar código'}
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
