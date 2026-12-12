import { englishDataset, englishRecommendedTransformers, RegExpMatcher } from 'obscenity';

/**
 * Words the museum will not print: profanity and slurs, including the usual disguises
 * ("sh1t", "f.u.c.k"). Pure, so the phone and the label proxy apply the same rule.
 *
 * The dataset flags some ordinary words a label may well use: a mushroom, a plant, birds,
 * a book, plumbing. They are allowed by name.
 * shortcut: English only, and "Dick" as a name still trips it; widen the list when labels are written in other languages.
 */
const ALLOWED = [
  'shiitake',
  'pussy willow',
  'pussywillow',
  'cockpit',
  'moby dick',
  'spotted dick',
  'tit for tat',
  'blue tit',
  'great tit',
  'coal tit',
  'titmouse',
  'woodcock',
  'peacock',
  'cock pheasant',
  'shuttlecock',
  'stopcock',
  'ballcock',
  'ball cock',
  'weathercock',
  'cockatoo',
  'cockatiel',
  'booby',
  'dyke',
  'assorted',
];

const dataset = englishDataset.build();
const matcher = new RegExpMatcher({
  ...dataset,
  ...englishRecommendedTransformers,
  // Added to the dataset's own allowed words (assembly, Dickens, ...), not in place of them.
  whitelistedTerms: [...(dataset.whitelistedTerms ?? []), ...ALLOWED],
});

/** True when the text holds a word the museum will not print. */
export function hasBadLanguage(text: string): boolean {
  return matcher.hasMatch(text);
}
