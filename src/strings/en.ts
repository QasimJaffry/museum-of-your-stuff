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

  /** The way back out of a room, at the top of every room but the Gallery. */
  nav: {
    back: 'Back',
  },

  dialog: {
    /** The one answer to a notice. */
    understood: 'Understood',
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
    purpose:
      'A permanent record of the things in your life, catalogued with appropriate seriousness.',
    nameLabel: 'The museum is named for',
    namePlaceholder: 'A surname, a street, a cat',
    curatorHeading: 'Appoint a curator',
    open: 'Open the museum',
  },

  gallery: {
    collectionSummary: (objects: number, wings: number) =>
      `Collection: ${plural(objects, 'object', 'objects')} · ${plural(wings, 'wing', 'wings')}`,
    empty: 'The collection awaits its first object. Anything you own will do.',
    mainHall: 'Main Hall',
    requestDismiss: 'Not today',
    expanded: 'The museum has expanded. A second wing is open.',
    /** Read for a wall label: its stop number, title and date, medium and number. */
    /** The gallery red dot, said before the label when an object was just acquired. */
    newAcquisition: 'New acquisition.',
    wallLabel: (stop: number, title: string, date: string, medium: string, number: string) =>
      `Stop ${stop}. ${title}, ${date}. ${medium}. ${number}`,
    doorway: (room: string) => `Doorway to ${room}`,
    expandedAction: 'Visit the wings',
    nav: {
      exhibitions: 'Exhibitions',
      wings: 'Wings',
      requests: 'Requests',
      catalogue: 'Catalogue',
      office: 'Office',
    },
    backup:
      'A number of objects have arrived since the collection was last exported. The museum recommends a copy.',
    backupAction: 'Export',
    backupLater: 'Later',
  },

  admission: {
    admitOne: 'Admit one',
    onDisplay: (objects: number, wings: number) =>
      `${plural(objects, 'object', 'objects')} on display in ${plural(wings, 'wing', 'wings')}.`,
    rules: 'Admission free. Please do not touch the objects.',
    open: 'Open daily',
    valid: 'Valid on the day of issue',
    tear: 'Tear here to enter',
    tearHint: 'Slide the stub away, or double tap, to enter the museum.',
    onThisDay: (years: number, title: string, others: number) =>
      `Acquired on this day, ${plural(years, 'year', 'years')} ago: ${title}${
        others > 0 ? `, and ${plural(others, 'other', 'others')}` : ''
      }.`,
  },

  acquire: {
    shutter: 'Take the photograph',
    flashOn: 'Flash on',
    flashOff: 'Flash off',
    library: 'Choose from the library',
    close: 'Close',
    use: 'Use',
    retake: 'Retake',
    preview: 'The photograph, awaiting acceptance.',
    permissionTitle: 'The museum needs the camera to acquire objects.',
    permissionBody:
      'The camera is used only while this screen is open. Photographs stay on this phone.',
    permissionAsk: 'Allow the camera',
    permissionSettings: 'Open settings',
    note: 'A note for the record (optional)',
    noteHint: 'Where it came from, who gave it, why it stays. The curator may quote it.',
  },

  object: {
    backToGallery: 'Return to the Gallery',
    notFound: 'This object is no longer in the collection.',
    listen: 'Listen',
    stopListening: 'Stop',
    stop: (n: number) => `Stop ${n}`,
    edit: 'Edit',
    relabel: 'Another curator',
    loanOut: 'Loan out',
    moveTo: 'Move to',
    deaccession: 'Deaccession',
    deaccessionTitle: 'Deaccession this object',
    deaccessionBody:
      'The photograph and every label are removed from the museum. The accession number is retired.',
    cancel: 'Keep it',
    provenance: 'Provenance',
    accessionNo: 'Accession number',
    acquired: 'Acquired',
    curator: 'Curator',
    otherLabels: 'Other labels',
    show: 'Display this label',
    report: 'Report this label',
    zoomHint: 'Pinch to look closer.',
    note: 'In the Director’s words',
    noteEmpty: 'The Director has not yet written about this object.',
    noteField: 'The Director’s note',
    noteWrite: 'Write a note',
    noteEdit: 'Revise the note',
    noteSave: 'Save the note',
    noteCancel: 'Cancel',
    noteRelabel:
      'The label on display predates this note. Another curator will take it into account.',
  },

  catalogue: {
    heading: 'The Catalogue',
    field: 'Search the collection',
    placeholder: 'A name, a material, a number',
    hint: 'Titles, notes, materials, wings or accession numbers.',
    none: 'Nothing in the collection answers to that description.',
    found: (n: number) => `${plural(n, 'object', 'objects')} found.`,
    entry: (number: string, wing: string) => `${number}, ${wing}`,
  },

  annualReport: {
    heading: (year: number) => `Annual Report ${year}`,
    open: 'Annual Report',
    year: 'Year',
    acquired: (n: number) =>
      n === 0
        ? 'No objects were acquired. The trustees describe the year as consolidating.'
        : `The museum acquired ${plural(n, 'object', 'objects')}.`,
    busiestMonth: (month: string) => `The busiest month for acquisitions was ${month}.`,
    busiestWing: (wing: string) => `${wing} received the most attention.`,
    material: (material: string) =>
      `The material of the year was ${material}. The board has noted this without comment.`,
    first: (title: string) => `The year opened with ${title}.`,
    latest: (title: string) => `Its most recent acquisition is ${title}.`,
    closing: 'The museum thanks its Director for another year of service.',
    untitled: 'an object awaiting cataloguing',
    titled: (title: string) => `“${title}”`,
    share: 'Share the report',
  },

  edit: {
    heading: 'Revise the label',
    words: (n: number) => `${plural(n, 'word', 'words')}. The curators aim for 40 to 90.`,
    save: 'Save the revision',
    restore: "Restore the curator's text",
    sizes: 'Size',
  },

  curators: {
    heading: 'The curators',
    relabelHeading: 'Ask another curator',
    current: 'Appointed',
    appoint: 'Appoint',
    ask: 'Ask for a label',
    alreadyWritten: 'Display their label',
    queued: 'The curator has the object under consideration.',
    hangsIn: (finish: string) => `Their labels hang in ${finish} frames.`,
    finishes: { gilt: 'gilt', ebony: 'ebony', walnut: 'walnut', silver: 'silver' },
  },

  loan: {
    heading: 'Loan out',
    portrait: 'Post',
    story: 'Story',
    dayWall: 'Light wall',
    nightWall: 'Dark wall',
    wallTextOn: 'Wall text shown',
    wallTextOff: 'Wall text omitted',
    share: 'Share',
    save: 'Save to photos',
    saved: 'Saved to photos.',
    savePermission: 'The museum needs permission to save to your photos.',
    from: (museum: string) => `From ${museum}`,
  },

  report: {
    heading: 'Report this label',
    intro: 'Reports are read by the museum and help correct the curators.',
    reasons: {
      offensive: 'Offensive',
      wrong: 'Wrong about the object',
      other: 'Other',
    },
    note: 'Anything to add (optional)',
    includePhoto: 'Include the photo',
    includePhotoHint: 'Without this, the report is sent with the label text only.',
    send: 'Send the report',
    sent: 'The report has been received. It will be sent when the line is restored, if it is not already.',
  },

  wings: {
    heading: 'Wings',
    locked: 'New wings open at the tenth acquisition.',
    add: 'Open a new wing',
    newName: 'Name of the new wing',
    newNamePlaceholder: 'A room, a shelf, a drawer',
    rename: 'Rename',
    moveUp: 'Move up',
    moveDown: 'Move down',
    remove: 'Close this wing',
    removeBody: 'Its objects return to the Main Hall.',
    objects: (n: number) => plural(n, 'object', 'objects'),
    save: 'Save',
  },

  exhibitions: {
    heading: 'Exhibitions',
    empty:
      'No exhibitions have been mounted. An exhibition hangs three to eight objects together under one title, with an introduction panel written by a curator.',
    new: 'Mount an exhibition',
    tooFew: 'An exhibition needs three labelled objects.',
    step: (n: number) => `Step ${n} of 3`,
    chooseObjects: 'Choose three to eight objects',
    chosen: (n: number) => `${n} chosen`,
    chooseCurator: 'Choose the curator',
    review: 'The introduction panel',
    proposing: 'The curator is writing the introduction.',
    next: 'Next',
    back: 'Back',
    titleField: 'Title',
    introField: 'Introduction',
    introWords: (n: number) => `${plural(n, 'word', 'words')}. Panels run 60 to 100.`,
    mount: 'Mount the exhibition',
    exportImage: 'Export as one image',
    edit: 'Edit the panel',
    save: 'Save',
    remove: 'Close the exhibition',
    removeBody: 'The objects remain in the collection.',
  },

  requests: {
    heading: "The Curator's Requests",
    today: 'Today',
    fulfilled: 'Fulfilled',
    past: 'Past requests fulfilled',
    none: 'No requests have been fulfilled yet.',
  },

  // Development builds only; never shown in a release.
  dev: {
    heading: 'Development',
    seed: 'Fill with sample objects',
    seeding: 'Hanging forty-eight objects',
    unseed: 'Remove sample objects',
    done: (count: number) => `${count} objects.`,
  },

  office: {
    heading: 'Museum Office',
    name: 'Name of the museum',
    save: 'Save',
    defaultCurator: 'Appointed curator',
    change: 'Change',
    wall: 'Wall',
    wallSystem: 'As the phone',
    wallDay: 'Day',
    wallNight: 'Night',
    audio: 'Audio guide',
    voiceDefault: 'The phone’s voice',
    voiceOthers: 'Other voices',
    /** The engine names voices by code ("en-au-x-aua-network"); the Director sees the accent and a number. */
    voiceName: (language: string, n: number) => {
      const region = language.split(/[-_]/)[1]?.toUpperCase() ?? '';
      const accents: Record<string, string> = {
        US: 'American',
        GB: 'British',
        AU: 'Australian',
        IN: 'Indian',
        CA: 'Canadian',
        IE: 'Irish',
        NZ: 'New Zealand',
        ZA: 'South African',
        NG: 'Nigerian',
        SG: 'Singaporean',
        PH: 'Philippine',
      };
      return `${accents[region] ?? language} English, voice ${n}`;
    },
    voiceNeedsConnection: 'Needs a connection',
    voiceOffline: 'Works without a connection',
    speed: 'Speed',
    speeds: { slow: 'Slower', normal: 'Normal', fast: 'Faster' },
    sample: 'Welcome to the museum. Please do not touch the objects.',
    collection: 'The collection',
    export: 'Export the collection',
    exporting: 'Preparing the archive.',
    exportFailed: 'The collection could not be exported. Nothing in the museum has changed.',
    import: 'Import a collection',
    importTitle: 'Import a collection',
    importBody:
      'The imported collection replaces the one on this phone. Accession numbers already issued are never reused.',
    importConfirm: 'Replace the collection',
    imported: (n: number) => `${plural(n, 'object', 'objects')} imported.`,
    importFailed: 'The file is not a collection exported by this museum.',
    anniversariesHeading: 'Anniversaries',
    anniversaries: 'Anniversary notices',
    anniversariesHint:
      'A short notice on the anniversary of each acquisition, at ten in the morning.',
    anniversariesDenied: 'Notices are turned off for this museum in the phone’s settings.',
    deaccessionAll: 'Deaccession everything',
    deaccessionAllBody: (word: string) =>
      `Every object, label, wing and exhibition is removed. The museum stays open and its numbers are never reused. Type ${word} to confirm.`,
    deaccessionWord: 'DEACCESSION',
    deaccessionConfirm: 'Deaccession everything',
    cancel: 'Cancel',
    privacyHeading: 'Privacy',
    privacy:
      'Everything in the museum lives on this phone. There is no account. To write a label, a reduced copy of the photograph, without location or other metadata, is sent to the museum’s cataloguing service with the Director’s note, if there is one. Neither is kept there. Photographs that show a person are declined and nothing about the person is stored. Reports include the photograph only when you ask.',
  },

  anniversary: {
    channel: 'Anniversaries',
    title: (museum: string) => museum,
    body: (years: number, title: string, others: number) =>
      `${plural(years, 'year', 'years')} ago today, the museum acquired ${title}${
        others > 0 ? `, and ${plural(others, 'other', 'others')}` : ''
      }.`,
    untitled: 'an object',
  },

  widget: {
    displayName: 'Object of the Day',
    description: 'One object from your museum, with its label, each day.',
    empty: 'The collection awaits its first object.',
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
    /** The registrar's rubber stamp on a catalogued label, over the date of acquisition. */
    stamp: 'Accessioned',
    acquiredByRequest: 'Acquired by request',
    awaitingCataloguing: 'Awaiting cataloguing',
  },

  cataloguing: {
    stillConsidering: 'The curator is still considering the work.',
    tryAgain: 'Try again',
    inProgress: 'The curator is examining the work.',
    toGallery: 'Hang it in the Gallery',
    retake: 'Acquire another',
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
    closedHeading: 'This room is closed',
    closedBody:
      'Something in the building did not open as it should. The collection is kept on this phone and has not been touched.',
  },
} as const;

export type Strings = typeof en;
