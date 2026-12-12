from pathlib import Path
import hashlib
import json
import subprocess

VERSION = "41.2.0"
CACHE = Path(".cache")
TARGETS = ["win32-x64", "darwin-arm64", "linux-x64"]

def fetch():
    CACHE.mkdir(exist_ok=True)
    checks = CACHE / "checksums.json"
    if not checks.exists():
        data = subprocess.check_output(["curl.exe" if __import__("os").name=="nt" else "curl", "-fsSL", f"https://registry.npmmirror.com/electron/-/electron-{VERSION}.tgz"])
        checks.write_bytes(subprocess.check_output(["tar","-xzOf","-","package/checksums.json"], input=data))
    hashes = json.loads(checks.read_bytes())
    for target in TARGETS:
        name = f"electron-v{VERSION}-{target}.zip"
        path = CACHE / name
        if not path.exists() or hashlib.sha256(path.read_bytes()).hexdigest()!=hashes[name]:
            subprocess.run(["curl.exe" if __import__("os").name=="nt" else "curl","-fLsS","--retry","2","-o",str(path),f"https://npmmirror.com/mirrors/electron/{VERSION}/{name}"],check=True)
        if hashlib.sha256(path.read_bytes()).hexdigest()!=hashes[name]:
            raise ValueError(name)
        print(target, flush=True)

if __name__=="__main__":
    fetch()
