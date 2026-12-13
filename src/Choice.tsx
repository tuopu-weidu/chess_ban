import { useRef } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, X } from "lucide-react";

export function Choice({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: readonly string[];
  value: number;
  onPick: (index: number) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        className="choice"
        title={label}
        aria-label={label}
        aria-haspopup="dialog"
        onClick={() => ref.current?.showModal()}
      >
        <span className="themeName">{options[value]}</span>
        <ChevronDown />
      </button>
      {createPortal(
        <dialog className="themes" aria-label={label} ref={ref}>
          <div className="heading">
            {label}
            <button title="关闭" onClick={() => ref.current?.close()}>
              <X />
            </button>
          </div>
          {options.map((name, i) => (
            <button
              key={name}
              className="themeRow"
              aria-pressed={value === i}
              onClick={() => {
                ref.current?.close();
                if (i !== value) onPick(i);
              }}
            >
              <span>{name}</span>
              {i === value && <Check />}
            </button>
          ))}
        </dialog>,
        document.body,
      )}
    </>
  );
}
