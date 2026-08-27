import { useState } from 'react'
import {
  connectAndPush,
  joinWard,
  newShareCode,
  saveSettings,
  setSlots,
  setWardName,
} from '../lib/store'
import { supabaseConfigured } from '../lib/supabase'
import type { AppState } from '../lib/types'
import { btnGhost, btnPrimary, Field, inputClass } from './ui'

export function SettingsView(props: { state: AppState }) {
  const { state } = props
  const [url, setUrl] = useState(state.settings.supabaseUrl)
  const [key, setKey] = useState(state.settings.supabaseKey)
  const [maxConsecutive, setMaxConsecutive] = useState(String(state.settings.maxConsecutive))
  const [joinCode, setJoinCode] = useState('')
  const [message, setMessage] = useState<string | null>(null)

  const configured = supabaseConfigured(url, key)

  async function saveAndPush() {
    saveSettings({
      supabaseUrl: url.trim(),
      supabaseKey: key.trim(),
      maxConsecutive: Number(maxConsecutive) || 5,
    })
    setMessage('Zapisano lokalnie.')
    if (supabaseConfigured(url.trim(), key.trim())) {
      try {
        await connectAndPush()
        setMessage('Połączono z Supabase. Grafik leci na chmurę.')
      } catch (err) {
        setMessage(err instanceof Error ? err.message : 'Błąd zapisu')
      }
    }
  }

  async function join() {
    try {
      saveSettings({
        supabaseUrl: url.trim(),
        supabaseKey: key.trim(),
        maxConsecutive: Number(maxConsecutive) || 5,
      })
      await joinWard(joinCode)
      setMessage(`Dołączono do ${joinCode.trim().toUpperCase()}.`)
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Nie udało się dołączyć')
    }
  }

  return (
    <div className="max-w-2xl space-y-8">
      <header>
        <h1 className="font-serif text-3xl">Ustawienia</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Apka działa offline w przeglądarce. Supabase jest po to, żeby oddziałowa i kolega mieli ten
          sam grafik.
        </p>
      </header>

      <section className="space-y-3 rounded-xl border border-rule bg-white p-4">
        <h2 className="font-serif text-xl">Oddział</h2>
        <Field label="Nazwa">
          <input className={inputClass} value={state.wardName} onChange={(e) => setWardName(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Stanowiska dzień">
            <input
              className={inputClass}
              type="number"
              min={1}
              max={20}
              value={state.daySlots}
              onChange={(e) => setSlots(Number(e.target.value), state.nightSlots)}
            />
          </Field>
          <Field label="Stanowiska noc">
            <input
              className={inputClass}
              type="number"
              min={1}
              max={20}
              value={state.nightSlots}
              onChange={(e) => setSlots(state.daySlots, Number(e.target.value))}
            />
          </Field>
        </div>
        <p className="text-xs text-ink-soft">
          6 + 5 = 11 stanowisk na dobę. 31 dni → 341, 30 dni → 330, luty 28 → 308.
        </p>
        <Field label="Max dni pracy pod rząd">
          <input
            className={inputClass}
            type="number"
            min={3}
            max={8}
            value={maxConsecutive}
            onChange={(e) => setMaxConsecutive(e.target.value)}
          />
        </Field>
        <Field label="Kod oddziału (do synchronizacji)">
          <div className="flex gap-2">
            <input className={inputClass} readOnly value={state.shareCode} />
            <button type="button" className={btnGhost} onClick={newShareCode}>
              Nowy
            </button>
          </div>
        </Field>
      </section>

      <section className="space-y-3 rounded-xl border border-rule bg-white p-4">
        <h2 className="font-serif text-xl">Supabase</h2>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-ink-soft">
          <li>Załóż darmowy projekt na supabase.com</li>
          <li>
            SQL Editor → wklej plik <code className="rounded bg-paper-2 px-1">supabase/schema.sql</code>
          </li>
          <li>Settings → API → Project URL i anon public key, wklej poniżej</li>
          <li>Zapisz i wyślij. Drugiej osobie dajesz URL, klucz i kod oddziału.</li>
        </ol>
        <Field label="Project URL">
          <input
            className={inputClass}
            placeholder="https://xxxx.supabase.co"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        </Field>
        <Field label="anon public key">
          <input
            className={inputClass}
            placeholder="eyJ..."
            value={key}
            onChange={(e) => setKey(e.target.value)}
          />
        </Field>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btnPrimary} onClick={() => void saveAndPush()}>
            Zapisz i synchronizuj
          </button>
          <span className="self-center text-xs text-ink-soft">
            {configured ? `status: ${state.sync.status}` : 'tryb lokalny'}
            {state.sync.error ? ` · ${state.sync.error}` : ''}
          </span>
        </div>
        <div className="border-t border-rule pt-3">
          <Field label="Dołącz do istniejącego oddziału">
            <div className="flex gap-2">
              <input
                className={inputClass}
                placeholder="ODDZIAL-XXXXXX"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
              />
              <button type="button" className={btnGhost} onClick={() => void join()}>
                Dołącz
              </button>
            </div>
          </Field>
        </div>
        {message ? <p className="text-sm text-copper">{message}</p> : null}
      </section>
    </div>
  )
}
