# AutomateIQ — n8n, AI agents, and business automation

AutomateIQ builds workflow automations and integrations around existing business processes. The site presents three areas of work:

- n8n and Make workflows, webhooks, and Python services
- AI agents for focused tasks, with validation and human review where needed
- CRM, ERP, booking, and database integrations

## Serhii on Upwork

Serhii Syrotynskyi's public Upwork profile currently shows Top Rated status, a 100% Job Success Score, a 4.9/5 rating across 35 reviews, 64 total jobs, and 542 hours.

Profile: [upwork.com/freelancers/~01099b172a04ea9bde](https://www.upwork.com/freelancers/~01099b172a04ea9bde)

## Live site

Hosted with GitHub Pages: [sergij-srt.github.io/automateiq](https://sergij-srt.github.io/automateiq/)

## Local preview

Run `python -m http.server 8080` in this folder, then open `http://localhost:8080`.

## Technical SEO (free)

- **Weekly checks:** GitHub Actions → AutomateIQ SEO checks. The workflow runs on `main` on Mondays and on manual dispatch. It uses a standard GitHub-hosted runner on this public repo, times out after four minutes, and needs no credentials or third-party Python packages. The run summary shows HTTP status, the homepage canonical/index directives, and whether the published sitemap contains exactly the expected URLs. This is technical QA, not a measurement of crawling or ranking.
- **Manual QA after deploying:** run `python3 scripts/seo_check.py` or use **Run workflow** with submission turned off. Run `python3 scripts/seo_check.py --self-test` for offline fixtures. After approving and deploying a new canonical page, update both the sitemap and the approved set (`EXPECTED`). Drafts must not appear in the sitemap.
- **Search dashboards:** Verify the URL-prefix property `https://sergij-srt.github.io/automateiq/` in [Google Search Console](https://search.google.com/search-console/) and the corresponding site in [Bing Webmaster Tools](https://www.bing.com/webmasters/). Use the property-provided ownership method; do not assume the whole `github.io` host is yours. Submit `https://sergij-srt.github.io/automateiq/sitemap.xml` in each verified property, then inspect the homepage. This is a project site: `/automateiq/robots.txt` would not be the host's `/robots.txt`; do not use it to advertise the sitemap or infer crawl permission.
- **Weekly measurement:** Record impressions and clicks from Google and Bing separately and actual qualified leads from the inquiry inbox or Upwork. Keep dates and branded/non-branded queries separate. A passing QA run or sitemap submission does not demonstrate indexing, traffic or leads.
- **Optional [IndexNow](https://www.indexnow.org/documentation):** Off by default. To opt in, publish a unique UTF-8 key file at `/automateiq/<key>.txt`, with just the key inside, and set the repository Actions variable `INDEXNOW_KEY` to the same value. The site verifies the file under the project path before posting. Only after a meaningful homepage change is visibly live, use **Run workflow** on `main` with **submit_changed_homepage** enabled. The job accepts only the approved project homepage. HTTP 200 means received, 202 means received with key validation pending, and neither proves indexing. Invalid scope/key or rate-limit responses fail the job without automated retries.
- **Not configured here:** property ownership, dashboard data collection, link checks, IndexNow key, or submission. The weekly run is read-only and never sends IndexNow notifications.

## AI search readiness

The homepage and two service pages use distinct canonical URLs, readable HTML and linked Organization/Service JSON-LD grounded in visible offers. FAQ structured data matches displayed answers. Run `python3 scripts/seo_metadata_test.py` before release. No guarantee of rich results, citations or indexing.

- [Google Search AI optimization](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide): indexing and useful-content fundamentals apply; no special AI file is needed.
- [Bing Webmaster guidelines](https://www.bing.com/webmasters/help/webmaster-guidelines-30fba23a): clear content, reliable evidence, canonical URLs and crawlable links.
- [OpenAI crawlers](https://developers.openai.com/api/docs/bots): OAI-SearchBot governs search discovery independently of GPTBot training. This GitHub Pages project is not a host-root site. The host-root robots.txt returned HTTP 404 on 29 Dec 2026, so it had no robots.txt rules blocking crawling. A project-path robots.txt cannot change host-root controls. Future host-root changes must be checked separately.
