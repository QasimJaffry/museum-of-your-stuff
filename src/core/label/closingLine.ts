/**
 * The last sentence of a wall text, quoted on the wall label. Curators save
 * the turn for the end, so it is the line a passer-by should read.
 */
export function closingLine(wallText: string): string {
  const text = wallText.trim();
  let start = 0;
  // A sentence ends at . or ? followed by a space and a capital, unless the word was "c." (circa).
  for (let i = 0; i < text.length - 2; i += 1) {
    const ends = (text[i] === '.' || text[i] === '?') && text[i + 1] === ' ';
    if (!ends || !/[A-Z"“]/.test(text.charAt(i + 2))) continue;
    if (/(^|\s)c$/.test(text.slice(Math.max(0, i - 2), i))) continue;
    start = i + 2;
  }
  return text.slice(start);
}
