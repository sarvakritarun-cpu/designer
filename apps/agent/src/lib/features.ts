/**
 * Designer currently ships as an editor anyone can open, with sign-in, cloud
 * documents and AI agents hidden. Set this to 1 at build time to bring them back.
 */
export const ACCOUNTS_AND_AI_ENABLED =
  process.env.NEXT_PUBLIC_DESIGNER_ACCOUNTS_AND_AI === "1"
