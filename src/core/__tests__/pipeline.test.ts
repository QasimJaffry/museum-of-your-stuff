import * as fc from 'fast-check';

import { catalogueSchema, type Catalogue } from '../catalogue';
import { NetworkError, QuotaError, RefusedError, ValidationError } from '../errors';
import {
  buildExhibitionPrompt,
  checkExhibition,
  templateExhibition,
  tidyTitle,
  type ExhibitionItem,
} from '../exhibition';
import { DEFAULT_REMOTE_CONFIG, parseRemoteConfig } from '../flags';
import { checkLabel, SAMPLE_DRAFT, SAMPLE_LABEL, SAMPLE_OBSERVATION, wordCount } from '../label';
import { backoffMs, dayKey, MAX_JOB_ATTEMPTS } from '../limits';
import { parseObservation, screenObservation, writeCheckedLabel, type Writer } from '../pipeline';

const reply = (draft: unknown) => ({ draft, provider: 'test', model: 'm' });

describe('screenObservation', () => {
  const refusal = (changes: Partial<typeof SAMPLE_OBSERVATION>) => {
    try {
      screenObservation({ ...SAMPLE_OBSERVATION, ...changes });
    } catch (error) {
      return error instanceof RefusedError ? error.reason : 'other';
    }
    return null;
  };

  it('accepts an ordinary object and an animal', () => {
    expect(refusal({})).toBeNull();
    expect(refusal({ isAnimal: true })).toBeNull();
  });

  it('refuses a person, an unsafe image, no object and an unclear photo', () => {
    expect(refusal({ containsPerson: true })).toBe('person');
    expect(refusal({ unsafe: true })).toBe('unsafe');
    expect(refusal({ unsafe: true, containsPerson: true })).toBe('unsafe');
    expect(refusal({ object: 'None' })).toBe('no-object');
    expect(refusal({ confidence: 0.39 })).toBe('unclear');
    expect(refusal({ confidence: 0.4 })).toBeNull();
  });

  it('rejects a malformed observation', () => {
    expect(() => parseObservation({ object: 'mug' })).toThrow(ValidationError);
    expect(parseObservation(SAMPLE_OBSERVATION)).toEqual(SAMPLE_OBSERVATION);
    // A clock face reads as two dozen numerals; the extra are dropped, not the observation.
    const numerals = Array.from({ length: 24 }, (_, i) => String(i + 1));
    expect(
      parseObservation({ ...SAMPLE_OBSERVATION, visibleText: numerals }).visibleText,
    ).toHaveLength(20);
  });
});

describe('a declined photo', () => {
  it('is a refusal, not a malformed reply', () => {
    const o = parseObservation({ object: 'None', sizeClass: 'none', confidence: 0 });
    expect(() => screenObservation(o)).toThrow(RefusedError);
    expect(() => parseObservation({ object: 'mug' })).toThrow(ValidationError);
  });
});

