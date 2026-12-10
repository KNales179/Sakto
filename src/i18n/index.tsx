// The language choice and the `t()` lookup. The choice is stored on the device and shared by the app and the public page.
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { en, type Key } from './en.ts'
import { fil } from './fil.ts'
import { detectLang, format, type Lang } from './format.ts'

const STORE = 'sakto.lang'
const DICTS = { en, fil }

export function storedLang(): Lang | null {
  try {
    const v = localStorage.getItem(STORE)
    return v === 'en' || v === 'fil' ? v : null
  } catch {
    return null
  }
}

interface I18n {
  lang: Lang
  setLang(l: Lang): void
  t(key: Key, vars?: Record<string, string | number>): string
}

const Ctx = createContext<I18n | null>(null)

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => storedLang() ?? detectLang(navigator.languages ?? [navigator.language]))
  const setLang = useCallback((l: Lang) => {
    try {
      localStorage.setItem(STORE, l)
    } catch {
      /* private mode: the choice lasts this visit */
    }
    document.documentElement.lang = l === 'fil' ? 'fil' : 'en'
    setLangState(l)
  }, [])
  const value = useMemo<I18n>(() => ({ lang, setLang, t: (key, vars) => format(DICTS[lang][key], vars) }), [lang, setLang])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useI18n(): I18n {
  const v = useContext(Ctx)
  if (!v) throw new Error('useI18n outside LangProvider')
  return v
}
