export function uid(): string {
  return crypto.randomUUID()
}

export function lockKey(personId: string, date: string): string {
  return `${personId}|${date}`
}

export function shareCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 6; i += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)]
  }
  return `ODDZIAL-${code}`
}

export function clientId(): string {
  const existing = localStorage.getItem('dyzurnik.clientId')
  if (existing) return existing
  const id = uid()
  localStorage.setItem('dyzurnik.clientId', id)
  return id
}
