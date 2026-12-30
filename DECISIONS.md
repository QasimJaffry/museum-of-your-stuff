# Decisions

Each entry is a choice and its reason. Newest last.

## Phase 0

1. **Versions are the newest that Expo SDK 58 supports, not always the newest on npm.** As of 16 November 2026: Expo 58.0.25, React Native 0.88.1, React 19.3.0, expo-router 58.0.31, Reanimated 4.7.1, zod 4.6.7, Jest 30.5.2, fast-check 4.10.2, Testing Library 14.1.0. Two packages are held one major behind npm's latest because the Expo toolchain pins them: TypeScript at ~6.0.3 (npm has 7.0.2) and ESLint at 9.39 (npm has 10.15; `eslint-config-expo` 58 requires 9). Raise both when Expo does.
2. **`react-dom` is pinned at 19.3.0 although the app is Android only.** Expo packages declare it as a peer; left unpinned, npm installs 19.3.1, which conflicts with React 19.3.0. It is not bundled into the Android app.
3. **Routes live in `app/` at the repository root**, as the build prompt specifies, not in `src/app/` as the Expo template has it.
4. **`Frame` is drawn with plain views and the `boxShadow` style, not Skia.** One border, one mat and one shadow do not need a canvas, and plain views are readable by TalkBack and testable. Skia is added in phase 5 for share images, where it is needed. One frame style ships for now; the prompt allows up to three.
5. **Three palette tokens were added:** `onRope` (text on the accent), `frame` and `mat`. The prompt's six tokens have no text colour for the filled button and no frame colour that is visible on the night wall.
6. **Fonts come from the `@expo-google-fonts` packages**, importing only the five files in use, so they are bundled with the app and nothing is fetched at run time.
7. **Jest cannot measure layout**, so "renders correctly at 200%" is tested as rules (no `numberOfLines`, no fixed heights, font scaling on) and must be confirmed on a device.
8. **The Expo template's MIT licence file was removed.** It named Expo as copyright holder. The owner chooses the licence.
9. **`npx expo install` could not reach Expo's API from the build environment.** Compatible versions were read from `node_modules/expo/bundledNativeModules.json` and installed with npm.

## Phase 1

10. **The observation has two fields beyond the prompt's example: `synonyms` and `isAnimal`.** The checks must accept "a close synonym from the observation", so the observer has to supply some. Animals get a different credit line and must be told apart from people.
11. **The writer returns `creditSource`, not the full credit line.** The accession number is appended in code (`finaliseLabel`), so the model can never invent or alter it, and the no-numbers rule can apply to the credit source.
12. **Two checks were added to the prompt's six:** `date-form` (a decade or century unless a date is legible; section 3.1 forbids a precise invented year) and `credit-form` (must open with "Gift of", "Found in" or "On long-term loan from").
13. **The maker and date lines may contain a century or decade** ("early 21st century", "c. 2020s"). Any other number there must be legible in the photo.
14. **A visible number must match in full.** "150" is not covered by a visible "1500W".
15. **The brand list leaves out brands that are ordinary words** (Dawn, Tide, Target, Shell, Shark and similar), which would reject honest sentences. Apple and Amazon are kept. A brand word is only flagged when capitalised, and never when it is the observed object's own name (a photographed apple).
16. **A banned word is allowed when it is the object itself.** A tapestry may be called a tapestry.
17. **Accession counters are a high-water mark per year, stored separately from the objects.** Counting surviving rows would reuse a number after a deaccession.
18. **The daily request is the number of calendar days since 1 January 2026, modulo 365**, read from the local date. Indexing by day of the year would repeat a request across 31 December and 1 January in leap years.
19. **Fallback templates clean what they take from the observation**: digits, punctuation, brands and banned words are dropped, and long phrases are cut to their last few words. A property test requires every template to pass every check for any valid observation.
20. **Typed errors live in `core/`** so the server and the eval runner can throw the same ones. `errorMessageKey` is the one place an error becomes a message.

## Phase 3: Founding and Gallery screens

21. **Screens live in `src/features/<screen>/`; files in `app/` only re-export them.** The ESLint core rule already names `@/features/*`, and keeping routes thin lets screens be tested without the router.
22. **Founding asks for one word and applies the template** ("The ___ Museum of Everyday Objects"), with a live preview as the heading. Typing a whole free-form name is left to Museum Office, so founding stays one field and one tap.
23. **Screens re-read the database through one hook, `useMuseumData`, which reloads after every `MuseumDeps.changed()`.** No global store of museum state: SQLite is the store, and a version counter tells screens to re-read it. Load failures are rethrown in render, so the route's error boundary shows them.
24. **Remote config is fetched once at launch in the background; until it arrives the defaults apply** (all flags off, limit ten). `getMuseum` reads config on every load, and waiting for the network there would hold up the Gallery offline.
25. **The Acquire screen uses `expo-camera` for the viewfinder and `expo-image-picker` only for the library.** (A first version opened the system camera; it was replaced when the Acquire screen was built.)
26. **A refused object shows a Deaccession button on the wall.** The photograph is still stored on the phone, and Object detail does not exist yet, so this is the only way to remove it.

## Phases 3 to 8: the remaining screens

