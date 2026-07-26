# Designer R2 storage

The buckets are private and use S3-compatible credentials from the Vercel
server. Do not enable `r2.dev` or connect a public custom domain.

Apply production CORS:

```bash
bunx wrangler r2 bucket cors set designer-storage-production \
  --file apps/agent/infrastructure/r2/cors.production.json --force
```

For preview, copy `cors.preview.template.json`, replace the marker with the
exact HTTPS origin of the deployed preview, and apply it to
`designer-storage-preview`. Do not commit the generated temporary file. R2
origin matching is exact, so the policy must be updated when a new non-aliased
preview hostname is used.

R2 already aborts incomplete multipart uploads after seven days by default.
Application cleanup owns snapshot compaction, 24-hour quarantine expiry, and
30-day trash deletion because those rules depend on Postgres state and cannot
be expressed safely as a bucket-wide object lifecycle.
