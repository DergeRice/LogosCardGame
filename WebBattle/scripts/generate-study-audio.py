"""Create and verify a prerecorded Kokoro English clip for every study prompt."""
import argparse
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import shutil
import time
from concurrent.futures import ProcessPoolExecutor

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "public/audio/study"
spec = importlib.util.spec_from_file_location("catalog", ROOT / "scripts/generate-kokoro-catalog.py")
catalog = importlib.util.module_from_spec(spec)
spec.loader.exec_module(catalog)


def initialize(provider):
    catalog.initialize(
        str(ROOT / ".runtime/kokoro-python"),
        str(ROOT / ".runtime/kokoro-gpu") if provider == "cuda" else None,
        provider,
        str(OUTPUT),
    )


def render(word):
    key = hashlib.sha256(("kokoro-v1.0/af_heart/1.0/" + word).encode()).hexdigest()[:20]
    name = f"kokoro-afheart-v1/{key}.mp3"
    target = OUTPUT / name
    if not target.exists():
        existing = ROOT / "public/audio/sentences" / name
        if existing.exists():
            shutil.copyfile(existing, target)
        else:
            samples, rate = catalog.VOICE.create(word, voice="af_heart", speed=1.0, lang="en-us")
            if not samples.size or not catalog.NP.isfinite(samples).all() or catalog.NP.max(catalog.NP.abs(samples)) < .02:
                raise ValueError(f"Invalid synthesis: {word!r}")
            temporary = target.with_suffix(".tmp")
            catalog.SF.write(temporary, samples, rate, format="MP3", bitrate_mode="CONSTANT")
            os.replace(temporary, target)
    decoded, rate = catalog.SF.read(target, dtype="float32")
    if rate != 24000 or len(decoded) < rate * .08 or not catalog.NP.isfinite(decoded).all() or catalog.NP.max(catalog.NP.abs(decoded)) < .02:
        raise ValueError(f"Invalid recording: {word!r}")
    return word, name, target.stat().st_size


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--provider", choices=["cpu", "cuda"], default="cuda")
    parser.add_argument("--workers", type=int, default=1)
    parser.add_argument("--limit", type=int)
    args = parser.parse_args()
    data = json.loads((ROOT / "shared/logosvoca.json").read_text(encoding="utf-8"))
    words = sorted({word["eng"] for book in data["books"] for word in book["words"] if not re.search("[가-힣]", word["eng"])})
    if args.limit:
        words = words[:args.limit]
    clips = {}
    size = 0
    start = time.monotonic()
    executor = None
    if args.workers == 1:
        initialize(args.provider)
        results = map(render, words)
    else:
        executor = ProcessPoolExecutor(max_workers=args.workers, initializer=initialize, initargs=(args.provider,))
        results = executor.map(render, words, chunksize=8)
    try:
        for word, filename, length in results:
            clips[word] = filename
            size += length
            if len(clips) % 100 == 0 or len(clips) == len(words):
                print(f"Kokoro study {len(clips)}/{len(words)} in {time.monotonic() - start:.1f}s", flush=True)
        if not args.limit:
            temporary = OUTPUT / "manifest.tmp"
            temporary.write_text(json.dumps({"engine": "Kokoro-82M v1.0", "voice": "af_heart", "clips": clips}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
            os.replace(temporary, OUTPUT / "manifest-v1.json")
        print(f"Verified {len(clips)} files, {size / 1048576:.2f} MiB", flush=True)
    finally:
        if executor:
            executor.shutdown(wait=True, cancel_futures=True)


if __name__ == "__main__":
    main()
