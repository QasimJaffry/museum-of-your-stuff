# Copy to post with the assets

Every label quoted here was written by the app's curators on a real phone. The object photographs are public domain or CC0 (sources in `raw/objects/SOURCES.tsv`).

## YouTube Shorts and TikTok

Add a sound in the app when posting; the files carry none on purpose.

**short-1-the-label.mp4** (25 s)

- Title: My old phone was sent to a museum
- Caption: I told the museum one true thing about my old phone. The curator took it from there. #museum #oldphone #flipphone #nostalgia #androidapp
- Pinned comment: The app is The Museum of Your Stuff. Photograph anything you own and a curator writes its museum label.

**short-2-five-labels.mp4** (23 s)

- Title: I let a museum catalogue my stuff
- Caption: Five things from my house, catalogued with appropriate seriousness. The fidget spinner one is my favourite. #museum #museumlabel #rubberduck #fidgetspinner #funny
- Pinned comment: Which object should go to the museum next?

**short-3-the-wall.mp4** (21 s)

- Title: Everything I own, hung like art
- Caption: Admission free. Please do not touch the objects. #museum #gallerywall #collection #android #indiedev

Hook check: each video says what is happening in its first two seconds, in words on screen, without needing sound.

## LinkedIn

Post `linkedin/carousel.pdf` as a document (title: "The Museum of Your Stuff"). Text:

> I built a museum for the things you own.
>
> Photograph a rubber duck, a fidget spinner, your grandmother's teapot. One of four curators writes its museum label, gives it an accession number and hangs it on a long gallery wall you walk along.
>
> The Archaeologist decided my fidget spinner was "a primitive navigational tool for small-scale maritime expeditions". The Critic wrote that my sneakers "retired from running in 2019 but remain on the payroll".
>
> Under the frame:
>
> - Expo and React Native, with Skia drawing every gilt moulding, cord and pool of light
> - Offline first: the collection lives in SQLite on the phone, and labels wait in a queue when there is no signal
> - A Cloudflare Worker calls Gemma 4 on Workers AI in two steps, looking at the photo and then writing, and every label is checked for invented numbers, brands and stock phrases before it is shown
> - No account. Photographs are reduced and stripped of location first
>
> Coming to Google Play. Happy to talk about any of it.
>
> #reactnative #expo #androiddev #indiedev #cloudflare

## Upwork portfolio

- Title: The Museum of Your Stuff, an Android app with a voice
- Images, in order: `upwork/1-cover.png`, `upwork/2-how-it-is-built.png`, `upwork/3-rooms.png`; add `video/short-1-the-label.mp4` as the project video if the form takes one.
- Role: Sole developer and designer
- Skills: React Native, Expo, TypeScript, Android, SQLite, Cloudflare Workers, LLM integration, UI design
- Description:

> A complete Android app, designed and built alone. You photograph something you own; the app's curators write it a museum label in one of four voices and hang it on a gallery wall you walk along sideways.
>
> What I did: the product idea and its voice, the visual design (a white-walled gallery with numbered rooms, gilt frames drawn with Skia, museum-style labels), the Expo and React Native app, offline storage and a cataloguing queue in SQLite, and the Cloudflare Worker that calls a vision model and then a writing model. Every label passes automated checks before anyone sees it, and the codebase carries 272 tests, strict TypeScript and WCAG AA contrast checks in CI.
>
> On the first live run I found and fixed two production bugs: the model spent its whole token budget thinking and returned nothing, and a photo of a clock face was rejected for having too many numerals. Both now have tests.

## Google Play

Screenshots and their captions are listed in `docs/store/google-play-listing.md`. Upload `play/screenshot-1.png` to `-8.png` in order and `play/feature-graphic.png` as the feature graphic.
