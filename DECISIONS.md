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
