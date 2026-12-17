import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { ShipmentSummary } from '../types/fleet';
import { copyToClipboard } from '../utils/clipboard';
import { formatDecimalTr } from '../utils/fuelCalculator';

interface OutputPanelsProps {
  summary: ShipmentSummary;
}

export function OutputPanels({ summary }: OutputPanelsProps) {
  const [copiedTarget, setCopiedTarget] = useState<string | null>(null);

  const handleCopy = async (target: string, text: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedTarget(target);
      window.setTimeout(() => {
        setCopiedTarget((current) => (current === target ? null : current));
      }, 1800);
    }
  };

  return (
    <aside aria-label="Grup çıktıları" className="space-y-2.5">
      {/* Shipment Summary Strip */}
      <div className="rounded-[2px] border border-[var(--border-main)] bg-[var(--bg-surface)] p-3">
        <h2 className="text-base font-bold tracking-tight text-[var(--text-primary)] tabular-nums">
          {summary.shipmentCount} adet sevkiyat var
        </h2>
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)] tabular-nums">
          <span>Toplam {summary.totalKm} KM</span>
          <span aria-hidden="true">·</span>
          <span>{summary.totalRoundedLt} LT (yuvarlanmış)</span>
          <span aria-hidden="true">·</span>
          <span>{formatDecimalTr(summary.totalExactLt, 2)} LT kesin</span>
        </div>
      </div>

      {/* Yakıt Onay Grubu */}
      <div className="rounded-[2px] border border-[var(--border-main)] bg-[var(--bg-surface)] p-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Yakıt Onay Grubu
            </h3>
            <p className="text-[11px] text-[var(--text-muted)]">
              Toplu onay mesajı formatı
            </p>
          </div>
          <button
            type="button"
            disabled={summary.shipmentCount === 0}
            onClick={() => handleCopy('approval', summary.approvalGroupText)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[2px] bg-[var(--bg-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--text-on-primary)] transition-colors hover:bg-[var(--bg-primary-hover)] disabled:cursor-not-allowed disabled:opacity-35 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedTarget === 'approval' ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Kopyalandı</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Kopyala</span>
              </>
            )}
          </button>
        </div>

        <div className="mt-2 rounded-[2px] border border-[var(--border-main)] bg-[var(--bg-well)] p-2.5">
          {summary.shipmentCount > 0 ? (
            <pre
              data-testid="approval-group-output"
              className="whitespace-pre-wrap break-words font-mono-tabular text-xs leading-relaxed text-[var(--text-secondary)]"
            >
              {summary.approvalGroupText}
            </pre>
          ) : (
            <p className="text-xs leading-relaxed text-[var(--text-muted)]">
              Araçların KM değerini girdiğinizde Yakıt Onay Grubu mesajı
              otomatik olarak burada oluşur.
            </p>
          )}
        </div>
      </div>

      {/* Enlog Şoför Grubu */}
      <div className="rounded-[2px] border border-[var(--border-main)] bg-[var(--bg-surface)] p-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Enlog Şoför Grubu
            </h3>
            <p className="text-[11px] text-[var(--text-muted)]">
              Araç bazlı tam talep satırları
            </p>
          </div>
          <button
            type="button"
            disabled={summary.shipmentCount === 0}
            onClick={() => handleCopy('driver', summary.driverGroupText)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-btn)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-btn-hover)] disabled:cursor-not-allowed disabled:opacity-35 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedTarget === 'driver' ? (
              <>
                <Check
                  className="h-3.5 w-3.5 text-[var(--text-success)]"
                  aria-hidden="true"
                />
                <span>Kopyalandı</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tümünü Kopyala</span>
              </>
            )}
          </button>
        </div>

        <div className="mt-2 rounded-[2px] border border-[var(--border-main)] bg-[var(--bg-well)] p-2.5">
          {summary.shipmentCount > 0 ? (
            <div data-testid="driver-group-output" className="space-y-1.5">
              {summary.items.map((item) => (
                <div
                  key={item.vehicle.id}
                  className="flex items-start justify-between gap-2 border-b border-[var(--border-divide)] pb-1.5 last:border-b-0 last:pb-0"
                >
                  <p className="font-mono-tabular text-xs leading-relaxed text-[var(--text-secondary)]">
                    {item.line2}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(`drv-${item.vehicle.id}`, item.line2)
                    }
                    aria-label={`${item.vehicle.plate} Enlog mesajını kopyala`}
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {copiedTarget === `drv-${item.vehicle.id}` ? (
                      <Check
                        className="h-3.5 w-3.5 text-[var(--text-success)]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs leading-relaxed text-[var(--text-muted)]">
              Her aktif araç için Enlog Şoför Grubu satırları burada listelenir.
            </p>
          )}
        </div>
      </div>
    </aside>
  );
}
