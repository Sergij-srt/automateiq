"""Read-only exact backlink checks for the AutomateIQ SEO registry."""
import argparse
import csv
import http.client
import ipaddress
import json
import re
import signal
import socket
import ssl
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, urlunsplit

ROOT = "https://sergij-srt.github.io/automateiq/"
LIMIT = 30
MAX_BODY = 512 * 1024
MAX_INPUT = 128 * 1024
TIMEOUT = 4
REDIRECTS = {301, 302, 303, 307, 308}


class UnsafeURL(ValueError):
    pass


def url_key(url):
    """Normalize scheme, host, default port and fragment; preserve path/query."""
    if not url or any(ord(ch) <= 32 or ord(ch) >= 127 for ch in url) or "\\" in url:
        raise UnsafeURL("invalid URL characters")
    try:
        part = urlsplit(url)
        host, port = part.hostname, part.port
    except ValueError as exc:
        raise UnsafeURL("invalid URL authority") from exc
    if part.scheme not in {"http", "https"} or not host or part.username is not None:
        raise UnsafeURL("expected absolute HTTP(S) URL without credentials")
    # Domain names only: no IP literals, single-label hosts or custom ports.
    default = 443 if part.scheme == "https" else 80
    if port not in {None, default} or not re.fullmatch(
        r"(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?", host
    ):
        raise UnsafeURL("expected public hostname and standard port")
    return urlunsplit((part.scheme, host, part.path or "/", part.query, ""))


def public_addresses(host, port, resolver=None):
    resolver = resolver or socket.getaddrinfo
    # Resolve an absolute DNS name and pin the connection to a vetted address.
    addresses = resolver(host + ".", port, type=socket.SOCK_STREAM)
    if not addresses:
        raise OSError("no DNS addresses")
    for family, _, _, _, addr in addresses:
        ip = ipaddress.ip_address(addr[0])
        if family not in {socket.AF_INET, socket.AF_INET6} or not ip.is_global or ip.is_multicast:
            raise UnsafeURL("DNS returned a non-public address")
        if isinstance(ip, ipaddress.IPv6Address) and (
            ip.ipv4_mapped or ip.sixtofour or ip.teredo
            or ip in ipaddress.ip_network("64:ff9b::/96")
            or ip in ipaddress.ip_network("64:ff9b:1::/48")
        ):
            raise UnsafeURL("IPv6 translation address is not allowed")
    return addresses


def open_page(url):
    parsed = urlsplit(url_key(url))
    port = 443 if parsed.scheme == "https" else 80
    addresses = public_addresses(parsed.hostname, port)
    secure = parsed.scheme == "https"
    context = ssl.create_default_context() if secure else None

    def connect(_address, timeout, _source):
        last_error = None
        for family, kind, proto, _, addr in addresses:
            sock = socket.socket(family, kind, proto)
            try:
                sock.settimeout(timeout)
                sock.connect(addr)
                return sock
            except OSError as exc:
                sock.close()
                last_error = exc
        raise last_error or OSError("no address connected")

    cls = http.client.HTTPSConnection if secure else http.client.HTTPConnection
    kwargs = {"context": context} if secure else {}
    conn = cls(parsed.hostname, port, timeout=TIMEOUT, **kwargs)
    conn._create_connection = connect  # Keep original Host and TLS SNI/hostname.
    try:
        path = parsed.path + ("?" + parsed.query if parsed.query else "")
        conn.request("GET", path, headers={
            "User-Agent": "AutomateIQ-Backlink-Check/1.0",
            "Accept": "text/html,application/xhtml+xml",
            "Accept-Encoding": "identity",
            "Connection": "close",
        })
        response = conn.getresponse()
        status = response.status
        if status in REDIRECTS:
            return status, response.getheader("Location"), None
        if status != 200:
            return status, None, None
        content_type = response.headers.get_content_type()
        content_encoding = response.getheader("Content-Encoding", "identity").lower()
        if content_type not in {"text/html", "application/xhtml+xml"} or content_encoding != "identity":
            return status, "unsupported content type or encoding", None
        content = response.read(MAX_BODY + 1)
        if len(content) > MAX_BODY:
            return status, "HTML exceeds size limit", None
        charset = response.headers.get_content_charset() or "utf-8"
        try:
            return status, None, content.decode(charset, errors="replace")
        except LookupError:
            return status, None, content.decode("utf-8", errors="replace")
    finally:
        conn.close()


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.base = None
        self.links = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        href = attrs.get("href")
        if href is None or not href.strip():
            return
        if tag == "base" and self.base is None:
            self.base = href.strip()
        elif tag == "a":
            self.links.append((href.strip(), set((attrs.get("rel") or "").lower().split())))


