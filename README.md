# Sureways Trucking Company — approved production release

Release 2.1 — production Worker `sureways-site-production`
The owner approved the public domain launch on December 29, 2026 (Pacific).
The old Pages project `site`, the `main` branch and all DNS records must remain intact.

## 1. Deployment and secret management

- Workers Builds targets only `coordinated-website-v2-production`, root `/`; preview builds disabled.
- Build: `test -f wrangler.toml && grep -Fx 'name = "sureways-site-production"' wrangler.toml && npm test`
- Deploy: `test -f wrangler.toml && grep -Fx 'name = "sureways-site-production"' wrangler.toml && npx wrangler deploy --config wrangler.toml`
- Production D1 binding `DB` must target `sureways-quotes-production`. Never copy staging leads.
- `TURNSTILE_SECRET_KEY` and `SENDGRID_API_KEY` are encrypted Worker secrets, never in source.
- The production config enables quote intake; the Worker rejects non-production hostnames. Production workers.dev is disabled. The independent staging Worker remains available for testing.
- Routes are managed **only in the Cloudflare dashboard**, not in Wrangler; this preserves the ability to roll back without another Git deployment.

## 2. Approved route overlay and recovery

The four route mappings below were successfully exercised, then returned to their prior state during a rollback rehearsal. Reapply and verify all four for the final launch. All four must target `sureways-site-production`:
- `surewaystruckingcompany.com/*`
- `www.surewaystruckingcompany.com/*`
- `surewaystruckingcompany.com/quote`
- `www.surewaystruckingcompany.com/quote`

The last two exact quote routes existed with Workers disabled; they override wildcard routes and must also be assigned to the production Worker. Keep the root and www proxied CNAME records and Pages custom domains exactly as they were. No DNS, mail, certificate, nameserver or Pages deletion.

**Rollback:** in the zone Workers Routes, restore both exact /quote routes to "Workers are disabled on this route"; remove only the two wildcard routes added during launch. The original Pages project will serve the domain again. This procedure was tested successfully. To pause online intake without rolling back the entire website, set `ENABLE_QUOTES=false` in production and deploy; also update the repository config before any subsequent build.

## 3. Verification and daily operations

After deployment and route activation, check HTTPS, canonical redirects, navigation, contact, sitemap, robots, GET /quote and /site-config.json. Submit one clearly marked test with future dates and the company's controlled email address; confirm database reference and both SendGrid messages. If test fails, pause quote intake and investigate; use rollback only if site behavior is affected. Verify consent-based GA4 events and keep paid ads paused until conversion tracking is validated.

Review outstanding and failed notifications daily. Past dates are rejected in Pacific business time; delivery may not precede pickup; an enquiry reference suppresses duplicate submissions. A saved enquiry is not a confirmed booking or price.

## 4. Email and DNS
Preserve the current inbound mail provider and MX routing; SendGrid sends transactional messages. Keep MX, SPF, DKIM, DMARC and autodiscover DNS-only where applicable. One SPF TXT per hostname. Get actual DKIM selector targets from Microsoft Defender, not the earlier literal tenant placeholder. Use exact SendGrid-provided CNAMEs for domain authentication; don't guess or overwrite Microsoft selectors. Verify sales@ mailbox and separate info@surewaystc.com mailbox independently. No email DNS changes included.

## 5. CRM (Cloudflare dashboard only)
Storage & Databases > D1 > sureways-quotes-production > Console:
    SELECT id, created_at, name, company, email, phone, pickup, delivery,
      status, notification_status, acknowledgement_status
    FROM quote_requests ORDER BY created_at DESC LIMIT 50;
Use id for updates, e.g.:
    UPDATE quote_requests SET status='contacted' WHERE id='EXACT-REFERENCE';
Status values: new, contacted, quoted, won, lost. Notification: pending, accepted, failed, unknown. Review pending/failed/unknown daily and contact customers manually; automatic email retries are NOT included (ambiguous SendGrid responses could duplicate mail). D1 is source of truth. Success means saved, not delivered or booked. Restrict dashboard access to authorized staff; define and enforce retention/deletion practices before launch. No public CRM dashboard/API exists.

## 6. Analytics, Ads and Search Console
Google Analytics > Admin > Data streams: get actual G- ID for the web stream at https://surewaystruckingcompany.com; set GA4_MEASUREMENT_ID. Optional analytics loads only on consent and is disabled on preview. Verify page_view, phone_click and generate_lead in DebugView/Realtime. Only new saved requests emit generate_lead; phone_click is a click, not a completed call. Configure Google tag data redaction, disable enhanced form interactions and avoid collection of personal information or URL query parameters. Link Google Ads to GA4, mark generate_lead as key event and create/import it into Ads. Do not double-count a separate conversion for same submission.
Use paused campaign CSVs (ads/README.md). Confirm billing, budget, claims, landing pages and conversion before enabling campaigns. Search Console: verify domain using Google's exact TXT record in Cloudflare, then submit https://surewaystruckingcompany.com/sitemap.xml. Inspect URLs. No ranking, revenue or lead result guaranteed.
Privacy notice is a draft reflecting implementation; review actual provider, retention and legal obligations before publishing.

## Official reference documentation
- https://developers.cloudflare.com/workers/static-assets/binding/
- https://developers.cloudflare.com/workers/ci-cd/builds/
- https://developers.cloudflare.com/workers/wrangler/commands/d1/
- https://www.twilio.com/docs/sendgrid/api-reference/mail-send/mail-send
- https://support.google.com/analytics/answer/10632359
- https://support.google.com/google-ads/editor/answer/56368
