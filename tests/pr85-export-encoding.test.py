#!/usr/bin/env python3
import hashlib
import tempfile
import unittest
from pathlib import Path
from importlib.util import spec_from_file_location, module_from_spec
spec=spec_from_file_location("pr85_export", Path(__file__).resolve().parents[1]/"scripts"/"verify-pr85-export-encoding.py")
module=module_from_spec(spec)
spec.loader.exec_module(module)
examine=module.examine

class ExportFidelity(unittest.TestCase):
    def test_windows_1252_roundtrip_and_metadata(self):
        raw="const a='años';\r\nconst b='€';\r\n".encode("cp1252")
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)/"staging.js"
            p.write_bytes(raw)
            result=examine(p,expected_hash=hashlib.sha256(raw).hexdigest(),strict_metadata=False)
            self.assertTrue(result["roundtrip"])
            self.assertEqual(result["crlf"],2)
            self.assertEqual(result["normalized_chars"],len(raw.decode("cp1252").replace("\r\n","\n")))
            with self.assertRaises(ValueError):examine(p,expected_hash="0"*64,strict_metadata=False)
            p.write_bytes(b"const example=1;\x81")
            with self.assertRaises(UnicodeDecodeError):examine(p,expected_hash=hashlib.sha256(p.read_bytes()).hexdigest(),strict_metadata=False)

if __name__ == "__main__":unittest.main()
