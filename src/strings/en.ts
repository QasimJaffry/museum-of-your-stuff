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
    loanOut: 'Share this label',
    museumOffice: 'Museum Office',
    curatorsRequest: "The Curator's Request",
  },

  /**
   * The first day: thirteen rooms from the door to the Main Hall. The proof and the paywall quote
   * are real curator lines, not reviews; the price comes from the store (see DECISIONS.md).
   */
  onboarding: {
    continue: 'Continue',
    progress: 'Progress',
    welcome: {
      headline: 'Your things, finally on display.',
      body: 'Photograph an object. A curator writes its label. It goes up on your wall.',
      sampleDescription: 'A rubber duck, cut out as a sticker',
      cta: 'Open my museum',
    },
    goal: {
      headline: 'What brings you to the museum?',
      options: {
        treasures: 'I want to see my belongings as treasures.',
        funny: 'I want something funny to send friends.',
        record: 'I want a record of what I own.',
        goodbye: "I'm clearing out and want to say goodbye properly.",
        collector: 'I collect things and they need a home.',
        curious: "I'm just curious what a curator would say.",
      },
    },
    pains: {
      headline: 'What keeps your things from getting the attention they deserve?',
      hint: 'Choose as many as apply.',
      options: {
        lost: 'Their photos are lost in my camera roll.',
        unasked: 'Nobody has asked me about them.',
        forgotten: "I can't remember when I got half of it.",
        dull: 'Captions I write are dull.',
        toomuch: 'I own too much to look at it all.',
        guilt: 'I feel guilty letting things go.',
      },
    },
    proof: {
      headline: 'The curators have already started.',
      /** Real lines the curators wrote for the test collection (see README), not visitors' reviews. */
      curatorLines: [
        {
          who: 'The Naturalist',
          tag: 'Flamingo ornament',
          text: 'The object survived four winters and the dog next door.',
        },
        {
          who: 'The Critic',
          tag: 'Sneakers',
          text: 'As noted by the Director, these sneakers retired from running in 2019 but remain on the payroll.',
        },
        {
          who: 'The Archaeologist',
          tag: 'Fidget spinner',
          text: 'Scholars suggest this fidget spinner functioned as a primitive navigational tool for small-scale maritime expeditions.',
        },
      ],
    },
    cards: {
      headline: 'Do you recognise this?',
      hint: 'Swipe right if you do, left if you do not.',
      agree: 'That is me',
      dismiss: 'Not me',
      statements: [
        'I have a drawer I am afraid to open.',
        'Every object here has a story I have never told.',
        'I keep things for reasons I cannot explain.',
        'My camera roll is a warehouse, not a gallery.',
      ],
    },
    solution: {
      headline: 'A smarter way to look at what you own.',
      /** Each pain is answered by one thing the museum does. */
      items: {
        lost: 'Every object gets its own sticker and its own place on the wall.',
        unasked: 'A curator takes an interest, and writes it down.',
        forgotten: 'Every object is numbered and dated on the record.',
        dull: 'Four curators, four voices, one label each.',
        toomuch: 'Wings and exhibitions sort the collection as it grows.',
        guilt: 'A label and a poster keep the memory, whatever happens to the object.',
      },
    },
    name: {
      headline: 'Whose museum is it?',
      label: 'The museum is named for',
      placeholder: 'A surname, a street, a cat',
      template: (name: string) => `The ${name} Museum of Everyday Objects`,
      /** What a museum is called when the visitor would rather not say. */
      unnamed: 'The Museum of Everyday Objects',
      cta: 'Name my museum',
      skip: 'Leave it unnamed',
    },
    curator: {
      headline: 'Who should write your labels?',
      cta: 'Appoint my curator',
    },
    camera: {
      headline: 'Show us something you own.',
      bullets: [
        'Photograph it or choose from your library.',
        'It is cut out on your phone.',
        'Each photograph is sent once to the curator, and never kept there. Photographs of people are declined.',
      ],
      allow: 'Allow the camera',
      later: 'Not now',
    },
    processing: 'Preparing your first gallery wall...',
    demo: {
      headline: 'Photograph one object.',
      body: 'Anything. Your keys. A mug. A sock with a past.',
      cta: 'Take the photograph',
    },
    notices: {
      headline: 'Hear from your museum.',
      bullets: [
        'On this day: objects you added a year ago.',
        'Anniversary notices.',
        'The Curator’s Request, each evening.',
      ],
      allow: 'Allow notices',
      later: 'Not now',
    },
    paywall: {
      headline: 'Your museum, with no daily limit.',
      /** A real label line, from a rubber duck in the test collection, not a review. */
      quote:
        'According to the Director, the piece supervises every bath, though it has never once helped.',
      quoteBy: 'The Critic, on a rubber duck',
      /** The price is the store's own string; the trial is mentioned only when the store offers one. */
      terms: (price: string, trial: boolean, yearly: boolean) =>
        `${trial ? 'Free to start, then ' : ''}${price}${yearly ? ' a year' : ''}`,
      unavailable: 'The museum cannot reach the store just now.',
      bought: 'Thank you. The museum has no daily limit for you now.',
      free: (limit: number) => `Or keep ${limit} labels a day, free.`,
      start: 'Start my free week',
      restore: 'Restore purchases',
      nothingToRestore: 'There are no purchases to restore.',
      keepFree: 'Keep the free museum',
    },
  },

  /** The museum after hours: the objects are left unattended and have views. */
  night: {
    title: 'After Hours',
    subtitle: 'The objects have been left unattended.',
    toGallery: 'Lights on',
    hint: 'Tap one. It will not like it.',
    empty: 'The museum is empty. Not even the objects are here.',
    poked: 'Please do not touch the objects.',
    /** What an object says when nobody is looking. `title` is the label's title. */
    lines: [
      (title: string) => `I am a ${title.toLowerCase()}. I was not consulted.`,
      () => 'Has anyone seen the Director.',
      () => 'The Critic is staring at me again.',
      () => 'Nobody has asked how I am.',
      () => 'Please do not file me under miscellaneous.',
      () => 'This is not what the label said.',
      () => 'I would like to speak to the Registrar.',
      () => 'Do not look at my accession number.',
      (title: string) => `Someone should dust the ${title.toLowerCase()}. It is me. I mean me.`,
      () => 'I have notes on the lighting.',
    ],
  },

  gallery: {
    collectionSummary: (objects: number, wings: number) =>
      `Collection: ${plural(objects, 'object', 'objects')} · ${plural(wings, 'wing', 'wings')}`,
    empty:
      'The collection awaits its first object. Photograph anything you own and a curator will write its label.',
    acquireFirst: 'Acquire the first object',
    mainHall: 'Main Hall',
    requestDismiss: 'Not today',
    expanded: 'The museum has expanded. A second wing is open.',
    /** Read for a wall label: its stop number, title and date, medium and number. */
    /** The gallery red dot, said before the label when an object was just acquired. */
    newAcquisition: 'New acquisition.',
    wallLabel: (stop: number, title: string, date: string, medium: string, number: string) =>
      `Stop ${stop}. ${title}, ${date}. ${medium}. ${number}`,
    expandedAction: 'Visit the wings',
    nav: {
      requests: 'Requests',
      catalogue: 'Catalogue',
      curators: 'Curators',
      /** The exhibitions: the toolbar has room for one short word. */
      shows: 'Shows',
      office: 'Office',
    },
    onDisplay: (objects: number) =>
      `${objects === 0 ? 'Opening soon' : `${plural(objects, 'object', 'objects')}.`}\nAdmission free.`,
    newWing: 'New wing',
    share: 'Share the museum',
    afterHours: 'After hours',
    /** The row of room chips, as the screen reader names it. */
    rooms: 'Rooms',
    backup:
      'A number of objects have arrived since the collection was last exported. The museum recommends a copy.',
    backupAction: 'Export',
    backupLater: 'Later',
  },

  /** The poster: the whole museum on one tall image, for a story. */
  poster: {
    heading: 'Share the museum',
    room: (n: number, of: number) => `Room ${n} of ${of}`,
    since: (year: number) => `Est. ${year}`,
    stub: (objects: number) => `${plural(objects, 'object', 'objects')}. Admission free.`,
    curated: (curator: string, notes: boolean) =>
      `Curated by ${curator}${notes ? ', with notes from the Director' : ''}.`,
    admit: 'Admit visitor',
    visitor: (n: number) => `No. ${n}`,
    paint: 'The wall',
    paints: { tomato: 'Tomato', cobalt: 'Cobalt', butter: 'Butter', mint: 'Mint', night: 'Night' },
    share: 'Share the poster',
    save: 'Save to photos',
    saved: 'Saved to photos.',
    savePermission: 'The museum needs permission to save to your photos.',
    failed: 'The poster could not be made. Try again.',
    describe: (museum: string, objects: number) =>
      `A poster for ${museum}, with ${plural(objects, 'object', 'objects')} on it.`,
    empty: 'The poster needs at least one object. Acquire something first.',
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
      'The camera is used only while this screen is open. Each photograph is sent once to the curator to be catalogued, and is kept only on this phone.',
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
    loanOut: 'Share this label',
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
    otherLabels: 'What each curator wrote',
    onDisplay: 'On display',
    hangThis: 'Hang this one',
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
  },

  loan: {
    heading: 'Share this label',
    portrait: 'Post',
    story: 'Story',
    paint: 'Paint the wall',
    paints: {
      cobalt: 'Cobalt',
      object: 'Butter',
      poster: 'Tomato',
      catalogue: 'Mint',
      night: 'After hours',
    },
    wallTextOn: 'Wall text shown',
    wallTextOff: 'Wall text omitted',
    share: 'Share',
    save: 'Save to photos',
    saved: 'Saved to photos.',
    savePermission: 'The museum needs permission to save to your photos.',
    from: (museum: string) => `From ${museum}`,
    madeWith: 'Catalogued at The Museum of Your Stuff',
    fileName: (accessionNo: string) => `museum-label-${accessionNo.replace(/\W/g, '-')}`,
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
    sentTitle: 'Received',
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
    thisWeek: 'This week’s acquisitions',
    thisWeekBody: (n: number) =>
      `${n} objects arrived this week. The museum suggests they hang together.`,
    thisWeekMount: 'Mount them together',
    toGo: (n: number) =>
      `The first exhibition can be mounted after ${n} more labelled ${n === 1 ? 'object' : 'objects'}.`,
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
    noticesHeading: 'Notices',
    requestNotices: 'The Curator’s Request',
    requestNoticesHint: 'The day’s request, at six in the evening, unless it has been answered.',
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

  requestNotice: {
    channel: 'The Curator’s Request',
    title: (museum: string) => museum,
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
    /** A cataloguing attempt failed for a reason other than the line or the daily limit. */
    retrying: 'The curator’s reply was unreadable. The museum will try again shortly.',
  },

  cataloguing: {
    requestFulfilled: 'Request fulfilled',
    stillConsidering: 'The curator is still considering the work.',
    tryAgain: 'Try again',
    inProgress: 'The curator is examining the work.',
    toGallery: 'Hang it in the Gallery',
    retake: 'Acquire another',
    tryNow: 'Try again now',
    /** While the photograph is cut out and the label is written. */
    holdStill: 'The museum is deciding what this is.',
    steps: { lifted: 'Lifted', measuring: 'Measuring', label: 'Label' },
    stepDone: (step: string) => `${step}, done`,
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
