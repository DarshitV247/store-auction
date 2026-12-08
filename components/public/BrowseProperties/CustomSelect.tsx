"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/components/public/Icon/Icon";

interface Option {
  value: string;
  label: string;
}

interface Props {
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  className?: string;
}

export default function CustomSelect({ value, options, onChange, className = "" }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 border-0 border-b border-neutral-300 bg-transparent px-0 pb-2 pt-1 text-body-md text-noir transition-colors hover:border-noir focus:border-gold focus:outline-none"
      >
        {selected?.label ?? "Select"}
        <Icon name="expand_more" size={16} className={`text-neutral-500 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div role="listbox"
          className="absolute left-0 top-[calc(100%+6px)] z-30 w-full min-w-max overflow-hidden rounded-[2px] border border-neutral-200 bg-white shadow-[0_18px_40px_-18px_rgba(17,17,17,0.35)]">
          <div className="max-h-60 overflow-y-auto py-1.5">
            {options.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
                role="option"
                aria-selected={option.value === value}
                className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-body-sm transition-colors ${
                  option.value === value
                    ? "bg-neutral-100 font-semibold text-noir"
                    : "text-neutral-600 hover:bg-neutral-50 hover:text-noir"
                }`}
              >
                <span className="min-w-0 truncate">{option.label}</span>
                {option.value === value && <Icon name="check" size={14} className="shrink-0 text-gold" />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}