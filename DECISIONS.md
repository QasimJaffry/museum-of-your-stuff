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
