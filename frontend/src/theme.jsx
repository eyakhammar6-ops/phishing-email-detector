import { createContext, useContext, useEffect, useState } from 'react'

const KEY = 'phishguard_theme'
const ThemeContext = createContext({ theme: 'system', setTheme: () => {}, dark: false })

function read() {
  try { return localStorage.getItem(KEY) || 'system' } catch { return 'system' }
}

/** Light / dark / system theme. Adds the "dark" class to <html> (Tailwind dark: variant). */
export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(read)
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (e) => setSystemDark(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const dark = theme === 'dark' || (theme === 'system' && systemDark)
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    try { localStorage.setItem(KEY, theme) } catch { /* private mode */ }
  }, [dark, theme])

  return <ThemeContext.Provider value={{ theme, setTheme, dark }}>{children}</ThemeContext.Provider>
}

export const useTheme = () => useContext(ThemeContext)
