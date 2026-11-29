import * as fc from 'fast-check';

import {
  checkLabel,
  finaliseLabel,
  labelDraftSchema,
  observationSchema,
  passesChecks,
  SAMPLE_DRAFT,
  SAMPLE_OBSERVATION,
  wordCount,
  type LabelDraft,
  type Observation,
  type RuleId,
} from '../label';

const rules = (draft: LabelDraft, observation: Observation = SAMPLE_OBSERVATION): RuleId[] =>
  checkLabel(draft, observation).map((failure) => failure.rule);

const withDraft = (changes: Partial<LabelDraft>): LabelDraft => ({ ...SAMPLE_DRAFT, ...changes });
const withObservation = (changes: Partial<Observation>): Observation => ({
  ...SAMPLE_OBSERVATION,
  ...changes,
});

const words = (count: number): string => Array.from({ length: count }, () => 'fryer').join(' ');

describe('schemas', () => {
  it('accepts the sample observation and draft', () => {
    expect(observationSchema.parse(SAMPLE_OBSERVATION)).toEqual(SAMPLE_OBSERVATION);
    expect(labelDraftSchema.parse(SAMPLE_DRAFT)).toEqual(SAMPLE_DRAFT);
  });

  it('fills defaults and normalises the size class', () => {
    const { synonyms, isAnimal, ...rest } = SAMPLE_OBSERVATION;
    const parsed = observationSchema.parse({ ...rest, sizeClass: ' Tabletop ' });
    expect(parsed.synonyms).toEqual([]);
    expect(parsed.isAnimal).toBe(false);
    expect(parsed.sizeClass).toBe('tabletop');
  });

  it('rejects an observation with no materials or an unknown size class', () => {
    expect(observationSchema.safeParse(withObservation({ materials: [] })).success).toBe(false);
    expect(
      observationSchema.safeParse({ ...SAMPLE_OBSERVATION, sizeClass: 'enormous' }).success,
    ).toBe(false);
  });

  it('attaches the accession number to the credit line', () => {
    const label = finaliseLabel(SAMPLE_DRAFT, 'critic', '2026.14');
    expect(label.credit).toBe('Gift of the Kitchen Counter, 2026.14');
    expect(label.dateText).toBe('c. 2020s');
  });

  it('will not finalise a draft whose size is not allowed', () => {
    expect(() => finaliseLabel(withDraft({ size: 'Huge' }), 'critic', '2026.1')).toThrow();
  });
});

