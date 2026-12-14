"""Check the shipped files without executing foreign binaries."""
import json
from pathlib import Path
import plistlib
import posixpath
import struct
from zipfile import ZipFile
import subprocess
import sys
from tempfile import TemporaryDirectory
from fetch import selected_targets, sha256
from macos import APP, IDENTIFIER, NAME

for target in selected_targets():
    archive = Path("release") / f"ChessBan-{target}.zip"
    mac = target.startswith("darwin")
    win = target.startswith("win")
    base = "Chess Ban.app/Contents/" if mac else ""
    resources = base + "Resources/" if mac else "resources/"
    app = resources + "app/"
    with ZipFile(archive) as package:
        names = set(package.namelist())
        if len(names) != len(package.infolist()) or package.testzip():
            raise ValueError(f"Duplicate or corrupt entries: {archive}")
        if mac:
            plist = plistlib.loads(package.read(base + "Info.plist"))
            exe = base + "MacOS/" + plist["CFBundleExecutable"]
            if (plist["CFBundleIdentifier"] != IDENTIFIER or plist["CFBundleName"] != NAME
                    or plist["CFBundleExecutable"] != NAME or "ElectronAsarIntegrity" in plist
                    or plist["CFBundleShortVersionString"] != json.loads(Path("package.json").read_text())["version"]
                    or not package.read(resources + plist["CFBundleIconFile"]).startswith(b"icns")):
                raise ValueError(f"Incorrect app metadata: {archive}")
            types = {t for doc in plist["CFBundleDocumentTypes"] for t in doc["LSItemContentTypes"]}
            if types != {"com.apple.chess.pgn", "com.apple.chess.game"}:
                raise ValueError(f"Incorrect document types: {archive}")
            for item in package.infolist():
                if item.external_attr >> 28 == 10:
                    link = package.read(item).decode()
                    dest = posixpath.normpath(posixpath.join(posixpath.dirname(item.filename), link))
                    if dest not in names and not any(n.startswith(dest + "/") for n in names):
                        # A parent directory may itself be a symlink.
                        if "/Versions/Current/" not in dest:
                            raise ValueError((item.filename, dest))
        else:
            exe = "ChessBan.exe" if win else "ChessBan"
        for path in (exe, resources + "engine/sf18" + (".exe" if win else "")):
            if not win and not (package.getinfo(path).external_attr >> 16 & 0o111):
                raise ValueError(f"Missing executable bit: {path}")
            with package.open(path) as stream:
                data = stream.read(4096)
            if win:
                offset = struct.unpack_from("<I",data,60)[0]
                valid = data[:2] == b"MZ" and data[offset:offset+6] == b"PE\0\0\x64\x86"
            elif mac:
                cpu = 0x0100000C if target.endswith("arm64") else 0x01000007
                valid = data[:8] == struct.pack("<II", 0xfeedfacf, cpu)
            else:
                valid = data[:5] == b"\x7fELF\x02" and data[18:20] == b"\x3e\x00"
            if not valid:
                raise ValueError(f"Unexpected architecture: {path}")
        manifest = json.loads(package.read(app + "package.json"))
        for name in (manifest["main"], "engine.cjs", "preload.cjs"):
            if package.read(app + name) != (Path("desktop") / name).read_bytes():
                raise ValueError(name)
        for file in Path("dist").rglob("*"):
            if file.is_file() and package.read(app + file.relative_to("dist").as_posix()) != file.read_bytes():
                raise ValueError(file)
    if mac and sys.platform == "darwin":
        with TemporaryDirectory() as temp:
            subprocess.run(["ditto", "-xk", archive, temp], check=True)
            bundle = Path(temp) / APP
            for item in [bundle, bundle / "Contents/Resources/engine/sf18"]:
                subprocess.run(["codesign", "--verify", "--deep", "--strict", item], check=True)
    print(target, sha256(archive))
