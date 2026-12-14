import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import './controls.css'

export type SelectOption = { value: string; label: string }
export default function TravelSelect({ label, value, options, onChange, disabled = false, name }: {
  label: string; value: string; options: SelectOption[]; onChange: (value: string) => void; disabled?: boolean; name?: string
}) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const selected = options.findIndex(option => option.value === value)
  const [active, setActive] = useState(Math.max(0, selected))
  const [position, setPosition] = useState({ left: 0, top: 0, width: 0, maxHeight: 280 })
  const search = useRef({ text: '', time: 0 })

  useLayoutEffect(() => {
    if (!open) return
    const place = () => {
      const box = trigger.current!.getBoundingClientRect()
      const below = innerHeight - box.bottom - 12
      const above = box.top - 12
      const up = below < Math.min(260, options.length * 44 + 16) && above > below
      const maxHeight = Math.max(44, Math.min(280, up ? above : below))
      const height = Math.min(maxHeight, options.length * 44 + 16)
      const width = Math.min(innerWidth - 24, Math.max(180, box.width))
      setPosition({ left: Math.max(12, Math.min(box.left, innerWidth - width - 12)), top: up ? box.top - height - 6 : box.bottom + 6, width, maxHeight })
    }
    place()
    const outside = (event: PointerEvent) => { if (!trigger.current?.contains(event.target as Node) && !menu.current?.contains(event.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', outside)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => { document.removeEventListener('pointerdown', outside); window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true) }
  }, [open, options.length])
  useEffect(() => { if (disabled) setOpen(false) }, [disabled])
  useEffect(() => { if (open) menu.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' }) }, [active, open])

  function choose(index: number) {
    if (!disabled && options[index]) onChange(options[index].value)
    setOpen(false); trigger.current?.focus()
  }
  function keyboard(event: KeyboardEvent<HTMLButtonElement>) {
    const { key } = event
    if (key === 'Tab') { setOpen(false); return }
    if (key === 'Escape') { if (open) { event.preventDefault(); event.stopPropagation(); setOpen(false) }; return }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(key)) {
      event.preventDefault()
      setOpen(true)
      setActive(previous => !open ? Math.max(0, selected) : key === 'Home' ? 0 : key === 'End' ? options.length - 1 : (previous + (key === 'ArrowDown' ? 1 : -1) + options.length) % options.length)
    } else if (key === 'Enter' || key === ' ') {
      event.preventDefault()
      if (open) choose(active)
      else { setActive(Math.max(0, selected)); setOpen(true) }
    } else if (key.length === 1) {
      const now = Date.now()
      search.current = { text: (now - search.current.time < 700 ? search.current.text : '') + key.toLocaleLowerCase(), time: now }
      const index = options.findIndex(option => option.label.toLocaleLowerCase().startsWith(search.current.text))
      if (index >= 0) { event.preventDefault(); setActive(index); setOpen(true) }
    }
  }

  return <span className="tp-select">
    {name && <input type="hidden" name={name} value={value} />}
    <button ref={trigger} className="tp-select-trigger" type="button" role="combobox" aria-label={label} aria-expanded={open} aria-controls={`${id}-list`} aria-haspopup="listbox" aria-activedescendant={open ? `${id}-${active}` : undefined} disabled={disabled}
      onKeyDown={keyboard} onClick={() => { setActive(Math.max(0, selected)); setOpen(!open) }}>
      <span>{options[selected]?.label ?? '선택해 주세요'}</span><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m5 7.5 5 5 5-5" /></svg>
    </button>
    {open && createPortal(<div ref={menu} id={`${id}-list`} className="tp-select-menu" role="listbox" aria-label={label} style={position} onMouseDown={event => event.preventDefault()}>
      {options.map((option, index) => <div key={option.value} id={`${id}-${index}`} role="option" aria-selected={option.value === value} data-index={index} data-active={active === index} className="tp-select-option" onPointerMove={() => setActive(index)} onClick={() => choose(index)}>
        <span>{option.label}</span>{option.value === value && <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="m4 10 4 4 8-8" /></svg>}
      </div>)}
    </div>, document.body)}
  </span>
}
