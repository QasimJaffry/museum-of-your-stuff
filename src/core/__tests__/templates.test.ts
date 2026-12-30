import * as fc from 'fast-check';

import {
  checkLabel,
  nameRefused,
  observationSchema,
  SAMPLE_OBSERVATION,
  SIZE_CLASSES,
  templateLabel,
  VOICE_IDS,
  wordCount,
  type Observation,
} from '../label';

describe('templateLabel', () => {
  it.each(VOICE_IDS)('the %s template passes the checks for the sample observation', (voice) => {
    const draft = templateLabel(SAMPLE_OBSERVATION, voice);
    expect(checkLabel(draft, SAMPLE_OBSERVATION)).toEqual([]);
  });

  it('fills the tombstone from the observation', () => {
    const draft = templateLabel(SAMPLE_OBSERVATION, 'plain');
    expect(draft).toMatchObject({
      maker: 'Unknown maker (domestic, early 21st century)',
      title: 'Air Fryer',
      date: 'c. 2020s',
      medium: 'Moulded plastic and steel',
      size: 'Tabletop',
      creditSource: 'Gift of the Kitchen Counter',
    });
    expect(draft.wallText).toContain('This is a black air fryer.');
  });

  it('gives each curator a different wall text', () => {
    const texts = VOICE_IDS.map((voice) => templateLabel(SAMPLE_OBSERVATION, voice).wallText);
    expect(new Set(texts).size).toBe(VOICE_IDS.length);
  });

  it('credits an animal to itself', () => {
    const cat: Observation = {
      ...SAMPLE_OBSERVATION,
      object: 'cat',
      synonyms: [],
      materials: ['fur'],
      isAnimal: true,
    };
    const draft = templateLabel(cat, 'naturalist');
    expect(draft.creditSource).toBe('On long-term loan from itself');
    expect(checkLabel(draft, cat)).toEqual([]);
  });

  it('drops numbers, brands and banned words that arrive in the observation', () => {
    const awkward: Observation = {
      ...SAMPLE_OBSERVATION,
      object: 'Air Fryer 3000!',
      materials: ['IKEA plastic', 'steel 304'],
      colours: ['vibrant red'],
      setting: 'on the Samsung fridge',
    };
    for (const voice of VOICE_IDS) {
      const draft = templateLabel(awkward, voice);
      expect(checkLabel(draft, awkward)).toEqual([]);
      expect(draft.wallText).not.toMatch(/\d|!|ikea|samsung|vibrant/i);
      expect(draft.creditSource).toBe('Gift of the Household');
    }
  });

  it('stays within the word range at the extremes', () => {
    const smallest: Observation = {
      ...SAMPLE_OBSERVATION,
      object: 'cup',
      materials: ['clay'],
      colours: [],
      setting: '',
    };
    const largest: Observation = {
      ...SAMPLE_OBSERVATION,
      object: 'large antique cast iron sewing machine table',
      materials: ['painted cast iron', 'dark stained oak', 'polished brass fittings', 'felt'],
      colours: ['very dark green'],
      setting: 'in the corner of the upstairs spare bedroom window',
    };
    for (const voice of VOICE_IDS) {
      for (const observation of [smallest, largest]) {
        const count = wordCount(templateLabel(observation, voice).wallText);
        expect(count).toBeGreaterThanOrEqual(40);
        expect(count).toBeLessThanOrEqual(90);
      }
    }
  });
});

describe('property: every template passes the checks for any valid observation', () => {
  const word = fc.oneof(
    fc.constantFrom(
      'mug',
      'air',
      'fryer',
      'Apple',
      'IKEA',
      'journey',
      'tapestry',
      'realm',
      'the',
      'on',
      'steel',
      'S',
      'x-ray',
      "baker's",
      'Le Creuset',
      'unlock',
      '1500W',
      '!!',
      'café',
      '3',
    ),
    fc.string({ minLength: 1, maxLength: 12 }),
  );
  const phrase = (max: number) =>
    fc
      .array(word, { minLength: 1, maxLength: max })
      .map((parts) => parts.join(' ').slice(0, 80))
      .filter((text) => text.trim().length > 0);

  const observation = fc
    .record({
      object: phrase(5),
      synonyms: fc.array(phrase(2), { maxLength: 3 }),
      category: phrase(2),
      materials: fc.array(phrase(3), { minLength: 1, maxLength: 6 }),
      colours: fc.array(phrase(2), { maxLength: 3 }),
      visibleText: fc.array(fc.string({ maxLength: 20 }), { maxLength: 4 }),
      sizeClass: fc.constantFrom(...SIZE_CLASSES),
      condition: fc.string({ maxLength: 40 }),
      setting: fc.oneof(fc.constant(''), phrase(6)),
      containsPerson: fc.constant(false),
      isAnimal: fc.boolean(),
      unsafe: fc.constant(false),
      confidence: fc.double({ min: 0, max: 1, noNaN: true }),
    })
    .map((raw) => observationSchema.safeParse(raw))
    .filter((result) => result.success)
    .map((result) => result.data as Observation)
    // Screening refuses an object whose name the museum will not print; no template sees one.
    .filter((o) => ![o.object, ...o.synonyms].some(nameRefused));

  it.each(VOICE_IDS)('%s', (voice) => {
    fc.assert(
      fc.property(observation, (value) => {
        expect(checkLabel(templateLabel(value, voice), value)).toEqual([]);
      }),
      { numRuns: 400 },
    );
  });
});