def matches(html, page, expected):
    parser = Links()
    parser.feed(html)
    parser.close()
    base = urljoin(page, parser.base) if parser.base is not None else page
    flags = set()
    count = 0
    followable = 0
    for href, rel in parser.links:
        try:
            actual = url_key(urljoin(base, href))
        except ValueError:
            continue
        if actual == expected:
            count += 1
            flags.update(rel & {"nofollow", "sponsored", "ugc"})
            followable += not bool(rel & {"nofollow", "sponsored", "ugc"})
    return count, sorted(flags), followable


def verify(row, fetch=open_page):
    source, target, label = row
    result = {"source_url": source, "expected_target_url": target, "label": label,
              "status": "unavailable", "http_status": None, "rel": [], "matches": 0,
              "unqualified_matches": 0}
    try:
        target = url_key(target)
        if not target.startswith(ROOT) or any(
            segment in {".", ".."} for segment in urlsplit(target).path.split("/")
        ) or re.search(r"%(?:2e|2f|5c|25)", urlsplit(target).path, re.I):
            raise UnsafeURL("expected target is outside the AutomateIQ site")
        current = url_key(source)
        if urlsplit(current).hostname == urlsplit(ROOT).hostname:
            raise UnsafeURL("source must be external")
        visited = set()
        for _ in range(4):  # Initial request plus up to 3 redirects.
            if current in visited:
                result["reason"] = "redirect loop"
                return result
            visited.add(current)
            status, info, html = fetch(current)
            result.update(http_status=status, final_url=current)
            if status in REDIRECTS:
                if not info:
                    result["reason"] = "redirect missing Location"
                    return result
                target_url = url_key(urljoin(current, info))
                if urlsplit(target_url).hostname == urlsplit(ROOT).hostname:
                    raise UnsafeURL("source redirected to the site's own host")
                if current.startswith("https:") and target_url.startswith("http:"):
                    raise UnsafeURL("HTTPS downgrade")
                current = target_url
                continue
            if html is None:
                result["reason"] = info or f"HTTP {status}"
                return result
            count, flags, followable = matches(html, current, target)
            result.update(status="link_found" if count else "link_missing",
                          rel=flags, matches=count, unqualified_matches=followable)
            return result
        result["reason"] = "too many redirects"
    except UnsafeURL as exc:
        result.update(status="unsafe_url", reason=str(exc))
    except (OSError, ValueError, http.client.HTTPException) as exc:
        result["reason"] = type(exc).__name__
    return result


def load_rows(path):
    import io

    with path.open("rb") as file:
        raw = file.read(MAX_INPUT + 1)
    if len(raw) > MAX_INPUT:
        raise ValueError("registry exceeds size limit")
    reader = csv.DictReader(io.StringIO(raw.decode("utf-8-sig"), newline=""))
    if reader.fieldnames not in (
        ["source_url", "expected_target_url"],
        ["source_url", "expected_target_url", "label"],
    ):
        raise ValueError("expected CSV header: source_url,expected_target_url[,label]")
    rows = []
    for row in reader:
        if None in row or None in row.values():
            raise ValueError("malformed registry row")
        rows.append((row["source_url"].strip(), row["expected_target_url"].strip(),
                     row.get("label", "").strip()))
        if len(rows) > LIMIT:
            raise ValueError(f"registry exceeds {LIMIT} approved URLs")
    seen = set()
    unique = []
    for source, target, label in rows:
        key = (url_key(source), url_key(target))
        if key in seen:
            raise ValueError("duplicate normalized placement URL pair")
        seen.add(key)
        unique.append((*key, label))
    return unique


def run(rows, check=verify):
    return {"status": "checked" if rows else "no_backlinks_registered",
            "count": len(rows), "results": [check(row) for row in rows]}


def _timeout(_signum, _frame):
    raise TimeoutError("row deadline exceeded")


def cli():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv_file", type=Path)
    args = parser.parse_args()
    if not hasattr(signal, "SIGALRM"):
        parser.error("network CLI requires Linux/macOS (POSIX row deadline)")
    try:
        rows = load_rows(args.csv_file)
    except (OSError, ValueError, csv.Error) as exc:
        parser.error(str(exc))
    signal.signal(signal.SIGALRM, _timeout)

    def bounded(row):
        signal.alarm(15)
        try:
            return verify(row)
        finally:
            signal.alarm(0)

    print(json.dumps(run(rows, bounded), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    cli()
