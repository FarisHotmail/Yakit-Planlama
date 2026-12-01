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
    <div className="rounded-[2px] border border-zinc-300 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
      <div className="flex items-center justify-between gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Excel veya Kopyala-Yapıştır ile İçe Aktar
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Plaka ve % oranlarını topluca içe aktarıp kaydedin.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="İçe aktarma panelini kapat"
          className="inline-flex h-9 w-9 items-center justify-center rounded-[2px] border border-zinc-200 text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Method Switcher */}
      <div
        role="tablist"
        aria-label="İçe aktarma yöntemi"
        className="mt-3 grid w-full grid-cols-2 gap-1 rounded-[2px] border border-zinc-200 bg-zinc-100/80 p-1 sm:inline-flex sm:w-auto dark:border-zinc-800 dark:bg-zinc-950"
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
          className={`inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[2px] px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
            importMode === 'excel'
              ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
              : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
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
          className={`inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[2px] px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
            importMode === 'paste'
              ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
              : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
          }`}
        >
          <ClipboardPaste className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Kopyala-Yapıştır</span>
        </button>
      </div>

      {importMode === 'excel' ? (
        <div className="mt-3">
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
            className="flex flex-col items-center justify-center rounded-[2px] border border-dashed border-zinc-300 bg-zinc-50 px-4 py-6 text-center dark:border-zinc-700 dark:bg-zinc-950"
          >
            <Upload className="h-6 w-6 text-zinc-400" aria-hidden="true" />
            <p className="mt-2 text-xs font-medium text-zinc-800 dark:text-zinc-200">
              {fileName
                ? `Seçilen dosya: ${fileName}`
                : 'Excel dosyanızı (.xls, .xlsx) buraya sürükleyin veya seçin'}
            </p>
            <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
              Beklenen sütunlar: PLAKA ve % (ör. 35BKY107 | 0,22)
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-[2px] border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
            >
              Dosya Seç
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3">
          <label
            htmlFor="paste-fleet-input"
            className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Excel veya tablodan kopyaladığınız PLAKA ve % satırlarını yapıştırın
          </label>
          <textarea
            id="paste-fleet-input"
            rows={6}
            value={pasteText}
            onChange={(e) => handlePasteChange(e.target.value)}
            placeholder={`PLAKA\t%\n35BKY107\t0,22\n35BLD792\t0,22\n34FUH567\t0,24`}
            className="mt-1.5 w-full rounded-[2px] border border-zinc-200 bg-zinc-50 p-3 font-mono-tabular text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
          <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
            Sekme (Excel kopyası), boşluk veya noktalı virgül ile ayrılmış satırlar desteklenir.
          </p>
        </div>
      )}

      {parseError && (
        <p
          role="alert"
          className="mt-3 text-xs font-medium text-red-700 dark:text-red-400"
        >
          {parseError}
        </p>
      )}

      {parseResult && (
        <div className="mt-4 space-y-3 border-t border-zinc-200 pt-3 dark:border-zinc-800">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">
              {parseResult.vehicles.length} araç algılandı
            </span>
            {parseResult.skippedRows.length > 0 && (
              <span className="text-amber-700 dark:text-amber-400 tabular-nums">
                {parseResult.skippedRows.length} geçersiz satır atlandı
              </span>
            )}
          </div>

          {parseResult.vehicles.length > 0 && (
            <>
              <div className="max-h-48 overflow-y-auto rounded-[2px] border border-zinc-200 dark:border-zinc-800">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-zinc-50 text-[11px] font-semibold text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
                    <tr className="border-b border-zinc-200 dark:border-zinc-800">
                      <th className="px-3 py-2">PLAKA</th>
                      <th className="px-3 py-2 text-right">%</th>
                      <th className="px-3 py-2">NOT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {parseResult.vehicles.map((v) => (
                      <tr key={v.plate}>
                        <td className="px-3 py-1.5 font-mono-tabular font-semibold text-zinc-900 dark:text-zinc-100">
                          {v.plate}
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono-tabular text-zinc-700 dark:text-zinc-300">
                          {formatDecimalTr(v.rate, 2)}
                        </td>
                        <td className="px-3 py-1.5 text-zinc-500 dark:text-zinc-400">
                          {v.note || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleConfirm('merge')}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-[2px] border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-900 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  Mevcut Listeye Ekle / Güncelle
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleConfirm('replace')}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-[2px] bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 cursor-pointer"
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
