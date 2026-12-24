import { useEffect, useRef, useState } from 'react';
import { Download, Upload, X } from 'lucide-react';
import { parseCsvText, SAMPLE_CSV_TEMPLATE, type CsvImportRow } from '../utils/scheduler';

interface BulkCsvDialogProps {
  open: boolean;
  onClose: () => void;
  onImportRows: (rows: CsvImportRow[]) => void;
}

export function BulkCsvDialog({ open, onClose, onImportRows }: BulkCsvDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [csvText, setCsvText] = useState(SAMPLE_CSV_TEMPLATE);
  const parsed = parseCsvText(csvText);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback for browsers without <dialog closedby="any">
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    };
    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setCsvText(reader.result);
    };
    reader.readAsText(file);
  };

  const downloadTemplate = () => {
    const blob = new Blob([SAMPLE_CSV_TEMPLATE], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'spoolly-bulk-schedule-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="bulk-csv-title"
      {...({ closedby: 'any' } as Record<string, string>)}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
    >
      <div className="panel-header">
        <h1 id="bulk-csv-title" style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>
          Bulk Scheduling via CSV / Spreadsheet
        </h1>
        <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Tutup dialog">
          <X size={16} />
        </button>
      </div>

      <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
            <Upload size={14} /> Unggah File .CSV
            <input
              type="file"
              accept=".csv,text/csv"
              style={{ display: 'none' }}
              onChange={(e) => handleFileUpload(e.target.files?.[0])}
            />
          </label>
          <button type="button" className="btn btn-sm" onClick={downloadTemplate}>
            <Download size={14} /> Unduh Template CSV
          </button>
        </div>

        <div className="field">
          <label htmlFor="csv-textarea">
            Konten CSV (kolom: <code>text, scheduled_at, topic_tag, auto_plug, platforms</code>)
          </label>
          <textarea
            id="csv-textarea"
            className="textarea mono"
            style={{ minHeight: 150, fontSize: '0.78rem' }}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
          />
        </div>

        <div
          style={{
            padding: 12,
            borderRadius: 10,
            background: 'var(--bg-subtle)',
            border: '1px solid var(--border)',
            fontSize: '0.82rem',
          }}
        >
          <strong>Pratinjau Impor:</strong> {parsed.length} draf siap dijadwalkan.
          {parsed.slice(0, 3).map((row, idx) => (
            <div key={idx} style={{ marginTop: 6, color: 'var(--text-secondary)' }}>
              {idx + 1}. <em>{row.scheduledAt || 'Slot kosong berikutnya'}</em> —{' '}
              {row.text.slice(0, 72)}
              {row.text.length > 72 ? '…' : ''}
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" className="btn" onClick={onClose}>
            Batal
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={parsed.length === 0}
            onClick={() => {
              onImportRows(parsed);
              onClose();
            }}
          >
            Jadwalkan {parsed.length} Draf Sekaligus
          </button>
        </div>
      </div>
    </dialog>
  );
}
