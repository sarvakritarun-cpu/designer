type AzureFoundryEnv = Record<string, string | undefined>
type AzureTokenCredential = {
  getToken(scope: string): Promise<{ token: string } | null>
}
type AzureIdentityModule = typeof import("@azure/identity")

const AZURE_FOUNDRY_TOKEN_SCOPE = "https://ai.azure.com/.default"
const ENTRA_AUTH_MODES = new Set(["entra", "azure-ad", "bearer"])

function isEntraAuthMode(env: AzureFoundryEnv = process.env) {
  const mode = env.AZURE_FOUNDRY_AUTH_MODE?.trim().toLowerCase()
  return Boolean(mode && ENTRA_AUTH_MODES.has(mode))
}

async function createDefaultAzureCredential(): Promise<AzureTokenCredential> {
  const importAzureIdentity = new Function(
    "specifier",
    "return import(specifier)"
  ) as (specifier: string) => Promise<AzureIdentityModule>
  const { DefaultAzureCredential } =
    await importAzureIdentity("@azure/identity")
  return new DefaultAzureCredential()
}

function createAzureFoundryBearerFetch(
  credential: AzureTokenCredential | undefined,
  scope = AZURE_FOUNDRY_TOKEN_SCOPE
) {
  return async (input: RequestInfo | URL, init?: RequestInit) => {
    const resolvedCredential =
      credential ?? (await createDefaultAzureCredential())
    const token = await resolvedCredential.getToken(scope)
    if (!token?.token) {
      throw new Error(
        "Azure Foundry Entra authentication did not return a token."
      )
    }

    const headers = new Headers(init?.headers)
    headers.set("authorization", `Bearer ${token.token}`)
    headers.delete("api-key")

    return fetch(input, { ...init, headers })
  }
}

export function getAzureFoundryAuth(
  apiKey?: string,
  env: AzureFoundryEnv = process.env,
  credential?: AzureTokenCredential
) {
  if (isEntraAuthMode(env)) {
    return {
      apiKey: "azure-entra-token-provider",
      fetch: createAzureFoundryBearerFetch(credential),
    }
  }

  const configuredApiKey = apiKey?.trim()
  if (!configuredApiKey) {
    throw new Error(
      "Azure Foundry requires AZURE_OPENAI_API_KEY, OPENAI_API_KEY, or AZURE_FOUNDRY_AUTH_MODE=entra."
    )
  }

  return {
    apiKey: configuredApiKey,
    headers: { "api-key": configuredApiKey },
  }
}
