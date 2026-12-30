import { z } from 'zod';

import { findBannedPhrases } from './label/banned';
import { findBrandMentions } from './label/brands';
import { wordCount } from './label/checks';
import type { VoiceId } from './label/schema';
import { EXHIBITION_MAX_OBJECTS, EXHIBITION_MIN_OBJECTS } from './limits';
import { CURATORS, type Prompt } from './voices';

export const INTRO_MIN_WORDS = 60;
export const INTRO_MAX_WORDS = 100;

/** What the curator is told about each object: the title and wall text of its displayed label. */
export const exhibitionItemSchema = z.object({
  title: z.string().trim().min(1).max(80),
  wallText: z.string().trim().min(1).max(1200),
});
export type ExhibitionItem = z.infer<typeof exhibitionItemSchema>;

export const exhibitionItemsSchema = z
  .array(exhibitionItemSchema)
  .min(EXHIBITION_MIN_OBJECTS)
  .max(EXHIBITION_MAX_OBJECTS);

const MINOR_WORDS = new Set([
  'a',
  'an',
  'and',
  'as',
  'at',
  'but',
  'by',
  'for',
  'in',
  'nor',
  'of',
  'on',
  'or',
  'the',
  'to',
  'with',
]);

/** Title case as a museum prints it: short joining words stay lower case unless they open or close the title. */
export const tidyTitle = (title: string): string =>
  title
    .split(' ')
    .map((word, i, all) =>
      i > 0 && i < all.length - 1 && MINOR_WORDS.has(word.toLowerCase())
        ? word.toLowerCase()
        : word,
    )
    .join(' ');

export const exhibitionDraftSchema = z.object({
  title: z.string().trim().min(1).max(80).transform(tidyTitle),
  intro: z.string().trim().min(1).max(1400),
});
export type ExhibitionDraft = z.infer<typeof exhibitionDraftSchema>;

export function buildExhibitionPrompt(
  items: readonly ExhibitionItem[],
  voice: VoiceId,
  failures: readonly string[] = [],
): Prompt {
  const system = [
    'You write the introduction panel for an exhibition at a museum of everyday objects. The museum is entirely serious.',
    `Voice: ${CURATORS[voice].voiceRules}`,
    'Rules:',
    '- Link the objects with one idea. Mention at least two of them by their titles.',
    '- Add no physical fact that is not in the object texts. Interpretation must be framed as interpretation.',
    '- No brand names. No numbers. No exclamation marks. No emoji.',
    '- No jokes about people, bodies, poverty, religion, nationality or politics.',
    'Reply with one JSON object and nothing else:',
    '- "title": an exhibition title of two to six words, in title case',
    `- "intro": ${INTRO_MIN_WORDS} to ${INTRO_MAX_WORDS} words, present tense`,
  ].join('\n');
  const user = [
    'Objects in the exhibition:',
    ...items.map((item, index) => `${index + 1}. ${item.title}: ${item.wallText}`),
    ...(failures.length > 0
      ? [
          '',
          'Your previous panel was rejected for these reasons. Write it again:',
          ...failures.map((f) => `- ${f}`),
        ]
      : []),
  ].join('\n');
  return { system, user };
}

/** Returns the reasons a panel is rejected; empty when it passes. */
export function checkExhibition(
  draft: ExhibitionDraft,
  items: readonly ExhibitionItem[],
): string[] {
  const failures: string[] = [];
  const text = `${draft.title} \n ${draft.intro}`;
  const source = items.map((item) => `${item.title} ${item.wallText}`).join(' \n ');
  const words = wordCount(draft.intro);
  if (words < INTRO_MIN_WORDS || words > INTRO_MAX_WORDS) {
    failures.push(
      `The introduction must be ${INTRO_MIN_WORDS} to ${INTRO_MAX_WORDS} words. It was ${words}.`,
    );
  }
  const sourceRuns = new Set(source.match(/\d+/g) ?? []);
  if ((text.match(/\d+/g) ?? []).some((run) => !sourceRuns.has(run))) {
    failures.push('The panel contains a number. Remove every number.');
  }
  const sourceLower = source.toLowerCase();
  const brands = findBrandMentions(text).filter(
    (mention) => mention !== mention.toLowerCase() && !sourceLower.includes(mention.toLowerCase()),
  );
  if (brands.length > 0) failures.push(`The panel names a brand: ${brands.join(', ')}. Remove it.`);
  const banned = findBannedPhrases(text).filter(
    (phrase) => !findBannedPhrases(source).includes(phrase),
  );
  if (banned.length > 0)
    failures.push(`The panel uses a banned word or phrase: ${banned.join(', ')}.`);
  if (text.includes('!')) failures.push('The panel contains an exclamation mark. Remove it.');
  return failures;
}

const listTitles = (titles: string[]): string =>
  titles.length <= 1 ? (titles[0] ?? '') : `${titles.slice(0, -1).join(', ')} and ${titles.at(-1)}`;

/** The built-in panel, used when the writer fails twice. Passes `checkExhibition` for clean titles. */
export function templateExhibition(items: readonly ExhibitionItem[]): ExhibitionDraft {
  const clean = (title: string): string =>
    title
      .replace(/[^A-Za-z\s'-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .split(' ')
      .slice(0, 4)
      .join(' ');
  const titles = items
    .map((item) => clean(item.title))
    .filter((title) => title.length > 0 && findBannedPhrases(title).length === 0)
    .slice(0, EXHIBITION_MAX_OBJECTS);
  // Three titles at most, so the panel stays inside its word range.
  const shown =
    titles.length > 3 ? `${titles.slice(0, 3).join(', ')} and others` : listTitles(titles);
  const named = titles.length > 0 ? shown : 'the objects shown';
  return {
    title: 'Objects in Company',
    intro:
      `This exhibition brings together ${named}. ` +
      'The objects were not made to be seen side by side, and nothing in their history suggests that they expected to be. ' +
      'Shown together, they are thought to describe a single household more exactly than any of its members could. ' +
      'The museum offers no further argument. ' +
      'Visitors are invited to move slowly, to read each label in turn, and to draw the conclusions that the objects themselves have so far declined to state.',
  };
}

const WEEK_MS = 7 * 86_400_000;

/**
 * The week's labelled acquisitions, newest first, as a ready-made exhibition: at least
 * EXHIBITION_MIN_OBJECTS of them, at most EXHIBITION_MAX_OBJECTS. Null when there are too few,
 * or when every one already hangs together in an exhibition the Director has mounted.
 */
export function weeklyShow(
  objects: readonly { id: string; acquiredAt: number; labelled: boolean }[],
  exhibitions: readonly { objectIds: readonly string[] }[],
  now: Date,
): string[] | null {
  const since = now.getTime() - WEEK_MS;
  const ids = objects
    .filter((o) => o.labelled && o.acquiredAt > since)
    .sort((a, b) => b.acquiredAt - a.acquiredAt)
    .slice(0, EXHIBITION_MAX_OBJECTS)
    .map((o) => o.id);
  if (ids.length < EXHIBITION_MIN_OBJECTS) return null;
  const mounted = exhibitions.some((e) => ids.every((id) => e.objectIds.includes(id)));
  return mounted ? null : ids;
}
