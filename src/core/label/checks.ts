import { findBannedPhrases } from './banned';
import { findBrandMentions } from './brands';
import { SIZES, type LabelDraft, type Observation } from './schema';
import { hasBadLanguage } from './language';

/**
 * The checks run in code after stage 2 (build prompt, section 8.2), plus two
 * rules taken from the label format in section 3.1 (date and credit form).
 */
export type RuleId =
  | 'wall-text-length'
  | 'invented-number'
  | 'invented-brand'
  | 'object-not-named'
  | 'banned-phrase'
  | 'exclamation-mark'
  /** Profanity or a slur anywhere on the label. */
  | 'bad-language'
  | 'size-not-allowed'
  | 'date-form'
  | 'credit-form'
  /** The writer's reply was not the JSON object asked for. */
  | 'malformed';

export interface CheckFailure {
  rule: RuleId;
  /** Written so it can be quoted back to the writer on the single retry. */
  message: string;
}

export const WALL_TEXT_MIN_WORDS = 40;
export const WALL_TEXT_MAX_WORDS = 90;

export const CREDIT_OPENINGS = ['Gift of ', 'Found in ', 'On long-term loan from '] as const;

export function wordCount(text: string): number {
  return text.split(/\s+/).filter((word) => word.length > 0).length;
}

const digitRuns = (text: string): string[] => text.match(/\d+/g) ?? [];

// "early 21st century" and "c. 2020s" are period phrases, not invented figures.
const CENTURY = /\b\d{1,2}(?:st|nd|rd|th)[- ]century\b/gi;
const DECADE = /\b\d{3}0s\b/g;
const stripPeriodPhrases = (text: string): string => text.replace(CENTURY, '').replace(DECADE, '');

/** Lower case, letters only: the form in which object names are compared. */
export function normaliseName(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z\s'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const depluralise = (word: string): string => (word.endsWith('s') ? word.slice(0, -1) : word);

function objectNames(observation: Observation): string[] {
  const names = [observation.object, ...observation.synonyms]
    .map(normaliseName)
    .filter((name) => name.length > 0);
  // Head nouns count: "pull-out air fryer" is named by "air fryer" or "fryer".
  const heads = names.map((name) => name.split(' ').at(-1) ?? name);
  return [...new Set([...names, ...heads])];
}

/**
 * `note` is the Director's own account of the object. What it states counts as
 * known, like text legible in the photo: a year or a brand in the note may
 * appear on the label.
 */
export function checkLabel(draft: LabelDraft, observation: Observation, note = ''): CheckFailure[] {
  const failures: CheckFailure[] = [];
  const visible = [...observation.visibleText, note].join(' \n ');
  const visibleLower = visible.toLowerCase();
  const names = objectNames(observation);
  const namesJoined = names.join(' \n ');
  const everything = [
    draft.maker,
    draft.title,
    draft.date,
    draft.medium,
    draft.size,
    draft.creditSource,
    draft.wallText,
  ].join(' \n ');

  // 1. Wall text length.
  const words = wordCount(draft.wallText);
  if (words < WALL_TEXT_MIN_WORDS || words > WALL_TEXT_MAX_WORDS) {
    failures.push({
      rule: 'wall-text-length',
      message: `The wall text must be ${WALL_TEXT_MIN_WORDS} to ${WALL_TEXT_MAX_WORDS} words. It was ${words}.`,
    });
  }

  // 2. Numbers must be legible in the photo.
  const visibleRuns = new Set(digitRuns(visible));
  const numbered = [
    draft.wallText,
    draft.title,
    draft.medium,
    draft.creditSource,
    stripPeriodPhrases(draft.maker),
  ].join(' ');
  const invented = [...new Set(digitRuns(numbered).filter((run) => !visibleRuns.has(run)))];
  if (invented.length > 0) {
    failures.push({
      rule: 'invented-number',
      message: `The label contains a number that is not legible in the photo: ${invented.join(', ')}. Remove every number.`,
    });
  }

  // 3. The date is a decade or century unless a date is visible.
  const inventedDate = digitRuns(stripPeriodPhrases(draft.date)).filter(
    (run) => !visibleRuns.has(run),
  );
  if (inventedDate.length > 0) {
    failures.push({
      rule: 'date-form',
      message: `The date must be in the form "c. 2020s" unless a date is legible in the photo. It was "${draft.date}".`,
    });
  }

  // 4. Brands must be legible in the photo.
  const brands = [
    ...new Set(
      findBrandMentions(everything).filter((mention) => {
        const lower = mention.toLowerCase();
        if (mention === lower) return false; // an ordinary lower-case word, not a name
        if (visibleLower.includes(lower)) return false;
        if (namesJoined.includes(lower)) return false; // the object itself, e.g. an apple
        return true;
      }),
    ),
  ];
  if (brands.length > 0) {
    failures.push({
      rule: 'invented-brand',
      message: `The label names a brand that is not legible in the photo: ${brands.join(', ')}. Remove it.`,
    });
  }

  // 5. The label must name the real object.
  const namedIn = normaliseName(`${draft.title} ${draft.wallText}`);
  const named =
    names.length === 0 ||
    names.some((name) => namedIn.includes(name) || namedIn.includes(depluralise(name)));
  if (!named) {
    failures.push({
      rule: 'object-not-named',
      message: `The label must name the object plainly: "${observation.object}".`,
    });
  }

  // 6. Banned phrases, unless the phrase is the object itself (a tapestry is a tapestry).
  const banned = findBannedPhrases(everything).filter(
    (phrase) => findBannedPhrases(namesJoined).includes(phrase) === false,
  );
  if (banned.length > 0) {
    failures.push({
      rule: 'banned-phrase',
      message: `The label uses a banned word or phrase: ${banned.join(', ')}. Rewrite without it.`,
    });
  }

  // 7. The museum does not raise its voice.
  if (everything.includes('!')) {
    failures.push({
      rule: 'exclamation-mark',
      message: 'The label contains an exclamation mark. Remove it.',
    });
  }

  // 7b. Nor does it swear, whatever the photo or the note said.
  if (hasBadLanguage(everything)) {
    failures.push({
      rule: 'bad-language',
      message: 'The label contains language the museum does not print. Rewrite it without.',
    });
  }

  // 8. Size is one of the five allowed values.
  if (!(SIZES as readonly string[]).includes(draft.size)) {
    failures.push({
      rule: 'size-not-allowed',
      message: `Size must be exactly one of: ${SIZES.join(', ')}. It was "${draft.size}".`,
    });
  }

  // 9. Credit line form.
  if (!CREDIT_OPENINGS.some((opening) => draft.creditSource.startsWith(opening))) {
    failures.push({
      rule: 'credit-form',
      message: `The credit line must begin with one of: ${CREDIT_OPENINGS.map((o) => `"${o.trim()}"`).join(', ')}.`,
    });
  }

  return failures;
}

export function passesChecks(draft: LabelDraft, observation: Observation, note = ''): boolean {
  return checkLabel(draft, observation, note).length === 0;
}
