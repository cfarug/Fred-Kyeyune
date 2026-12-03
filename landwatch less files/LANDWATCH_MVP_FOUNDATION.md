# LandWatch MVP foundation — implementation notes

## Current working feature

The `/workspace` route provides a parcel list, local parcel creation, dated monitoring notes, a JSON backup download, and a printable parcel summary. Payments are not included.

Run the existing Next.js app, then open `http://localhost:3000/workspace`.

## Important current limitation

This first implementation stores parcel and observation text in the browser's `localStorage` on that device. It does not provide sign-in, cloud synchronization, persistent image uploads, automatic monitoring, or AI/change detection. Browser storage is not a secure document archive; do not store sensitive documents or credentials. The printable report is a summary of manually entered information, not cadastral certification or verified change detection.

## Preparing cloud persistence

A starter Supabase SQL migration is at `supabase/migrations/202612030001_landwatch_foundation.sql`. It defines user-owned parcel and observation tables with row-level security and a private evidence bucket policy. Review and apply it only after creating/configuring Supabase Auth. The application does not yet connect to Supabase, so setting environment variables alone will not enable cloud persistence.

Never expose a Supabase service-role key in browser code. Prefer user-scoped server/client access protected by RLS; do not bypass those policies from the client.

## Next validation

From this project directory run:

```sh
npm install
npm run build
```
