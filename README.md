# AutomateIQ — n8n, AI agents, and business automation

AutomateIQ builds workflow automations and integrations around existing business processes. The site shows:

- AI agents: a WhatsApp agent for Beds24 and a voice agent for Housecall Pro with a live demo
- Fixed packages: n8n workflow diagnosis, GoHighLevel follow-up, REST API to Google Sheets, a booking prototype, a support chatbot
- Real projects, how a project goes, and who does the work

## Serhii on Upwork

Serhii Syrotynskyi's public Upwork profile currently shows Top Rated status, a 100% Job Success Score, a 4.9/5 rating across 35 reviews, 64 total jobs, and 542 hours.

Profile: [upwork.com/freelancers/~01099b172a04ea9bde](https://www.upwork.com/freelancers/~01099b172a04ea9bde)

## Live site

Hosted with GitHub Pages: [sergij-srt.github.io/automateiq](https://sergij-srt.github.io/automateiq/)

## Local preview

Run `python -m http.server 8080` in this folder, then open `http://localhost:8080`.

## How the site is built

Five static pages without a framework. The sources are in `_src/`, which GitHub Pages does not publish.

- **Text, prices and links:** edit `_src/build.py`, then run `python -X utf8 _src/build.py`. It writes `index.html` and the four pages in `services/`. Do not edit those files by hand, the next build overwrites them.
- **Demo page for Upwork:** `demo/voice-agent/` shows only the voice demo. It has no contact details, is `noindex`, and is left out of the sitemap and the menus, because links on Upwork may not lead to pages with contacts. The build makes it too, with its own script `assets/demo.js`.
- **How the text is written:** say what happens and use the real projects. No slogans, no lists of three, no numbers that can't be shown. One sheet of text per section, without cards inside cards.
- **Look:** `_src/site.css` (the build puts it inside every page). **Behaviour:** `assets/site.js`.
- **Background films:** one machine modelled in code (`_src/machine/`): a message enters the board, the AI agent chip handles it, the piston and the gears move, the drum shows the result. Every section looks at another part of it. Scrolling drives the film. When a visitor stops to read, it slows down, comes to rest and fades back a little, so nothing moves next to the text. To render the films again, run `python -X utf8 _src/machine/films.py OUT_DIR`, then `python -X utf8 _src/machine/encode_all.py OUT_DIR`, `python -X utf8 _src/media.py OUT_DIR`, `python -X utf8 _src/share.py` (the pictures shown when a link is shared) and the build. This needs Windows, Chrome and a few hours.
- **Speed:** a page first shows its text and one still picture (under 60 KB). The film loads only after the page is ready. With data saver, a slow connection or reduced motion, the still pictures stay.
- **Before release:** `python -X utf8 scripts/seo_metadata_test.py`, `python scripts/seo_check.py --self-test`, `node .github/n8n/test-workflows.cjs`.

## Technical SEO (free)

- **Weekly checks:** GitHub Actions → AutomateIQ SEO checks. The workflow runs on `main` on Mondays and on manual dispatch. It uses a standard GitHub-hosted runner on this public repo, uses bounded jobs with four-minute SEO and nine-minute backlink limits, and needs no credentials or third-party Python packages. The run summary shows HTTP status, the canonical/index directives of the homepage and all service pages, and whether the published sitemap contains exactly the expected URLs. This is technical QA, not a measurement of crawling or ranking.
- **Manual QA after deploying:** run `python3 scripts/seo_check.py` or use **Run workflow** with submission turned off. Run `python3 scripts/seo_check.py --self-test` for offline fixtures. After approving and deploying a new canonical page, update both the sitemap and the approved set (`EXPECTED`). Drafts must not appear in the sitemap.
- **Search dashboards:** Verify the URL-prefix property `https://sergij-srt.github.io/automateiq/` in [Google Search Console](https://search.google.com/search-console/) and the corresponding site in [Bing Webmaster Tools](https://www.bing.com/webmasters/). Use the property-provided ownership method; do not assume the whole `github.io` host is yours. Submit `https://sergij-srt.github.io/automateiq/sitemap.xml` in each verified property, then inspect the homepage. This is a project site: `/automateiq/robots.txt` would not be the host's `/robots.txt`; do not use it to advertise the sitemap or infer crawl permission.
- **Weekly measurement:** Record impressions and clicks from Google and Bing separately and actual qualified leads from the inquiry inbox or Upwork. Keep dates and branded/non-branded queries separate. A passing QA run or sitemap submission does not demonstrate indexing, traffic or leads.
- **Optional [IndexNow](https://www.indexnow.org/documentation):** Off by default. To opt in, publish a unique UTF-8 key file at `/automateiq/<key>.txt`, with just the key inside, and set the repository Actions variable `INDEXNOW_KEY` to the same value. The site verifies the file under the project path before posting. Only after a meaningful homepage change is visibly live, use **Run workflow** on `main` with **submit_changed_homepage** enabled. The job accepts only the approved project homepage. HTTP 200 means received, 202 means received with key validation pending, and neither proves indexing. Invalid scope/key or rate-limit responses fail the job without automated retries.
- **Manual responsibilities:** property ownership and search-dashboard exports stay in their respective tools. The weekly run is read-only and never sends IndexNow notifications. The backlink registry is deliberately empty until a real external placement is verified.

## AI search readiness

The homepage and four service pages use distinct canonical URLs, readable HTML and linked Organization/Service JSON-LD grounded in visible offers. FAQ structured data matches displayed answers. Run `python3 scripts/seo_metadata_test.py` before release. No guarantee of rich results, citations or indexing.

- [Google Search AI optimization](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide): indexing and useful-content fundamentals apply; no special AI file is needed.
- [Bing Webmaster guidelines](https://www.bing.com/webmasters/help/webmaster-guidelines-30fba23a): clear content, reliable evidence, canonical URLs and crawlable links.
- [OpenAI crawlers](https://developers.openai.com/api/docs/bots): OAI-SearchBot governs search discovery independently of GPTBot training. This GitHub Pages project is not a host-root site. The host-root robots.txt returned HTTP 404 on 29 Dec 2026, so it had no robots.txt rules blocking crawling. A project-path robots.txt cannot change host-root controls. Future host-root changes must be checked separately.

## Free growth and editorial workflow

The `.github/seo/prospects.csv` registry holds public opportunity routes only, with official evidence and a next step. The labels **prospect**, **blocked**, and **research_needed** do not imply contact or approval. Priority 1 is for first review. Validate eligibility, domain, costs and community/editorial policies individually. This workflow does not discover or scrape prospects; review curated opportunities manually and record only public information. Keep actual correspondence, contacts, private reference/customer data and approvals outside this public repository.

- **Weekly and manual:** The GitHub Actions **AutomateIQ SEO checks** job uses no paid search or outreach APIs. Offline tests run in relevant PRs and on main; main also runs the same weekly/read-only checks on changes to SEO tooling. It validates the prospect registry, service metadata and the actual public sitemap/pages; it checks only already registered public placement URLs, at most 30, with bounded timeouts. Download the public-safe prospect/backlink JSON reports from the Actions run (14-day expiration). Do not put any private data into reports.
- **Editorial and approval:** Use [the content backlog](.github/seo/EDITORIAL.md) to develop original guides with synthetic examples and exact reader benefits. Before pitching any prospect, verify its official free eligibility, independently check recipient and draft, and obtain specific human approval. Before submission or publication, verify all factual claims, test the guide and obtain editorial approval. No mass email, bot comments, automated applications, artificial link exchanges or paid placements.
- **Register actual placements only:** update `.github/seo/backlinks.csv` with `source_url,expected_target_url,label`: the exact public page with an independently observed link, the approved live canonical AutomateIQ URL, and a brief non-sensitive label. Check a real publication first. Do not add a prospect URL as a backlink or treat a link as proof of search rank. Source and target are normalized; multiple labels for the same link do not create new placements.
- **Interpretation:** `link_found` means a matching HTML anchor exists, `link_missing` means none observed in fetched HTML (client-side-only links may be missed), `unavailable` means the page could not be checked (not evidence of loss), and `unsafe_url` means no untrusted network fetch should occur. Rel attributes (nofollow/sponsored/ugc) are recorded, not penalized. A result is an observed link, not proof of editorial approval, live traffic or ranking signals.
- **Measure weekly:** Google/Bing impressions and clicks, non-branded search queries, verified placements (found/missing/unavailable separately), qualified referrals/inquiries and contracts in private tracking. Record baseline/date, and compare 2/4 weeks. Check AI results using repeat, non-branded buyer questions; record actual citations and referrals, not guaranteed AI recommendations or rank. Keep paid tools off.
- **Local QA:** `python3 -m unittest discover -s .github/seo -p 'test_*.py'`; `python3 .github/seo/validate_prospects.py .github/seo/prospects.csv`; `python3 .github/seo/verify_backlinks.py .github/seo/backlinks.csv` (last command performs only bounded approved public-page requests).
