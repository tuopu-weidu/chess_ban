from native import bundle_native
from zipfile import ZipFile, ZIP_DEFLATED
from pathlib import Path
import json
import sys
from fetch import CACHE, VERSION, selected_targets, fetch
from macos import mac_entry, sign_archive

targets = selected_targets()
fetch(targets)
out = Path("release")
out.mkdir(exist_ok=True)
metadata = json.loads(Path("package.json").read_text())
manifest = dict(name=metadata["name"], version=metadata["version"],
                productName="Chess Ban", main="main.cjs")
files = {p.relative_to("dist").as_posix(): p.read_bytes()
         for p in Path("dist").rglob("*") if p.is_file()}
files["engine.cjs"] = Path("desktop/engine.cjs").read_bytes()
files["preload.cjs"] = Path("desktop/preload.cjs").read_bytes()
files["main.cjs"] = Path("desktop/main.cjs").read_bytes()
files["package.json"] = json.dumps(manifest).encode()
for dep in ["chess.js", "react", "react-dom", "scheduler", "lucide-react"]:
    license_path = next((Path("node_modules") / dep).glob("LICENSE*"))
    files[f"licenses/{dep}.txt"] = license_path.read_bytes()

for target in targets:
    mac = target.startswith("darwin")
    prefix = "Chess Ban.app/Contents/Resources/" if mac else "resources/"
    final = out / f"ChessBan-{target}.zip"
    archive = final.with_suffix(".part.zip")
    with ZipFile(CACHE / f"electron-v{VERSION}-{target}.zip") as src, \
            ZipFile(archive, "w", ZIP_DEFLATED, compresslevel=1) as dst:
        for info in src.infolist():
            if info.filename.endswith("/default_app.asar"):
                continue
            data = src.read(info)
            if mac:
                info.filename, data = mac_entry(info.filename, data, manifest["version"])
            if info.filename in ("electron.exe", "electron"):
                info.filename = "ChessBan" + Path(info.filename).suffix
            # Keep Unix modes and symlink entries when packaging on Windows.
            dst.writestr(info, data, compresslevel=1)
        bundle_native(dst, target, prefix)
        for name, data in files.items():
            path = prefix + "app/" + name
            dst.writestr(path, data)
            dst.getinfo(path).create_system = 3
            dst.getinfo(path).external_attr = 0o100644 << 16
    if mac and sys.platform == "darwin":
        sign_archive(archive, out / target)
    with ZipFile(archive) as bundle:
        if bundle.testzip() or bundle.read(prefix + "app/index.html") != files["index.html"]:
            raise ValueError(archive)
        if mac:
            assert bundle.getinfo("Chess Ban.app/Contents/MacOS/Chess Ban").external_attr >> 16 & 0o111
            assert any(i.external_attr >> 28 == 10 for i in bundle.infolist())
        if target.startswith("win"):
            folder = out / target
            try:
                bundle.extractall(out / target)
            except PermissionError:
                from tempfile import mkdtemp
                alternate = mkdtemp(prefix=target + "-", dir=out)
                folder = Path(alternate)
                bundle.extractall(alternate)
                print(f"Windows output in {alternate}", flush=True)
            (out / "windows-entry.txt").write_text((folder / "ChessBan.exe").as_posix(), encoding="utf8")
    archive.replace(final)
    print(final, flush=True)
