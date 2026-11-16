import type { Label, LabelDraft, Observation } from './schema';

/** The reference label from the build prompt (section 3.1). Used by phase 0 and by tests. */
export const SAMPLE_OBSERVATION: Observation = {
  object: 'air fryer',
  synonyms: ['fryer'],
  category: 'kitchen appliance',
  materials: ['moulded plastic', 'steel'],
  colours: ['black'],
  visibleText: [],
  sizeClass: 'tabletop',
  condition: 'used, fingerprints on the lid',
  setting: 'kitchen counter',
  containsPerson: false,
  isAnimal: false,
  unsafe: false,
  confidence: 0.86,
};

export const SAMPLE_DRAFT: LabelDraft = {
  maker: 'Unknown maker (domestic, early 21st century)',
  title: 'Air Fryer',
  date: 'c. 2020s',
  medium: 'Moulded plastic, steel, non-stick coating',
  size: 'Tabletop',
  creditSource: 'Gift of the Kitchen Counter',
  wallText:
    'A squat black vessel with a single front-facing drawer, displayed here with its cord coiled. ' +
    'The glossy surface records every fingerprint of its keepers. ' +
    'Scholars continue to debate why an object devoted to speed was so often left to cool, unattended, for an entire evening.',
};

export const SAMPLE_LABEL: Label = {
  voice: 'critic',
  maker: SAMPLE_DRAFT.maker,
  title: SAMPLE_DRAFT.title,
  dateText: SAMPLE_DRAFT.date,
  medium: SAMPLE_DRAFT.medium,
  size: 'Tabletop',
  credit: 'Gift of the Kitchen Counter, 2026.14',
  wallText: SAMPLE_DRAFT.wallText,
};
