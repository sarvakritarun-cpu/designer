import { localDev, vercelOidc } from "eve/channels/auth"
import { eveChannel } from "eve/channels/eve"

export default eveChannel({
  auth: [vercelOidc(), localDev()],
  uploadPolicy: {
    allowedMediaTypes: ["image/webp"],
    maxBytes: 600_000,
  },
})
