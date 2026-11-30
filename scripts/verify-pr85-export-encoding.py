#!/usr/bin/env python3
"""Read-only validation of the operator-exported staging Worker. No Cloudflare calls."""
import argparse
import hashlib
import json
from pathlib import Path

EXPECTED_SHA = "eb754fc36527834fb9bf489b8aacf950791045047c588263793cd3630393bd33"
EXPECTED_SIZE = 602747
EXPECTED_CRLF = 5196
EXPECTED_CHARS = 597551

def examine(path, *, expected_hash=EXPECTED_SHA, strict_metadata=True):
    raw = Path(path).read_bytes()
    sha = hashlib.sha256(raw).hexdigest()
    if sha != expected_hash:
        raise ValueError("SHA-256 de la exportación distinta de la declarada")
    if strict_metadata and len(raw) != EXPECTED_SIZE:
        raise ValueError("Tamaño original distinto del inventario")
    if strict_metadata and raw.count(b"\r\n") != EXPECTED_CRLF:
        raise ValueError("Cantidad de CRLF distinta del inventario")
    text = raw.decode("cp1252", errors="strict")
    if text.encode("cp1252", errors="strict") != raw:
        raise ValueError("La decodificación Windows-1252 no es reversible")
    normalized = text.replace("\r\n", "\n")
    if strict_metadata and len(normalized) != EXPECTED_CHARS:
        raise ValueError("Cantidad de caracteres normalizada distinta del editor")
    return {"bytes": len(raw), "sha256": sha, "crlf": raw.count(b"\r\n"),
            "normalized_chars": len(normalized), "roundtrip": True,
            "normalized_sha256": hashlib.sha256(normalized.encode("utf-8")).hexdigest()}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path, help="Archivo de exportación original, SIN modificar")
    args = parser.parse_args()
    try:
        result = examine(args.export)
    except (OSError, UnicodeError, ValueError) as e:
        parser.exit(1, "BLOQUEADO: " + str(e) + "\n")
    print(json.dumps(result, indent=2, ensure_ascii=False))
    print("Integridad de exportación offline comprobada; NO acredita identidad Cloudflare, compatibilidad de bindings, cron, ni rollback.", file=__import__("sys").stderr)

if __name__ == "__main__":
    main()
