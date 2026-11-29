/**
 * Words and phrases that read as machine filler (build prompt, section 3.2).
 * Each entry matches the word and its ordinary inflections.
 */
export interface BannedPhrase {
  phrase: string;
  pattern: RegExp;
}

export const BANNED_PHRASES: readonly BannedPhrase[] = [
  { phrase: 'delve', pattern: /\bdelv(?:e|es|ed|ing)\b/i },
  { phrase: 'tapestry', pattern: /\btapestr(?:y|ies)\b/i },
  { phrase: 'testament to', pattern: /\btestament\s+to\b/i },
  { phrase: 'realm', pattern: /\brealms?\b/i },
  { phrase: 'vibrant', pattern: /\bvibran(?:t|tly|cy)\b/i },
  { phrase: 'in a world where', pattern: /\bin\s+a\s+world\s+where\b/i },
  { phrase: 'more than just', pattern: /\bmore\s+than\s+just\b/i },
  { phrase: 'elevate', pattern: /\belevat(?:e|es|ed|ing)\b/i },
  { phrase: 'unlock', pattern: /\bunlock(?:s|ed|ing)?\b/i },
  { phrase: 'journey', pattern: /\bjourneys?\b/i },
  { phrase: 'game-changer', pattern: /\bgame[- ]chang(?:er|ers|ing)\b/i },
  // The observation's field names leak into the prose ("features the visibleText 0:04").
  {
    phrase: 'a field name',
    pattern: /\b(?:visibleText|sizeClass|containsPerson|isAnimal|wallText|dateText)\b/,
  },
];

/** Returns the banned phrases found in `text`. */
export function findBannedPhrases(text: string): string[] {
  return BANNED_PHRASES.filter(({ pattern }) => pattern.test(text)).map(({ phrase }) => phrase);
}
