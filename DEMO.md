# LIA portfolio demo

Set `DEMO_MODE=true` when building and running the demo. Use a clean checkout
with no local environment files and no Supabase or integration credentials.
The demo reads fictional schools, users, and activities from
`app/demo/fixtures.ts`. Entry is public and needs neither credentials nor cookies.

Visit `/login` and select **Enter read-only demo**. The dashboard links to
Schools, Users, and Activity Log. The server rejects write requests with
HTTP 403 and keeps live portal routes and integrations outside the demo.

For a future Vercel deploy, use a separate Vercel project for this branch and
configure only `DEMO_MODE=true`. The demo branch contains no cron schedule.