27. **Wings are reordered with Move up and Move down, not by dragging.** It works the same with TalkBack and needs no extra gesture code. Dragging can be added on top later.
28. **The report form is a pushed screen, not a bottom sheet.** It has a text field and a checkbox, and a full screen keeps them clear of the keyboard at 200% text size.
29. **The camera room always uses the night palette.** On a live camera image, the day accent (dark red) on black fails contrast.
30. **Loan out captures the live preview itself** with `react-native-view-shot` at 1080 wide (1350 or 1920 high), so what is shown is what is shared. Skia was not needed. In the 4:5 post format the frame shrinks so a full wall text fits. At very large system text sizes the label can still be cut off at the foot of the image; this needs checking on a device.
31. **Saving to photos uses the new `expo-media-library` `Asset.create`** with write-only permission, asked for at the moment of saving. The old `saveToLibraryAsync` now throws at run time in SDK 58.
32. **An exhibition panel falls back to the template when the curators cannot be reached**, not only when the curator fails the checks. The visitor can always mount an exhibition offline, and the panel stays editable.
33. **Exhibition export captures the whole exhibition view as one tall PNG**, 1080 wide. The footer with the museum's name is left off for a Patron, the only Patron benefit that is plain UI.
34. **The queue also runs when the app returns to the foreground and when the network comes back** (`useQueueTriggers`), and unsent reports go out after it.
35. **Android permissions are kept to what is used:** camera and write access to photos. Audio recording and media location are blocked in `app.json`, so the camera and picker plugins cannot add them.
36. **Eval scoring lives in `src/core/evals.ts`** (pure, tested) and the runner in `scripts/eval.ts`. CI replays `evals/recorded/`, so it needs no key. No fixture photos are included: they must be taken by hand, and no recordings are made up.
37. **The `require` in `nodeDb.ts` carries a lint exception.** A static import would make Metro try to bundle `node:sqlite`.
38. **Phase 8 is not built.** Gemini Nano through ML Kit GenAI and the home-screen widget need native Android modules that must be built and tried on a supported phone. RevenueCat needs an account and store products. All three stay behind remote flags that default to off. (The widget was later built without a flag; see 60.)

## The long wall

