import { useState } from 'react'

export type ViewMode = 'grid' | 'list'
const STORAGE_KEY = 'viewMode'

function readStored(): ViewMode {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'list' ? 'list' : 'grid'
  } catch {
    return 'grid'
  }
}

export function useViewMode(): [ViewMode, (mode: ViewMode) => void] {
  const [mode, setMode] = useState<ViewMode>(readStored)
  const update = (next: ViewMode) => {
    setMode(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Storage blocked (private mode): the choice just isn't remembered.
    }
  }
  return [mode, update]
}
