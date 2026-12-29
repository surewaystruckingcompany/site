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