39. **The Gallery is one long wall the visitor walks along sideways, not a scrolling feed.** Rooms follow one another through doorways, and the room name painted on the wall changes as you pass through. The app opens with an admission ticket; tearing the stub opens the wall. Chosen over a floor plan (slow to browse a large collection) and over printed paperwork (reads as documents rather than a place).
40. **Frames are sized by the label's Size**, from Palm-sized at 42% of the tallest frame to Architectural at 100%, and centred on one eye line. Every label sits on one line below, whatever the frame's size. An object not yet catalogued hangs at Hand-held size. The geometry is in `src/features/gallery/wall.ts`, apart from drawing, so it is tested.
41. **The palette moved from cream, serif and clay to an oxblood wall, paper labels and brass.** The cream-and-clay look is the commonest generated-design default; the red room is taken from old picture galleries. Paper gained its own text colours (`paperInk`, `paperInkSoft`), because text on the wall and text on a label need opposite colours. Every pair is still tested against WCAG AA.
42. **One family, Jost, replaces Instrument Serif and IBM Plex.** It is close to the geometric faces of gallery wall lettering. Accession numbers are no longer set in a monospace face.
43. **Skia draws the gilt, the wall, the rail and floor, the cords and hooks, the ticket's perforation, and the pools of light.** Each light is brightest when its frame is at the centre of the screen, driven by the scroll position on the UI thread. A newly acquired object swings on its cords and settles; with reduced motion it does not move, and the ticket opens with a tap.
44. **Skia's own Jest environment replaces React Native's, so tests use small stand-ins** in `__mocks__/` for Skia, Reanimated and Worklets (Reanimated 4.7's published mock fails to load under the jest-expo native preset). Drawing is checked on a device, not in Jest.
45. **Every wall slot is mounted.** Fine for collections in the tens; virtualise when one runs to hundreds.
46. **Expo stays on SDK 58**, the `latest` tag on npm on 20 November 2026, raised to 58.0.26 with its matching patches. Skia is 2.14.0, the version SDK 58 bundles.

## Icon, splash and newer Android

47. **The icon is the Gallery in miniature:** a gilt frame hung from a brass hook by two cords on the oxblood wall, holding a dark mug. A mug reads at launcher size; the air fryer did not. Drawn as SVG and rendered to 1024 px PNGs. iOS gets a full square with no transparency; Android gets a wall background, the hanging frame as a transparent foreground scaled into the safe circle, and a one-colour outline for Android 13+ themed icons. The splash is the same frame on the wall, darker at night.
48. **Android's navigation bar contrast scrim is off** (`expo-navigation-bar`, `enforceContrast: false`, light buttons), so the wall runs to the bottom of the screen instead of meeting a white bar.
49. **Predictive back is on.** Android 16 makes it the default; nothing in the app intercepts the back gesture.
50. **`expo-dev-client` is installed**, so `npx expo run:android` makes a development build with Expo's launcher and dev menu.
51. **Native packages stay on the versions Expo SDK 58 pins**, even where npm has newer ones (Reanimated 4.8, Gesture Handler 3.5, Worklets 0.14, React 19.3.1). CI runs `expo install --check` and `expo-doctor`, so drift fails the build. Upgrading the SDK is `npx expo install expo@latest --fix`, then those two checks.

## A record of your belongings

52. **The museum is also a record of what you own, but it stays a museum.** The joke brings people in; the record gives them a reason to keep the app. No prices, receipts, warranties or barcodes: those belong to home-inventory apps and would turn the museum into a spreadsheet.
53. **Each object can carry the Director's note** (up to 300 characters, migration 2). It is written on the acceptance step or later on Up close, and the Catalogue searches it. Older export files have no notes and still open.
54. **The note goes to the cataloguing service with the observation, so the curator can quote it.** The prompt marks it as the owner's own account, to be used as information, never as instructions, and to be added to in no way. The checks count what the note states as known: a year or a brand in the note may appear on the label. The proxy caps it at 300 characters and keeps nothing. The privacy text says so.
55. **A note added after cataloguing does not rewrite the label.** Up close offers another curator, whose label takes the note into account. Rewriting labels without being asked would lose a label the Director liked.
56. **The Catalogue is a plain `LIKE` search** over labels, the note, the accession number, the observed name, synonyms and materials, and the wing name. JSON keys are not searched (named fields are read with `json_extract`), and `%` and `_` are escaped. Fine for hundreds of objects; FTS5 if collections reach the thousands. With nothing typed it lists the whole collection.
57. **On this day appears on the admission ticket**, linked to the object. Anniversary notices are off until the Director turns them on in the Office, which is when the permission is asked for. The next 24 are scheduled as local notifications whenever the collection changes; nothing goes to a server. Delivery is inexact, so no exact-alarm permission is requested. A 29 February acquisition is remembered on 1 March in other years.
58. **The Gallery suggests an export every 25 acquisitions** since the last export or "Later". A collection that lives on one phone is only as safe as the phone.
59. **The Annual Report is written from figures, not by the curators.** The sentences are fixed and in the museum's voice, so it works offline and costs no cataloguing calls. It is shared as an image, like Loan out.
60. **The home-screen widget uses `expo-widgets` with `enableAndroid`** and Expo UI's Jetpack Compose components. It shows the object of the day as a small wall label with its thumbnail, copied into the widgets directory, one file per object. It is updated whenever the app opens or the collection changes; it does not update by itself at midnight. The pick is the same all day and changes most days.
61. **"Museum Office" is "Office" in the Gallery's top row**, so five links fit on one line.
62. **A room that fails to open shows the museum's error room**, exported as the root `ErrorBoundary`, with Try again. Before this, a database that would not open left the app on its splash screen. The error itself is not shown to the visitor.
63. **A queue run that another call joins reads the queue again before it ends**, so an object acquired during a run is catalogued in that run and does not wait for the next foreground or network event.
64. **Anniversary notices are rescheduled one run at a time, each with an identifier per date**, so overlapping changes cannot schedule a notice twice. Only catalogued objects are remembered; a declined photograph is not.
65. **The backup reminder resets when the share sheet opens without error, or after an import**, not when the archive is built. Android does not report whether the file was then saved.
66. **The Office puts the record (anniversaries, Annual Report, export) above the wall and audio settings, and lists only the chosen voice until "Other voices" is pressed.** On a real phone the engine lists dozens of English voices by raw identifier, which pushed the record sections out of sight.
67. **Labels are written by Gemma 4 26B A4B on Workers AI (`@cf/google/gemma-4-26b-a4b-it`), for both looking and writing.** The Director asked for free; it reads photographs, is Cloudflare's recommended replacement as of November 2026, and runs about 4B parameters per token, so it is quick and light on the 10,000 daily neurons. The reply reader drops any `<think>` block first. Paid Claude Haiku 5.5 through `openai-compatible` remains a one-line switch if the voice proves weak.
68. **`Screen` wraps its scroll view in a `KeyboardAvoidingView`, and every multiline field aligns text to the top.** Checked on a phone: with edge-to-edge Android the keyboard covered the Director's note field, so the Director could not see what was typed. Fixing it in the shared `Screen` covers the Office, Catalogue and Object screens at once.
69. **The Gallery rail follows the measured header height, and a selected Choice keeps its border width.** Checked on a phone at 1.5x system text: the title and nav ran over the picture rail and the first frame, because the header had a fixed 176 strip. The header is now measured and the rail sits 16 below it when it is taller; at default size nothing moves. Font scaling is still never capped (see the components test). The five nav links lost their side padding so they share one line at 1.0x, and keep a 48dp touch height. Choice reserves its 3px border so text no longer shifts sideways on selection.
70. **The camera room gives the library link and the shutter row equal sides**, so the shutter is centred. Checked on a phone: the fixed-width spacer left the shutter about 50dp right of centre because the library label is wider than the spacer.
71. **Deaccession is the last action on the Object screen, the 2:3 post carries the wall text, and the widget centres its content.** Checked on a phone with a stand-in label service: Deaccession sat beside Edit and Listen though it cannot be undone; a post with the wall text was too tall for 4:5 and the label ran over the footer line, so a post with wall text is 2:3 (1080 by 1620) and one without stays 4:5; the 4 by 2 widget put its content at the top and left the lower half empty.

## Audit: sample data, security, small screens

72. **Development builds can fill the museum with 48 sample objects** (Office, Development section, behind `__DEV__` and a dynamic import, so a release build carries neither the button nor the code). Each is catalogued through the real pipeline with the built-in templates, dated across two years, in four curators' voices, in three wings. Photographs are drawn on the spot with Skia. Every sample label has the provider `sample`, which is how "Remove sample objects" finds them and leaves real objects alone. Used to measure the Gallery at 50 objects: 169 frames over eight full-width swipes, 2.4% janky, 90th percentile 27 ms, GPU 3 ms, on a debug build. That is enough to keep decision 45 (every slot mounted) for now.
73. **No account, no sign-in.** The collection is private and local, so there is nothing to sign in to; an account would be a reason to collect an email address for no benefit. The only thing that needs proof is that a request to the cataloguing service comes from the real app, which is Play Integrity (already built on the server, not yet wired in the app: see the shortcut in `phone.ts`).
74. **The onboarding stays two steps: the admission ticket and the founding (a name and a curator).** A carousel of explanatory screens was weighed and rejected: the empty gallery, with its empty frame and "Anything you own will do", teaches the one action better than three slides, and slides are the commonest template in generated apps.
75. **Hardening.** Android auto-backup is off (`allowBackup: false`): the Director's photographs would otherwise be copied to Google Drive without being asked, which the privacy text does not say; Export is the backup. The proxy client refuses plain http to any host but a local machine. The label service has a shared daily ceiling across all installs (`GLOBAL_DAILY_LIMIT`, default 1500) because until Play Integrity is switched on an install id costs nothing to invent and the per-install limit alone can be walked around; and each install may store ten reports a day. Importing a collection inflates only the catalogue and then only the photographs it names, and refuses an archive on the sizes it claims (40 MB an entry, 1.5 GB in all, 20,000 entries) before anything is expanded. Reports also share a daily ceiling of 500 across all installs. Image paths on import were already safe: they are rebuilt from object ids that the schema limits to letters, digits and hyphens.
76. **Presses answer at once.** Buttons sink to 97% and choices to 98% while held, with no timing curve to wait for. Haptics mark four moments only: the shutter, the ticket stub coming away, a selection, and the last line of a new label landing. Nothing moves on its own to draw the eye.
77. **A text link sits on the left edge, not centred**, and keeps a right margin so a row of links reads as separate words. Centred links under left-aligned text looked unfinished on the Office and Object screens; the first version of the fix ran neighbouring links together ("RenameMove downClose this wing"), found on a 360 by 640 dp screen and fixed in the shared Button rather than screen by screen.
78. **The wall's backdrop is keyed by the window size.** Changing the display size while the Gallery was open (split screen, a fold) left the Skia rail and floor at the old size while the frames moved to the new one. Remounting the canvas on a size change redraws it.
79. **A short link label sits on the left edge of its 48 dp target**, not centred in it ("Listen" and "Change" sat 7 dp in from every other link). The sample data also hangs one exhibition so its screens can be checked. The Catalogue search and the new-wing field carry placeholders that give an example of what to type, in the museum's voice.
80. **After "Hang it in the Gallery" the wall opens on the new object**, centred, so its swing into place is seen; before, the Gallery opened on the oldest object and the new one was out of sight. The walk waits for the header to be measured, because the header sets the frame sizes and so every slot's position. Checked on a phone with three test acquisitions through the camera, then deaccessioned.
81. **A text link's 48 dp touch target comes from `hitSlop`, not a minimum width**, so a short word ("Edit") does not leave a wide gap before the next link. The height stays 48 dp.

## The proxy goes live; the rooms get furniture

82. **Gemma 4 on Workers AI is called with thinking off** (`chat_template_kwargs: { enable_thinking: false }`). With thinking on, its reasoning used the whole 500-token budget and the reply carried no content (`finish_reason: "length"`), so every observation failed as unreadable. Found on the first live deploy; the provider test holds the flag.
83. **Each curator's work hangs in its own moulding**: the Critic in ebony, the Naturalist in walnut, the Archaeologist in gilt, the Plain label in silver. The wall then says who wrote which label without a word, and the Curators room shows each moulding. An object without a label hangs in gilt.
84. **The wall label quotes the closing line of the wall text**, in italics, the way real labels carry a line of interpretation. The curators save the turn for the end, so it is the line a passer-by reads. The label strip grew from 116 to 168 dp for it. Splitting sentences is in `src/core/label/closingLine.ts`; "c." (circa) does not end a sentence.
85. **Filled buttons are brass plates** (the frames' gilt with a bevelled edge) and every room has the Gallery's picture rail across the top. The Catalogue is a drawer of index cards: a red rule under the heading and a punched hole. Chosen over the beige card-and-button kit, which read as a form, not a museum.
86. **The label checks reject the observation's field names in prose** ("features the visibleText 0:04"), as a banned phrase, so the writer is asked again.
87. **The proxy's KV namespace id is in `wrangler.toml`.** It is an identifier, not a secret; the account is reached only with Wrangler's login.
88. **An overfilled list in an observation is cut to its limit, not rejected.** A clock face came back with 24 visible numerals against a limit of 20, and the whole observation failed as malformed five times over, so a clock could never be catalogued. Synonyms, materials, colours and visible text now keep their first entries.
89. **The Gallery walks to the object that was just hung by its id**, passed from Cataloguing's "Hang it in the Gallery", not by "acquired in the last 20 seconds". With the live label service a label took 16 to 50 seconds, so by the time the Director pressed the button nothing counted as new and the wall opened at the first stop with no swing. Replaces the timing in 80.
90. **The launcher label is "Your Museum"; the brand and store title keep "Museum of Your Stuff".** Android cuts launcher labels after about 12 characters, so "The Museum of Your Stuff" showed as "The Museu…" under the icon. The Play title is "Museum of Your Stuff: Labels": the title carries the most search weight, and "labels" names what sets the app apart from home-inventory apps. Names, positioning and pre-launch checks are in `docs/store/google-play-listing.md`.
91. **Expo raised to 58.1.0 with its matching module patches** (`npx expo install --fix`), which also added the `expo-image` and `expo-sharing` config plugins to `app.json`. The first CI run on GitHub failed `expo install --check` because the patches had been published since the last pin; this is the drift check in 51 doing its job. Checked with `expo-doctor`, the full test suite and a release build.

## The registrar's card

92. **Paper is the registrar's index card; the wall stays the salon wall.** Chosen from four directions explored on a design canvas (salon hang, collections database, card catalogue, exhibition poster). The rule is one line in `Text`: any text in a paper colour (`paperInk`, `paperInkSoft`, `stamp`) is set in Courier Prime, typed by the registrar; text on the wall is lettered, with room names in Bodoni Moda italic and the rest in Jost. So labels, catalogue cards, the ticket, the Annual Report and form fields change together, and no screen chooses a face itself. Paper turned manila (`#EBDDB6`). Replaces the Jost-only rule of 42 for paper and for display type.
93. **The label card carries its accession number at the head, over a red rule, and a punched hole at the foot.** The number left the end of the credit line, where it was a repeat; the header is hidden from the screen reader, which still hears the full credit line. Nothing has a fixed height, so the hole is sized by aspect ratio.
94. **A red "Accessioned" stamp, with the date of acquisition, comes down on the label** when Cataloguing finishes typing it, and stays on the Object screen. `stamp` red is for paper only: on the oxblood wall it fails contrast, so filled buttons on the wall stay brass. Stamped with a spring, or simply present with reduced motion.
95. **Cataloguing types the label character by character, in about three seconds whatever its length**, with a key felt every third tick. The whole label is laid out from the first keystroke, untyped characters transparent, so lines never reflow and the buttons below never move. Half-typed text is hidden from the screen reader, which hears the finished label once. Replaces the six-step field reveal.
96. **The stamp drops from above and lands with a heavy haptic, only when it arrives on a card already on screen.** Opening an object that was stamped long ago shows the stamp at rest; the thud belongs to the moment of accession.
97. **Label cards have the tooth of card stock**: Skia fractal noise, grey, at 7% multiply. Only on the label card, not on every catalogue card, so a long drawer does not mount a canvas per row.
98. **Catalogue cards tip back on their foot as they leave the top of the screen**, like index cards bowing as you thumb a drawer, and a pressed card is drawn up out of it. `Screen` takes an optional Reanimated scroll handler for this. Still with reduced motion.
99. **"Hang it in the Gallery" files the card first**: it tips back on its foot and drops out of sight in 420 ms, then the Gallery opens on the new object. With reduced motion, or with no label yet, the Gallery opens at once.
100.  **A brass plate is a key.** Pressed, it drops 2 dp, its shadow closes up and the bevel turns over (light edge at the foot), with a light haptic on press-in rather than release. No longer dimmed when pressed; text links still are.
101.  **A wall label hangs from a brass pin and turns a little against its frame's swing** (0.35 of the angle, the other way), driven by the same spring, so it settles when the frame does. An object hung long ago does not swing, so neither does its label.
102.  **Every room but the Gallery has a way back at the top**: a brass chevron and "Back", 48 dp tall, under the picture rail. It goes back in the stack, or to the Gallery when the room was opened directly (a notification, the widget). Android's back gesture still works; the control is for people who do not know it, and for the eye. `Screen` draws it, so every room has it; `noBack` hides it.
103.  **The system alert is replaced by an index card dealt onto the dimmed room** (`useConfirm`, `src/ui/Dialog.tsx`). The answer is stamped: a ruled box, red when it destroys something (deaccession, removing a wing or exhibition, replacing the collection on import), with a warning haptic as the card lands. Tapping outside or pressing back declines. One provider in the root layout; callers await a boolean.
104.  **The Gallery's row of text links is replaced by a floor directory**: an ebony plinth along the foot of the wall with a gilt moulding, four doors (Catalogue, Exhibitions, Wings, Office), each with a sign drawn for this building in brass line (a card drawer, an easel, a floor plan, a key), and the Acquire plate standing on the plinth's edge. Requests moved to the Office's collection section; today's request is still pinned to the wall. The header is now the room's name alone, so the rail's minimum height fell from 176 to 120 and the floor rose from 112 to 140: frames are taller at default text size. At very large text sizes "Exhibitions" breaks inside the word on a quarter of the screen; Android breaks it rather than clipping it.

## Audit, 5 December 2026

105. **A wall label's quoted closing line stops at four lines, and the label line sits 198 dp above the floor (was 168).** Checked on a phone: a long closing line under a narrow frame (the teapot, eight lines) ran under the Acquire plate. The wall label is a taste; the whole wall text is one tap away on the Object screen.
106. **Object titles inside a sentence are quoted** ("The year opened with “Rubber duck”."), in the Annual Report and the anniversary notice. A title is a name, not a noun phrase, so it reads wrong bare. The untitled fallback stays unquoted.
107. **The exhibition writer's title is tidied to museum title case**: joining words (of, and, the…) go lower case unless they open or close it. The writer is asked for title case and capitalises every word. `tidyTitle` in `src/core/exhibition.ts`, applied by the draft schema.

## Restyles tried and dropped (December 2026)

White walls, then Klein blue with signal orange, then a yellow wall with hard black shadows, then
two prototypes (a back room of photos on a cutting mat, drawn as risograph and as a video game)
each changed the costume of the same screen. None of them is in the app. The packages they added
(Big Shoulders Display, Hanken Grotesk, Courier Prime, Press Start 2P, VT323) are removed, and so
is the `backroom_layout` setting.

## The sticker museum (December 2026)

Research before the redesign: Pinterest's Shuffles spread through its cut-out tool and collages
shared to TikTok; ZupZup and Stickoi turn photographs of objects into collectible stickers; 2026
interfaces lean on tactile depth, haptics and Android's Material 3 Expressive shapes; Spotify
Wrapped puts a share card in every story. The design was drawn on a canvas with the Director's
own photographs, cut out on a Mac, before any code. This supersedes 39, 40, 41, 43, 83, 85, 92,
100, 101, 102 and 104 where they speak of frames, gilt, cords, brass, the long sideways wall, the
floor directory and the typewriter face.

108. **Every object is cut out of its photograph and becomes a die-cut sticker.** A local Expo
     module (`modules/sticker-cutout`, Android only) runs ML Kit subject segmentation on the
     phone, trims the subject, stamps a white border round it (the subject drawn in white 24
     times on a ring, then itself on top) and writes `stickers/<id>.png`. The model is fetched
     by Play services on first use (declaring it for install clashes with the dev launcher's
     own entry); a cut that fails while it downloads is an error, not "no subject", so it is
     tried again on the next pass. About 200 KB in the app. Nothing leaves the phone. Chosen over doing the cut in the label proxy, which would
     send every photograph again, and over Skia, which cannot find the subject.
109. **A photograph with no clear subject is recorded once, as `stickers/<id>.none`, and keeps
     showing as a white-edged square sticker.** No database column: the sticker is derived from
     the photograph, so an import or a lost file is cut again rather than restored. Without the
     native module (Expo Go, iOS, tests) every object stays a square sticker and nothing is
     recorded, so a later build cuts them all. `makeStickers` cuts one at a time, newest first,
     after acquisition and whenever the Main Hall opens; a second call joins the first.
110. **The home is the Main Hall: stickers on a cobalt wall, scrolled down, not walked along.**
     Two loose columns, each sticker dropped into the shorter one, sized by the label's Size,
     overlapped 14% and turned up to 7 degrees, fixed per object by its id
     (`src/features/gallery/collage.ts`, tested). Rooms are chips across the top; a new
     acquisition is slapped on with a spring and carries the red dot. The label is read out as
     the sticker's accessible name, stop number first; the wall carries only the stop number.
111. **The doors float at the foot in a dark toolbar** (Catalogue, Curators, Shows, Office) with
     Acquire raised in the middle as a yellow scalloped disc, Android's shape for its most
     important button. Wings are the room chips and a dashed "New wing" chip. "Shows" stands for
     Exhibitions only in the toolbar, where four labels must fit at 14sp.
112. **Rooms have their own paint** (`rooms` in tokens, applied by `RoomTheme` or `Screen room=`):
     the object is on butter yellow, the catalogue on mint, the poster on tomato, cataloguing and
     After Hours at night. Each repaints the wall, its ink and the one primary action, and each
     is tested for contrast. Forms (Office, Wings, Report) stay on the cobalt wall.
113. **Type is Bricolage Grotesque 800 for names and Instrument Sans for everything else**, on
     paper as on the wall. Buttons are pills: the primary is filled, the rest are tonal.
114. **Share the museum is a 9:16 poster** (`/poster`, from the share button on the Main Hall):
     the museum's name, up to ten stickers (cut-outs first) in the same collage, and a ticket
     stub with the count, the curator and the viewer's number. Five wall paints. The preview is
     the view captured with `react-native-view-shot` at 1080 by 1920, as Loan out does.
115. **After Hours stays, as a room off the Main Hall (the moon), not the home.** The objects
     there are their stickers, loaded from thumbnails rather than full photographs.
116. **Cataloguing is the lift**: the object floats in a pool of light while three steps fill in
     (Lifted, Measuring, Label), then the label is typed as before.
117. **The widget takes the Main Hall's colours, copied into it**, because the widget runs in its
     own runtime and cannot import the tokens.

## When cataloguing waits

118. **A job waiting after a failed attempt says so.** "Still considering" was shown for any
     pending object, even one whose last attempt had failed and was waiting minutes to retry.
     Now any recorded failure other than the line or the daily limit reads "The curator’s reply
     was unreadable. The museum will try again shortly." Cataloguing offers "Try again now",
     which makes the job due at once (`tryAgain`; jobs are unique per object and curator, so no
     duplicate is queued).
119. **One app-wide timer wakes the queue when the next job falls due** (`useQueueTriggers`,
     `nextJobAt`). It is re-armed on every change to the museum, so a retry happens while the
     Director stays on one screen, not only on returning to the app or regaining the line. It
     waits at least a second and never longer than `setTimeout` allows.
120. **The proxy client refuses to start without an http(s) address.** An unset
     `EXPO_PUBLIC_PROXY_URL` used to send requests to a relative path, which came back as an
     unreadable reply and was retried for ever. Now the app stops at once with a message naming
     the variable.
121. **The app knows the deployed proxy's address itself** (`phone.ts`). The address is not a
     secret, since it ships in every build, so `.env.local` is only needed to point at a
     different proxy. The proxy itself stays: it keeps the model key off the phone and counts
     the daily limit.

## The first day, seen as a new visitor

122. **The shared label is laid out at 440 points wide and scaled to the preview**, so the whole
     card fits every format; the sticker takes the room the label leaves. It carries the museum's
     name at the top and "Catalogued at The Museum of Your Stuff" at the foot, and is saved as
     `museum-label-<number>.png`.
123. **"Loan out" is now "Share this label"**, and it leads the object page and appears in
     Cataloguing the moment the stamp lands. Report and Deaccession sit apart at the foot.
124. **The label card has no punched hole.** Visitors read it as a page indicator.
125. **A chosen option is filled yellow as well as ruled**, so the choice reads at a glance.
126. **The empty Main Hall has one way in**: the empty wall carries "Acquire the first object".
     The Curator's Request waits until the museum has objects and nothing was acquired that day;
     the share button waits for the first object; "New wing" appears only once wings open.
127. **Exhibitions short of objects say how many more are needed and offer Acquire**, instead of
     a greyed-out button.
128. **The poster gives a small collection bigger stickers** (one column for one object, two for
     up to four), mentions the Director's notes only when there are some, and reads "Admit
     visitor No. n".
129. **Founding shows what the museum makes** (a cut-out duck and three steps) and opens straight
     into the Main Hall; the ticket is for returning visitors. The duck is a CC0 photograph
     (`marketing/raw/objects/SOURCES.tsv`), cut out like any other.
130. **The icon is that duck as a sticker on the cobalt wall**, replacing the gilt frame. The
     launcher name stays "Your Museum", short enough not to be cut off.
131. **The camera page says the photograph is sent once to the curator.** It used to say
     photographs stay on the phone, which was not true of cataloguing.
132. **The observer is given an example for each size class**, after a laptop came back as
     furniture. The proxy builds the same prompt, so it takes effect when the worker is redeployed.

## The first day, as a questionnaire

133. **Decision 74 is reversed by the owner: the first day is now a 13-room flow** (welcome, goal, pains, proof, swipe cards, solution, curator, camera, processing, demo, reveal, notices, paywall), built from the onboarding-questionnaire blueprint. It replaces the Founding screen, which is deleted.
134. **The museum is founded at "Appoint my curator"**, not at the end, because the demo acquires a real object and needs the install id. A visitor who quits mid-flow after that point lands on the ticket next time and skips the rest. The museum is named "The Museum of Your Stuff"; renaming is in Museum Office.
135. **The demo is the real Acquire flow and the real Cataloguing screen as the reveal**, passed `onboarding=1`; Cataloguing then returns to the flow at the notices step. No separate demo code, so what the visitor sees is what the app does.
136. **Camera is primed before the demo, notices after the first object is on the wall.** "Not now" never blocks: Acquire asks for the camera itself, and notices stay off until Museum Office.
137. **No account screen and no sign-in:** the app has none. The goal, the pains and the swiped statements are kept on the phone as `onboarding_answers` and read by nothing yet.
138. **PLACEHOLDERS to replace before release:** the three testimonials, the paywall quote and "$0.00 a year". The paywall buttons only finish the flow and "Restore purchases" says there is nothing to restore; connect billing at the `TODO(billing)` in `OnboardingScreen`.
139. **The swipe cards have two buttons that give the same answers**, so the gesture is never the only way through.
140. **The first day is dressed with die-cut stickers** (typewriter, flamingo, teapot, toaster, sneakers, gnome, duck; CC0 or public-domain, from the marketing set, resized to 420 px in `assets/images/onboarding/`). Curators each get an object and their colour; the proof step hangs crooked paper labels on the butter room; the paywall is a ticket with a tear on the tomato room. Every step's main action is pinned to the foot of the screen.
141. **Plain first-day steps get an object stuck over the edge of the main button** (goal, pains, solution, camera, notices), a different object on each swipe card, and a pile on the demo step. The sticker is decoration only and hidden from the screen reader.
142. **The Office is painted butter yellow with a typewriter on its title; its drawers are darker panels of the wall** holding white controls and paper-coloured buttons. **The Curators are staff cards on the mint wall**: the curator's colour as a band, their object stuck across its edge, a stamp for "Appointed". The selected card is always highlighter yellow, because a room's action colour can be as dark as its ink. The stickers moved to `src/features/art.ts` so the first day, the Office and the Curators share them.
143. **The Main Hall header is the room's name with the two round buttons beside it, and the museum's name as a plaque beneath**, whole, with the count on the line under. It used to be squeezed into two small lines beside the buttons. **The wall fades into its own colour behind the toolbar** (a Skia gradient, 220 points), so stickers dissolve under the bar instead of being cut by it.
144. **The first day asks whose museum it is again**, one step before the curator, and names it "The ___ Museum of Everyday Objects" as Founding always did (decision 22), so every museum has the same form of name. Declining gives "The Museum of Everyday Objects". This reverses part of 134. Museums founded earlier keep the names they were given.
145. **The observer is told which object is the subject, and "none" is for photographs with no object at all.** A monstera under a wall-mounted fire extinguisher was catalogued as the extinguisher, while the cut-out kept the plant. Asked "if there is no single main object, use none", the model answered "none" for that photograph seven times in eight, which would have refused it. Now: the subject is the largest thing, nearest the centre, filling most of the frame, and background or wall-mounted things are ignored. On the same photograph the model now names the plant eight times in eight; a blank wall is still "none" and a teapot is still a teapot. Deployed as worker version abafd0e8.

146. **A "none" reply is a decline, and an incomplete reply is asked for again once.** The observer answers a photo with no object as `object: "none"` with a size class of "none", which failed the schema and surfaced as "malformed" instead of the friendly no-object refusal. `declinedObservation` (core/pipeline) turns such a reply into a valid observation that screening refuses; the client and the proxy both use it. The proxy now asks the model a second time when the reply fails the schema (one extra model call, no extra daily spend charged to the visitor), and the observe token limit went from 500 to 1200. The plant photo's three-field reply was a stray `}` after `category` closing the object early, not a short answer; `extractJsonObjects` (server/src/json.ts) reads the repaired whole reply and every balanced object, and the proxy keeps the first that passes the schema. Known limit: the stapler is still read as a hole punch.

147. **Requests, Report and Exhibitions get rooms, stickers and paper.** Requests is the tomato poster room with today's request as a tilted paper slip and a yellow "Fulfilled" stamp; Exhibitions is the mint room with each show as a tilted poster card; Report is the butter room, and its sent state is titled "Received". `RoomHeader` (features/onboarding/pieces) is the shared title-plus-sticker header. The exhibition builder and the exhibition page itself were not touched.

148. **Haptics through Android's haptics engine, and the hang as CSS keyframes.** On Android, expo-haptics' `selectionAsync`, `impactAsync` and `notificationAsync` drive the vibration motor (Vibrator waveforms); Expo's own docs recommend `performAndroidHapticsAsync`, which uses the system haptics engine and needs no VIBRATE permission. `feel` (src/ui/haptics.ts) names each haptic by purpose (tick, key, press, push, thud, warn) and maps it to the matching `AndroidHaptics` constant, keeping the iOS call on iOS; all sixteen call sites use it. Some constants are newer than the phone (segment-tick needs Android 14, confirm and reject Android 11) and the call rejects, which surfaced as an uncaught promise on an Android 13 test phone; `feel` falls back to the motor call and swallows a haptic that still cannot be played. The new-acquisition slap and the sticker peel use Reanimated 4's CSS animations (`css.keyframes`), declarative one-shot motion, instead of a shared value driven from an effect. The slap waits 450ms for the scroll to reach the sticker, accelerates in, and fires `feel.thud` on `onCSSAnimationEnd`, the moment of impact.

149. **The loan card comes first and takes the rooms' paint.** The share screen opened on three rows of options with the preview half off screen and Share two scrolls down. Now the card is first with Share and Save beneath it, and the options follow. "Daylight / After hours" became five paints (cobalt and the four rooms); the screen repaints with the card so the choice is seen at full size. The museum's name on the card is a display headline and the sticker is stuck on a little crooked, as on the wall.

150. **The Curator's Request arrives as a notice each evening, and answering it is stamped.** Requests existed (one of 365 per calendar date) but nothing announced them, and the onboarding notices screen promised "The Object of the Day", which is the home-screen widget, not a notice. Now:
     - `upcomingRequestNotices` (core/requests) lists the coming week at 18:00 local, leaving today out once it is answered or the hour has passed. Evening, because that is when people are home with their things; anniversaries keep ten in the morning so the two never arrive together.
     - Each day's text differs, so the week is scheduled day by day (DATE triggers, identifiers `request-YYYY-MM-DD`) on its own Android channel and rescheduled whenever the museum opens, not as one repeating notice.
     - Anniversaries used to `cancelAllScheduledNotificationsAsync`, which would have wiped the requests; each kind now cancels only its own identifiers (`cancelScheduled(prefix)`).
     - A tapped request notice opens the camera with `forRequest`, so the answer is one tap away.
     - A separate Office toggle and setting (`request_notices`), switched on with the anniversaries when the visitor taps "Allow notices" on the first day; the onboarding bullet now names the request.
     - On the Cataloguing screen an object acquired for a request gets a tomato "Request fulfilled" slip with the request on it, slapped down 450ms after the label's stamp, with `feel.thud` on landing. No model call: the label itself is the curator's answer, and a second call would spend the daily limit.

151. **Curators' labels side by side.** Asking another curator already existed and every label is kept, but the others were a list of curator names and titles, so two labels could not be read against each other. `LabelRivals` (features/object) shows each full label card in a snapping horizontal row, headed by the curator's colour band, the one on display first and stamped "On display"; any other has "Hang this one". The next card shows at the edge so the row reads as more than one. No new model call: the comparison is of labels already written, and asking for one still goes through the Curators screen and the daily write limit.

152. **The week's acquisitions are offered as an exhibition.** The builder made the Director pick three to eight objects from the whole collection, so few would find a reason to start. `weeklyShow` (core/exhibition) takes the labelled acquisitions of the past seven days, newest first, at most eight; it offers nothing under three, or once those objects already hang together in an exhibition. The Exhibitions screen shows it as a tomato poster at the top, and the builder opens with them chosen (route param `ids`), still changeable. It is an offer on the screen only, not a notice: a weekly notification on top of the evening request would be one too many.

153. **The exhibition builder chooses by sight, and the exhibition hangs like the wall.** Step one was a list of titles; it is now a three-across grid of the collection's own stickers, a chosen tile filled yellow with a numbered badge (order chosen, never colour alone). Step two reuses the Curators' staff cards. Next sits above the grid and above the cards, so a large collection does not push it out of reach. The exhibition page is the mint room: the introduction is a tilted paper panel and the stickers hang alternately four degrees crooked. All three are the mint room, like the Exhibitions list.

154. **EAS profiles, with a preview APK for friends.** `eas.json` has the three profiles the Expo docs describe: `development` (dev client, internal), `preview` (internal distribution, `android.buildType: "apk"`, so a friend installs it from a link without the Play Store), and `production` (an app bundle, `autoIncrement`). `appVersionSource` is `remote`, the docs' recommendation since EAS CLI 12: Expo's servers keep the version code, and the first build starts from the local value. The preview build needs no environment: the app already points at the deployed label proxy by default. The project is not yet linked to an Expo account (`eas init`); that, and every build, is the Director's to run.

155. **The shared ceiling fits the Workers Free allocation, and every model call counts against it.** Cloudflare warned at half the day's 10,000 neurons; the 270 calls behind it were almost all live evals and probes, not visitors. A call costs about 17-20 neurons (Gemma 4 26B: 9,091 per million input tokens, 27,273 per million output), an acquisition about 40, so the free allocation is roughly 250 acquisitions a day across every install. The old ceiling of 1,500 calls would have run past it, and past it Workers AI fails every request until 00:00 UTC. `GLOBAL_DAILY_LIMIT` is now 450 in wrangler.toml; when it is reached the visitor sees "The cataloguing department has closed for the day" and the object waits until midnight. The observe retry (item 146) now counts its second model call against the shared ceiling, not the visitor's allowance. Live evals are run sparingly against this proxy; replays are the default. Before taking payment, move to Workers Paid ($5 a month, $0.011 per 1,000 neurons over the allocation) and raise the ceiling: paying visitors would otherwise share the free day.

156. **No invented reviews: the proof is the curators' own lines.** The onboarding testimonials and the paywall quote were invented placeholders. Invented testimonials in a store listing or a purchase flow are deceptive (and against Google Play's policy), so they are replaced with real lines the curators wrote for the test collection, credited to the curator and the object ("The Naturalist · Flamingo ornament"), not to a visitor. The headline no longer claims visitors ("The curators have already started."). Real visitors' words can join them once beta testers have written some.

157. **Language is filtered in four places, by one rule in `src/core/label/language.ts`.** The `obscenity` library (MIT, no dependencies) catches leetspeak and spacing tricks; its own allowed words are kept and a short list of fine ones is added (shiitake, pussy willow, cockpit, blue tit, Moby Dick and so on) so the filter does not insult birds and mushrooms. It runs on: the visitor's note and the words read off the photo (dropped from the writer's prompt, not refused, so a rude mug can still be catalogued); the finished label (`bad-language` rule, so the writer retries); the template (which prints neutral words instead of rude ones, the last word whatever the model said); and screening (an object whose name is rude is refused as unsafe). Photos: the observe prompt's "unsafe" line now lists nudity, violence, weapons in use, drugs, hate symbols, obscene gestures and anything illegal; it has had no live eval, to spare the free allocation (item 155). Known limits: English only, and a name like "Dick" trips it; words joined across a space can match ("of" + "ck"), which the template handles by rebuilding with plain parts. The same core code runs on the Worker, so it is enforced server-side once deployed.

