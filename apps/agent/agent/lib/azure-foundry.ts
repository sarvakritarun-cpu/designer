export function getAzureFoundryAuth(apiKey?: string) {
  const configuredApiKey = apiKey?.trim()
  if (!configuredApiKey) {
    throw new Error(
      "Azure Foundry requires AZURE_OPENAI_API_KEY or OPENAI_API_KEY."
    )
  }

  return {
    apiKey: configuredApiKey,
    headers: { "api-key": configuredApiKey },
  }
}
