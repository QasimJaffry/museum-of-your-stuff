# The Museum of Your Stuff

An Android app (Expo, React Native) that turns ordinary objects into museum pieces. Photograph something you own; the museum writes its label, gives it an accession number and hangs it on your wall.

The working title needs a Google Play search before it is used.

## Status

Phases 0 and 1 of the build prompt are done. The app does not yet take a photograph or write a label.

### Real

- **Tooling.** Expo SDK 58, React Native 0.88, TypeScript strict, ESLint, Prettier, Jest, GitHub Actions CI (`npm run check`).
- **Design system** (`src/ui/`). Day and night palettes, spacing and type tokens, the three bundled font families, `Text`, `Button`, `Frame`, `LabelCard`. Every text and background pair is tested against WCAG AA.
- **Specimen screen** (`app/index.tsx`). The reference air fryer label under an empty frame.
- **Core** (`src/core/`, pure TypeScript):
  - label and observation schemas (zod)
  - the checks that run after a label is written: length, invented numbers, invented brands, object named, banned phrases, exclamation marks, size, date form, credit form
  - a fallback template label for each of the four curators
  - curator definitions and the prompt builders for both pipeline stages
  - accession numbering
  - the 365 Curator's Requests and selection by date
  - typed errors and their mapping to in-character messages
- **Strings** (`src/strings/`). All interface text in one typed module.

| Day gallery                                                  | Night gallery                                                    |
| ------------------------------------------------------------ | ---------------------------------------------------------------- |
| ![The specimen screen on the day wall](docs/phase-0-day.png) | ![The specimen screen on the night wall](docs/phase-0-night.png) |

### Not yet built

Everything from phase 2 onward: the proxy and label providers, the eval set, camera, storage (SQLite), the Gallery, cataloguing, the offline queue, refusals, re-labelling, editing, audio guide, share images, wings, exhibitions, the request screen, export and import, the Play listing, the on-device provider, the widget and the Patron purchase. `server/` and `evals/` do not exist yet.

The launcher icon and splash image are still the Expo template's and must be replaced.

### Not yet verified

- The app has not been run on an Android phone or emulator. The Android JavaScript bundle builds (`npx expo export --platform android`), and the screenshots above come from a web render of the same screen in headless Chrome.
- Text at 200% font size has not been seen on a device. The component tests hold the components to the rules that prevent clipping (no line limits, no fixed heights, font scaling left on) but cannot measure layout.
- TalkBack has not been tried. Accessibility labels are asserted in tests only.
- The frame shadow uses the `boxShadow` style and has only been seen in the web render.

## Run

```bash
npm install
npx expo run:android     # development build; needs Android Studio or a connected phone
```

## Check

```bash
npm run check            # lint, typecheck, format check, tests
npm run test:core        # core only
```

## Layout

```
app/           routes only (expo-router)
src/core/      pure TypeScript: no React, React Native or Expo imports
src/ui/        design tokens and components
src/strings/   all interface text
docs/          screenshots
```

See `DECISIONS.md` for choices and their reasons, and `AGENTS.md` for the rules a coding agent should follow in this repository.
