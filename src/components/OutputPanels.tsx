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
      <div className="rounded-[2px] border border-zinc-200 bg-white p-3">
        <h2 className="text-base font-bold tracking-tight text-zinc-900 tabular-nums">
          {summary.shipmentCount} adet sevkiyat var
        </h2>
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-zinc-500 tabular-nums">
          <span>Toplam {summary.totalKm} KM</span>
          <span aria-hidden="true">·</span>
          <span>{summary.totalRoundedLt} LT (yuvarlanmış)</span>
          <span aria-hidden="true">·</span>
          <span>{formatDecimalTr(summary.totalExactLt, 2)} LT kesin</span>
        </div>
      </div>

      {/* Yakıt Onay Grubu */}
      <div className="rounded-[2px] border border-zinc-200 bg-white p-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-zinc-900">
              Yakıt Onay Grubu
            </h3>
            <p className="text-[11px] text-zinc-500">
              Toplu onay mesajı formatı
            </p>
          </div>
          <button
            type="button"
            disabled={summary.shipmentCount === 0}
            onClick={() => handleCopy('approval', summary.approvalGroupText)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[2px] bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-35 whitespace-nowrap shrink-0 cursor-pointer"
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

        <div className="mt-2 rounded-[2px] border border-zinc-200 bg-zinc-50 p-2.5">
          {summary.shipmentCount > 0 ? (
            <pre
              data-testid="approval-group-output"
              className="whitespace-pre-wrap break-words font-mono-tabular text-xs leading-relaxed text-zinc-800"
            >
              {summary.approvalGroupText}
            </pre>
          ) : (
            <p className="text-xs leading-relaxed text-zinc-400">
              Araçların KM değerini girdiğinizde Yakıt Onay Grubu mesajı
              otomatik olarak burada oluşur.
            </p>
          )}
        </div>
      </div>

      {/* Enlog Şoför Grubu */}
      <div className="rounded-[2px] border border-zinc-200 bg-white p-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-zinc-900">
              Enlog Şoför Grubu
            </h3>
            <p className="text-[11px] text-zinc-500">
              Araç bazlı tam talep satırları
            </p>
          </div>
          <button
            type="button"
            disabled={summary.shipmentCount === 0}
            onClick={() => handleCopy('driver', summary.driverGroupText)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[2px] border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-900 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-35 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedTarget === 'driver' ? (
              <>
                <Check
                  className="h-3.5 w-3.5 text-emerald-700"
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

        <div className="mt-2 rounded-[2px] border border-zinc-200 bg-zinc-50 p-2.5">
          {summary.shipmentCount > 0 ? (
            <div data-testid="driver-group-output" className="space-y-1.5">
              {summary.items.map((item) => (
                <div
                  key={item.vehicle.id}
                  className="flex items-start justify-between gap-2 border-b border-zinc-200/70 pb-1.5 last:border-b-0 last:pb-0"
                >
                  <p className="font-mono-tabular text-xs leading-relaxed text-zinc-800">
                    {item.line2}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(`drv-${item.vehicle.id}`, item.line2)
                    }
                    aria-label={`${item.vehicle.plate} Enlog mesajını kopyala`}
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] border border-zinc-200 bg-white text-zinc-500 transition-colors hover:text-zinc-900 cursor-pointer"
                  >
                    {copiedTarget === `drv-${item.vehicle.id}` ? (
                      <Check
                        className="h-3.5 w-3.5 text-emerald-700"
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
            <p className="text-xs leading-relaxed text-zinc-400">
              Her aktif araç için Enlog Şoför Grubu satırları burada listelenir.
            </p>
          )}
        </div>
      </div>
    </aside>
  );
}