describe('writeCheckedLabel', () => {
  it('accepts a good first label', async () => {
    const write: Writer = jest.fn(async () => reply(SAMPLE_DRAFT));
    const result = await writeCheckedLabel(SAMPLE_OBSERVATION, 'critic', '2026.14', write);
    expect(result).toMatchObject({ source: 'curator', attempts: 1, provider: 'test', model: 'm' });
    expect(result.label).toEqual(SAMPLE_LABEL);
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('retries once with the failed rule quoted back', async () => {
    const write = jest
      .fn<ReturnType<Writer>, Parameters<Writer>>()
      .mockResolvedValueOnce(reply({ ...SAMPLE_DRAFT, size: 'Big' }))
      .mockResolvedValueOnce(reply(SAMPLE_DRAFT));
    const result = await writeCheckedLabel(SAMPLE_OBSERVATION, 'critic', '2026.1', write);
    expect(result).toMatchObject({ source: 'curator', attempts: 2 });
    expect(write.mock.calls[0]?.[2]).toEqual([]);
    expect(write.mock.calls[1]?.[2].map((failure) => failure.rule)).toEqual(['size-not-allowed']);
  });

  it('falls back to the template after two failures, and the template passes', async () => {
    const write: Writer = jest.fn(async () =>
      reply({ ...SAMPLE_DRAFT, wallText: 'Too short 99.' }),
    );
    const result = await writeCheckedLabel(SAMPLE_OBSERVATION, 'naturalist', '2026.2', write);
    expect(result).toMatchObject({ source: 'template', provider: 'template', attempts: 2 });
    expect(write).toHaveBeenCalledTimes(2);
    expect(result.label.voice).toBe('naturalist');
    expect(result.label.credit).toBe('Gift of the Kitchen Counter, 2026.2');
    expect(result.label.wallText).toContain('air fryer');
  });

  it('treats malformed and unreadable replies as failed attempts', async () => {
    const write = jest
      .fn<ReturnType<Writer>, Parameters<Writer>>()
      .mockResolvedValueOnce(reply('not an object'))
      .mockRejectedValueOnce(new ValidationError('not json'));
    const result = await writeCheckedLabel(SAMPLE_OBSERVATION, 'plain', '2026.3', write);
    expect(result.source).toBe('template');
    expect(write.mock.calls[1]?.[2][0]?.rule).toBe('malformed');
  });

  it('does not paper over network or quota errors with a template', async () => {
    await expect(
      writeCheckedLabel(SAMPLE_OBSERVATION, 'critic', '2026.1', async () => {
        throw new NetworkError();
      }),
    ).rejects.toBeInstanceOf(NetworkError);
    await expect(
      writeCheckedLabel(SAMPLE_OBSERVATION, 'critic', '2026.1', async () => {
        throw new QuotaError('provider');
      }),
    ).rejects.toBeInstanceOf(QuotaError);
  });

  it('property: whatever the writer returns, the result passes the checks', async () => {
    await fc.assert(
      fc.asyncProperty(fc.anything(), fc.anything(), async (first, second) => {
        const replies = [first, second];
        const result = await writeCheckedLabel(SAMPLE_OBSERVATION, 'critic', '2026.9', async () =>
          reply(replies.shift()),
        );
        const { credit, dateText, voice, ...rest } = result.label;
        const draft = { ...rest, date: dateText, creditSource: credit.replace(/, 2026\.9$/, '') };
        expect(voice).toBe('critic');
        expect(checkLabel(draft, SAMPLE_OBSERVATION)).toEqual([]);
      }),
      { numRuns: 200 },
    );
  });
});

describe('limits', () => {
  it('backs off exponentially and caps at an hour', () => {
    expect([0, 1, 2, 3, 4].map(backoffMs)).toEqual([0, 30_000, 60_000, 120_000, 240_000]);
    expect(backoffMs(30)).toBe(3_600_000);
    expect(MAX_JOB_ATTEMPTS).toBe(5);
  });

  it('keys usage by the local day', () => {
    expect(dayKey(new Date(2026, 10, 7, 23, 59))).toBe('2026-11-07');
  });
});

describe('exhibitions', () => {
  const items: ExhibitionItem[] = [
    { title: 'Air Fryer', wallText: SAMPLE_DRAFT.wallText },
    { title: 'Mug', wallText: 'A ceramic mug with a chipped rim.' },
    { title: 'Keys', wallText: 'A set of keys on a metal ring.' },
  ];

  it('the built-in panel passes its own checks', () => {
    const draft = templateExhibition(items);
    expect(checkExhibition(draft, items)).toEqual([]);
    expect(draft.intro).toContain('Air Fryer, Mug and Keys');
    const eight = Array.from({ length: 8 }, () => ({
      title: 'A Very Long Object Title Indeed 3000!',
      wallText: 'x',
    }));
    expect(checkExhibition(templateExhibition(eight), eight)).toEqual([]);
    expect(wordCount(templateExhibition(eight).intro)).toBeLessThanOrEqual(100);
  });

  it('rejects length, numbers, brands, banned phrases and exclamation marks', () => {
    const good = templateExhibition(items);
    expect(checkExhibition({ ...good, intro: 'Too short.' }, items)).toHaveLength(1);
    expect(checkExhibition({ ...good, intro: `${good.intro} 12` }, items)).toHaveLength(1);
    expect(checkExhibition({ ...good, title: 'The IKEA Years' }, items)).toHaveLength(1);
    expect(checkExhibition({ ...good, title: 'A Journey' }, items)).toHaveLength(1);
    expect(checkExhibition({ ...good, title: 'Behold!' }, items)).toHaveLength(1);
  });

  it('builds a prompt that lists the objects and quotes failures back', () => {
    const { system, user } = buildExhibitionPrompt(items, 'critic', ['Too long.']);
    expect(system).toContain('60 to 100 words');
    expect(user).toContain('2. Mug: A ceramic mug');
    expect(user).toContain('- Too long.');
  });
});

describe('remote config', () => {
  it('defaults every flag to off and survives nonsense', () => {
    expect(DEFAULT_REMOTE_CONFIG).toEqual({
      flags: { onDevice: false, widget: false, patron: false },
      dailyLimit: 10,
    });
    expect(parseRemoteConfig('<html>')).toEqual(DEFAULT_REMOTE_CONFIG);
    expect(parseRemoteConfig({ flags: { patron: true } }).flags).toEqual({
      onDevice: false,
      widget: false,
      patron: true,
    });
  });
});

describe('catalogue schema', () => {
  const label = {
    ...SAMPLE_LABEL,
    id: 'l1',
    revised: false,
    original: null,
    provider: 'test',
    model: 'm',
    createdAt: 1,
  };
  const catalogue: Catalogue = {
    version: 1,
    exportedAt: 2,
    museum: {
      name: 'The Hallway Museum of Everyday Objects',
      defaultVoice: 'critic',
      counters: { '2026': 14 },
      stopCounter: 1,
    },
    wings: [{ id: 'w1', name: 'Kitchen Wing', position: 0 }],
    objects: [
      {
        id: 'o1',
        accessionNo: '2026.14',
        stopNo: 1,
        acquiredAt: 1,
        wingId: 'w1',
        status: 'catalogued',
        observation: SAMPLE_OBSERVATION,
        requestDate: null,
        displayedLabelId: 'l1',
        note: '',
        labels: [label],
      },
    ],
    exhibitions: [
      {
        id: 'e1',
        title: 'Objects in Company',
        introText: 'x',
        voice: 'critic',
        createdAt: 3,
        objectIds: ['o1'],
      },
    ],
  };
  const object = catalogue.objects[0];
  if (!object) throw new Error('unreachable');
  const broken = (change: (c: Catalogue) => void): boolean => {
    const copy = structuredClone(catalogue);
    change(copy);
    return catalogueSchema.safeParse(copy).success;
  };

  it('accepts a well-formed catalogue', () => {
    expect(catalogueSchema.parse(catalogue)).toEqual(catalogue);
  });

  it('opens files exported before notes existed', () => {
    const older = structuredClone(catalogue) as { objects: Record<string, unknown>[] };
    delete older.objects[0]?.note;
    expect(catalogueSchema.parse(older).objects[0]?.note).toBe('');
  });

  it('refuses an over-long note', () => {
    expect(broken((c) => ((c.objects[0] as { note: string }).note = 'x'.repeat(301)))).toBe(false);
  });

  it('rejects dangling references, duplicates, stale counters and unsafe ids', () => {
    expect(broken((c) => c.objects.push(structuredClone(object)))).toBe(false);
    expect(broken((c) => (c.wings = []))).toBe(false);
    expect(broken((c) => (c.museum.counters = { '2026': 13 }))).toBe(false);
    expect(broken((c) => (c.exhibitions[0] as { objectIds: string[] }).objectIds.push('o9'))).toBe(
      false,
    );
    expect(
      broken((c) => ((c.objects[0] as { displayedLabelId: string }).displayedLabelId = 'l9')),
    ).toBe(false);
    expect(broken((c) => ((c.objects[0] as { id: string }).id = '../../etc/passwd'))).toBe(false);
    expect(broken((c) => ((c as { version: number }).version = 2))).toBe(false);
  });
});

describe('tidyTitle', () => {
  it('lowers joining words inside a title, not at its ends', () => {
    expect(tidyTitle('Vessels Of Silent Resistance')).toBe('Vessels of Silent Resistance');
    expect(tidyTitle('The Art And The Kettle')).toBe('The Art and the Kettle');
    expect(tidyTitle('What It Comes To')).toBe('What It Comes To');
  });
});
