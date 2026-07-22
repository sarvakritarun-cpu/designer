import { readFile, writeFile } from "node:fs/promises"
import { resolve } from "node:path"
import { pathToFileURL } from "node:url"

const BROKEN_TRAILER = ",module.exports=c})();"
const FIXED_TRAILER = "})();"
const EXPECTED_TOOL_COUNT = 37
const adapterPath = resolve(import.meta.dirname, "../.xmcp/adapter/index.js")
const packagePath = resolve(import.meta.dirname, "../.xmcp/package.json")
const packageContents = `${JSON.stringify({ private: true, type: "commonjs" }, null, 2)}\n`

export async function patchXmcpAdapter() {
  let packageChanged = false
  try {
    packageChanged = (await readFile(packagePath, "utf8")) !== packageContents
  } catch {
    packageChanged = true
  }
  if (packageChanged) await writeFile(packagePath, packageContents)

  const source = await readFile(adapterPath, "utf8")
  if (!source.includes("xmcpHandler")) {
    throw new Error("Generated xMCP adapter does not contain xmcpHandler.")
  }
  let patched = source
  if (patched.endsWith(BROKEN_TRAILER)) {
    patched = `${patched.slice(0, -BROKEN_TRAILER.length)}${FIXED_TRAILER}`
  }

  const unpatchedInteropCount = patched.split(",19)").length - 1
  const patchedInteropCount = patched.split(",23)").length - 1
  if (unpatchedInteropCount === EXPECTED_TOOL_COUNT) {
    patched = patched.replaceAll(",19)", ",23)")
  } else if (patchedInteropCount !== EXPECTED_TOOL_COUNT) {
    throw new Error(
      `Expected ${EXPECTED_TOOL_COUNT} generated xMCP tool imports, found ${unpatchedInteropCount} unpatched and ${patchedInteropCount} patched.`
    )
  }

  if (patched === source) return packageChanged

  await writeFile(adapterPath, patched)
  return true
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const patched = await patchXmcpAdapter()
  console.log(
    patched
      ? "Patched xMCP 0.6.13 CommonJS adapter exports."
      : "Verified xMCP adapter exports patch."
  )
}