describe('checkLabel', () => {
  it('passes the reference label', () => {
    expect(checkLabel(SAMPLE_DRAFT, SAMPLE_OBSERVATION)).toEqual([]);
    expect(passesChecks(SAMPLE_DRAFT, SAMPLE_OBSERVATION)).toBe(true);
  });

  describe('wall text length', () => {
    it.each([
      [39, true],
      [40, false],
      [90, false],
      [91, true],
    ])('%i words: rejected is %s', (count, rejected) => {
      expect(rules(withDraft({ wallText: words(count) })).includes('wall-text-length')).toBe(
        rejected,
      );
    });

    it('reports the count so it can be quoted back', () => {
      const [failure] = checkLabel(withDraft({ wallText: words(12) }), SAMPLE_OBSERVATION);
      expect(failure?.message).toContain('It was 12.');
    });

    it('counts words across any whitespace', () => {
      expect(wordCount('  one\ttwo\n three  ')).toBe(3);
      expect(wordCount('')).toBe(0);
    });
  });

  describe('numbers', () => {
    const numbered = withDraft({ wallText: `${SAMPLE_DRAFT.wallText} It draws 1500 watts.` });

    it('rejects a number that is not in the photo', () => {
      expect(rules(numbered)).toEqual(['invented-number']);
    });

    it('accepts the same number when it is legible in the photo', () => {
      expect(rules(numbered, withObservation({ visibleText: ['1500W'] }))).toEqual([]);
    });

    it('does not accept part of a visible number', () => {
      const partial = withDraft({ wallText: `${SAMPLE_DRAFT.wallText} It draws 150 watts.` });
      expect(rules(partial, withObservation({ visibleText: ['1500W'] }))).toEqual([
        'invented-number',
      ]);
    });

    it('checks the title, medium and credit as well as the wall text', () => {
      expect(rules(withDraft({ title: 'Air Fryer 3000' }))).toContain('invented-number');
      expect(rules(withDraft({ medium: 'Steel, 2 screws' }))).toContain('invented-number');
      expect(rules(withDraft({ creditSource: 'Gift of Drawer 4' }))).toContain('invented-number');
    });

    it('allows a century in the maker line but not a year', () => {
      expect(rules(withDraft({ maker: 'Unknown maker (domestic, late 20th century)' }))).toEqual(
        [],
      );
      expect(rules(withDraft({ maker: 'Unknown maker (domestic, 2019)' }))).toEqual([
        'invented-number',
      ]);
    });
  });

  describe('date', () => {
    it('accepts a decade or a century', () => {
      expect(rules(withDraft({ date: 'c. 1990s' }))).toEqual([]);
      expect(rules(withDraft({ date: 'Early 21st century' }))).toEqual([]);
    });

    it('rejects a precise invented year', () => {
      expect(rules(withDraft({ date: '2021' }))).toEqual(['date-form']);
      expect(rules(withDraft({ date: 'c. 2021' }))).toEqual(['date-form']);
    });

    it('accepts a year that is legible in the photo', () => {
      expect(
        rules(withDraft({ date: '2021' }), withObservation({ visibleText: ['© 2021'] })),
      ).toEqual([]);
    });
  });

  describe('brands', () => {
    const branded = withDraft({ wallText: `${SAMPLE_DRAFT.wallText} A Ninja, by reputation.` });

    it('rejects a brand that is not in the photo', () => {
      const philips = withDraft({ wallText: `${SAMPLE_DRAFT.wallText} A Philips, by reputation.` });
      expect(rules(philips)).toEqual(['invented-brand']);
      expect(rules(philips, withObservation({ visibleText: ['PHILIPS'] }))).toEqual([]);
    });

    it('leaves out brands that are ordinary words', () => {
      expect(rules(branded)).toEqual([]);
    });

    it('catches brands of more than one word and in the maker line', () => {
      expect(rules(withDraft({ maker: 'Instant Pot (domestic, early 21st century)' }))).toEqual([
        'invented-brand',
      ]);
    });

    it('does not mistake a photographed apple for a brand', () => {
      const apple = withObservation({ object: 'apple', synonyms: [], category: 'fruit' });
      const draft = withDraft({
        title: 'Apple',
        wallText: `Apple, shown whole. ${SAMPLE_DRAFT.wallText}`,
      });
      expect(rules(draft, apple)).toEqual([]);
    });

    it('ignores a brand word written in lower case', () => {
      const draft = withDraft({ wallText: `${SAMPLE_DRAFT.wallText} Beside it, an apple.` });
      expect(rules(draft)).toEqual([]);
    });
  });

  describe('naming the object', () => {
    const unnamed = withDraft({ title: 'Untitled' });

    it('rejects a label that never names the object', () => {
      expect(rules(unnamed)).toEqual(['object-not-named']);
    });

    it('accepts a synonym, the head noun or a plural', () => {
      const text = (noun: string) =>
        withDraft({ title: 'Untitled', wallText: `${SAMPLE_DRAFT.wallText} The ${noun} rests.` });
      expect(rules(text('fryer'))).toEqual([]);
      expect(rules(text('air fryers'))).toEqual([]);
      expect(rules(text('cooker'), withObservation({ synonyms: ['cooker'] }))).toEqual([]);
    });
  });

  describe('banned phrases and exclamation marks', () => {
    it.each([
      'It is a testament to patience.',
      'Scholars delve into its drawer.',
      'A vibrant presence.',
      'It is more than just a vessel.',
      'Its journey ends here.',
      'A game-changer for the counter.',
      'It elevates the counter.',
      'It features the visibleText on its face.',
    ])('rejects: %s', (sentence) => {
      expect(rules(withDraft({ wallText: `${SAMPLE_DRAFT.wallText} ${sentence}` }))).toEqual([
        'banned-phrase',
      ]);
    });

    it('rejects inflections but not words that merely resemble a banned one', () => {
      const draft = withDraft({
        wallText: `${SAMPLE_DRAFT.wallText} Near the elevator, unlocked.`,
      });
      expect(rules(draft)).toEqual(['banned-phrase']);
      const safe = withDraft({ wallText: `${SAMPLE_DRAFT.wallText} Near the elevator.` });
      expect(rules(safe)).toEqual([]);
    });

    it('allows a banned word when it is the object itself', () => {
      const tapestry = withObservation({ object: 'tapestry', synonyms: ['wall hanging'] });
      const draft = withDraft({ title: 'Tapestry' });
      expect(rules(draft, tapestry)).toEqual([]);
    });

    it('rejects an exclamation mark in any field', () => {
      expect(rules(withDraft({ title: 'Air Fryer!' }))).toEqual(['exclamation-mark']);
      expect(rules(withDraft({ wallText: `${SAMPLE_DRAFT.wallText} Behold!` }))).toEqual([
        'exclamation-mark',
      ]);
    });
  });

  describe('size and credit', () => {
    it('rejects any size outside the five allowed values', () => {
      expect(rules(withDraft({ size: 'tabletop' }))).toEqual(['size-not-allowed']);
      expect(rules(withDraft({ size: 'Approximately Tabletop' }))).toEqual(['size-not-allowed']);
    });

    it.each(['Gift of the Hallway', 'Found in the Drawer', 'On long-term loan from itself'])(
      'accepts the credit "%s"',
      (creditSource) => {
        expect(rules(withDraft({ creditSource }))).toEqual([]);
      },
    );

    it('rejects any other credit form', () => {
      expect(rules(withDraft({ creditSource: 'Purchased by the Director' }))).toEqual([
        'credit-form',
      ]);
    });
  });

  it('reports every failed rule at once', () => {
    const draft = withDraft({ title: 'Thing!', size: 'Big', wallText: 'Short. Number 7.' });
    expect(rules(draft).sort()).toEqual(
      [
        'exclamation-mark',
        'invented-number',
        'object-not-named',
        'size-not-allowed',
        'wall-text-length',
      ].sort(),
    );
  });
});

