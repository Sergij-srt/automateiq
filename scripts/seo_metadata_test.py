"""Validate public SEO metadata and links, without network access."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urljoin
import json
import re
import xml.etree.ElementTree as ET

BASE = "https://sergij-srt.github.io/automateiq/"
PAGES = ("", "services/gohighlevel-lead-follow-up/", "services/n8n-workflow-diagnosis/",
         "services/beds24-whatsapp-ai-agent/", "services/housecall-pro-ai-voice-agent/")
ORG = BASE + "#organization"

class Metadata(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canonicals, self.robots, self.links, self.ld = [], [], [], []
        self.in_ld = False
        self.h1 = self.titles = self.descriptions = 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "link" and "canonical" in a.get("rel", "").split():
            self.canonicals.append(a.get("href", ""))
        if tag == "meta":
            if a.get("name") == "description" and a.get("content", "").strip():
                self.descriptions += 1
            if a.get("name") in ("robots", "googlebot", "bingbot", "oai-searchbot"):
                self.robots.append(a.get("content", ""))
        if tag == "h1":
            self.h1 += 1
        if tag == "title":
            self.titles += 1
        if tag == "a":
            self.links.append(a.get("href", ""))
        if tag == "script" and a.get("type") == "application/ld+json":
            self.in_ld = True
            self.ld.append("")

    def handle_data(self, data):
        if self.in_ld:
            self.ld[-1] += data

    def handle_endtag(self, tag):
        if tag == "script":
            self.in_ld = False

def validate(pages, sitemap):
    urls = [BASE + path for path in PAGES]
    root = ET.fromstring(sitemap)
    ns = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
    assert sorted(e.text for e in root.findall(ns+"url/"+ns+"loc")) == sorted(urls)
    for path, text in zip(PAGES, pages):
        url = BASE + path
        parser = Metadata()
        parser.feed(text)
        assert parser.canonicals == [url], f"wrong canonical: {url}"
        assert (parser.h1, parser.titles, parser.descriptions) == (1, 1, 1), f"heading/metadata: {url}"
        assert not any(re.search(r"\b(noindex|none)\b", s, re.I) for s in parser.robots), f"robots: {url}"
        assert len(parser.ld) == 1, f"missing/duplicate JSON-LD: {url}"
        graph = json.loads(parser.ld[0])["@graph"]
        nodes = {node["@id"]: node for node in graph}
        assert len(nodes) == len(graph), f"duplicate ID: {url}"
        assert nodes[ORG]["@type"] == "Organization"
        assert nodes[url+"#webpage"]["url"] == url
        urls_on_page = {urljoin(url, link) for link in parser.links}
        if not path:
            assert set(urls[1:]).issubset(urls_on_page), "service pages must be linked from homepage"
            for pair in nodes[BASE+"#faq"]["mainEntity"]:
                assert "<summary>"+pair["name"]+"</summary>" in text
                assert "<p>"+pair["acceptedAnswer"]["text"]+"</p>" in text
        else:
            service = nodes[url+"#service"]
            assert service["provider"]["@id"] == ORG
            if "offers" in service:  # a page without a fixed price has no offer
                assert service["offers"]["url"] in urls_on_page
                assert "$" + service["offers"]["price"] in text
            assert BASE in urls_on_page, "service page needs a homepage link"
        print("PASS", url, "canonical, metadata, JSON-LD and key links")

if __name__ == "__main__":
    validate([Path(path+"index.html").read_text(encoding="utf-8") for path in PAGES],
             Path("sitemap.xml").read_text(encoding="utf-8"))
