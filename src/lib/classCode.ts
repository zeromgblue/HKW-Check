/* eslint-disable */
/**
 * Utility to encode/decode class IDs for secure share links.
 * Uses XOR cipher with a secret key so the class name is hidden in the URL.
 */

const SECRET_KEY = 'hkw2026secret';

/**
 * Encode a class name (e.g. "ม.2") into a hex string that hides the original name.
 */
export function encodeClassId(className: string): string {
  const encoder = new TextEncoder()
  const bytes = encoder.encode(className)
  const keyBytes = encoder.encode(SECRET_KEY)

  const encoded = new Uint8Array(bytes.length)
  for (let i = 0; i < bytes.length; i++) {
    encoded[i] = bytes[i] ^ keyBytes[i % keyBytes.length]
  }

  // Convert to hex string
  return Array.from(encoded)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
}

/**
 * Decode an encoded class ID back to the original class name.
 * Returns null if the code is invalid.
 */
export function decodeClassId(code: string): string | null {
  try {
    const matches = code.match(/.{2}/g)
    if (!matches) return null

    const bytes = new Uint8Array(matches.map(h => parseInt(h, 16)))
    const encoder = new TextEncoder()
    const keyBytes = encoder.encode(SECRET_KEY)

    const decoded = new Uint8Array(bytes.length)
    for (let i = 0; i < bytes.length; i++) {
      decoded[i] = bytes[i] ^ keyBytes[i % keyBytes.length]
    }

    const result = new TextDecoder().decode(decoded)
    return result
  } catch {
    return null
  }
}
