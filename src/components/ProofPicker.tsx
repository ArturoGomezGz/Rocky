"use client";

import { useRef } from "react";
import { FileText, Paperclip, X } from "lucide-react";
import { PROOF_ACCEPT } from "@/lib/photos";

/** Selector de comprobante opcional (foto/cámara o archivo: imagen o PDF). */
export default function ProofPicker({
  file,
  onChange,
  disabled,
}: {
  file: File | null;
  onChange: (f: File | null) => void;
  disabled?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="min-w-0">
      <input
        ref={ref}
        type="file"
        accept={PROOF_ACCEPT}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0] ?? null;
          e.target.value = "";
          if (f) onChange(f);
        }}
      />
      {file ? (
        <div className="flex items-center gap-2 rounded-xl bg-stone-50 px-3 py-2 text-sm">
          <FileText className="h-4 w-4 shrink-0 text-stone-500" strokeWidth={1.75} aria-hidden />
          <span className="min-w-0 flex-1 truncate">{file.name}</span>
          <button
            type="button"
            aria-label="Quitar comprobante"
            className="shrink-0 rounded-full p-1 hover:bg-stone-200"
            disabled={disabled}
            onClick={() => onChange(null)}
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden />
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="btn-secondary btn-sm w-full"
          disabled={disabled}
          onClick={() => ref.current?.click()}
        >
          <Paperclip className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
          Adjuntar comprobante (opcional)
        </button>
      )}
    </div>
  );
}
