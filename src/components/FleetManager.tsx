import { useRef, useState } from 'react';
import {
  Check,
  Download,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Vehicle } from '../types/fleet';
import {
  formatDecimalTr,
  normalizePlate,
  parseFleetImportJson,
  parseRateInput,
} from '../utils/fuelCalculator';

interface FleetManagerProps {
  fleet: Vehicle[];
  onAddVehicle: (vehicle: Vehicle) => void;
  onUpdateVehicle: (id: string, updates: Partial<Vehicle>) => void;
  onDeleteVehicle: (id: string) => void;
  onReplaceFleet: (vehicles: Vehicle[]) => void;
  onRestoreDefaults: () => void;
}

export function FleetManager({
  fleet,
  onAddVehicle,
  onUpdateVehicle,
  onDeleteVehicle,
  onReplaceFleet,
  onRestoreDefaults,
}: FleetManagerProps) {
  const [plateInput, setPlateInput] = useState('');
  const [rateInput, setRateInput] = useState('0,22');
  const [noteInput, setNoteInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRate, setEditRate] = useState('');
  const [editNote, setEditNote] = useState('');
  const [confirmRestore, setConfirmRestore] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showStatus = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((curr) => (curr === msg ? null : curr));
    }, 2500);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const normalizedPlate = normalizePlate(plateInput);
    if (!normalizedPlate) {
      setFormError('Lütfen geçerli bir plaka girin.');
      return;
    }
    if (fleet.some((v) => v.plate === normalizedPlate)) {
      setFormError(`${normalizedPlate} plakası listede zaten mevcut.`);
      return;
    }

    const parsedRate = parseRateInput(rateInput);
    if (parsedRate === null) {
      setFormError('Lütfen 0 ile 10 arasında geçerli bir % oranı girin (ör. 0,24).');
      return;
    }

    onAddVehicle({
      id: normalizedPlate,
      plate: normalizedPlate,
      rate: parsedRate,
      note: noteInput.trim() ? noteInput.trim() : undefined,
    });

    setPlateInput('');
    setNoteInput('');
    showStatus(`${normalizedPlate} filoya eklendi.`);
  };

  const startEdit = (vehicle: Vehicle) => {
    setEditingId(vehicle.id);
    setEditRate(formatDecimalTr(vehicle.rate, 2));
    setEditNote(vehicle.note ?? '');
  };

  const saveEdit = (id: string) => {
    const parsedRate = parseRateInput(editRate);
    if (parsedRate === null) {
      setFormError('Geçersiz oran değeri. Örnek: 0,24');
      return;
    }
    setFormError(null);
    onUpdateVehicle(id, {
      rate: parsedRate,
      note: editNote.trim() ? editNote.trim() : undefined,
    });
    setEditingId(null);
    showStatus('Araç bilgileri güncellendi.');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(fleet, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'yakit-planlama-filo.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showStatus('Filo listesi JSON olarak indirildi.');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const imported = parseFleetImportJson(content);
      if (!imported) {
        setFormError('Geçersiz JSON dosyası. Lütfen dışa aktarılan formatı kullanın.');
        return;
      }
      setFormError(null);
      onReplaceFleet(imported);
      showStatus(`${imported.length} araç başarıyla içe aktarıldı.`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <section aria-label="Filo yönetimi" className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Filo Yönetimi
          </h1>
          <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
            Plakaları, yakıt tüketim oranlarını (%) ve araç notlarını yönetin.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[2px] border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Dışa Aktar</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[2px] border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>İçe Aktar</span>
          </button>

          {confirmRestore ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onRestoreDefaults();
                  setConfirmRestore(false);
                  showStatus('Varsayılan 31 araçlık liste geri yüklendi.');
                }}
                className="inline-flex min-h-[40px] items-center rounded-[2px] bg-zinc-900 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 cursor-pointer"
              >
                Onayla
              </button>
              <button
                type="button"
                onClick={() => setConfirmRestore(false)}
                className="inline-flex min-h-[40px] items-center rounded-[2px] border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 cursor-pointer"
              >
                İptal
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmRestore(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[2px] border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Varsayılana Dön</span>
            </button>
          )}
        </div>
      </div>

      {/* Add Vehicle Form */}
      <form
        onSubmit={handleAddSubmit}
        className="rounded-[2px] border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Yeni Araç Ekle
        </h2>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="sm:col-span-3">
            <label
              htmlFor="new-plate"
              className="block text-xs font-medium text-zinc-600 dark:text-zinc-400"
            >
              Plaka
            </label>
            <input
              id="new-plate"
              type="text"
              value={plateInput}
              onChange={(e) => setPlateInput(e.target.value)}
              placeholder="35ABC123"
              className="mt-1 h-11 w-full rounded-[2px] border border-zinc-200 bg-zinc-50 px-3 font-mono-tabular text-sm uppercase text-zinc-900 focus:border-zinc-900 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="new-rate"
              className="block text-xs font-medium text-zinc-600 dark:text-zinc-400"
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
              className="mt-1 h-11 w-full rounded-[2px] border border-zinc-200 bg-zinc-50 px-3 font-mono-tabular text-sm text-zinc-900 focus:border-zinc-900 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>

          <div className="sm:col-span-5">
            <label
              htmlFor="new-note"
              className="block text-xs font-medium text-zinc-600 dark:text-zinc-400"
            >
              Not (İsteğe Bağlı)
            </label>
            <input
              id="new-note"
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Ör. 10 LT borcum var."
              className="mt-1 h-11 w-full rounded-[2px] border border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-900 focus:border-zinc-900 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>

          <div className="flex items-end sm:col-span-2">
            <button
              type="submit"
              className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-[2px] bg-zinc-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Ekle</span>
            </button>
          </div>
        </div>

        {formError && (
          <p role="alert" className="mt-2.5 text-xs font-medium text-red-700 dark:text-red-400">
            {formError}
          </p>
        )}
        {statusMessage && (
          <p role="status" className="mt-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {statusMessage}
          </p>
        )}
      </form>

      {/* Fleet List */}
      <div className="overflow-hidden rounded-[2px] border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="border-b border-zinc-200 bg-zinc-50 px-4 py-3 text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-400">
          Kayıtlı Araçlar ({fleet.length})
        </div>

        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {fleet.map((vehicle) => {
            const isEditing = editingId === vehicle.id;

            return (
              <li
                key={vehicle.id}
                className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                {isEditing ? (
                  <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
                    <span className="font-mono-tabular text-sm font-bold text-zinc-900 dark:text-zinc-100 sm:w-28">
                      {vehicle.plate}
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={editRate}
                      onChange={(e) => setEditRate(e.target.value)}
                      aria-label={`${vehicle.plate} oranı`}
                      className="h-10 w-full rounded-[2px] border border-zinc-300 px-2.5 font-mono-tabular text-sm sm:w-24 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                    />
                    <input
                      type="text"
                      value={editNote}
                      onChange={(e) => setEditNote(e.target.value)}
                      placeholder="Araç notu..."
                      aria-label={`${vehicle.plate} notu`}
                      className="h-10 flex-1 rounded-[2px] border border-zinc-300 px-2.5 text-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                    />
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => saveEdit(vehicle.id)}
                        aria-label={`${vehicle.plate} değişiklikleri kaydet`}
                        className="inline-flex h-10 items-center gap-1 rounded-[2px] bg-zinc-900 px-3 text-xs font-medium text-white dark:bg-zinc-100 dark:text-zinc-900 cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Kaydet</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        aria-label={`${vehicle.plate} düzenlemeyi iptal et`}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-[2px] border border-zinc-200 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300 cursor-pointer"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono-tabular text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {vehicle.plate}
                        </span>
                        <span className="text-zinc-300 dark:text-zinc-600" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono-tabular text-xs text-zinc-600 dark:text-zinc-400">
                          Oran: {formatDecimalTr(vehicle.rate, 2)}
                        </span>
                      </div>
                      {vehicle.note && (
                        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                          Not: {vehicle.note}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEdit(vehicle)}
                        aria-label={`${vehicle.plate} düzenle`}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[2px] border border-zinc-200 px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Düzenle</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteVehicle(vehicle.id)}
                        aria-label={`${vehicle.plate} aracını sil`}
                        className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[2px] border border-zinc-200 text-zinc-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-red-900/50 dark:hover:bg-red-950/30 dark:hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
