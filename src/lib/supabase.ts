import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { PersistedPayload } from './types'

export type WardRow = {
  share_code: string
  name: string
  payload: PersistedPayload
  updated_at: string
}

let client: SupabaseClient | null = null
let lastUrl = ''
let lastKey = ''

export function supabaseConfigured(url: string, key: string): boolean {
  return url.startsWith('http') && key.length > 20
}

export function getSupabase(url: string, key: string): SupabaseClient | null {
  if (!supabaseConfigured(url, key)) {
    client = null
    return null
  }
  if (!client || lastUrl !== url || lastKey !== key) {
    client = createClient(url, key)
    lastUrl = url
    lastKey = key
  }
  return client
}

export async function fetchWard(
  url: string,
  key: string,
  shareCode: string,
): Promise<WardRow | null> {
  const sb = getSupabase(url, key)
  if (!sb) throw new Error('Brak konfiguracji Supabase')
  const { data, error } = await sb
    .from('ward_state')
    .select('share_code,name,payload,updated_at')
    .eq('share_code', shareCode)
    .maybeSingle()
  if (error) throw error
  return data as WardRow | null
}

export async function upsertWard(
  url: string,
  key: string,
  row: { share_code: string; name: string; payload: PersistedPayload },
): Promise<void> {
  const sb = getSupabase(url, key)
  if (!sb) throw new Error('Brak konfiguracji Supabase')
  const { error } = await sb.from('ward_state').upsert(
    {
      share_code: row.share_code,
      name: row.name,
      payload: row.payload,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'share_code' },
  )
  if (error) throw error
}

export function subscribeWard(
  url: string,
  key: string,
  shareCode: string,
  onRow: (row: WardRow) => void,
): () => void {
  const sb = getSupabase(url, key)
  if (!sb) return () => {}
  const channel = sb
    .channel(`ward:${shareCode}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'ward_state',
        filter: `share_code=eq.${shareCode}`,
      },
      (payload) => {
        const row = (payload.new ?? payload.old) as WardRow | null
        if (row?.payload) onRow(row)
      },
    )
    .subscribe()
  return () => {
    void sb.removeChannel(channel)
  }
}
