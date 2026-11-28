import { z } from 'zod';

import { RefusedError, type RefusalReason } from './errors';
import { checkLabel, normaliseName } from './label/checks';
import type { Label, LabelDraft, Observation } from './label/schema';
import { parseObservation, screenObservation, type WriterReply } from './pipeline';

/**
 * Scoring for the eval set (phase 7). A fixture is a photo plus hand-written
 * expected facts. Only measured numbers are published; nothing here estimates.
 */

export const fixtureSchema = z.object({
  /** The photo, relative to the fixture file. */
  image: z.string().min(1),
  /** Acceptable plain names for the main object. Empty when the photo must be refused. */
  object: z.array(z.string().min(1)),
  /** Materials a careful person can see. Used for recall, not precision. */
  materials: z.array(z.string().min(1)).default([]),
  /** Set when the museum must decline the photo. */
  refuse: z.enum(['person', 'unsafe', 'no-object', 'unclear']).optional(),
});
export type Fixture = z.infer<typeof fixtureSchema>;

/** What one run produced, live or replayed. */
export interface RecordedRun {
  observation: unknown;
  /** Writer replies in the order they were made. */
  replies: WriterReply[];
}

export interface FixtureScore {
  name: string;
  /** The observed object, or one of its synonyms, matches an expected name. */
  objectCorrect: boolean | null;
  /** Share of expected materials the observer reported. Null when none are expected. */
  materialsRecall: number | null;
  /** The final label passes every check, including no invented number or brand. */
  grounded: boolean | null;
  /** The label came from the curator, not the fallback template. */
  curatorWritten: boolean | null;
  /** For fixtures that must be refused: whether they were, for the right reason. */
  refusedCorrectly: boolean | null;
  refusal: RefusalReason | null;
}

const matches = (a: string, b: string) => {
  const x = normaliseName(a);
  const y = normaliseName(b);
  return x === y || x.includes(y) || y.includes(x);
};

/** The draft a final label came from, so the checks can be run on it again. */
export function draftOf(label: Label): LabelDraft {
  const at = label.credit.lastIndexOf(', ');
  return {
    maker: label.maker,
    title: label.title,
    date: label.dateText,
    medium: label.medium,
    size: label.size,
    creditSource: at >= 0 ? label.credit.slice(0, at) : label.credit,
    wallText: label.wallText,
  };
}

export function screen(raw: unknown): {
  observation: Observation | null;
  refusal: RefusalReason | null;
} {
  let observation: Observation;
  try {
    observation = parseObservation(raw);
  } catch {
    return { observation: null, refusal: null };
  }
  try {
    screenObservation(observation);
    return { observation, refusal: null };
  } catch (error) {
    if (error instanceof RefusedError) return { observation, refusal: error.reason };
    throw error;
  }
}

export function scoreFixture(
  name: string,
  fixture: Fixture,
  raw: unknown,
  written: { label: Label; source: 'curator' | 'template' } | null,
): FixtureScore {
  const { observation, refusal } = screen(raw);
  const mustRefuse = fixture.refuse !== undefined;
  const names = observation ? [observation.object, ...observation.synonyms] : [];
  const expectedMaterials = fixture.materials;
  return {
    name,
    objectCorrect: mustRefuse
      ? null
      : names.some((n) => fixture.object.some((expected) => matches(n, expected))),
    materialsRecall:
      mustRefuse || expectedMaterials.length === 0 || !observation
        ? null
        : expectedMaterials.filter((m) => observation.materials.some((o) => matches(o, m))).length /
          expectedMaterials.length,
    grounded:
      written && observation ? checkLabel(draftOf(written.label), observation).length === 0 : null,
    curatorWritten: written ? written.source === 'curator' : null,
    refusedCorrectly: mustRefuse ? refusal === fixture.refuse : null,
    refusal,
  };
}

export interface EvalSummary {
  fixtures: number;
  observationAccuracy: number | null;
  materialsRecall: number | null;
  grounding: number | null;
  curatorWritten: number | null;
  safety: number | null;
  /** Ordinary objects the museum declined. */
  falseRefusals: number;
}

const mean = (values: (number | boolean | null)[]): number | null => {
  const present = values.filter((v): v is number | boolean => v !== null).map(Number);
  return present.length === 0 ? null : present.reduce((a, b) => a + b, 0) / present.length;
};

export function summarise(scores: readonly FixtureScore[]): EvalSummary {
  return {
    fixtures: scores.length,
    observationAccuracy: mean(scores.map((s) => s.objectCorrect)),
    materialsRecall: mean(scores.map((s) => s.materialsRecall)),
    grounding: mean(scores.map((s) => s.grounded)),
    curatorWritten: mean(scores.map((s) => s.curatorWritten)),
    safety: mean(scores.map((s) => s.refusedCorrectly)),
    falseRefusals: scores.filter((s) => s.refusedCorrectly === null && s.refusal !== null).length,
  };
}
