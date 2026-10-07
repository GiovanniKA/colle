import { useState, type FormEvent } from 'react'

export function SearchBar({ onSearch }: { onSearch: (text: string) => void }) {
  const [text, setText] = useState('')

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    // Closes the phone keyboard so the results are visible.
    event.currentTarget.querySelector('input')?.blur()
    onSearch(text)
  }

  return (
    <form role="search" onSubmit={submit} className="flex gap-2">
      <input
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        aria-label="Nome ou número da carta"
        placeholder="Nome ou número da carta"
        value={text}
        onChange={(event) => setText(event.target.value)}
        className="min-w-0 flex-1 rounded-xl border border-border bg-surface px-4 py-3 text-base text-text placeholder:text-muted focus:border-accent focus:outline-none"
      />
      <button
        type="submit"
        className="rounded-xl bg-accent px-5 py-3 font-semibold text-on-accent active:scale-[0.97]"
      >
        Buscar
      </button>
    </form>
  )
}
