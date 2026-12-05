#!/usr/bin/env python3
"""Prepare local DETL files from a vetted Manta/D2Edge extraction, without publishing.

Dependencies: numpy, zstandard, plus pipeline/dataset/timeline_codec.py from
D2Edge revision 2191f73b5d10157011f8b483a0cb0855072c139b.
"""
import argparse
import json
import re
import sys
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--codec-dir", required=True, type=Path)
    parser.add_argument("--match-id", required=True)
    parser.add_argument("--input", required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path)
    args = parser.parse_args()
    if not re.fullmatch(r"[1-9][0-9]{5,14}", args.match_id):
        parser.error("ID inválido")
    if args.input.stat().st_size > 100 * 1024 * 1024:
        parser.error("Extração fora do limite")
    sys.path.insert(0, str(args.codec_dir.resolve()))
    from timeline_codec import encode_core, encode_creeps, verify

    data = json.loads(args.input.read_bytes())
    meta = data["meta"]
    if data.get("schema") != 3 or str(meta.get("match_id")) != args.match_id:
        parser.error("A extração não é desta partida")
    if meta.get("patch") != "7.42a":
        parser.error("Patch sem calibração do replay 3D")
    if len(data["heroes"]) != 10 or any(h["slot"] != i for i, h in enumerate(data["heroes"])):
        parser.error("Slots dos heróis inválidos")
    # Keep only fields the browser consumes. Never publish a raw .dem or account identifiers.
    data["heroes"] = [
        {"slot": h["slot"], "name": h["name"], "team": h["team"], "player_id": 0}
        for h in data["heroes"]
    ]
    data["meta"] = {k: meta[k] for k in ("match_id", "patch", "game_end_t", "bounds", "radiant_win") if k in meta}
    data["meta"].update(match_id=args.match_id, focus_slot=-1)

    core, creeps = encode_core(data), encode_creeps(data)
    verify(data, core, creeps)
    if max(len(core), len(creeps)) > 8 * 1024 * 1024:
        parser.error("Arquivo fora do limite do navegador")
    args.out.mkdir(parents=True, exist_ok=True)
    for layer, payload in (("core", core), ("creeps", creeps)):
        (args.out / f"{args.match_id}.{layer}.detl").write_bytes(payload)
    print(f"{args.match_id}: {len(core)} bytes core, {len(creeps)} bytes creeps. Nenhum upload.")


if __name__ == "__main__":
    main()
