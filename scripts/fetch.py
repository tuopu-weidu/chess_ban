from pathlib import Path
import argparse
import hashlib
import json
import os
import subprocess

VERSION = "41.2.0"
CACHE = Path(".cache")
TARGETS = ["win32-x64", "darwin-arm64", "darwin-x64", "linux-x64"]
CURL = "curl.exe" if os.name == "nt" else "curl"


def selected_targets():
    parser = argparse.ArgumentParser()
    parser.add_argument("--target", choices=TARGETS, action="append")
    return parser.parse_args().target or TARGETS


def sha256(path):
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def download(name, digest, *urls):
    path = CACHE / name
    if path.exists() and sha256(path) == digest:
        return path
    temp = path.with_suffix(path.suffix + ".part")
    for url in urls:
        result = subprocess.run([CURL, "-fLsS", "--retry", "2", "-o", str(temp), url])
        if result.returncode == 0 and sha256(temp) == digest:
            temp.replace(path)
            return path
    raise ValueError(f"Download or SHA-256 check failed: {name}")


def fetch(targets):
    CACHE.mkdir(exist_ok=True)
    checks = CACHE / f"checksums-{VERSION}.json"
    if not checks.exists():
        data = subprocess.check_output([CURL, "-fsSL", "--retry", "2",
                                        f"https://registry.npmjs.org/electron/-/electron-{VERSION}.tgz"])
        checks.write_bytes(subprocess.check_output(["tar", "-xzOf", "-", "package/checksums.json"], input=data))
    hashes = json.loads(checks.read_bytes())
    for target in targets:
        name = f"electron-v{VERSION}-{target}.zip"
        download(name, hashes[name], f"https://npmmirror.com/mirrors/electron/{VERSION}/{name}",
                 f"https://github.com/electron/electron/releases/download/v{VERSION}/{name}")
        print(target, flush=True)


if __name__ == "__main__":
    fetch(selected_targets())
