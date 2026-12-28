import { useState, type MouseEvent } from 'react'
import { flushSync } from 'react-dom'

export function ThemeSwitch() {
  const root = document.documentElement
  const [dark, setDark] = useState(root.dataset.theme === 'dark')
  function toggle(event: MouseEvent<HTMLButtonElement>) {
    const theme = dark ? 'light' : 'dark'
    function apply() {
      root.dataset.theme = theme
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', dark ? '#ffffff' : '#131522')
      flushSync(() => setDark(!dark))
      try {
        localStorage.setItem('relay.theme', theme)
      } catch {
        /* Session-only when storage is disabled. */
      }
    }
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      apply()
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    const x = rect.left + rect.width / 2,
      y = rect.top + rect.height / 2
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    root.style.setProperty('--origin', x + 'px ' + y + 'px')
    root.style.setProperty('--reach', radius + 'px')
    document.startViewTransition(apply)
  }
  return (
    <button
      className="theme"
      role="switch"
      aria-checked={dark}
      aria-label="Dark mode"
      title={dark ? 'Use light mode' : 'Use dark mode'}
      onClick={toggle}
    >
      <svg viewBox="0 0 68 34" aria-hidden="true">
        <g className="stars" fill="white">
          <path d="M15 8q0 4 4 4-4 0-4 4 0-4-4-4 4 0 4-4M29 14q0 5 5 5-5 0-5 5 0-5-5-5 5 0 5-5" />
          <circle cx="21" cy="23" r="1" />
          <circle cx="9" cy="20" r=".8" />
          <circle cx="26" cy="7" r=".8" />
          <circle cx="36" cy="12" r="1" />
        </g>
        <g className="clouds" fill="white">
          <path opacity=".55" d="M23 32Q24 22 33 23Q34 14 44 17Q47 8 57 11Q60 6 70 8V36H24Z" />
          <path d="M20 34Q28 25 38 28Q40 21 48 23Q51 15 60 18Q63 12 70 15V36Z" />
        </g>
      </svg>
      <span aria-hidden="true" className="orb" />
    </button>
  )
}
