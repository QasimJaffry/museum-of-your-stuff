# The Museum of Your Stuff

An Android app that turns the things you own into museum pieces. Photograph an object and one of four curators writes its label: title, maker, date, medium and a short wall text, in the voice of a real gallery. The object gets an accession number and a place on a long gallery wall you walk along.

![Feature graphic](marketing/play/feature-graphic.png)

| The wall                                             | A label                                              | A new acquisition                                       | The Director's note, quoted                                  |
| ---------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------ |
| ![The gallery wall](marketing/play/screenshot-1.png) | ![A label up close](marketing/play/screenshot-2.png) | ![A new label landing](marketing/play/screenshot-3.png) | ![A note quoted on a label](marketing/play/screenshot-4.png) |

Some labels from the test collection, as the curators wrote them:

- Fidget spinner, by the Archaeologist: _"Scholars suggest this fidget spinner functioned as a primitive navigational tool for small-scale maritime expeditions."_
- Sneakers, by the Critic, with the owner's note: _"As noted by the Director, these sneakers retired from running in 2019 but remain on the payroll."_
- Flamingo ornament, by the Naturalist: _"The object survived four winters and the dog next door."_

## What it does

- **Acquire.** Take a photograph or choose one from the library, and add a note in your own words if you like. The curator may quote it.
- **Four curators.** The Critic, the Naturalist, the Archaeologist and a plain label. Each one's work hangs in its own frame: ebony, walnut, gilt or silver.
- **The Gallery.** One long wall you walk along sideways, room by room. Frames are sized by the object's size and lit as they pass the centre of the screen.
- **A record of your belongings.** A searchable card catalogue, On this day, anniversary notices, an Annual Report, wings and exhibitions, and an Object of the Day home-screen widget.
- **Offline.** Objects photographed without a connection are catalogued when it returns.
- **Private.** No account. The collection lives on the phone. Photographs are reduced and stripped of location before cataloguing, and photographs of people are declined.

## How it is built

```
app/            routes only (Expo Router)
src/core/       pure TypeScript: label schemas and checks, curators and prompts, accession numbers
src/services/   SQLite storage, the cataloguing queue, the proxy client, import and export
src/features/   screens: Gallery, Object, Catalogue, Curators, Office and the rest
src/ui/         design tokens and components (Frame, Button, LabelCard, Screen)
src/strings/    all interface text
server/         Cloudflare Worker: the label proxy
evals/          label quality evaluations with recorded model output
marketing/      store, video and portfolio assets, and the script that builds them
```

- **App:** Expo SDK 58, React Native 0.88, TypeScript strict, Expo Router, Reanimated 4, Gesture Handler.
- **Drawing:** React Native Skia draws the gilt mouldings, the picture rail, cords and hooks, the ticket's perforation, and the pools of light that follow the scroll.
- **Storage:** expo-sqlite with migrations. Labels wait in a queue with exponential backoff and are catalogued when the app is in the foreground and online.
- **Labels:** a Cloudflare Worker calls Gemma 4 on Workers AI in two steps: look at the photograph and report only what is visible, then write the label. The Worker keeps per-install and global daily limits and stores nothing about the photograph.
- **Checks:** every label is checked before it is shown: length, invented numbers and brands, banned stock phrases, exclamation marks, the object named, size, date and credit form. A label that fails is written again, and if it fails twice the curator's built-in template is used.
- **Quality:** 259 tests, ESLint, Prettier and a typecheck in CI; every text and background colour pair is tested against WCAG AA; `src/core` is kept free of React and Expo by a lint rule and a test.

The reasons behind each choice are in [DECISIONS.md](DECISIONS.md).

## Run it

```bash
npm install
cp .env.example .env.local        # set EXPO_PUBLIC_PROXY_URL to your deployed proxy
npx expo run:android              # development build on a phone or emulator
```

The label proxy:

```bash
cd server
npm install
npx wrangler kv namespace create STATE   # paste the id into wrangler.toml
npx wrangler deploy
```

## Check it

```bash
npm run check        # lint, typecheck, format check, tests
npm run eval         # replays recorded label output; needs no key
```

## Marketing assets

`python3 marketing/build.py` rebuilds the Play feature graphic and screenshots, three vertical videos, Upwork images and a LinkedIn carousel from the phone captures in `marketing/raw/`, using headless Chrome and ffmpeg. The object photographs are public domain or CC0; their sources are in `marketing/raw/objects/SOURCES.tsv`.

## Not built yet

- Play Integrity is checked by the Worker but not yet sent by the app.
- The on-device model and the Patron purchase stay behind remote flags that default to off.

All rights reserved.
