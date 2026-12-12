import { RefusedError, ValidationError } from './errors';
import {
  checkLabel,
  nameRefused,
  finaliseLabel,
  labelDraftSchema,
  observationSchema,
  templateLabel,
  type CheckFailure,
  type Label,
  type LabelDraft,
  type Observation,
  type VoiceId,
} from './label';
import { MIN_CONFIDENCE } from './limits';

/** What a writer returns: unparsed model output and where it came from. */
export interface WriterReply {
  draft: unknown;
  provider: string;
  model: string;
}

export type Writer = (
  observation: Observation,
  voice: VoiceId,
  failures: readonly CheckFailure[],
  note: string,
) => Promise<WriterReply>;

export interface WrittenLabel {
  label: Label;
  /** 'template' when the writer failed the checks twice. */
  source: 'curator' | 'template';
  provider: string;
  model: string;
  /** Writer calls made: 1 or 2. */
  attempts: number;
}

const NO_OBJECT = ['none', 'nothing', 'unknown'];

/**
 * The model answers a photo with no object as `object: "none"` and fills the rest
 * with whatever fits, such as a size class of "none". That is a decline, not a
 * malformed reply, so it becomes a valid observation that screening then refuses.
 */
export function declinedObservation(raw: unknown): Observation | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.object !== 'string' || !NO_OBJECT.includes(r.object.trim().toLowerCase())) {
    return null;
  }
  return {
    object: 'none',
    synonyms: [],
    category: 'none',
    materials: ['none'],
    colours: [],
    visibleText: [],
    sizeClass: 'hand-held',
    condition: '',
    setting: '',
    containsPerson: r.containsPerson === true,
    isAnimal: false,
    unsafe: r.unsafe === true,
    confidence: 1,
  };
}

/** Validates stage 1 output. Anything that is not a well-formed observation is rejected. */
export function parseObservation(raw: unknown): Observation {
  const parsed = observationSchema.safeParse(raw);
  if (parsed.success) return parsed.data;
  const declined = declinedObservation(raw);
  if (declined) return declined;
  throw new ValidationError('The observation was malformed.');
}

/**
 * Safety rules (build prompt, section 8.3). Throws a RefusedError; never
 * returns anything about a person.
 */
export function screenObservation(observation: Observation): void {
  if (observation.unsafe) throw new RefusedError('unsafe');
  if (observation.containsPerson) throw new RefusedError('person');
  // An object whose very name the museum will not print is not accepted.
  if ([observation.object, ...observation.synonyms].some(nameRefused))
    throw new RefusedError('unsafe');
  if (NO_OBJECT.includes(observation.object.trim().toLowerCase())) {
    throw new RefusedError('no-object');
  }
  if (observation.confidence < MIN_CONFIDENCE) throw new RefusedError('unclear');
}

function assess(
  raw: unknown,
  observation: Observation,
  note: string,
): LabelDraft | readonly CheckFailure[] {
  const parsed = labelDraftSchema.safeParse(raw);
  if (!parsed.success) {
    return [
      {
        rule: 'malformed',
        message:
          'The reply was not a JSON object with the keys maker, title, date, medium, size, creditSource and wallText.',
      },
    ];
  }
  const failures = checkLabel(parsed.data, observation, note);
  return failures.length === 0 ? parsed.data : failures;
}

const isDraft = (value: LabelDraft | readonly CheckFailure[]): value is LabelDraft =>
  !Array.isArray(value);

/**
 * Stage 2 and the checks: write, check, retry once with the failed rules
 * quoted back, then fall back to the built-in template so the visitor always
 * receives a label. Network and quota errors from the writer are not caught:
 * the job is retried later rather than settled with a template.
 */
export async function writeCheckedLabel(
  observation: Observation,
  voice: VoiceId,
  accessionNo: string,
  write: Writer,
  /** The Director's note on the object, quoted by the curator if it wishes. */
  note = '',
): Promise<WrittenLabel> {
  let failures: readonly CheckFailure[] = [];
  let last: WriterReply | null = null;

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    let outcome: LabelDraft | readonly CheckFailure[];
    try {
      last = await write(observation, voice, failures, note);
      outcome = assess(last.draft, observation, note);
    } catch (error) {
      // A reply that could not be read at all counts as a failed attempt.
      if (!(error instanceof ValidationError)) throw error;
      outcome = [{ rule: 'malformed', message: 'The reply could not be read as JSON.' }];
    }
    if (isDraft(outcome)) {
      return {
        label: finaliseLabel(outcome, voice, accessionNo),
        source: 'curator',
        provider: last?.provider ?? 'unknown',
        model: last?.model ?? 'unknown',
        attempts: attempt,
      };
    }
    failures = outcome;
  }

  return {
    label: finaliseLabel(templateLabel(observation, voice), voice, accessionNo),
    source: 'template',
    provider: 'template',
    model: 'template',
    attempts: 2,
  };
}
