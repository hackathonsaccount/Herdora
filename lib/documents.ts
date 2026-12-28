import type { Row } from './common.ts'

export const fileLimit = 1_200_000
export function decodeDocument(input: Row) {
  const { encoded, name } = input
  if (
    typeof name !== 'string' ||
    typeof encoded !== 'string' ||
    encoded.length > 1700000 ||
    !name.trim()
  )
    return
  const match = /^data:(application\/pdf|image\/png|image\/jpeg);base64,([a-zA-Z0-9+/=]+)$/.exec(
    encoded,
  )
  if (!match) return
  let body: Uint8Array
  try {
    body = Uint8Array.from(atob(match[2]), (s) => s.charCodeAt(0))
  } catch {
    return
  }
  const [ext, signature] =
    match[1] === 'application/pdf'
      ? (['pdf', [37, 80, 68, 70, 45]] as const)
      : match[1] === 'image/png'
        ? (['png', [137, 80, 78, 71, 13, 10, 26, 10]] as const)
        : (['jpg', [255, 216, 255]] as const)
  if (body.length > fileLimit || !signature.every((byte, i) => body[i] === byte)) return
  const filename =
    (name
      .replace(/\.[^.]*$/, '')
      .replace(/[^A-Za-z0-9 _-]/g, '_')
      .trim()
      .slice(0, 80) || 'document') +
    '.' +
    ext
  return { body, filename, mime: match[1] }
}
