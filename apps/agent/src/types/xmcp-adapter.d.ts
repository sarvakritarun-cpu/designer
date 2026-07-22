declare module "@xmcp/adapter" {
  export const xmcpHandler: (request: Request) => Promise<Response>
}
