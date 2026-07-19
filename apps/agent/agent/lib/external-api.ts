export function requiredServerSecret(name: string) {
  const value = process.env[name]?.trim()
  if (!value) {
    throw new Error(`${name} is not configured.`)
  }
  return value
}

export function isServerSecretConfigured(name: string) {
  return Boolean(process.env[name]?.trim())
}

export function createBoundedSignal(
  parentSignal: AbortSignal,
  timeoutMs = 12_000
) {
  return AbortSignal.any([parentSignal, AbortSignal.timeout(timeoutMs)])
}

export async function readJsonResponse(response: Response) {
  if (!response.ok) {
    if (response.status === 429) {
      throw new Error("The external service is temporarily rate limited.")
    }
    throw new Error(`The external service returned status ${response.status}.`)
  }

  return response.json() as Promise<unknown>
}
