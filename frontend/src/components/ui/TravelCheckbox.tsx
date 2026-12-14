import type { ReactNode } from 'react'
import './controls.css'

export default function TravelCheckbox({ children, checked, onChange, disabled = false, className = '' }: {
  children: ReactNode; checked: boolean; onChange: (value: boolean) => void; disabled?: boolean; className?: string
}) {
  return <label className={`tp-checkbox ${className}`} data-checked={checked}>
    <input type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)} disabled={disabled} />
    <span className="tp-checkbox-box" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2"><path d="m3 8 3.2 3.2L13 4.5" /></svg></span>
    <span>{children}</span>
  </label>
}
