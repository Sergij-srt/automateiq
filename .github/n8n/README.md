# AutomateIQ — personal n8n setup

Import only into Serhii's verified personal n8n instance. Never import/execute on Prime Appliance, Zaur's infrastructure or any other service. The exports are inactive, have no credentials, no webhooks, no AI/paid APIs, no external messages, and no publication. They use normal HTTP Request, Code, Schedule Trigger and Manual Trigger nodes. Compatible in design with n8n 2.x; actual import/execution has to be checked on the intended instance.

## Install and smoke test

1. Confirm the instance owner/URL before opening its workflow editor. Download the three JSON files via GitHub Raw; use **Import from File** for each. All start inactive.
2. Make sure the editor displays the Europe/Kyiv workflow timezone and the schedules below; review every request URL. Do not just assume import succeeded.
3. Execute **Run manually** separately, before activating each:
   - daily health: all four requests (three HTML pages, sitemap) and final status healthy; an HTTP failure, altered canonical/sitemap or robots block requires review. Open final node output.
   - weekly opportunities: public CSV yields a reviewed queue (current 11 rows: 3 prospects / 4 blocked / 4 research). No editor or directory was contacted. Confirm cost and eligibility individually and approve the exact draft before outreach or application.
   - weekly backlink report: latest completed main GitHub Actions SEO run, jobs and artifact list, and approved placement count. Check latest completed run not older than 8 days. Click run link in the final output and inspect actual artifact for exact link status. Current registered placements expected 0. Missing/expired report or failed job requires review. No crawling of prospective domains; the GitHub-hosted verifier defines the scope.
4. If any import/manual run fails, leave that workflow inactive, inspect output and correct only the scoped personal setup. If all pass and owner authorizes scheduling, activate each. These workflows produce execution output in n8n, not email, Slack or external notifications. For alerts, separately configure an approved private destination and avoid exposing user/client data.
5. The daily workflow runs 09:15 Kyiv, weekly opportunity triage Monday 12:30 Kyiv; backlink report Monday 12:45 Kyiv (after GitHub Monday 08:23 UTC verification). The bundle stores successful/failed execution data on personal n8n; enable normal instance-level execution pruning to keep storage bounded.

## Files

- `daily-health.json`: bounded GETs of fixed public pages + exact sitemap, self-canonical/robots/H1 checks.
- `weekly-opportunities.json`: read-only curated prospect CSV; validates ID, URL, unique entries, scope and states; returns human approval queues. Discovery remains separate; no automated scraping or submissions.
- `weekly-backlinks.json`: requests only fixed GitHub API endpoints (run id must be numeric, redirect disabled), reads existing approved registry, inspects main workflow metadata and report availability. No unauthenticated artifact content is claimed.
- `test-workflows.cjs`: extracts and runs actual Code nodes against checked-in HTML/XML/CSV and representative GitHub API fixtures, negative tests, and optional live public health probes. `node .github/n8n/test-workflows.cjs --live`. The GitHub CI validates format and logic, but does not install or invoke n8n anywhere.

Maintain opportunity and approved placement registries in `.github/seo/`. For a new live canonical, update daily health target URLs and checks with sitemap changes. Keep actual approvals, contact details and correspondence outside the public repo. No IndexNow submissions, GSC login, or AI ranking metrics are performed here. Technical health/registry reports do not demonstrate discovery, search rankings, citations, or paid-client conversions.
