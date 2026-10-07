import { useState } from 'react'
import { SearchField } from './ui'

export function SearchBar({ onSearch }: { onSearch: (text: string) => void }) {
  const [text, setText] = useState('')
  return <SearchField value={text} onChange={setText} placeholder="Nome ou número da carta" onSubmit={() => onSearch(text)} />
}
