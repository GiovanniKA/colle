import { useState } from 'react'

/** A choice remembered on this device (one of `allowed`), like the grid/list view. */
export function useStored<T extends string>(key: string, fallback: T, allowed: readonly T[]): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = localStorage.getItem(key) as T | null
      return stored && allowed.includes(stored) ? stored : fallback
    } catch {
      return fallback
    }
  })
  const update = (next: T) => {
    setValue(next)
    try {
      localStorage.setItem(key, next)
    } catch {
      // Storage blocked (private mode): the choice just isn't remembered.
    }
  }
  return [value, update]
}
