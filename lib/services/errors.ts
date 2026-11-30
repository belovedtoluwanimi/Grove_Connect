/** An expected, user-facing failure (validation, permission, business rule). Safe to show. */
export class ServiceError extends Error {
  constructor(
    message: string,
    public readonly code: string = 'invalid',
    public readonly fieldErrors?: Record<string, string[] | undefined>,
  ) {
    super(message)
  }
}

export type ActionResult<T = unknown> =
  | { ok: true; message?: string; data?: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> }

/** Runs a server-action body, converting ServiceErrors to results and hiding unexpected errors. */
export async function runAction<T>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await fn()
  } catch (error) {
    if (error instanceof ServiceError) return { ok: false, error: error.message, fieldErrors: error.fieldErrors }
    if (error instanceof Error && error.name === 'AuthError') return { ok: false, error: error.message }
    // Re-throw Next.js control-flow errors (redirect/notFound).
    if (error && typeof error === 'object' && 'digest' in error) throw error
    console.error('Unexpected action error', error)
    return { ok: false, error: 'Something went wrong on our side. Please try again.' }
  }
}
