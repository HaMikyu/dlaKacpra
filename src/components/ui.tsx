import type { ReactNode } from 'react'

export function Modal(props: {
  title: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-ink/40 p-4 pt-[8vh] no-print">
      <button className="absolute inset-0 cursor-default" onClick={props.onClose} aria-label="Zamknij" />
      <div
        className={`relative w-full rounded-2xl border border-rule bg-paper p-5 shadow-none ${props.wide ? 'max-w-2xl' : 'max-w-md'}`}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="font-serif text-2xl text-ink">{props.title}</h2>
          <button
            type="button"
            onClick={props.onClose}
            className="rounded-lg px-2 py-1 text-sm text-ink-soft hover:bg-paper-2"
          >
            Zamknij
          </button>
        </div>
        {props.children}
      </div>
    </div>
  )
}

export function Field(props: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-medium uppercase tracking-wide text-ink-soft">{props.label}</span>
      {props.children}
    </label>
  )
}

export const inputClass =
  'w-full rounded-lg border border-rule bg-white px-3 py-2 text-sm text-ink outline-none focus:border-copper'

export const btnPrimary =
  'rounded-lg bg-copper px-3 py-2 text-sm font-medium text-white hover:bg-copper-dark disabled:opacity-50'

export const btnGhost =
  'rounded-lg border border-rule bg-white px-3 py-2 text-sm font-medium text-ink hover:bg-paper-2'
