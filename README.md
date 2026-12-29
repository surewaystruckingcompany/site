# Sureways Trucking Company — production release candidate

Release 2.1 — production candidate, not live cutover

The existing production Cloudflare Pages project `site` and GitHub `main`
branch must remain unchanged until the owner explicitly authorizes cutover.
This branch targets the independent Worker `sureways-site-production`, not
the staging Worker. The production D1 database is separate from all test data.

## 1. Safe initial deployment

- Connect Workers Builds to this production-candidate branch only.
- Workers Builds must use the production branch `coordinated-website-v2-production` and the repository root `/`. Preview builds are disabled. Preserve both branch-safe commands:
  - Build: `test -f wrangler.toml && grep -Fx 'name = "sureways-site-production"' wrangler.toml && npm test`
  - Deploy: `test -f wrangler.toml && grep -Fx 'name = "sureways-site-production"' wrangler.toml && npx wrangler deploy --config wrangler.toml`
- The initial guarded build from main intentionally failed before deployment. A production-branch push triggers the correct first build.
- Verify Worker name, database binding `DB`, and dedicated production database.
- The configuration intentionally starts with `ENABLE_QUOTES = "false"`
  and declares **no domain routes or custom domains**. Do not add them yet.
- Set `TURNSTILE_SECRET_KEY` and `SENDGRID_API_KEY` as encrypted Worker secrets
  in Cloudflare. Use the dedicated production widget secret and a restricted
  SendGrid Mail Send key. Never store secrets in GitHub, ZIPs, plaintext
  environment variables or chat. Confirm sender authentication is active.
- On the independent Workers URL, check the homepage, navigation, service
  pages, contact, privacy, company profile, sitemap and 404 page. Preview
  hosts intentionally disallow indexing, analytics and production quote intake.

## 2. Production cutover (owner approval required)

- Audit current Pages domains, DNS and Workers routes; record the exact
  previous state and latest working deployment for rollback. Choose a
  Cloudflare-supported routing or custom-domain migration only after checking
  the current configuration. Preserve the original Pages project.
- Do not delete or change the mail DNS records, shared resources or main branch.
- Obtain owner approval; route the canonical domain and www to the new release
  using the agreed plan. Initially keep quote submissions disabled and verify
  HTTPS, homepage, redirects, every navigation page, sitemap, robots and contact.
- Enable intake only after verifying the public hostname and secret bindings.
  Update the production config and deploy; keep it consistent with dashboard
  settings. Submit a single clearly marked test with future dates, controlled
  customer address and company contact. Verify the exact D1 reference,
  internal notification and customer acknowledgment. If unsuccessful, disable
  intake again and use the recorded rollback plan if the site is affected.
- Check consent-based GA4 pageview, phone_click and generate_lead after the
  live domain is serving the candidate. Keep ads paused until verified.

## 3. Daily operations

Check the production D1 database for new leads and notification failures.
Do not copy staging records into production. The preview Worker is incapable
of accepting production quotes even after ENABLE_QUOTES is true.
Past shipment dates are rejected in Pacific business time, delivery may
not precede pickup, and the filing reference suppresses duplicate submissions.
The response records that an enquiry was saved, not a confirmed booking.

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
