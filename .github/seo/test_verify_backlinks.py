import socket
import unittest
from io import BytesIO
from unittest.mock import Mock

from verify_backlinks import ROOT, UnsafeURL, load_rows, public_addresses, run, verify


class Backlinks(unittest.TestCase):
    def setUp(self):
        self.source = "https://example.org/review"
        self.target = ROOT + "services/"
        self.row = (self.source, self.target, "")

    def test_exact_and_rel(self):
        html = f'<a href="{self.target}#intro" rel="EXTERNAL nofollow sponsored UGC">Link</a>'
        result = verify(self.row, Mock(return_value=(200, None, html)))
        self.assertEqual(result["status"], "link_found")
        self.assertEqual(result["rel"], ["nofollow", "sponsored", "ugc"])
        self.assertEqual(result["unqualified_matches"], 0)

    def test_prefix_different_query_and_embedded_url_do_not_match(self):
        html = (f'<a href="{self.target}extra">A</a><a href="{self.target}?q=x">B</a>'
                f'<a href="https://example.org/?url={self.target}">C</a>')
        self.assertEqual(verify(self.row, Mock(return_value=(200, None, html)))["status"],
                         "link_missing")

    def test_base_and_unqualified_link(self):
        html = f'<base href="{ROOT}"><a href="services/">Link</a>'
        self.assertEqual(verify(self.row, Mock(return_value=(200, None, html)))["unqualified_matches"], 1)

    def test_unavailable_is_not_missing(self):
        for outcome in ((403, None, None), (200, "HTML exceeds size limit", None)):
            self.assertEqual(verify(self.row, Mock(return_value=outcome))["status"], "unavailable")
        self.assertEqual(verify(self.row, Mock(side_effect=TimeoutError))["status"], "unavailable")

    def test_public_redirect_rechecked(self):
        fetch = Mock(side_effect=[(301, "/new", None), (200, None, "")])
        result = verify(self.row, fetch)
        self.assertEqual(result["status"], "link_missing")
        self.assertEqual(fetch.call_args.args, ("https://example.org/new",))

    def test_private_redirect_and_downgrade_never_fetched(self):
        for location in ("http://127.0.0.1/", "https://[::1]/", "http://example.org/"):
            fetch = Mock(return_value=(302, location, None))
            self.assertEqual(verify(self.row, fetch)["status"], "unsafe_url")
            fetch.assert_called_once()

    def test_mixed_dns_answer_blocked(self):
        def resolver(host, port, **kwargs):
            self.assertEqual(host, "example.org.")
            return [(socket.AF_INET, 1, 6, "", (ip, port)) for ip in ("8.8.8.8", "10.0.0.1")]
        with self.assertRaises(UnsafeURL):
            public_addresses("example.org", 443, resolver)

    def test_out_of_scope_target_never_fetched(self):
        for target in (ROOT + "../other", ROOT + "%2e%2e/other",
                       "https://other.example/automateiq/",
                       "https://sergij-srt.github.io/automateiq-example/"):
            fetch = Mock()
            self.assertEqual(verify((self.source, target, ""), fetch)["status"], "unsafe_url")
            fetch.assert_not_called()

    def test_empty_csv_has_explicit_status(self):
        path = Mock()
        path.open.return_value = BytesIO(b"source_url,expected_target_url,label\n")
        check = Mock()
        self.assertEqual(run(load_rows(path), check)["status"], "no_backlinks_registered")
        check.assert_not_called()

    def test_row_budget(self):
        path = Mock()
        path.open.return_value = BytesIO(
            ("source_url,expected_target_url\n" + f"{self.source},{self.target}\n" * 31).encode())
        with self.assertRaisesRegex(ValueError, "30 approved"):
            load_rows(path)

    def test_duplicate_url_pair_with_different_label_is_rejected(self):
        path = Mock()
        path.open.return_value = BytesIO(
            ("source_url,expected_target_url,label\n" +
             f"{self.source},{self.target},One\nhttps://EXAMPLE.org/review#intro,{self.target},Two\n").encode())
        with self.assertRaisesRegex(ValueError, "duplicate normalized"):
            load_rows(path)
