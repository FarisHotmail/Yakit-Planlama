import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  GripVertical,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import type { Vehicle } from '../types/fleet';
import { formatDecimalTr, parseRateInput } from '../utils/fuelCalculator';
import { isValidPlateForDb, normalizePlateForDb } from '../utils/fleetImport';
import { moveVehicleById, moveVehicleByStep } from '../utils/fleetOrder';
import { FleetImportPanel } from './FleetImportPanel';

interface FleetManagerProps {
  fleet: Vehicle[];
  isSyncing: boolean;
  onAddVehicle: (vehicle: Vehicle) => Promise<void> | void;
  onUpdateVehicle: (
    id: string,
    updates: { rate: number; note?: string }
  ) => Promise<void> | void;
  onDeleteVehicle: (id: string) => Promise<void> | void;
  onImportVehicles: (
    vehicles: Vehicle[],
    mode: 'merge' | 'replace'
  ) => Promise<void> | void;
  onReorderFleet: (nextFleet: Vehicle[]) => Promise<void> | void;
  onRestoreDefaults: () => Promise<void> | void;
}

export function FleetManager({
  fleet,
  isSyncing,
  onAddVehicle,
  onUpdateVehicle,
  onDeleteVehicle,
  onImportVehicles,
  onReorderFleet,
  onRestoreDefaults,
}: FleetManagerProps) {
  const [plateInput, setPlateInput] = useState('');
  const [rateInput, setRateInput] = useState('0,22');
  const [noteInput, setNoteInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showImportPanel, setShowImportPanel] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRate, setEditRate] = useState('');
  const [editNote, setEditNote] = useState('');
  const [confirmRestore, setConfirmRestore] = useState(false);

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const touchDragRef = useRef<{
    sourceId: string | null;
    targetId: string | null;
  }>({ sourceId: null, targetId: null });

  const showStatus = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  const applyReorder = async (nextFleet: Vehicle[] | null) => {
    if (!nextFleet) return;
    setFormError(null);
    try {
      await onReorderFleet(nextFleet);
      showStatus('Araç sıralaması güncellendi.');
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Sıralama kaydedilirken hata oluştu.'
      );
    }
  };

  // Touch drag-and-drop support for mobile viewports
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (!touchDragRef.current.sourceId) return;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const row = el?.closest<HTMLElement>('[data-vehicle-id]');
      const overId = row?.dataset.vehicleId ?? null;
      if (overId && overId !== touchDragRef.current.targetId) {
        touchDragRef.current.targetId = overId;
        setDragOverId(overId);
      }
    };

    const handlePointerUp = () => {
      const { sourceId, targetId } = touchDragRef.current;
      if (!sourceId) return;
      touchDragRef.current = { sourceId: null, targetId: null };
      setDraggedId(null);
      setDragOverId(null);
      if (targetId && targetId !== sourceId) {
        const nextFleet = moveVehicleById(fleet, sourceId, targetId);
        void applyReorder(nextFleet);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [fleet]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const normalizedPlate = normalizePlateForDb(plateInput);
    if (!isValidPlateForDb(normalizedPlate)) {
      setFormError('Lütfen geçerli bir plaka girin (ör. 35BKY107).');
      return;
    }
    if (fleet.some((v) => v.plate === normalizedPlate)) {
      setFormError(`${normalizedPlate} plakası listede zaten mevcut.`);
      return;
    }

    const parsedRate = parseRateInput(rateInput);
    if (parsedRate === null) {
      setFormError(
        'Lütfen 0 ile 10 arasında geçerli bir % oranı girin (ör. 0,24).'
      );
      return;
    }

    try {
      await onAddVehicle({
        id: normalizedPlate,
        plate: normalizedPlate,
        rate: parsedRate,
        note: noteInput.trim() ? noteInput.trim().slice(0, 200) : undefined,
      });

      setPlateInput('');
      setNoteInput('');
      showStatus(`${normalizedPlate} Firebase veritabanına kaydedildi.`);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Araç kaydedilirken hata oluştu.'
      );
    }
  };

  const startEdit = (vehicle: Vehicle) => {
    setEditingId(vehicle.id);
    setEditRate(formatDecimalTr(vehicle.rate, 2));
    setEditNote(vehicle.note ?? '');
  };

  const saveEdit = async (id: string) => {
    const parsedRate = parseRateInput(editRate);
    if (parsedRate === null) {
      setFormError('Geçersiz oran değeri. Örnek: 0,24');
      return;
    }
    setFormError(null);
    try {
      await onUpdateVehicle(id, {
        rate: parsedRate,
        note: editNote.trim() ? editNote.trim().slice(0, 200) : undefined,
      });
      setEditingId(null);
      showStatus('Araç bilgileri güncellendi.');
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Güncelleme başarısız oldu.'
      );
    }
  };

  const handleExportExcel = () => {
    const rows = [
      ['PLAKA', '%', 'NOT'],
      ...fleet.map((v) => [v.plate, v.rate, v.note ?? '']),
    ];
    const sheet = XLSX.utils.aoa_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'Filo');
    XLSX.writeFile(workbook, 'yakit-planlama-filo.xls', { bookType: 'xls' });
    showStatus('Filo listesi Excel (.xls) olarak indirildi.');
  };

  const handleApplyImport = async (
    vehicles: Vehicle[],
    mode: 'merge' | 'replace'
  ) => {
    await onImportVehicles(vehicles, mode);
    showStatus(
      mode === 'replace'
        ? `${vehicles.length} araç ile filo listesi yenilendi.`
        : `${vehicles.length} araç mevcut listeye işlendi.`
    );
  };

  const draggedIndex = draggedId
    ? fleet.findIndex((v) => v.id === draggedId)
    : -1;

  return (
    <section aria-label="Filo yönetimi" className="mx-auto max-w-5xl space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-zinc-100">
            Filo Yönetimi
          </h1>
          <p className="text-xs text-zinc-400">
            Plaka ve % oranları Firebase veritabanında saklanır; Excel veya kopyala-yapıştır ile içe aktarabilirsiniz.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0 sm:flex-nowrap">
          <button
            type="button"
            onClick={() => setShowImportPanel((prev) => !prev)}
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[2px] bg-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-white cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>İçe Aktar</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[2px] border border-[#343B46] bg-[#252A32] px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-[#2F3540] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Excel İndir</span>
          </button>

          {confirmRestore ? (
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                disabled={isSyncing}
                onClick={async () => {
                  await onRestoreDefaults();
                  setConfirmRestore(false);
                  showStatus('Varsayılan 31 araçlık liste geri yüklendi.');
                }}
                className="inline-flex min-h-[36px] shrink-0 items-center whitespace-nowrap rounded-[2px] bg-zinc-200 px-2.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-white cursor-pointer"
              >
                Onayla
              </button>
              <button
                type="button"
                onClick={() => setConfirmRestore(false)}
                className="inline-flex min-h-[36px] shrink-0 items-center whitespace-nowrap rounded-[2px] border border-[#343B46] bg-[#252A32] px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:bg-[#2F3540] cursor-pointer"
              >
                İptal
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmRestore(true)}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[2px] border border-[#343B46] bg-[#252A32] px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-[#2F3540] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Varsayılana Dön</span>
            </button>
          )}
        </div>
      </div>

      {/* Excel / Copy-Paste Import Panel */}
      {showImportPanel && (
        <FleetImportPanel
          onApplyImport={handleApplyImport}
          onClose={() => setShowImportPanel(false)}
          isSaving={isSyncing}
        />
      )}

      {/* Add Vehicle Form */}
      <form
        onSubmit={(e) => void handleAddSubmit(e)}
        className="rounded-[2px] border border-[#2E3440] bg-[#20242B] p-3"
      >
        <h2 className="text-sm font-semibold text-zinc-100">
          Yeni Araç Ekle
        </h2>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-12">
          <div className="sm:col-span-3">
            <label
              htmlFor="new-plate"
              className="block text-xs font-medium text-zinc-400"
            >
              Plaka
            </label>
            <input
              id="new-plate"
              type="text"
              value={plateInput}
              onChange={(e) => setPlateInput(e.target.value)}
              placeholder="35ABC123"
              className="mt-1 h-9 w-full rounded-[2px] border border-[#2E3440] bg-[#16191E] px-2.5 font-mono-tabular text-sm uppercase text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-400 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="new-rate"
              className="block text-xs font-medium text-zinc-400"
            >
              Oran (%)
            </label>
            <input
              id="new-rate"
              type="text"
              inputMode="decimal"
              value={rateInput}
              onChange={(e) => setRateInput(e.target.value)}
              placeholder="0,22"
              className="mt-1 h-9 w-full rounded-[2px] border border-[#2E3440] bg-[#16191E] px-2.5 font-mono-tabular text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-400 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-5">
            <label
              htmlFor="new-note"
              className="block text-xs font-medium text-zinc-400"
            >
              Not (İsteğe Bağlı)
            </label>
            <input
              id="new-note"
              type="text"
              maxLength={200}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Ör. 10 LT borcum var."
              className="mt-1 h-9 w-full rounded-[2px] border border-[#2E3440] bg-[#16191E] px-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-400 focus:outline-none"
            />
          </div>

          <div className="flex items-end sm:col-span-2">
            <button
              type="submit"
              disabled={isSyncing}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-[2px] bg-zinc-200 px-3 text-xs font-semibold text-zinc-950 transition-colors hover:bg-white disabled:opacity-50 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ekle</span>
            </button>
          </div>
        </div>

        {formError && (
          <p role="alert" className="mt-2 text-xs font-medium text-red-400">
            {formError}
          </p>
        )}
        {statusMessage && (
          <p role="status" className="mt-2 text-xs font-medium text-emerald-400">
            {statusMessage}
          </p>
        )}
      </form>

      {/* Fleet List */}
      <div className="overflow-hidden rounded-[2px] border border-[#2E3440] bg-[#20242B]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2E3440] bg-[#1B1E24] px-3 py-2 text-xs text-zinc-400">
          <span className="font-medium">Kayıtlı Araçlar ({fleet.length})</span>
          <span className="text-[11px] text-zinc-500">
            Sıralamak için tutamacı sürükleyip bırakın
          </span>
        </div>

        <ul className="divide-y divide-[#282D37]" aria-label="Kayıtlı araçlar listesi">
          {fleet.map((vehicle, index) => {
            const isEditing = editingId === vehicle.id;
            const isDragging = draggedId === vehicle.id;
            const hasNote = Boolean(
              vehicle.note && vehicle.note.trim().length > 0
            );
            const isDropTarget =
              dragOverId === vehicle.id && draggedId !== vehicle.id;
            const dropIndicatorClass = isDropTarget
              ? draggedIndex > index
                ? 'border-t-2 border-t-zinc-200 bg-[#262C35]'
                : 'border-b-2 border-b-zinc-200 bg-[#262C35]'
              : '';

            return (
              <li
                key={vehicle.id}
                data-vehicle-id={vehicle.id}
                draggable={!isEditing && !isSyncing}
                onDragStart={(e) => {
                  if (isEditing || isSyncing) {
                    e.preventDefault();
                    return;
                  }
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', vehicle.id);
                  setDraggedId(vehicle.id);
                  setDragOverId(vehicle.id);
                }}
                onDragOver={(e) => {
                  if (!draggedId || isEditing) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverId !== vehicle.id) {
                    setDragOverId(vehicle.id);
                  }
                }}
                onDrop={(e) => {
                  if (isEditing) return;
                  e.preventDefault();
                  const sourceId =
                    e.dataTransfer.getData('text/plain') || draggedId;
                  setDraggedId(null);
                  setDragOverId(null);
                  if (sourceId && sourceId !== vehicle.id) {
                    const nextFleet = moveVehicleById(
                      fleet,
                      sourceId,
                      vehicle.id
                    );
                    void applyReorder(nextFleet);
                  }
                }}
                onDragEnd={() => {
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                className={`flex flex-col gap-2 px-3 py-2 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                  hasNote ? 'bg-[#FF9321] text-zinc-950' : ''
                } ${
                  isDragging
                    ? hasNote
                      ? 'opacity-60'
                      : 'bg-[#262C35] opacity-50'
                    : ''
                } ${dropIndicatorClass}`}
              >
                {isEditing ? (
                  <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
                    <span
                      className={`font-mono-tabular text-sm font-bold sm:w-28 ${
                        hasNote ? 'text-zinc-950' : 'text-zinc-100'
                      }`}
                    >
                      {vehicle.plate}
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={editRate}
                      onChange={(e) => setEditRate(e.target.value)}
                      aria-label={`${vehicle.plate} oranı`}
                      className="h-8 w-full rounded-[2px] border border-[#343B46] bg-[#16191E] px-2 font-mono-tabular text-sm text-zinc-100 sm:w-24 focus:border-zinc-400 focus:outline-none"
                    />
                    <input
                      type="text"
                      maxLength={200}
                      value={editNote}
                      onChange={(e) => setEditNote(e.target.value)}
                      placeholder="Araç notu..."
                      aria-label={`${vehicle.plate} notu`}
                      className="h-8 flex-1 rounded-[2px] border border-[#343B46] bg-[#16191E] px-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-400 focus:outline-none"
                    />
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isSyncing}
                        onClick={() => void saveEdit(vehicle.id)}
                        aria-label={`${vehicle.plate} değişiklikleri kaydet`}
                        className="inline-flex h-8 items-center gap-1 rounded-[2px] bg-zinc-200 px-2.5 text-xs font-semibold text-zinc-950 hover:bg-white cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Kaydet</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        aria-label={`${vehicle.plate} düzenlemeyi iptal et`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-[2px] border border-[#343B46] bg-[#252A32] text-zinc-300 hover:bg-[#2F3540] cursor-pointer"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 w-full">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <button
                        type="button"
                        disabled={isSyncing}
                        onPointerDown={(e) => {
                          if (e.pointerType === 'mouse' || isSyncing) return;
                          e.preventDefault();
                          touchDragRef.current = {
                            sourceId: vehicle.id,
                            targetId: vehicle.id,
                          };
                          setDraggedId(vehicle.id);
                          setDragOverId(vehicle.id);
                        }}
                        onKeyDown={(e) => {
                          if (isSyncing) return;
                          if (e.key === 'ArrowUp') {
                            e.preventDefault();
                            void applyReorder(
                              moveVehicleByStep(fleet, vehicle.id, -1)
                            );
                          } else if (e.key === 'ArrowDown') {
                            e.preventDefault();
                            void applyReorder(
                              moveVehicleByStep(fleet, vehicle.id, 1)
                            );
                          }
                        }}
                        aria-label={`${vehicle.plate} sırasını sürükle`}
                        title="Sürükleyip bırakarak sıralayın (klavyede Yukarı/Aşağı ok)"
                        className={`inline-flex h-8 w-7 shrink-0 touch-none items-center justify-center rounded-[2px] cursor-grab active:cursor-grabbing disabled:opacity-40 ${
                          hasNote
                            ? 'text-zinc-900 hover:bg-black/15 hover:text-zinc-950'
                            : 'text-zinc-500 hover:bg-[#2B313B] hover:text-zinc-200'
                        }`}
                      >
                        <GripVertical className="h-4 w-4" aria-hidden="true" />
                      </button>

                      <span
                        className={`w-6 shrink-0 text-right font-mono-tabular text-[11px] ${
                          hasNote ? 'font-medium text-zinc-900' : 'text-zinc-500'
                        }`}
                      >
                        {index + 1}.
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-mono-tabular text-sm font-semibold ${
                              hasNote ? 'text-zinc-950' : 'text-zinc-100'
                            }`}
                          >
                            {vehicle.plate}
                          </span>
                          <span
                            className={
                              hasNote ? 'text-zinc-900/60' : 'text-zinc-600'
                            }
                            aria-hidden="true"
                          >
                            ·
                          </span>
                          <span
                            className={`font-mono-tabular text-xs ${
                              hasNote
                                ? 'font-medium text-zinc-900'
                                : 'text-zinc-300'
                            }`}
                          >
                            Oran: {formatDecimalTr(vehicle.rate, 2)}
                          </span>
                        </div>
                        {vehicle.note && (
                          <p
                            className={`mt-0.5 text-xs ${
                              hasNote
                                ? 'font-medium text-zinc-900'
                                : 'text-zinc-400'
                            }`}
                          >
                            Not: {vehicle.note}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEdit(vehicle)}
                        aria-label={`${vehicle.plate} düzenle`}
                        className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-[2px] border px-2.5 text-xs font-medium cursor-pointer ${
                          hasNote
                            ? 'border-zinc-950/30 bg-[#1B1E24] text-zinc-100 hover:bg-zinc-950'
                            : 'border-[#343B46] bg-[#252A32] text-zinc-200 hover:bg-[#2F3540]'
                        }`}
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="hidden sm:inline">Düzenle</span>
                      </button>
                      <button
                        type="button"
                        disabled={isSyncing}
                        onClick={() => void onDeleteVehicle(vehicle.id)}
                        aria-label={`${vehicle.plate} aracını sil`}
                        className={`inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-[2px] border cursor-pointer ${
                          hasNote
                            ? 'border-zinc-950/30 bg-[#1B1E24] text-zinc-200 hover:border-red-900 hover:bg-red-950 hover:text-red-300'
                            : 'border-[#343B46] bg-[#252A32] text-zinc-400 hover:border-red-900/70 hover:bg-red-950/50 hover:text-red-400'
                        }`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
