export type AzureTokenProvider = () => Promise<string>

type FetchLike = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>

export function createAzureBearerFetch(
  tokenProvider: AzureTokenProvider,
  fetchImpl: FetchLike = globalThis.fetch
): FetchLike {
  return async (input, init) => {
    const headers = new Headers(
      input instanceof Request ? input.headers : undefined
    )
    new Headers(init?.headers).forEach((value, key) => {
      headers.set(key, value)
    })
    headers.set("Authorization", `Bearer ${await tokenProvider()}`)

    return fetchImpl(input, { ...init, headers })
  }
}

export function getAzureFoundryAuth(options: {
  apiKey?: string
  fetchImpl?: FetchLike
  tokenProvider?: AzureTokenProvider
}) {
  const apiKey = options.apiKey?.trim()
  if (apiKey) {
    return {
      apiKey,
      headers: { "api-key": apiKey },
    }
  }

  if (!options.tokenProvider) {
    throw new Error(
      "Azure Foundry requires AZURE_OPENAI_API_KEY, OPENAI_API_KEY, or a Microsoft Entra token provider."
    )
  }

  return {
    apiKey: "azure-entra-token-injected-by-fetch",
    fetch: createAzureBearerFetch(options.tokenProvider, options.fetchImpl),
  }
}
