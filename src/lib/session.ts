const SESSION_KEY = 'funeral-de-las-ideas:session-id'

export function getSessionId(): string {
  const existing = window.localStorage.getItem(SESSION_KEY)
  if (existing) return existing

  const sessionId = crypto.randomUUID()
  window.localStorage.setItem(SESSION_KEY, sessionId)
  return sessionId
}
