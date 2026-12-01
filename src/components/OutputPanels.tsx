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
    <aside aria-label="Grup çıktıları" className="space-y-4">
      {/* Shipment Summary Strip */}
      <div className="rounded-[2px] border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-100 tabular-nums">
          {summary.shipmentCount} adet sevkiyat var
        </h2>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
          <span>Toplam {summary.totalKm} KM</span>
          <span aria-hidden="true">·</span>
          <span>{summary.totalRoundedLt} LT (yuvarlanmış)</span>
          <span aria-hidden="true">·</span>
          <span>{formatDecimalTr(summary.totalExactLt, 2)} LT kesin</span>
        </div>
      </div>

      {/* Yakıt Onay Grubu */}
      <div className="rounded-[2px] border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Yakıt Onay Grubu
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Toplu onay mesajı formatı
            </p>
          </div>
          <button
            type="button"
            disabled={summary.shipmentCount === 0}
            onClick={() => handleCopy('approval', summary.approvalGroupText)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[2px] bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-35 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 whitespace-nowrap shrink-0 cursor-pointer"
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

        <div className="mt-3 rounded-[2px] border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
          {summary.shipmentCount > 0 ? (
            <pre
              data-testid="approval-group-output"
              className="whitespace-pre-wrap break-words font-mono-tabular text-xs leading-relaxed text-zinc-800 dark:text-zinc-200"
            >
              {summary.approvalGroupText}
            </pre>
          ) : (
            <p className="text-xs leading-relaxed text-zinc-400 dark:text-zinc-500">
              Araçların KM değerini girdiğinizde Yakıt Onay Grubu mesajı
              otomatik olarak burada oluşur.
            </p>
          )}
        </div>
      </div>

      {/* Enlog Şoför Grubu */}
      <div className="rounded-[2px] border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Enlog Şoför Grubu
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Araç bazlı tam talep satırları
            </p>
          </div>
          <button
            type="button"
            disabled={summary.shipmentCount === 0}
            onClick={() => handleCopy('driver', summary.driverGroupText)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[2px] border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-900 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-35 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedTarget === 'driver' ? (
              <>
                <Check
                  className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400"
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

        <div className="mt-3 rounded-[2px] border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
          {summary.shipmentCount > 0 ? (
            <div data-testid="driver-group-output" className="space-y-2">
              {summary.items.map((item) => (
                <div
                  key={item.vehicle.id}
                  className="flex items-start justify-between gap-2 border-b border-zinc-200/70 pb-2 last:border-b-0 last:pb-0 dark:border-zinc-800"
                >
                  <p className="font-mono-tabular text-xs leading-relaxed text-zinc-800 dark:text-zinc-200">
                    {item.line2}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(`drv-${item.vehicle.id}`, item.line2)
                    }
                    aria-label={`${item.vehicle.plate} Enlog mesajını kopyala`}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] border border-zinc-200 bg-white text-zinc-500 transition-colors hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 cursor-pointer"
                  >
                    {copiedTarget === `drv-${item.vehicle.id}` ? (
                      <Check
                        className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400"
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
            <p className="text-xs leading-relaxed text-zinc-400 dark:text-zinc-500">
              Her aktif araç için Enlog Şoför Grubu satırları burada listelenir.
            </p>
          )}
        </div>
      </div>
    </aside>
  );
}
