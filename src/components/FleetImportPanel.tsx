import { useRef, useState } from 'react';
import { ClipboardPaste, FileSpreadsheet, Upload, X } from 'lucide-react';
import type { Vehicle } from '../types/fleet';
import {
  parseCopiedTextToVehicles,
  parseExcelArrayBuffer,
  type ImportParseResult,
} from '../utils/fleetImport';
import { formatDecimalTr } from '../utils/fuelCalculator';

interface FleetImportPanelProps {
  onApplyImport: (
    vehicles: Vehicle[],
    mode: 'merge' | 'replace'
  ) => Promise<void> | void;
  onClose: () => void;
  isSaving?: boolean;
}

export function FleetImportPanel({
  onApplyImport,
  onClose,
  isSaving = false,
}: FleetImportPanelProps) {
  const [importMode, setImportMode] = useState<'excel' | 'paste'>('excel');
  const [pasteText, setPasteText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [parseResult, setParseResult] = useState<ImportParseResult | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExcelFile = async (file: File) => {
    setParseError(null);
    setFileName(file.name);
    try {
      const buffer = await file.arrayBuffer();
      const result = parseExcelArrayBuffer(buffer);
      if (result.vehicles.length === 0) {
        setParseError(
          'Dosyadan geçerli Plaka ve % verisi okunamadı. İlk iki sütunun PLAKA ve % olduğundan emin olun.'
        );
        setParseResult(null);
        return;
      }
      setParseResult(result);
    } catch {
      setParseError(
        'Excel dosyası okunamadı. Lütfen geçerli bir .xls, .xlsx veya .csv dosyası seçin.'
      );
      setParseResult(null);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleExcelFile(file);
    }
    e.target.value = '';
  };

  const handlePasteChange = (text: string) => {
    setPasteText(text);
    setParseError(null);
    if (!text.trim()) {
      setParseResult(null);
      return;
    }
    const result = parseCopiedTextToVehicles(text);
    setParseResult(result);
  };

  const handleConfirm = async (mode: 'merge' | 'replace') => {
    if (!parseResult || parseResult.vehicles.length === 0) return;
    await onApplyImport(parseResult.vehicles, mode);
    setPasteText('');
    setFileName(null);
    setParseResult(null);
    onClose();
  };

  return (
    <div className="rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3">
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-main)] pb-2">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Excel veya Kopyala-Yapıştır ile İçe Aktar
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Plaka ve % oranlarını topluca içe aktarıp Firebase veritabanına kaydedin.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="İçe aktarma panelini kapat"
          className="inline-flex h-8 w-8 items-center justify-center rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-btn)] text-[var(--text-muted)] hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Method Switcher */}
      <div
        role="tablist"
        aria-label="İçe aktarma yöntemi"
        className="mt-2.5 grid w-full grid-cols-2 gap-1 rounded-[2px] border border-[var(--border-main)] bg-[var(--bg-well)] p-0.5 sm:inline-flex sm:w-auto"
      >
        <button
          type="button"
          role="tab"
          aria-selected={importMode === 'excel'}
          onClick={() => {
            setImportMode('excel');
            setParseError(null);
            setParseResult(null);
          }}
          className={`inline-flex min-h-[32px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[2px] px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
            importMode === 'excel'
              ? 'bg-[var(--bg-tab-active)] text-[var(--text-primary)] shadow-xs'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Excel (.xls/.xlsx)</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={importMode === 'paste'}
          onClick={() => {
            setImportMode('paste');
            setParseError(null);
            setParseResult(
              pasteText.trim() ? parseCopiedTextToVehicles(pasteText) : null
            );
          }}
          className={`inline-flex min-h-[32px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[2px] px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
            importMode === 'paste'
              ? 'bg-[var(--bg-tab-active)] text-[var(--text-primary)] shadow-xs'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          <ClipboardPaste className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Kopyala-Yapıştır</span>
        </button>
      </div>

      {importMode === 'excel' ? (
        <div className="mt-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xls,.xlsx,.csv,.ods,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={handleFileChange}
            className="hidden"
          />
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer.files?.[0];
              if (file) void handleExcelFile(file);
            }}
            className="flex flex-col items-center justify-center rounded-[2px] border border-dashed border-[var(--border-strong)] bg-[var(--bg-well)] px-3 py-4 text-center"
          >
            <Upload className="h-5 w-5 text-[var(--text-muted)]" aria-hidden="true" />
            <p className="mt-1.5 text-xs font-medium text-[var(--text-primary)]">
              {fileName
                ? `Seçilen dosya: ${fileName}`
                : 'Excel dosyanızı (.xls, .xlsx) buraya sürükleyin veya seçin'}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
              Beklenen sütunlar: PLAKA ve % (ör. 35BKY107 | 0,22)
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-2.5 inline-flex min-h-[36px] items-center gap-1.5 rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-btn)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-btn-hover)] cursor-pointer"
            >
              Dosya Seç
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-2.5">
          <label
            htmlFor="paste-fleet-input"
            className="block text-xs font-medium text-[var(--text-secondary)]"
          >
            Excel veya tablodan kopyaladığınız PLAKA ve % satırlarını yapıştırın
          </label>
          <textarea
            id="paste-fleet-input"
            rows={5}
            value={pasteText}
            onChange={(e) => handlePasteChange(e.target.value)}
            placeholder={`PLAKA\t%\n35BKY107\t0,22\n35BLD792\t0,22\n34FUH567\t0,24`}
            className="mt-1 w-full rounded-[2px] border border-[var(--border-main)] bg-[var(--bg-well)] p-2.5 font-mono-tabular text-xs text-[var(--text-primary)] placeholder:text-[var(--text-dim)] focus:border-[var(--text-muted)] focus:outline-none"
          />
          <p className="mt-1 text-[11px] text-[var(--text-muted)]">
            Sekme (Excel kopyası), boşluk veya noktalı virgül ile ayrılmış satırlar desteklenir.
          </p>
        </div>
      )}

      {parseError && (
        <p role="alert" className="mt-2 text-xs font-medium text-[var(--text-error)]">
          {parseError}
        </p>
      )}

      {parseResult && (
        <div className="mt-3 space-y-2 border-t border-[var(--border-main)] pt-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[var(--text-primary)] tabular-nums">
              {parseResult.vehicles.length} araç algılandı
            </span>
            {parseResult.skippedRows.length > 0 && (
              <span className="text-[var(--text-warn-icon)] tabular-nums">
                {parseResult.skippedRows.length} geçersiz satır atlandı
              </span>
            )}
          </div>

          {parseResult.vehicles.length > 0 && (
            <>
              <div className="max-h-44 overflow-y-auto rounded-[2px] border border-[var(--border-main)] bg-[var(--bg-well)]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-[var(--bg-subtle)] text-[11px] font-semibold text-[var(--text-muted)]">
                    <tr className="border-b border-[var(--border-main)]">
                      <th className="px-2.5 py-1.5">PLAKA</th>
                      <th className="px-2.5 py-1.5 text-right">%</th>
                      <th className="px-2.5 py-1.5">NOT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-divide)]">
                    {parseResult.vehicles.map((v) => (
                      <tr key={v.plate}>
                        <td className="px-2.5 py-1 font-mono-tabular font-semibold text-[var(--text-primary)]">
                          {v.plate}
                        </td>
                        <td className="px-2.5 py-1 text-right font-mono-tabular text-[var(--text-secondary)]">
                          {formatDecimalTr(v.rate, 2)}
                        </td>
                        <td className="px-2.5 py-1 text-[var(--text-muted)]">
                          {v.note || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col gap-1.5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleConfirm('merge')}
                  className="inline-flex min-h-[36px] items-center justify-center rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-btn)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-btn-hover)] disabled:opacity-50 cursor-pointer"
                >
                  Mevcut Listeye Ekle / Güncelle
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleConfirm('replace')}
                  className="inline-flex min-h-[36px] items-center justify-center rounded-[2px] bg-[var(--bg-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-on-primary)] hover:bg-[var(--bg-primary-hover)] disabled:opacity-50 cursor-pointer"
                >
                  Mevcut Listeyi Değiştir
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
