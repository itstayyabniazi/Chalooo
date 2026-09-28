const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'

/**
 * A long random invite code for /join/<code>. 22 characters from a 56-letter
 * alphabet is about 128 bits: impossible to guess. Look-alike characters
 * (0/O, 1/l/I) are left out in case someone reads it aloud.
 */
export function newInviteCode(length = 22): string {
  const bytes = new Uint8Array(length * 2)
  crypto.getRandomValues(bytes)
  let code = ''
  for (const b of bytes) {
    // Skip values that would make some letters more likely than others.
    if (b >= 256 - (256 % ALPHABET.length)) continue
    code += ALPHABET[b % ALPHABET.length]
    if (code.length === length) return code
  }
  return code + newInviteCode(length - code.length)
}
