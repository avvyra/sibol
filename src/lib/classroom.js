// The browser side of the classroom laptop (api/classroom.js). The laptop is always the
// address the app was opened from; the installed app on the internet has none, and then
// every request ends as 'unreachable', the same as a laptop that is off.

const TIMEOUT_MS = 8000
// The laptop answered, but there is no classroom behind this address.
const NO_CLASSROOM = new Set(['classroom_only', 'classroom_unavailable'])

// code: 'unreachable', or the error code of the laptop. `wait` also has `seconds`.
export class ClassroomError extends Error {
  constructor(code, details = {}) {
    super(code)
    this.code = code
    this.seconds = details.seconds
    this.field = details.field
  }
}

export async function askClassroom(route, body = {}, token = null, { fetchImpl = fetch, timeout = TIMEOUT_MS } = {}) {
  let res
  let data
  try {
    res = await fetchImpl(`/api/classroom/${route}`, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    })
    data = await res.json()
  } catch {
    throw new ClassroomError('unreachable') // off, too far away, or not a classroom laptop
  }
  if (res.ok && data && typeof data === 'object') return data
  const code = typeof data?.error === 'string' ? data.error : 'unreachable'
  throw new ClassroomError(NO_CLASSROOM.has(code) ? 'unreachable' : code, data)
}
