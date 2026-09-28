const VOWELS = new Set(['a', 'e', 'i', 'o', 'u'])

/**
 * Two-letter avatar initials, matching the design: Tayyab → TY, Taha → TH,
 * Ahmed → AH, Waiz → WZ (first letter, then the next consonant).
 * Two-word names use the first letter of each word: Ali Khan → AK.
 */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return '?'
  if (words.length > 1) return (words[0][0] + words[words.length - 1][0]).toUpperCase()

  const word = words[0]
  const rest = [...word.slice(1)]
  const second = rest.find((ch) => /\p{L}/u.test(ch) && !VOWELS.has(ch.toLowerCase())) ?? rest[0] ?? ''
  return (word[0] + second).toUpperCase()
}
