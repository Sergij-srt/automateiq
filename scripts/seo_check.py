#!/usr/bin/env python3
"""Read-only Pages SEO checks; IndexNow requires explicit manual opt-in."""
import argparse
from html.parser import HTMLParser
import json
import re
import sys
from urllib import error, request
import xml.etree.ElementTree as ET

BASE = "https://sergij-srt.github.io/automateiq/"
HOST = "sergij-srt.github.io"
EXPECTED = (
    BASE,
    BASE + "services/gohighlevel-lead-follow-up/",
    BASE + "services/n8n-workflow-diagnosis/",
    BASE + "services/beds24-whatsapp-ai-agent/",
    BASE + "services/housecall-pro-ai-voice-agent/",
)
SITEMAP = BASE + "sitemap.xml"
NS = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
INDEXNOW = "https://api.indexnow.org/indexnow"
MAX_RESPONSE = 1024 * 1024


class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


OPENER = request.build_opener(NoRedirect)


def fetch(url, data=None):
    headers = {"User-Agent": "AutomateIQ-SEO-QA/1.0"}
    if data is not None:
        headers["Content-Type"] = "application/json; charset=utf-8"
    with OPENER.open(request.Request(url, data=data, headers=headers), timeout=12) as response:
        content = response.read(MAX_RESPONSE + 1)
        require(len(content) <= MAX_RESPONSE, "response exceeded 1 MiB")
        return response.status, response.headers, content


def require(condition, message):
    if not condition:
        raise ValueError(message)


class Head(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_head = False
        self.canonicals = []
        self.directives = []

    def handle_starttag(self, tag, attrs):
        if tag == "head":
            self.in_head = True
        if not self.in_head:
            return
        a = dict(attrs)
        if tag == "link" and "canonical" in (a.get("rel") or "").lower().split():
            self.canonicals.append(a.get("href"))
        if tag == "meta" and (a.get("name") or "").lower() in {"robots", "googlebot", "bingbot"}:
            self.directives.append(a.get("content") or "")

    def handle_endtag(self, tag):
        if tag == "head":
            self.in_head = False


def check_page(expected, status, headers, content):
    require(status == 200, "page must return HTTP 200")
    require("text/html" in headers.get("Content-Type", "").lower(), "page is not HTML")
    parser = Head()
    parser.feed(content.decode("utf-8"))
    require(parser.canonicals == [expected], "expected exactly one self canonical in head")
    directives = parser.directives + headers.get_all("X-Robots-Tag", [])
    require(not any(re.search(r"(?<![\w-])(?:noindex|none)(?![\w-])", value, re.I)
                    for value in directives), "page has a noindex/none robots directive")


def check_sitemap(status, content):
    require(status == 200, "sitemap must return HTTP 200")
    root = ET.fromstring(content)
    require(root.tag == NS + "urlset", "sitemap must be a namespaced urlset")
    entries = root.findall(NS + "url")
    require(len(root) == len(entries), "unexpected sitemap element")
    locations = []
    for entry in entries:
        loc = entry.findall(NS + "loc")
        require(len(loc) == 1, "sitemap entry needs exactly one loc")
        locations.append(loc[0].text)
    require(sorted(locations, key=str) == sorted(EXPECTED), "sitemap URLs differ from approved set")


def audit():
    for url in EXPECTED:
        check_page(url, *fetch(url))
        print(f"PASS {url}: 200, self-canonical, no index block in HTML/headers")
    status, _, content = fetch(SITEMAP)
    check_sitemap(status, content)
    print(f"PASS {SITEMAP}: HTTP 200, exact approved URL set")


def indexnow_payload(url, key):
    require(url in EXPECTED and url.startswith(BASE), "URL outside approved live Pages paths")
    require(re.fullmatch(r"[A-Za-z0-9-]{8,128}", key), "invalid IndexNow key format")
    return {"host": HOST, "key": key, "keyLocation": BASE + key + ".txt", "urlList": [url]}


def submit(url, key):
    payload = indexnow_payload(url, key)
    status, _, content = fetch(payload["keyLocation"])
    require(status == 200 and content.decode("utf-8").strip() == key,
            "IndexNow key file is missing or does not match")
    try:
        status, _, _ = fetch(INDEXNOW, json.dumps(payload).encode("utf-8"))
    except error.HTTPError as exc:
        messages = {400: "invalid request", 403: "key not accepted", 422: "URL/key scope invalid",
                    429: "rate limited; do not retry automatically"}
        raise ValueError(f"IndexNow HTTP {exc.code}: {messages.get(exc.code, 'submission failed')}") from None
    require(status in {200, 202}, f"unexpected IndexNow HTTP {status}")
    print("IndexNow HTTP 200: notification received, not indexed" if status == 200 else
          "IndexNow HTTP 202: received, key validation pending; indexing not confirmed")


def self_test():
    from email.message import Message
    headers = Message()
    headers["Content-Type"] = "text/html; charset=utf-8"
    page = f'<html><head><link rel="canonical" href="{BASE}"></head></html>'.encode()
    xml = (f'<urlset xmlns="{NS[1:-1]}">' + ''.join(f'<url><loc>{url}</loc></url>' for url in EXPECTED) + '</urlset>').encode()
    check_page(BASE, 200, headers, page)
    check_sitemap(200, xml)
    require(indexnow_payload(BASE, "examplekey123")["keyLocation"] ==
            BASE + "examplekey123.txt", "keyLocation should stay in Pages project")
    bad = [
        lambda: check_page(BASE, 301, headers, page),
        lambda: check_page(BASE, 200, headers, page.replace(b"/automateiq/", b"/")),
        lambda: check_page(BASE, 200, headers, page.replace(b"</head>", b'<meta name="bingbot" content="noindex"></head>')),
        lambda: check_sitemap(200, xml.replace(b"</urlset>", f"<url><loc>{BASE}</loc></url></urlset>".encode())),
        lambda: indexnow_payload("https://sergij-srt.github.io/other/", "examplekey123"),
        lambda: indexnow_payload(BASE, "../unsafe"),
    ]
    blocked = Message()
    blocked["Content-Type"] = "text/html"
    blocked["X-Robots-Tag"] = "googlebot: noindex"
    bad.append(lambda: check_page(BASE, 200, blocked, page))
    for fixture in bad:
        try:
            fixture()
        except ValueError:
            continue
        raise AssertionError("invalid fixture unexpectedly passed")
    print("PASS offline fixtures: positive cases and 7 rejection cases")


def main():
    import os
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--self-test", action="store_true")
    mode.add_argument("--submit-changed", metavar="URL", help="manually submit a verified changed URL")
    args = parser.parse_args()
    try:
        if args.self_test:
            self_test()
        else:
            audit()
            if args.submit_changed:
                submit(args.submit_changed, os.environ.get("INDEXNOW_KEY", ""))
    except error.HTTPError as exc:
        print(f"FAIL QA: HTTP {exc.code} from configured URL", file=sys.stderr)
        return 1
    except (OSError, ValueError, ET.ParseError, AssertionError) as exc:
        print(f"FAIL QA: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
