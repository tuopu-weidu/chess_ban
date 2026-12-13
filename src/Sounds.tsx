import { useState, useRef } from "react";
import { masterVolume, setMasterVolume } from "./audio.ts";
import { SlidersHorizontal, Play, RotateCcw, Upload, X } from "lucide-react";
import {
  hit,
  labels,
  replace,
  stopSound,
  selected,
  selectTone,
  tones,
  type Cue,
} from "./audio.ts";

export function Sounds() {
  const [volume, showVolume] = useState(masterVolume);
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, report] = useState("");
  const [busy, setBusy] = useState(false);
  const [, refresh] = useState(0);
  async function load(id: Cue, file: File) {
    setBusy(true);
    report("");
    try {
      const ext = file.name.split(".").pop()?.toLowerCase();
      if (
        !ext ||
        !["wav", "mp3", "ogg"].includes(ext) ||
        file.size > 512 * 1024
      )
        throw Error("请选择 512 KiB 以内的 WAV、MP3 或 OGG");
      const bytes = await file.arrayBuffer();
      const decoded = await new OfflineAudioContext(1, 1, 44100)
        .decodeAudioData(bytes.slice(0))
        .catch(() => {
          throw Error("音频无法解码");
        });
      if (decoded.duration > 2) throw Error("音频长度不能超过 2 秒");
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(
          new Blob([bytes], {
            type: "audio/" + (ext === "mp3" ? "mpeg" : ext),
          }),
        );
      });
      replace(id, data);
    } catch (e) {
      report(e instanceof DOMException ? "本地空间不足" : (e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        title="音效设置"
        onClick={() => {
          report("");
          dialog.current?.showModal();
        }}
      >
        <SlidersHorizontal />
      </button>
      <dialog ref={dialog} className="sounds" onClose={stopSound}>
        <div className="heading">
          音效设置
          <button title="关闭音效设置" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>
        <label className="volume">
          总音量
          <input
            type="range"
            aria-label="总音量"
            min="0"
            max="100"
            value={volume}
            aria-valuetext={volume + "%"}
            onChange={(e) => {
              setMasterVolume(e.target.valueAsNumber);
              showVolume(masterVolume);
            }}
          />
          <output>{volume}%</output>
        </label>
        {(Object.keys(labels) as Cue[]).map((id) => {
          const custom = !!localStorage.getItem("cue:" + id);
          return (
            <div className="cue" key={id}>
              {labels[id]}
              <select
                aria-label={labels[id] + "音色"}
                disabled={busy}
                value={selected(id)}
                onChange={(e) => {
                  selectTone(id, e.target.value);
                  refresh((n) => n + 1);
                  hit(id);
                }}
              >
                <option value="default">默认</option>
                {Object.entries(tones).map(([key, name]) => (
                  <option key={key} value={key}>
                    {name}
                  </option>
                ))}
                {custom && <option value="custom">自定义</option>}
              </select>
              <button
                title={"试听" + labels[id]}
                onClick={() => {
                  stopSound();
                  hit(id);
                }}
              >
                <Play />
              </button>
              <button
                title={"导入" + labels[id]}
                disabled={busy}
                onClick={(e) =>
                  (
                    e.currentTarget.nextElementSibling as HTMLInputElement
                  ).click()
                }
              >
                <Upload />
              </button>
              <input
                hidden
                type="file"
                accept=".wav,.mp3,.ogg"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void load(id, file);
                  e.target.value = "";
                }}
              />
              <button
                title={"恢复默认" + labels[id]}
                disabled={busy || selected(id) === "default"}
                onClick={() => {
                  selectTone(id, "default");
                  report("");
                  refresh((n) => n + 1);
                }}
              >
                <RotateCcw />
              </button>
            </div>
          );
        })}
        {error && <p role="alert">{error}</p>}
      </dialog>
    </>
  );
}
