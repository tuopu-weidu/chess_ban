import hashlib
import subprocess
import tarfile
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from fetch import CACHE

BUILDS = {
    "darwin-arm64": [
        "stockfish-macos-m1-apple-silicon.tar",
        "4d77c4aa3ad9bd1ea8111f2ac5a4620fe7ebf998d6893bf828d49ccd579c8cb0"
    ],
    "linux-x64": [
        "stockfish-ubuntu-x86-64.tar",
        "5c6f38b02a4da5f3ffe763f27da6c3e743eebefd92b50cb3661623b96696adff"
    ],
    "win32-x64": [
        "stockfish-windows-x86-64.zip",
        "40cc975817e7eee270b03f354810d20956df565420d320f6dd37d454dc81a139"
    ]
}

def bundle_native(dst, target, prefix):
    name, digest = BUILDS[target]
    archive = CACHE / name
    if not archive.exists():
        subprocess.run(["curl", "-fLsS", "--retry", "2", "-o", str(archive),
                        "https://github.com/official-stockfish/Stockfish/releases/download/sf_18/" + name], check=True)
    if hashlib.sha256(archive.read_bytes()).hexdigest() != digest:
        raise ValueError(name)
    windows = name.endswith(".zip")
    with (ZipFile(archive) if windows else tarfile.open(archive)) as src:
        paths = src.namelist() if windows else src.getnames()
        for item in paths:
            if item.endswith("/") or (not windows and not src.getmember(item).isfile()):
                continue
            data = src.read(item) if windows else src.extractfile(item).read()
            binary = item.startswith("stockfish/stockfish-") and "/" not in item[10:]
            filename = ("sf18.exe" if windows else "sf18") if binary else item
            info = ZipInfo(prefix + "engine/" + filename)
            info.create_system = 3
            info.external_attr = (0o100755 if binary else 0o100644) << 16
            dst.writestr(info, data, ZIP_DEFLATED, compresslevel=1)
    dst.getinfo(prefix + "engine/" + ("sf18.exe" if windows else "sf18"))
