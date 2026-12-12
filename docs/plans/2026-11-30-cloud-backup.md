# Cloud backup: Supabase with Google sign-in

Goal: a Director who changes phones gets the whole museum back, photographs included, by signing in with Google.

Decided (30 November 2026): Supabase, Google sign-in, account optional but prompted. The museum still works from the first photograph with no account.

## Shape: a backup, not a sync engine

The phone's SQLite stays the source of truth. The cloud holds a copy:

```
storage bucket "museums" (private)
  <user id>/catalogue.json        the same JSON the Export archive carries, replaced after each change
  <user id>/images/<object id>.jpg   uploaded once; photographs never change
  <user id>/thumbs/<object id>.jpg   uploaded once
```

- **Backing up**: after a change (the same `museumChanged` signal that refreshes screens), wait a few seconds, write `catalogue.json`, and upload any photograph the bucket does not have yet. Runs when the app returns to the foreground and when the network comes back, as the cataloguing queue does.
- **Restoring**: on a new phone, "I already have a museum" on the admission ticket → Google → download the catalogue and the photographs it names → `buildArchive` → the existing `importCollection`. The catalogue is validated exactly as an imported file is (`openArchive`): nothing from the network is trusted.
- **No conflict handling**, because one museum lives on one phone at a time. If two phones are signed in to the same account, the most recent backup wins; the Office says when the last backup was made and from which phone.
- No database tables are needed. Row-level security sits on storage only: a user reads and writes `<their id>/*` and nothing else.

Why not mirror the tables in Postgres: two-way sync means conflict rules, schema migrations on both sides, and a much larger surface. Nothing the Director asked for needs it. Mirroring the tables can come later if there is ever a web view of a museum.

## Packages (from the Expo and Supabase docs, read 30 November 2026)

- `@supabase/supabase-js`, with the session kept in `expo-sqlite/localStorage/install` (already a dependency).
- Google: `@react-native-google-signin/google-signin` (the library in Supabase's Expo guide). It needs its config plugin and a development build; it does not run in Expo Go. Its free version uses Google's legacy Android sign-in, which Google has deprecated in favour of Credential Manager. `react-native-nitro-google-signin` supports Credential Manager. Choose between them at step 2, after reading both install pages.
- The ID token goes to `supabase.auth.signInWithIdToken({ provider: 'google', token })`. The library does not pass a nonce, so "Skip nonce check" is switched on for the Google provider in Supabase.

## Steps

1. **Setup (the owner, in dashboards):** create the Supabase project; create a private bucket `museums` and its storage policy (below); in Google Cloud create a Web OAuth client and an Android OAuth client with the SHA-1 of both the debug key and the EAS/Play signing key; register both client IDs under Authentication > Providers > Google, Web first; switch on Skip nonce check. Put `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` in `.env.local`.
2. **Client:** install the packages; `src/services/cloud.ts` with the client, `backUp(deps)` and `restore(deps)`. Pure parts (which photographs are missing, the backup debounce) go in `src/core/` with tests.
3. **Signing in:** an Office section, "Keep the museum safe", with the Google button, the account's email, the time of the last backup, and "Sign out". The Gallery's backup reminder becomes "Sign in to keep the museum if this phone is lost" while signed out.
4. **Restoring:** "I already have a museum" on the admission ticket, before founding.
5. **Closing the account (Play requires it once accounts exist):** "Close the museum's account" in the Office deletes the bucket folder and the user. Deleting a user needs the service key, so this is a Supabase Edge Function. Play also wants a web page that explains how to delete an account.
6. **Words:** the privacy text, the Play data-safety form (photographs and email now leave the phone, encrypted in transit, deletable), and the README's "Private. No account." line.
7. **Checks:** sign in, back up, deaccession, sign out, clear the app's data, restore. Do this on a phone with a development build.

## Storage policy (step 1)

```sql
create policy "Directors read their own museum"
on storage.objects for select to authenticated
using (bucket_id = 'museums' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Directors write their own museum"
on storage.objects for insert to authenticated
with check (bucket_id = 'museums' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Directors replace their own museum"
on storage.objects for update to authenticated
using (bucket_id = 'museums' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Directors remove from their own museum"
on storage.objects for delete to authenticated
using (bucket_id = 'museums' and (storage.foldername(name))[1] = auth.uid()::text);
```

## Cost

At about 250 KB for each photograph and thumbnail, 100 objects come to about 25 MB. Supabase's free tier holds 1 GB of storage, so about 40 such museums. Check Supabase's current pricing before launch.
