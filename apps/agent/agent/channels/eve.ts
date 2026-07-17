import { localDev, none, vercelOidc } from "eve/channels/auth"
import { eveChannel } from "eve/channels/eve"

import { mvpAnonymousAuth } from "../lib/channel-auth"

export default eveChannel({
  auth: [vercelOidc(), localDev(), mvpAnonymousAuth(none())],
  uploadPolicy: {
    allowedMediaTypes: ["image/webp"],
    maxBytes: 600_000,
  },
})
