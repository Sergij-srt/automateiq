# Backlink registry and checked links

This read-only check is optional. Start with the empty registry; there are no registered links, not necessarily zero backlinks on the web. Only add already-published public URLs that the site owner approves for repeat checks. Do not add prospect lists, mailboxes, contact details, private URLs, or tracking tokens. One row per source/target pair. Use the exact destination, preserving its path, trailing slash and query; link fragments are ignored. The target must be under https://sergij-srt.github.io/automateiq/. Use ASCII URL notation (punycode / percent encoding if needed).

From the repo root (Python 3.10+ on Linux/macOS, no packages):

    python3 .github/seo/verify_backlinks.py .github/seo/backlinks.csv
    python3 -m unittest discover -s .github/seo -p test_verify_backlinks.py

The test command makes no network requests; the verification command makes public HTTP(S) GET requests only when seeds exist. The AutomateIQ SEO checks workflow runs this in its weekly/manual report.

- no_backlinks_registered: empty registry; no requests sent.
- link_found: exact URL in a server-rendered HTML anchor. rel lists encountered nofollow, sponsored and ugc flags; unqualified_matches counts anchors lacking those flags. This says nothing about search-engine indexing or ranking.
- link_missing: the server returned supported HTML, but no matching anchor was found. For JavaScript-rendered pages or 200-status challenge/interstitial pages, confirm in a browser before recording a lost backlink.
- unavailable: timeout, non-200 response, unsupported content, large body or unusable redirect; not evidence a link was removed.
- unsafe_url: rejected URL, DNS address or redirect; no request is made to the rejected destination.

Each run permits at most 30 rows, up to three redirects per URL, a 4-second socket timeout, a 15-second per-row deadline and 512 KiB of HTML per response. The checker rejects unsafe destinations, validates DNS results before each request, pins the connection to a validated IP and does not execute page scripts. This is an operator-run tool for manually approved seeds, not a service for public submissions.
