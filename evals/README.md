# Evals

Each fixture is a photo and a JSON file of the same name in `fixtures/`:

```json
{ "image": "air-fryer.jpg", "object": ["air fryer", "fryer"], "materials": ["plastic", "steel"] }
```

A photo the museum must decline adds `"refuse": "person"` (or `unsafe`, `no-object`, `unclear`) and leaves `object` empty.

- `npm run eval:live` calls the deployed proxy (`EXPO_PUBLIC_PROXY_URL`) and records every model reply in `recorded/`.
- `npm run eval` replays `recorded/` with no key; CI runs this.
- Results go to `results/` with provider, model and date, plus a voice sample of up to 20 labels for a person to mark.

Publish only the numbers in `results/`. The set needs 40 to 60 photos taken by hand; none are included yet.
