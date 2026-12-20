/** An answer from the backend that isn't a success, or no answer at all. */
export class ApiError extends Error {
  /** A message for each form field that's wrong. Empty when the problem isn't with what was entered. */
  readonly fields: Record<string, string>

  constructor(message: string, fields: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.fields = fields
  }
}

const notAnswering = "Accountable isn't answering. Check that it's still running, then try again."

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE'

/** Calls the backend, and turns every kind of failure into an ApiError with a plain message. */
export async function api<Result>(method: Method, path: string, body?: unknown): Promise<Result> {
  let response: Response
  let text: string
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    text = await response.text()
  } catch {
    throw new ApiError(notAnswering)
  }
  if (response.ok) return (text ? JSON.parse(text) : undefined) as Result

  const problem = readProblem(text)
  if (problem.errors) throw new ApiError('Some of the details need another look.', problem.errors)
  throw new ApiError(problem.message ?? notAnswering)
}

function readProblem(text: string): { errors?: Record<string, string>; message?: string } {
  try {
    return JSON.parse(text)
  } catch {
    return {}
  }
}
