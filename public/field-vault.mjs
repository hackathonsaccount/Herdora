const enc = new TextEncoder(),
  dec = new TextDecoder()

const random = (n) => crypto.getRandomValues(new Uint8Array(n))

export function newSalt() {
  return random(16)
}
export async function deviceKey(phrase, salt) {
  const material = await crypto.subtle.importKey('raw', enc.encode(phrase), 'PBKDF2', false, [
    'deriveKey',
  ])

  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}
export async function seal(next, key, salt) {
  const iv = random(12)
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    enc.encode(JSON.stringify(next)),
  )
  return JSON.stringify({ iv: [...iv], salt: [...salt], data: [...new Uint8Array(cipher)] })
}
export async function openQueue(saved, key) {
  const bytes = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: new Uint8Array(saved.iv) },
    key,
    new Uint8Array(saved.data),
  )
  return JSON.parse(dec.decode(bytes))
}
