# Sureways Trucking Company — staging release

SUREWAYS TRUCKING COMPANY - STAGING WEBSITE ONLY
Release 2.0 | Windows upload package

IMPORTANT: Your existing production site is Cloudflare Pages (site)
on the main branch. Do NOT merge this package into main. Do NOT change
production DNS, email records, or the live Pages project.

1. Right-click the ZIP in Downloads and select Extract All.
2. Open https://github.com/surewaystruckingcompany/site/tree/coordinated-website-v2-staging
3. Confirm the branch name is coordinated-website-v2-staging.
4. Click Add file > Upload files. Drag all extracted files AND folders
   into the upload box. Do not upload the ZIP or its enclosing folder.
5. Commit ONLY to coordinated-website-v2-staging. Do not open or merge a PR.
6. The separate staging Worker name is sureways-site-staging. Connect
   it to the staging branch, using npx wrangler deploy --config
   wrangler.staging.toml (on one line) as the deployment command.
7. The staging D1 database is already created and its schema verified.
   The staging configuration already includes its D1 binding.
   Quote submissions are intentionally disabled, and analytics are blank.
8. Before enabling quotes, configure a staging Turnstile widget and
   SendGrid Mail Send secret in the staging Worker only. Do not paste
   credentials into GitHub, chat, or these files.
9. Test staging on its assigned workers.dev URL, not the live domain.
   Check GET /quote and visit the full website. After testing, production
   migration options must be reviewed for the actual Pages project;
   do not deploy this staging configuration to production.

The archive contains the full replacement source (public/ and worker/),
tests, schema, paused Ads CSVs and staging deployment configuration.
The company profile is in public/company-profile.pdf.

## 4. Email and DNS
Microsoft 365 receives mail; SendGrid sends transactional messages. Keep MX, SPF, DKIM, DMARC and autodiscover DNS-only where applicable. One SPF TXT per hostname. Get actual DKIM selector targets from Microsoft Defender, not the earlier literal tenant placeholder. Use exact SendGrid-provided CNAMEs for domain authentication; don't guess or overwrite Microsoft selectors. Verify sales@ mailbox and separate info@surewaystc.com mailbox independently. No DNS changes included.

## 5. CRM (Cloudflare dashboard only)
Storage & Databases > D1 > sureways-quotes > Console:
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
