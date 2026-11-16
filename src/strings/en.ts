/**
 * Every word the museum says to a visitor. No interface text is written inline
 * in components. Written as the museum: no exclamation marks, no emoji.
 */

const plural = (count: number, one: string, many: string): string =>
  `${count} ${count === 1 ? one : many}`;

export const en = {
  app: {
    name: 'The Museum of Your Stuff',
  },

  vocabulary: {
    gallery: 'The Gallery',
    acquire: 'Acquire',
    cataloguing: 'Cataloguing',
    object: 'Object',
    wing: 'Wing',
    exhibition: 'Exhibition',
    deaccession: 'Deaccession',
    loanOut: 'Loan out',
    museumOffice: 'Museum Office',
    curatorsRequest: "The Curator's Request",
  },

  founding: {
    nameTemplate: (name: string) => `The ${name} Museum of Everyday Objects`,
    open: 'Open the museum',
  },

  gallery: {
    collectionSummary: (objects: number, wings: number) =>
      `Collection: ${plural(objects, 'object', 'objects')} · ${plural(wings, 'wing', 'wings')}`,
    empty: 'The collection awaits its first object.',
    mainHall: 'Main Hall',
  },

  frame: {
    emptyDescription: 'An empty frame.',
  },

  label: {
    /** Field names: captions when editing, and spoken by the screen reader. */
    fields: {
      maker: 'Maker',
      title: 'Title',
      date: 'Date',
      medium: 'Medium',
      size: 'Size',
      credit: 'Credit line',
      wallText: 'Wall text',
    },
    spoken: (field: string, value: string) => `${field}: ${value}`,
    /** Between title and date, and between credit source and accession number. */
    separator: ', ',
    revised: 'Revised by the Director',
    acquiredByRequest: 'Acquired by request',
    awaitingCataloguing: 'Awaiting cataloguing',
  },

  cataloguing: {
    stillConsidering: 'The curator is still considering the work.',
    tryAgain: 'Try again',
  },

  /** Keyed by ErrorMessageKey in src/core/errors.ts. */
  errors: {
    refusedPerson: 'The museum does not collect living persons. Please resubmit the object alone.',
    refusedUnsafe: 'The museum is unable to accept this item. Please submit a different object.',
    refusedNoObject:
      'The curator could not locate an object. Please submit one object, plainly shown.',
    refusedUnclear: 'The curator could not make out the work. Please submit a clearer photograph.',
    dailyLimit: 'The cataloguing department has closed for the day.',
    awaitingCataloguing: 'Awaiting cataloguing',
    offline:
      'The museum cannot reach its curators. The object will be catalogued when the line is restored.',
  },
} as const;

export type Strings = typeof en;
