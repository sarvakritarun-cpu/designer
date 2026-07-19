import { Resend } from "resend"

import { getAuthEmailFrom, getResendApiKey } from "./auth-env"

let resend: Resend | null = null

function getResendClient() {
  const apiKey = getResendApiKey()
  if (!apiKey) return null

  resend ??= new Resend(apiKey)
  return resend
}

export async function sendAuthEmail(input: {
  html: string
  subject: string
  text: string
  to: string
}) {
  const client = getResendClient()
  if (!client) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        `Auth email skipped because RESEND_API_KEY is not configured. Subject: ${input.subject}. Recipient: ${input.to}.`
      )
      console.warn(input.text)
      return
    }

    throw new Error("RESEND_API_KEY is not configured.")
  }

  await client.emails.send({
    from: getAuthEmailFrom(),
    html: input.html,
    subject: input.subject,
    text: input.text,
    to: input.to,
  })
}

export function authEmailHtml(input: {
  body: string
  cta: string
  url: string
}) {
  return `
    <div style="font-family:Inter,Arial,sans-serif;line-height:1.5;color:#171412">
      <p>${input.body}</p>
      <p><a href="${input.url}" style="display:inline-block;border-radius:6px;background:#171412;color:#fff;padding:10px 14px;text-decoration:none">${input.cta}</a></p>
      <p style="color:#6f675d;font-size:13px">If the button does not work, paste this link into your browser:<br />${input.url}</p>
    </div>
  `
}
