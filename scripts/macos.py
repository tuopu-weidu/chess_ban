from pathlib import Path
import plistlib
import shutil
import struct
import subprocess
from tempfile import TemporaryDirectory

NAME = "Chess Ban"
IDENTIFIER = "com.chessban.desktop"
APP = f"{NAME}.app"


def mac_entry(name, data, version):
    name = name.replace("Electron.app/", APP + "/", 1)
    name = name.replace("Electron Helper", NAME + " Helper")
    if name == f"{APP}/Contents/MacOS/Electron":
        name = f"{APP}/Contents/MacOS/{NAME}"
    elif name == f"{APP}/Contents/Resources/electron.icns":
        name = f"{APP}/Contents/Resources/ChessBan.icns"
        # ic08 is a 256px PNG. This also works when cross-packaging.
        png = Path("public/chess-ban.png").read_bytes()
        data = struct.pack(">4sI4sI", b"icns", len(png) + 16, b"ic08", len(png) + 8) + png
    elif name.endswith(".app/Contents/Info.plist"):
        info = plistlib.loads(data)
        product = Path(name).parents[1].stem
        bundle_id = IDENTIFIER
        if product == NAME:
            info.pop("ElectronAsarIntegrity", None)
            info.update(CFBundleIconFile="ChessBan.icns",
                        LSApplicationCategoryType="public.app-category.board-games",
                        CFBundleDocumentTypes=[{
                            "CFBundleTypeName": title,
                            "CFBundleTypeRole": "Viewer",
                            "LSHandlerRank": "Alternate",
                            "CFBundleTypeExtensions": [ext],
                            "LSItemContentTypes": ["com.apple.chess." + ext],
                        } for ext, title in [("pgn", "PGN"), ("game", "Apple Chess")]])
        else:
            bundle_id += "." + product[len(NAME) + 1:].lower().replace(" (", ".").rstrip(")")
        info.update(CFBundleExecutable=product, CFBundleName=product,
                    CFBundleDisplayName=product, CFBundleIdentifier=bundle_id,
                    CFBundleVersion=version, CFBundleShortVersionString=version)
        data = plistlib.dumps(info)
    return name, data


def sign_archive(archive, folder):
    def sign(item):
        subprocess.run(["codesign", "--force", "--sign", "-", item], check=True)

    # Unpack with ditto, not ZipFile.extractall, to retain framework links.
    with TemporaryDirectory(dir=archive.parent) as temp:
        stage = Path(temp) / "stage"
        subprocess.run(["ditto", "-xk", archive, stage], check=True)
        app = stage / APP
        frameworks = app / "Contents/Frameworks"
        sign(app / "Contents/Resources/engine/sf18")
        for item in frameworks.rglob("*"):
            if item.suffix == ".dylib" or item.name == "chrome_crashpad_handler":
                sign(item)
        for item in frameworks.glob("*.framework"):
            sign(item)
        for item in frameworks.glob("*.app"):
            sign(item)
        sign(app)
        subprocess.run(["codesign", "--verify", "--deep", "--strict", app], check=True)
        signed = Path(temp) / archive.name
        subprocess.run(["ditto", "-ck", "--norsrc", "--noextattr", stage, signed], check=True)
        signed.replace(archive)
        folder.mkdir(exist_ok=True)
        if (folder / APP).exists():
            shutil.rmtree(folder / APP)
        app.rename(folder / APP)
