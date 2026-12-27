import React, { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown, Palette } from 'lucide-react'

export const THEME_COLORS = [
  { id: 'navy', label: 'Navy Blue', colors: ['#00004D', '#00005A'] },
  { id: 'emerald', label: 'Forest Emerald', colors: ['#064E3B', '#059669'] },
  { id: 'plum', label: 'Royal Plum', colors: ['#311042', '#6D28D9'] },
  { id: 'teal', label: 'Ocean Teal', colors: ['#0F4C5C', '#00A896'] }
]

export function normalizeThemeColor(value) {
  return THEME_COLORS.some(theme => theme.id === value) ? value : 'navy'
}

export default function ThemeColorDropdown({ value, onChange, displayMode }) {
  const [open, setOpen] = useState(false)
  const wrapperRef = useRef(null)
  const triggerRef = useRef(null)
  const menuId = useId()
  const selected = THEME_COLORS.find(theme => theme.id === value) || THEME_COLORS[0]

  useEffect(() => {
    if (!open) return
    const handlePointerDown = event => {
      if (!wrapperRef.current?.contains(event.target)) setOpen(false)
    }
    const handleKeyDown = event => {
      if (event.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  return (
    <div className="theme-color-dropdown" ref={wrapperRef}>
      <button
        ref={triggerRef}
        type="button"
        className="theme-color-trigger"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen(current => !current)}
      >
        <Palette size={17} aria-hidden="true" />
        <span>Theme: {selected.label}</span>
        <span className="theme-color-dots" aria-hidden="true">
          {THEME_COLORS.map(theme => <span key={theme.id} style={{ backgroundColor: theme.colors[0] }} />)}
        </span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && (
        <div className="theme-color-menu" id={menuId}>
          <div className="theme-color-heading" id={`${menuId}-heading`}>Choose theme color</div>
          <div role="group" aria-labelledby={`${menuId}-heading`}>
            {THEME_COLORS.map(theme => (
              <button
                type="button"
                key={theme.id}
                className="theme-color-option"
                aria-pressed={theme.id === selected.id}
                onClick={() => {
                  onChange(theme.id)
                  setOpen(false)
                  triggerRef.current?.focus()
                }}
              >
                <span className="theme-color-previews" aria-hidden="true">
                  {theme.colors.map(color => <span key={color} style={{ backgroundColor: color }} />)}
                </span>
                <span>{theme.label}</span>
                {theme.id === selected.id && <Check size={17} className="theme-color-check" aria-hidden="true" />}
              </button>
            ))}
          </div>
          <div className="theme-color-footer">
            <span><Check size={14} aria-hidden="true" /> Theme applies across platform</span>
            <span>Designed for WCAG AA contrast</span>
            {displayMode === 'contrast' && <span>High contrast mode retains its colors.</span>}
          </div>
        </div>
      )}
    </div>
  )
}
