import tempfile
import unittest
from pathlib import Path

from validate_prospects import HEADER, read_registry, report


class RegistryTests(unittest.TestCase):
    def row(self, id="clutch", entry="https://example.com/list", status="prospect"):
        return ",".join((id, "Example", "directory", status, "1", entry,
                         "https://example.com/terms", "Verify requirements"))

    def validate(self, *rows):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "prospects.csv"
            path.write_text(",".join(HEADER) + "\n" + "\n".join(rows) + "\n")
            return read_registry(path)

    def test_report_keeps_prospect_separate_from_placement(self):
        rows = self.validate(self.row(), self.row("other", "https://example.com/partner","blocked"))
        self.assertEqual(report(rows)["by_status"], {"prospect": 1, "blocked": 1})

    def test_duplicate_id(self):
        with self.assertRaisesRegex(ValueError, "duplicate"):
            self.validate(self.row(), self.row(entry="https://other.org/"))

    def test_duplicate_url(self):
        with self.assertRaisesRegex(ValueError, "duplicate"):
            self.validate(self.row(), self.row("other","https://EXAMPLE.com/list/"))

    def test_reject_nonpublic_or_unapproved_status(self):
        for item in (self.row(entry="https://127.0.0.1/"), self.row(entry="https://a.com/?token=private"),
                     self.row(entry="http://a.com/"), self.row(status="sent"), self.row(entry="https://user@a.com/")):
            with self.subTest(item=item), self.assertRaises(ValueError):
                self.validate(item)

    def test_no_automatic_network(self):
        self.assertEqual(self.validate(), [])

    def test_real_curated_registry(self):
        rows = read_registry(Path(__file__).with_name("prospects.csv"))
        self.assertGreaterEqual(len(rows), 10)
        self.assertTrue(all(row["status"] in ("prospect", "blocked", "research_needed") for row in rows))
