# The Museum of Your Stuff

An Android app that turns the things you own into museum pieces. Photograph an object and one of four curators writes its label: title, maker, date, medium and a short wall text, in the voice of a real gallery. The object is cut out of its photograph on the phone, becomes a die-cut sticker with an accession number, and goes up on the Main Hall's wall. The whole museum can be shared as one poster.

![Feature graphic](marketing/play/feature-graphic.png)

<p align="center"><img src="marketing/video/demo.gif" width="300" alt="A new acquisition slapped onto the Main Hall wall, its label, the share card repainted, and an exhibition chosen from a grid of stickers"></p>

A 27-second recording from a phone: a new acquisition hangs, its label, the share card in another paint, and an exhibition chosen by sight. [MP4](marketing/video/demo.mp4).

| The Main Hall                                     | A label                                              | A new acquisition                                       | The Director's note, quoted                                  |
| ------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------ |
| ![The Main Hall](marketing/play/screenshot-1.png) | ![A label up close](marketing/play/screenshot-2.png) | ![A new object lifted](marketing/play/screenshot-3.png) | ![A note quoted on a label](marketing/play/screenshot-4.png) |

Some labels from the test collection, as the curators wrote them:

- Fidget spinner, by the Archaeologist: _"Scholars suggest this fidget spinner functioned as a primitive navigational tool for small-scale maritime expeditions."_
- Sneakers, by the Critic, with the owner's note: _"As noted by the Director, these sneakers retired from running in 2019 but remain on the payroll."_
- Flamingo ornament, by the Naturalist: _"The object survived four winters and the dog next door."_

## What it does

- **Acquire.** Take a photograph or choose one from the library, and add a note in your own words if you like. The curator may quote it.
- **Four curators.** The Critic, the Naturalist, the Archaeologist and a plain label, each with their own colour.
- **Stickers.** Each photograph is cut out on the phone (ML Kit subject segmentation, in a local Expo module) and given a white die-cut edge. Nothing leaves the phone for this.
- **The Main Hall.** Your stickers on a cobalt wall, sized by the object's size, a little overlapped and turned. Rooms are chips across the top; the doors float at the foot with Acquire in the middle.
- **Share the museum.** A 9:16 poster of your stickers and a ticket stub, ready for a story.
- **After hours.** The objects come alive, follow your finger with googly eyes and complain.
- **A record of your belongings.** A searchable card catalogue, On this day, anniversary notices, the Curator's Request each evening, an Annual Report, wings and exhibitions (the week's acquisitions are offered as one), and an Object of the Day home-screen widget.
- **Offline.** Objects photographed without a connection are catalogued when it returns.
- **Private.** No account. The collection lives on the phone. Photographs are reduced and stripped of location before cataloguing, and photographs of people are declined.

## How it is built

```
app/            routes only (Expo Router)
src/core/       pure TypeScript: label schemas and checks, curators and prompts, accession numbers
src/services/   SQLite storage, the cataloguing queue, the proxy client, import and export
src/features/   screens: Main Hall, Object, Poster, Catalogue, Curators, Office and the rest
src/ui/         design tokens and components (Sticker, Button, LabelCard, Screen)
modules/        sticker-cutout: the local Expo module that cuts objects out of photographs
src/strings/    all interface text
server/         Cloudflare Worker: the label proxy
evals/          label quality evaluations with recorded model output
marketing/      store, video and portfolio assets, and the script that builds them
```

- **App:** Expo SDK 58, React Native 0.88, TypeScript strict, Expo Router, Reanimated 4, Gesture Handler.
- **Drawing:** React Native Skia draws the icons, the Acquire button's scalloped shape, the ticket's perforation and the light an object is lifted into. Type is Bricolage Grotesque and Instrument Sans.
- **Storage:** expo-sqlite with migrations. Labels wait in a queue with exponential backoff and are catalogued when the app is in the foreground and online.
- **Labels:** a Cloudflare Worker calls Gemma 4 on Workers AI in two steps: look at the photograph and report only what is visible, then write the label. The Worker keeps per-install and global daily limits and stores nothing about the photograph.
- **Checks:** every label is checked before it is shown: length, invented numbers and brands, banned stock phrases, exclamation marks, the object named, size, date and credit form. A label that fails is written again, and if it fails twice the curator's built-in template is used.
- **Quality:** 316 tests, ESLint, Prettier and a typecheck in CI; every text and background colour pair is tested against WCAG AA; `src/core` is kept free of React and Expo by a lint rule and a test.

### What it costs, and how it is kept from running away

Every label is a paid model call, so the proxy defends the budget in layers. A request must pass each one:

| Layer       | Limit                                     | Why                                                      |
| ----------- | ----------------------------------------- | -------------------------------------------------------- |
| Install     | 3 photos a day free, 60 text calls        | The product's own allowance                              |
| Address     | 30 photos a day per IP                    | An install id is free to invent; this bounds a script    |
| Everything  | 450 model calls a day, retries included   | Sized to the Workers AI free allocation (10,000 neurons) |
| Attestation | Play Integrity (built, off until release) | Only the real app, from Play, may ask                    |

A photo costs about 40 neurons (two model calls), so the free allocation covers roughly 250 a day; on Workers Paid ($5 a month plus $0.011 per 1,000 neurons) a photo is about $0.0004. When a layer is reached the visitor sees that the department has closed for the day and the object waits for midnight UTC; the app never shows a raw error. Rude notes, text on the photo and rude labels are filtered by one rule that runs on the phone and on the Worker. The arithmetic is in DECISIONS items 155, 157 and 158.

The reasons behind each choice are in [DECISIONS.md](DECISIONS.md).

## Run it

```bash
npm install
cp .env.example .env.local        # optional: EXPO_PUBLIC_PROXY_URL overrides the deployed proxy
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
