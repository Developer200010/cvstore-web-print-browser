"use client";

import { useState } from "react";

type ProductionFile = { id: number; label: string; kind: string; size_bytes: number };

const FILE_LABELS: Record<string, string> = {
  invoice: "Invoice",
  print_pdf: "Print-ready PDF",
  print_png: "Print-ready PNG",
  variable_zip: "Variable-data ZIP",
};

export function ProductionDownloads({ files }: { files: ProductionFile[] }) {
  const [open, setOpen] = useState(false);
  const [downloading, setDownloading] = useState<number | null>(null);
  const available = files.filter((file) => FILE_LABELS[file.kind]);

  if (!available.length) return null;

  return (
    <>
      <button type="button" className="btn btn-ghost" onClick={() => setOpen(true)}>Download files</button>
      {open && (
        <div className="modal-backdrop" role="presentation">
          <section className="delete-modal" role="dialog" aria-modal="true" aria-labelledby="download-files-title">
            <p className="eyebrow">Production output</p>
            <h2 id="download-files-title" className="display mt-2 text-2xl">Download order files</h2>
            <p className="mt-3 text-sm text-ink-soft">Choose the exact file you need for this order.</p>
            <div className="mt-5 space-y-2">
              {available.map((file) => (
                <div key={file.id} className="flex items-center justify-between gap-3 rounded border border-line bg-white px-3 py-3">
                  <div><p className="text-sm font-semibold">{FILE_LABELS[file.kind]}</p><p className="spec text-ink-soft">{(file.size_bytes / 1024).toFixed(0)} KB</p></div>
                  <a
                    href={`/api/files/${file.id}`}
                    download
                    aria-disabled={downloading === file.id}
                    onClick={() => {
                      setDownloading(file.id);
                      window.setTimeout(() => setDownloading(null), 1800);
                    }}
                    className={`btn btn-primary px-3 py-2 text-xs ${downloading === file.id ? "pointer-events-none opacity-70" : ""}`}
                  >
                    {downloading === file.id ? "Preparing download…" : "Download"}
                  </a>
                </div>
              ))}
            </div>
            <div className="mt-5 flex justify-end"><button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Close</button></div>
          </section>
        </div>
      )}
    </>
  );
}
