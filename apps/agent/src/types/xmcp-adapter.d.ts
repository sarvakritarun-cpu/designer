declare module "@xmcp/adapter" {
  export type AuthInfo = {
    token: string
    clientId: string
    scopes: string[]
    expiresAt?: number
    resource?: URL
    extra?: Record<string, unknown>
  }

  export type AuthConfig = {
    verifyToken: (
      request: Request,
      bearerToken?: string
    ) => Promise<AuthInfo | undefined>
    required?: boolean
    requiredScopes?: string[]
  }

  export const xmcpHandler: (request: Request) => Promise<Response>
  export const withAuth: (
    handler: (request: Request) => Promise<Response>,
    authConfig: AuthConfig
  ) => (request: Request) => Promise<Response>
}
