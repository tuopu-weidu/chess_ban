import { useState, useRef } from "react";
import { FolderPlus, Check, X, ChevronDown } from "lucide-react";
import { mapFiles } from "./themeFiles.ts";
type Pack = { name: string; files: { name: string; text: string }[] };
declare const __PIECES__: Pack[];
type Theme = {
  id: string;
  label: string;
  images?: Record<string, string>;
  error?: string;
};
function parse(pack: Pack, custom = false): Theme {
  const id = (custom ? "user:" : "") + pack.name;
  const label = custom
    ? pack.name
    : pack.name === "chess_ban"
      ? "Chess Ban"
      : pack.name === "cburnett"
        ? "Maestro"
        : pack.name;
  const images: Record<string, string> = {};
  try {
    for (const [code, file] of mapFiles(pack.files)) {
      const svg = file.text;
      const fail = () => {
        throw Error(file.name + " 结构不支持");
      };
      if (
        svg.length > 262144 ||
        /<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(svg)
      )
        fail();
      const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
      const root = doc.documentElement;
      if (
        root.localName !== "svg" ||
        root.namespaceURI !== "http://www.w3.org/2000/svg" ||
        !root.querySelector("path,circle,rect,ellipse,polygon,polyline,line") ||
        doc.querySelector("parsererror")
      )
        fail();
      const view = root.getAttribute("viewBox");
      if (view !== null) {
        const box = view
          .trim()
          .split(/[ ,\s]+/)
          .map(Number);
        if (
          box.length !== 4 ||
          !box.every(Number.isFinite) ||
          box[2] <= 0 ||
          box[3] <= 0
        )
          fail();
      }
      for (const el of Array.from(doc.querySelectorAll("*"))) {
        if (
          !/^(svg|path|g|rect|ellipse|circle|line|polygon|polyline|title|desc|defs|linearGradient|radialGradient|stop|filter|feGaussianBlur|clipPath|mask|use|symbol)$/.test(
            el.localName,
          )
        )
          fail();
        for (const a of Array.from(el.attributes)) {
          if (
            /^on/i.test(a.localName) ||
            a.localName === "base" ||
            (a.localName === "href" && !/^#[\w.-]+$/.test(a.value)) ||
            /url\s*\((?!#[\w.-]+\))|@import|\\/i.test(a.value)
          )
            fail();
        }
      }
      images[code] =
        "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    }
    return { id, label, images };
  } catch (e) {
    return { id, label, error: (e as Error).message };
  }
}
const defaults: Theme[] = [
  ...__PIECES__.map((p) => parse(p)),
  { id: "carved", label: "雕刻" },
];
function saved() {
  try {
    return (
      JSON.parse(localStorage.getItem("customPieces") || "[]") as Pack[]
    ).map((p) => parse(p, true));
  } catch {
    return [];
  }
}
export function useThemes() {
  const [custom, setCustom] = useState(saved);
  const [active, setActive] = useState(
    () => localStorage.getItem("pieces") || "chess_ban",
  );
  const all = [...defaults, ...custom];
  const current =
    all.find(
      (t) => !t.error && t.id === (active === "classic" ? "cburnett" : active),
    ) ??
    all.find((t) => !t.error && t.id === "chess_ban") ??
    defaults.at(-1)!;
  const ref = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [error, report] = useState("");
  function choose(id: string) {
    localStorage.setItem("pieces", id);
    setActive(id);
    ref.current?.close();
  }
  async function load(files: File[]) {
    if (!files.length) return;
    try {
      const folder = files[0].webkitRelativePath.split("/")[0];
      const entries = mapFiles(
        files.filter((f) => f.webkitRelativePath.split("/").length === 2),
      );
      const pack = {
        name: folder,
        files: await Promise.all(
          [...entries.values()].map(async (f) => {
            if (f.size > 262144) throw Error(f.name + " 超过 256 KiB");
            return { name: f.name, text: await f.text() };
          }),
        ),
      };
      const theme = parse(pack, true);
      if (!theme.images) throw Error(theme.error);
      for (const [key, url] of Object.entries(theme.images)) {
        const img = new Image();
        img.src = url;
        await img.decode().catch(() => {
          throw Error(key + " 解码失败");
        });
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 64;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0, 64, 64);
        if (
          !ctx.getImageData(0, 0, 64, 64).data.some((v, i) => i % 4 === 3 && v)
        )
          throw Error(key + " 图像为空");
      }
      const previous: Pack[] = JSON.parse(
        localStorage.getItem("customPieces") || "[]",
      );
      localStorage.setItem(
        "customPieces",
        JSON.stringify([...previous.filter((p) => p.name !== folder), pack]),
      );
      setCustom(saved());
      choose(theme.id);
    } catch (e) {
      report(
        e instanceof DOMException
          ? "无法保存，请检查存储空间"
          : (e as Error).message,
      );
    }
  }
  return {
    images: current.images,
    button: (
      <button
        title="切换棋子主题"
        onClick={() => {
          report("");
          ref.current?.showModal();
        }}
      >
        <span className="themeName">{current.label}</span>
        <ChevronDown />
      </button>
    ),
    dialog: (
      <dialog className="themes" ref={ref}>
        <div className="heading">
          棋子主题
          <button title="关闭" onClick={() => ref.current?.close()}>
            <X />
          </button>
        </div>
        {all.map((t) => (
          <button
            key={t.id}
            className="themeRow"
            disabled={!!t.error}
            aria-pressed={current.id === t.id}
            onClick={() => choose(t.id)}
          >
            <span>
              {t.label}
              {t.error && " · " + t.error}
            </span>
            {t.images &&
              ["wK", "bN", "wP", "bQ"].map((k) => (
                <img key={k} src={t.images![k]} alt="" />
              ))}
            {current.id === t.id && <Check />}
          </button>
        ))}
        <input
          hidden
          type="file"
          ref={(el) => {
            input.current = el;
            el?.setAttribute("webkitdirectory", "");
          }}
          onChange={(e) => {
            void load(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
        {error && <p role="alert">{error}</p>}
        <button onClick={() => input.current?.click()}>
          <FolderPlus />
          导入文件夹
        </button>
      </dialog>
    ),
  };
}
