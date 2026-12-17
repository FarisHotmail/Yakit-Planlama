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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-2.5 sm:p-4"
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
        className="w-full max-w-2xl rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-main)] bg-[var(--bg-subtle)] px-3 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <ClipboardPaste
              className="h-4 w-4 text-[var(--text-secondary)] shrink-0"
              aria-hidden="true"
            />
            <h2
              id="table-update-modal-title"
              className="text-sm font-semibold text-[var(--text-primary)] truncate"
            >
              Tabloyu Güncelle
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Kapat"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[2px] text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-3 p-3">
          <div className="flex items-start gap-2 rounded-[2px] border border-[var(--border-warn)] bg-[var(--bg-warn)] px-2.5 py-2 text-xs text-[var(--text-warn)]">
            <AlertTriangle
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-warn-icon)]"
              aria-hidden="true"
            />
            <p className="leading-relaxed">
              Onayladığınızda veritabanındaki mevcut{' '}
              <strong className="font-semibold text-[var(--text-warn-strong)] tabular-nums">
                {existingCount} kayıt
              </strong>{' '}
              tamamen silinecek ve aşağıya yapıştırdığınız yeni tablo
              kaydedilecektir.
            </p>
          </div>

          <div>
            <label
              htmlFor="table-update-paste-textarea"
              className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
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
              className="w-full rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-well)] p-2.5 font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-dim)] focus:border-[var(--text-muted)] focus:outline-none disabled:opacity-60"
            />
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-[2px] border border-[var(--border-error)] bg-[var(--bg-error)] px-2.5 py-1.5 text-xs text-[var(--text-error)]"
            >
              {errorMessage}
            </div>
          )}

          {parseResult && (
            <div className="rounded-[2px] border border-[var(--border-main)] bg-[var(--bg-well)] p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                <span className="font-medium text-[var(--text-success)]">
                  {validVehicles.length} araç algılandı
                </span>
                {skippedRows.length > 0 && (
                  <span className="text-[var(--text-warn-icon)]">
                    {skippedRows.length} satır atlandı
                  </span>
                )}
              </div>

              {validVehicles.length > 0 && (
                <div className="max-h-40 overflow-y-auto rounded-[2px] border border-[var(--border-main)] bg-[var(--bg-surface)]">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="sticky top-0 bg-[var(--bg-subtle)] text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      <tr>
                        <th className="px-2 py-1.5">Plaka</th>
                        <th className="px-2 py-1.5 text-right">%</th>
                        <th className="px-2 py-1.5">Not</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-divide)]">
                      {validVehicles.map((v) => (
                        <tr key={v.id}>
                          <td className="px-2 py-1 font-mono font-semibold text-[var(--text-primary)]">
                            {v.plate}
                          </td>
                          <td className="px-2 py-1 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                            {formatDecimalTr(v.rate, 2)}
                          </td>
                          <td className="px-2 py-1 text-[var(--text-muted)] truncate max-w-[220px]">
                            {v.note || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {skippedRows.length > 0 && (
                <p className="text-[11px] text-[var(--text-warn)]">
                  Atlanan örnek satır: Satır {skippedRows[0].rowNumber} (
                  {skippedRows[0].reason})
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--border-main)] bg-[var(--bg-subtle)] px-3 py-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="inline-flex min-h-[34px] items-center rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-btn)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-btn-hover)] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            İptal
          </button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={validVehicles.length === 0 || busy}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[2px] bg-[var(--bg-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--text-on-primary)] transition-colors hover:bg-[var(--bg-primary-hover)] disabled:cursor-not-allowed disabled:border disabled:border-[var(--border-strong)] disabled:bg-[var(--bg-btn)] disabled:text-[var(--text-dim)] whitespace-nowrap shrink-0 cursor-pointer"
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