describe('property: a label that passes contains no digits outside visibleText', () => {
  const digitRuns = (text: string): string[] => text.match(/\d+/g) ?? [];
  const token = fc.oneof(
    fc.constantFrom('fryer', 'vessel', 'the', 'drawer', 'c.', '2020s', '21st century', 'air fryer'),
    fc.integer({ min: 0, max: 99999 }).map(String),
    fc.integer({ min: 0, max: 999 }).map((n) => `${n}W`),
  );
  const insert = (text: string, extra: string[], at: number): string => {
    const parts = text.split(' ');
    parts.splice(at % (parts.length + 1), 0, ...extra);
    return parts.join(' ');
  };

  it('holds for drafts with numbers scattered through every field', () => {
    fc.assert(
      fc.property(
        fc.array(token, { maxLength: 3 }),
        fc.array(token, { maxLength: 2 }),
        fc.array(token, { maxLength: 2 }),
        fc.array(token, { maxLength: 2 }),
        fc.array(fc.oneof(token, fc.constantFrom('1500W', 'MAX 5', 'Model 77')), { maxLength: 4 }),
        fc.nat(),
        (wallExtra, titleExtra, mediumExtra, creditExtra, visibleText, at) => {
          const draft = withDraft({
            wallText: insert(SAMPLE_DRAFT.wallText, wallExtra, at),
            title: insert(SAMPLE_DRAFT.title, titleExtra, at),
            medium: insert(SAMPLE_DRAFT.medium, mediumExtra, at),
            creditSource: `${SAMPLE_DRAFT.creditSource} ${creditExtra.join(' ')}`.trim(),
          });
          const observation = withObservation({ visibleText });
          if (!passesChecks(draft, observation)) return;

          const visible = new Set(visibleText.flatMap(digitRuns));
          for (const field of [draft.wallText, draft.title, draft.medium, draft.creditSource]) {
            for (const run of digitRuns(field)) expect(visible.has(run)).toBe(true);
          }
        },
      ),
      { numRuns: 500 },
    );
  });
});

describe("the Director's note", () => {
  const dated = withDraft({
    date: '2019',
    creditSource: 'Gift of Aunt Maria, who insisted',
    wallText: `${SAMPLE_DRAFT.wallText} It was bought in Lisbon in 2019, according to the Director.`,
  });

  it('lets the label state what the note states', () => {
    expect(rules(dated)).toEqual(expect.arrayContaining(['invented-number', 'date-form']));
    expect(
      checkLabel(dated, SAMPLE_OBSERVATION, 'Bought in Lisbon in 2019. Gift of Aunt Maria.'),
    ).toEqual([]);
  });

  it('does not excuse a number the note does not state', () => {
    expect(
      checkLabel(dated, SAMPLE_OBSERVATION, 'Bought in Lisbon.').map((failure) => failure.rule),
    ).toContain('invented-number');
  });
});
