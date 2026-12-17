import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ClipboardPaste, Loader2, X } from 'lucide-react';
import type { Vehicle } from '../types/fleet';
import { parseCopiedTextToVehicles } from '../utils/fleetImport';
import { formatDecimalTr } from '../utils/fuelCalculator';

interface TableUpdateModalProps {
  isOpen: boolean;
  existingCount: number;
  isSyncing: boolean;
  onClose: () => void;
  onConfirmReplace: (vehicles: Vehicle[]) => Promise<void>;
}

export function TableUpdateModal({
  isOpen,
  existingCount,
  isSyncing,
  onClose,
  onConfirmReplace,
}: TableUpdateModalProps) {
  const [pasteText, setPasteText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const parseResult = useMemo(() => {
    if (!pasteText.trim()) return null;
    return parseCopiedTextToVehicles(pasteText);
  }, [pasteText]);

  const busy = isSubmitting || isSyncing;

  useEffect(() => {
    if (!isOpen) {
      setPasteText('');
      setErrorMessage(null);
      setIsSubmitting(false);
      return;
    }

    const focusTimer = window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 20);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, busy, onClose]);

  if (!isOpen) return null;

  const validVehicles = parseResult?.vehicles ?? [];
  const skippedRows = parseResult?.skippedRows ?? [];

  const handleConfirm = async () => {
    if (validVehicles.length === 0 || busy) {
      setErrorMessage(
        'Lütfen geçerli en az bir plaka ve % oranı içeren tablo satırı yapıştırın.'
      );
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await onConfirmReplace(validVehicles);
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Tablo güncellenirken bir hata oluştu.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2.5 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="table-update-modal-title"
        className="w-full max-w-2xl rounded-[2px] border border-[#343B46] bg-[#20242B] text-zinc-100 shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[#2E3440] bg-[#242932] px-3 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <ClipboardPaste
              className="h-4 w-4 text-zinc-300 shrink-0"
              aria-hidden="true"
            />
            <h2
              id="table-update-modal-title"
              className="text-sm font-semibold text-zinc-100 truncate"
            >
              Tabloyu Güncelle
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Kapat"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[2px] text-zinc-400 transition-colors hover:bg-[#2F3540] hover:text-zinc-100 disabled:opacity-40 cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-3 p-3">
          <div className="flex items-start gap-2 rounded-[2px] border border-amber-500/30 bg-amber-950/30 px-2.5 py-2 text-xs text-amber-200/90">
            <AlertTriangle
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400"
              aria-hidden="true"
            />
            <p className="leading-relaxed">
              Onayladığınızda veritabanındaki mevcut{' '}
              <strong className="font-semibold text-amber-100 tabular-nums">
                {existingCount} kayıt
              </strong>{' '}
              tamamen silinecek ve aşağıya yapıştırdığınız yeni tablo
              kaydedilecektir.
            </p>
          </div>

          <div>
            <label
              htmlFor="table-update-paste-textarea"
              className="mb-1 block text-xs font-medium text-zinc-300"
            >
              Excel veya metinden kopyaladığınız tabloyu yapıştırın (Plaka ve
              %)
            </label>
            <textarea
              ref={textareaRef}
              id="table-update-paste-textarea"
              value={pasteText}
              onChange={(e) => {
                setPasteText(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              rows={7}
              disabled={busy}
              placeholder={
                'PLAKA\t%\tNOT\n35BKY107\t0,22\n35BLD792\t0,24\t10 LT borcum var.'
              }
              className="w-full rounded-[2px] border border-[#343B46] bg-[#16191E] p-2.5 font-mono text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-400 focus:outline-none disabled:opacity-60"
            />
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-[2px] border border-rose-500/40 bg-rose-950/40 px-2.5 py-1.5 text-xs text-rose-200"
            >
              {errorMessage}
            </div>
          )}

          {parseResult && (
            <div className="rounded-[2px] border border-[#2E3440] bg-[#16191E] p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                <span className="font-medium text-emerald-300">
                  {validVehicles.length} araç algılandı
                </span>
                {skippedRows.length > 0 && (
                  <span className="text-amber-300">
                    {skippedRows.length} satır atlandı
                  </span>
                )}
              </div>

              {validVehicles.length > 0 && (
                <div className="max-h-40 overflow-y-auto rounded-[2px] border border-[#2E3440] bg-[#1B1F26]">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="sticky top-0 bg-[#242932] text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                      <tr>
                        <th className="px-2 py-1.5">Plaka</th>
                        <th className="px-2 py-1.5 text-right">%</th>
                        <th className="px-2 py-1.5">Not</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#2E3440]">
                      {validVehicles.map((v) => (
                        <tr key={v.id}>
                          <td className="px-2 py-1 font-mono font-semibold text-zinc-100">
                            {v.plate}
                          </td>
                          <td className="px-2 py-1 text-right font-mono tabular-nums text-zinc-300">
                            {formatDecimalTr(v.rate, 2)}
                          </td>
                          <td className="px-2 py-1 text-zinc-400 truncate max-w-[220px]">
                            {v.note || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {skippedRows.length > 0 && (
                <p className="text-[11px] text-amber-300/90">
                  Atlanan örnek satır: Satır {skippedRows[0].rowNumber} (
                  {skippedRows[0].reason})
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#2E3440] bg-[#242932] px-3 py-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="inline-flex min-h-[34px] items-center rounded-[2px] border border-[#343B46] bg-[#252A32] px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-[#2F3540] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            İptal
          </button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={validVehicles.length === 0 || busy}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[2px] border border-zinc-200 bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-white disabled:cursor-not-allowed disabled:border-[#343B46] disabled:bg-[#252A32] disabled:text-zinc-500 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Siliniyor ve Kaydediliyor...</span>
              </>
            ) : (
              <span>Mevcut Tabloyu Sil ve Kaydet</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
