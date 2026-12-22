import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

/**
 * MezTap language layer (Decisions D-21).
 * Roman Urdu is the default app language, English is one toggle away.
 * The choice is stored on the device only, per device, so a waiter phone
 * and the owner phone can differ. Documentation stays English.
 *
 * Usage: const { t } = useLang(); t('Send to Kitchen', 'Kitchen mein bhejo')
 * The first argument is the English text and acts as the translation key.
 * Cafe-standard words stay the same in both languages: Order, Table,
 * Kitchen, Bill, Menu, Cash, Card, Discount, Hisaab.
 */
export type Language = 'ur' | 'en'

const STORAGE_KEY = 'meztap-language'

interface LangStore {
  lang: Language
  setLang: (lang: Language) => void
  t: (english: string, romanUrdu: string) => string
}

const LangContext = createContext<LangStore | null>(null)

function initialLanguage(): Language {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'ur'
  } catch {
    return 'ur'
  }
}

export function LanguageProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [lang, setLangState] = useState<Language>(initialLanguage)

  useEffect(() => {
    if (typeof document !== 'undefined') document.documentElement.lang = lang
  }, [lang])

  const setLang = useCallback((next: Language) => {
    setLangState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Storage can be unavailable in private mode. Language still applies
      // for this session.
    }
  }, [])

  const t = useCallback(
    (english: string, romanUrdu: string): string => (lang === 'ur' ? romanUrdu : english),
    [lang],
  )

  const value = useMemo<LangStore>(() => ({ lang, setLang, t }), [lang, setLang, t])

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>
}

export function useLang(): LangStore {
  const store = useContext(LangContext)
  if (!store) throw new Error('useLang must be used inside LanguageProvider')
  return store
}

/** Small two-option language toggle. Labels stay readable in both modes. */
export function LanguageToggle({ className = '' }: Readonly<{ className?: string }>) {
  const { lang, setLang } = useLang()
  const base = 'min-h-12 rounded-full px-4 text-sm font-semibold'
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border border-deep/15 bg-white p-1 ${className}`}>
      <button
        type="button"
        aria-pressed={lang === 'ur'}
        onClick={() => setLang('ur')}
        className={`${base} ${lang === 'ur' ? 'bg-deep text-cream' : 'text-ink'}`}
      >
        Roman Urdu
      </button>
      <button
        type="button"
        aria-pressed={lang === 'en'}
        onClick={() => setLang('en')}
        className={`${base} ${lang === 'en' ? 'bg-deep text-cream' : 'text-ink'}`}
      >
        English
      </button>
    </span>
  )
}
