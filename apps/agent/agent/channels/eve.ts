import { localDev, vercelOidc } from "eve/channels/auth"
import { eveChannel } from "eve/channels/eve"

import { designerSessionAuth } from "../lib/auth/eve-auth"

export default eveChannel({
  auth: [designerSessionAuth(), vercelOidc(), localDev()],
  uploadPolicy: {
    allowedMediaTypes: ["image/webp"],
    maxBytes: 600_000,
  },
})
