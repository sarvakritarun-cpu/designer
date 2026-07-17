type AssetContentResponseInput = {
  contentType: string
  declaredSize?: number | null
  etag: string
  stream: ReadableStream<Uint8Array>
}

export function createAssetContentResponse(input: AssetContentResponseInput) {
  const headers = new Headers({
    "cache-control": "private, max-age=300, stale-while-revalidate=3600",
    "content-security-policy":
      "default-src 'none'; img-src 'none'; style-src 'none'; sandbox",
    "content-type": input.contentType,
    "cross-origin-resource-policy": "same-origin",
    etag: input.etag,
    "x-content-type-options": "nosniff",
  })

  if (
    Number.isSafeInteger(input.declaredSize) &&
    (input.declaredSize ?? 0) > 0
  ) {
    headers.set("content-length", String(input.declaredSize))
  }

  return new Response(input.stream, { headers })
}
