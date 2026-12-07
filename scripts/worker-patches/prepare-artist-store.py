"""Compose the Artist Store candidate from an independently verified local copy of the current Worker."""
from pathlib import Path
from hashlib import sha256
import sys
base=Path(sys.argv[1]).read_bytes()
required='3ada9a2e43241e1377bfb7ae3b0c90b16a64b259aba1c45bc12272d281c7737f'
if sha256(base).hexdigest()!=required:
    raise SystemExit('La base no coincide: cotejá el Worker vigente antes de portar el cambio.')
anchor=b"    if(path==='/api/artist/workspace' || path==='/api/artist/assistant'"
if base.count(anchor)!=1:
    raise SystemExit('No se localizó un único punto de inserción.')
patch=Path(__file__).with_name('artist-store-route.inc').read_bytes()
candidate=base.replace(anchor,patch+b'\n'+anchor)
print(sha256(candidate).hexdigest())
Path(sys.argv[2]).write_bytes(candidate)