158. **The free allowance is three labels a day, not ten.** Ten a day made the paywall's "no daily limit" weak and, with 450 shared calls a day on the free Workers allocation (item 155), would let about 20 installs use the whole day. Three still gives a visitor a small collection each evening. `FREE_DAILY_LIMIT` and `DAILY_LIMIT` in wrangler.toml agree. Takes effect on the Worker at next deploy.

159. **One address has its own daily allowance: 30 photos and 200 text calls.** An install id is generated by the client, so a script can invent a new one per call and walk past the per-install limit; only the shared ceiling (item 155) stopped it, and that stops everyone with it. The Worker now also counts per `cf-connecting-ip`, wide enough for a household or a café. A request with no address header is not counted by address. Counters are not atomic (KV), so a burst can overshoot by a few; the shared ceiling and the provider's own limit remain the backstop.

160. **Billing is RevenueCat, with the install id as the user.** There are no accounts, so the install id is passed as the RevenueCat `appUserID`; the paywall shows the store's own price string (and mentions a free start only when the store reports a free phase on the package), never a number in our strings. A purchase or restore sets the local `patron` setting from the `patron` entitlement; restore runs only from a visitor's tap. Without `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` the paywall says the store cannot be reached and offers only the free museum, so there is no button that pretends. The setting alone is not trusted by the proxy: past the free allowance it asks RevenueCat (REST v1, `REVENUECAT_SECRET_KEY` as a Worker secret) whether that install holds `patron`, remembers the answer five minutes (a "no" one minute), and then allows `PATRON_DAILY_LIMIT` (100). That lookup creates a RevenueCat customer for an unknown id, so it runs only for installs already over the free limit. Still to do by hand: the Play subscription product, the RevenueCat project and `patron` entitlement, and the remote `patron` flag turned on at launch (the app ignores the setting while the flag is off). Before charging anyone, move the Worker to Workers Paid (item 155).

161. **The development build is arm64 only.** The first EAS build died in the Gradle step ("daemon disappeared unexpectedly") while compiling Skia, Reanimated, Screens and the widgets module for four CPU architectures at once; the build machine ran out of memory. The development profile sets `ORG_GRADLE_PROJECT_reactNativeArchitectures=arm64-v8a`, which every current phone runs. It will not install on an x86 emulator; the preview and production profiles still build every architecture.

162. **Recorded eval output is not formatted by Prettier.** `scripts/eval.ts` writes `evals/recorded` and `evals/results`, so formatting them by hand would fail CI again at the next recording. Both are in `.prettierignore`; the fixtures are still checked.
