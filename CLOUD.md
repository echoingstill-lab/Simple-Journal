# Simple Journal cloud setup

1. Create a dedicated Supabase project. Run [journal.sql](supabase/journal.sql) once on the empty project. The authenticated role can read and write only its own row. Anonymous clients have no access.
2. Enable email magic links. Set the Auth Site URL and allowed redirect URL to the exact production origin with a trailing slash. Configure custom SMTP before inviting people outside the Supabase team. Use a different project for untrusted preview builds.
3. Before switching providers, export existing Firebase and browser journals as JSON from each device that contains unique entries. Keep the backups private. There is no automatic account or data migration.
4. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY for the Vercel production build and redeploy. Only use the publishable key. Never expose a service role key, secret key or database password. Without these variables the original Firebase mode stays active.
5. Request a login link separately on each device using the same email. Open it in the browser you use for the journal. Import backups only after confirming the account. Guest merge skips existing dates. File import in merge mode replaces matching dates.
6. Test with disposable content. Check a phone edit on a tablet, then make an offline change and reconnect. Open a second account and verify isolation. Export and inspect the JSON before removing old data.

The visible app checks the cloud revision every 15 seconds and on reconnect or return. A changed revision transfers the whole account journal, including handwriting. Conditional writes reject stale revisions. Conflicting fields require a choice. IndexedDB keeps a per-account draft on the device after sign-out to allow offline recovery. Use private devices or separate browser profiles. Browser storage is not encrypted by the app. Export before clearing site data.

To roll back the provider switch, first export new data, remove the two production variables and redeploy. This leaves the Supabase database intact. Run the merge tests with Node 24 using `node --test tests/sync.test.ts`.
