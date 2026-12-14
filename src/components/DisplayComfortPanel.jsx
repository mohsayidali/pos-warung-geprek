import React, { useState } from 'react';
import {
  Type,
  Maximize2,
  Contrast,
  Banknote,
  Tag,
  ShieldCheck,
  Volume2,
  Sparkles,
  RotateCcw,
  Plus,
  Minus,
  Trash2,
  MessageSquare,
  Edit3,
  Printer,
  ChefHat,
  AlertTriangle,
  Eye,
} from 'lucide-react';
import { formatIDR } from '../utils/formatters';
import {
  FONT_SCALE_PRESETS,
  playTouchFeedback,
} from '../utils/displayPrefs';

const SAMPLE_MENUS = [
  {
    id: 'sample-geprek',
    name: 'Ayam Geprek Original',
    category: 'Makanan · Level 1–5',
    price: 15000,
  },
  {
    id: 'sample-esteh',
    name: 'Es Teh Manis',
    category: 'Minuman · Dingin Segar',
    price: 5000,
  },
];

function SwitchControl({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 flex-shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
        checked
          ? 'bg-[var(--accent)] border-[var(--accent)]'
          : 'bg-slate-200 dark:bg-zinc-700 border-slate-300 dark:border-zinc-600'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

export default function DisplayComfortPanel({
  displayPrefs,
  onUpdateDisplayPrefs,
  onResetDisplayPrefs,
}) {
  const [previewCart, setPreviewCart] = useState([
    { ...SAMPLE_MENUS[0], qty: 2, note: 'Sambal pisah' },
  ]);
  const [previewNoteOpen, setPreviewNoteOpen] = useState(false);
  const [previewActionHint, setPreviewActionHint] = useState('');
  const [previewConfirm, setPreviewConfirm] = useState(null);

  const isLega = displayPrefs.density === 'lega';
  const isHC = Boolean(displayPrefs.highContrast);
  const isBoldPrice = Boolean(displayPrefs.boldPrices);
  const showLabels = Boolean(displayPrefs.showButtonLabels);
  const isConfirmDel = Boolean(displayPrefs.confirmDelete);
  const isTouchSound = Boolean(displayPrefs.touchFeedback);
  const isSimple = Boolean(displayPrefs.simpleCashier);

  const hcCardBorder = isHC
    ? 'border-2 border-slate-600 dark:border-zinc-400'
    : 'border border-slate-200 dark:border-zinc-800';
  const hcMutedText = isHC
    ? 'text-slate-800 dark:text-zinc-200 font-semibold'
    : 'text-slate-500 dark:text-zinc-400';

  const addSampleItem = (menu) => {
    playTouchFeedback(isTouchSound);
    setPreviewCart((prev) => {
      const existing = prev.find((i) => i.id === menu.id);
      if (existing) {
        return prev.map((i) =>
          i.id === menu.id ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [...prev, { ...menu, qty: 1, note: '' }];
    });
  };

  const changeSampleQty = (item, delta) => {
    if (delta < 0 && item.qty <= 1) {
      if (isConfirmDel) {
        setPreviewConfirm({ type: 'item', item });
        return;
      }
      setPreviewCart((prev) => prev.filter((i) => i.id !== item.id));
      return;
    }
    playTouchFeedback(isTouchSound);
    setPreviewCart((prev) =>
      prev.map((i) =>
        i.id === item.id ? { ...i, qty: Math.max(1, i.qty + delta) } : i
      )
    );
  };

  const requestRemoveSampleItem = (item) => {
    if (isConfirmDel) {
      setPreviewConfirm({ type: 'item', item });
      return;
    }
    setPreviewCart((prev) => prev.filter((i) => i.id !== item.id));
  };

  const requestClearPreview = () => {
    if (previewCart.length === 0) return;
    if (isConfirmDel) {
      setPreviewConfirm({ type: 'clear' });
      return;
    }
    setPreviewCart([]);
  };

  const handleConfirmPreviewDelete = () => {
    if (!previewConfirm) return;
    if (previewConfirm.type === 'clear') {
      setPreviewCart([]);
    } else if (previewConfirm.type === 'item' && previewConfirm.item) {
      setPreviewCart((prev) =>
        prev.filter((i) => i.id !== previewConfirm.item.id)
      );
    }
    setPreviewConfirm(null);
  };

  const previewSubTotal = previewCart.reduce(
    (sum, item) => sum + item.price * item.qty,
    0
  );
  const previewDiscount = !isSimple && previewSubTotal >= 10000 ? 2000 : 0;
  const previewTotal = Math.max(0, previewSubTotal - previewDiscount);
  const previewCash = previewTotal > 0 ? Math.max(50000, Math.ceil(previewTotal / 10000) * 10000) : 0;
  const previewChange = Math.max(0, previewCash - previewTotal);
  const previewCount = previewCart.reduce((sum, item) => sum + item.qty, 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1.12fr_0.88fr] gap-4 items-start">
      {/* KOLOM KANAN (Desktop) / ATAS (Mobile): KOTAK PRATINJAU LANGSUNG */}
      <div className="order-first lg:order-last lg:sticky lg:top-0">
        <div
          className={`rounded-2xl bg-slate-100/80 dark:bg-zinc-950/80 ${hcCardBorder} p-3.5 space-y-3 relative overflow-hidden`}
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-zinc-800">
            <div className="flex items-center gap-2 min-w-0">
              <Eye size={15} className="text-[var(--accent-text)] flex-shrink-0" />
              <div className="min-w-0">
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-zinc-100 truncate">
                  Pratinjau Langsung
                </h3>
                <p className={`text-[11px] truncate ${hcMutedText}`}>
                  Simulasi lokal — aman dicoba tanpa ubah data warung
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setPreviewCart([{ ...SAMPLE_MENUS[0], qty: 2, note: 'Sambal pisah' }]);
                setPreviewNoteOpen(false);
                setPreviewActionHint('');
                setPreviewConfirm(null);
              }}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[11px] font-bold text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800 cursor-pointer whitespace-nowrap"
            >
              Ulang Contoh
            </button>
          </div>

          {/* 1. Contoh Grid Menu */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className={`font-bold uppercase tracking-wider ${hcMutedText}`}>
                Contoh Grid Menu
              </span>
              <span className={`tabular-nums ${hcMutedText}`}>
                {isLega ? 'Lega: 3 kol desktop / 2 tablet' : 'Ringkas: 4 kol desktop / 3 tablet'}
              </span>
            </div>

            <div
              className={`grid ${
                isLega
                  ? 'grid-cols-1 sm:grid-cols-2 gap-2.5'
                  : 'grid-cols-2 gap-2'
              }`}
            >
              {SAMPLE_MENUS.map((menu) => (
                <div
                  key={menu.id}
                  className={`bg-white dark:bg-zinc-900 ${hcCardBorder} theme-card ${
                    isLega ? 'p-3.5' : 'p-2.5'
                  } flex flex-col justify-between gap-2`}
                >
                  <div>
                    <p className={`text-[11px] leading-tight truncate ${hcMutedText}`}>
                      {menu.category}
                    </p>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-zinc-100 leading-snug mt-0.5">
                      {menu.name}
                    </h4>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[var(--accent-text)] tabular-nums ${
                        isBoldPrice
                          ? 'text-base font-black'
                          : 'text-xs sm:text-sm font-extrabold'
                      }`}
                    >
                      {formatIDR(menu.price)}
                    </span>

                    <button
                      type="button"
                      onClick={() => addSampleItem(menu)}
                      aria-label={`Tambah contoh ${menu.name}`}
                      className={`rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                        isLega
                          ? 'min-h-[48px] px-3.5 text-xs'
                          : 'w-8 h-8 text-xs'
                      }`}
                    >
                      <Plus size={15} />
                      {(isLega || showLabels) && <span>Tambah</span>}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 2. Contoh Baris Keranjang & Total */}
          <div className={`bg-white dark:bg-zinc-900 ${hcCardBorder} theme-card p-3 space-y-2.5`}>
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold text-slate-900 dark:text-zinc-100">
                  Keranjang Contoh
                </span>
                {!isSimple && (
                  <span className="px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)] text-[11px] font-bold tabular-nums">
                    {previewCount} Item
                  </span>
                )}
              </div>
              {previewCart.length > 0 && (
                <button
                  type="button"
                  onClick={requestClearPreview}
                  className={`text-xs font-bold hover:text-[var(--accent-text)] cursor-pointer ${
                    isLega ? 'min-h-[40px] px-2.5 rounded-lg border border-slate-200 dark:border-zinc-700' : ''
                  } ${hcMutedText}`}
                >
                  Kosongkan
                </button>
              )}
            </div>

            {previewCart.length === 0 ? (
              <div className="py-4 text-center space-y-1">
                <p className="text-xs font-bold text-slate-600 dark:text-zinc-300">
                  Keranjang contoh kosong
                </p>
                <p className={`text-[11px] ${hcMutedText}`}>
                  Ketuk tombol + pada kartu menu contoh di atas.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {previewCart.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-xl bg-slate-50 dark:bg-zinc-800/70 hc-box ${hcCardBorder} ${
                      isLega ? 'p-3' : 'p-2.5'
                    } space-y-2`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 dark:text-zinc-100 leading-snug">
                          {item.name}
                        </p>
                        <p className={`text-xs tabular-nums ${hcMutedText}`}>
                          {formatIDR(item.price)} &times; {item.qty} ={' '}
                          <span
                            className={`text-[var(--accent-text)] ${
                              isBoldPrice ? 'text-sm font-black' : 'font-bold'
                            }`}
                          >
                            {formatIDR(item.price * item.qty)}
                          </span>
                        </p>
                        {item.note && (
                          <p className={`text-[11px] mt-0.5 ${hcMutedText}`}>
                            Catatan: {item.note}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Baris kontrol dengan jarak lega antara + dan Hapus */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <div className="flex items-center gap-1 bg-white dark:bg-zinc-900 border border-slate-300 dark:border-zinc-700 rounded-lg p-0.5">
                          <button
                            type="button"
                            onClick={() => changeSampleQty(item, -1)}
                            aria-label={`Kurangi ${item.name}`}
                            className={`flex items-center justify-center rounded-md text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer ${
                              isLega ? 'w-10 min-h-[42px]' : 'w-7 h-7'
                            }`}
                          >
                            <Minus size={13} />
                          </button>
                          <span className="w-6 text-center text-xs font-extrabold text-slate-900 dark:text-zinc-100 tabular-nums">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => changeSampleQty(item, 1)}
                            aria-label={`Tambah ${item.name}`}
                            className={`flex items-center justify-center rounded-md text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer ${
                              isLega ? 'w-10 min-h-[42px]' : 'w-7 h-7'
                            }`}
                          >
                            <Plus size={13} />
                          </button>
                        </div>

                        {/* Jarak pemisah yang lega antara tombol + dan tombol Hapus */}
                        <button
                          type="button"
                          onClick={() => requestRemoveSampleItem(item)}
                          aria-label={`Hapus ${item.name}`}
                          className={`ml-2.5 inline-flex items-center justify-center gap-1 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 hover:bg-red-600 text-red-600 dark:text-red-400 hover:text-white text-[11px] font-bold transition-colors cursor-pointer ${
                            isLega ? 'min-h-[42px] px-2.5' : 'h-8 px-2'
                          }`}
                        >
                          <Trash2 size={13} />
                          {showLabels && <span>Hapus</span>}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}

                {/* Baris Tombol Aksi Contoh (Catatan, Ubah, Struk, Dapur) */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewNoteOpen((prev) => !prev);
                      setPreviewActionHint('Tombol Catatan diketuk');
                    }}
                    className={`inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-[11px] font-bold cursor-pointer ${
                      isLega ? 'min-h-[42px] px-2.5' : 'py-1.5 px-2'
                    }`}
                    title="Catatan"
                  >
                    <MessageSquare size={13} />
                    {showLabels && <span>Catatan</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewActionHint('Tombol Ubah diketuk')}
                    className={`inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-[11px] font-bold cursor-pointer ${
                      isLega ? 'min-h-[42px] px-2.5' : 'py-1.5 px-2'
                    }`}
                    title="Ubah"
                  >
                    <Edit3 size={13} />
                    {showLabels && <span>Ubah</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewActionHint('Tombol Struk diketuk')}
                    className={`inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-[11px] font-bold cursor-pointer ${
                      isLega ? 'min-h-[42px] px-2.5' : 'py-1.5 px-2'
                    }`}
                    title="Struk"
                  >
                    <Printer size={13} />
                    {showLabels && <span>Struk</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewActionHint('Tombol Dapur diketuk')}
                    className={`inline-flex items-center justify-center gap-1 rounded-lg bg-blue-600 text-white text-[11px] font-bold cursor-pointer ${
                      isLega ? 'min-h-[42px] px-2.5' : 'py-1.5 px-2'
                    }`}
                    title="Dapur"
                  >
                    <ChefHat size={13} />
                    {showLabels && <span>Dapur</span>}
                  </button>
                </div>

                {previewNoteOpen && (
                  <p className={`text-[11px] px-2.5 py-1.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold`}>
                    Contoh catatan item: “Sambal pisah, es sedikit”
                  </p>
                )}
                {previewActionHint && (
                  <p className={`text-[11px] ${hcMutedText}`}>{previewActionHint}</p>
                )}
              </div>
            )}

            {/* Ringkasan Diskon, Total & Kembalian */}
            <div className="pt-2 border-t border-slate-200 dark:border-zinc-800 space-y-1 tabular-nums">
              {!isSimple && (
                <div className="flex items-center justify-between text-xs">
                  <span className={hcMutedText}>Diskon</span>
                  <span
                    className={`text-[var(--accent-text)] ${
                      isBoldPrice ? 'font-black text-sm' : 'font-semibold'
                    }`}
                  >
                    -{formatIDR(previewDiscount)}
                  </span>
                </div>
              )}

              <div className="flex items-baseline justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-zinc-200">
                  Total
                </span>
                <span
                  className={`text-slate-900 dark:text-zinc-100 ${
                    isBoldPrice
                      ? 'text-2xl font-black'
                      : 'text-lg font-extrabold'
                  }`}
                >
                  {formatIDR(previewTotal)}
                </span>
              </div>

              <div className="flex items-baseline justify-between">
                <span className={`text-xs ${hcMutedText}`}>
                  Bayar {formatIDR(previewCash)} · Kembalian
                </span>
                <span
                  className={`text-emerald-600 dark:text-emerald-400 ${
                    isBoldPrice
                      ? 'text-base font-black'
                      : 'text-xs font-extrabold'
                  }`}
                >
                  {formatIDR(previewChange)}
                </span>
              </div>
            </div>
          </div>

          {/* Simulasi Dialog Konfirmasi Hapus di dalam Kotak Pratinjau */}
          {previewConfirm && (
            <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-10">
              <div className="w-full max-w-xs bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-700 p-4 text-center shadow-xl space-y-3">
                <div className="mx-auto w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 flex items-center justify-center text-amber-600 dark:text-amber-400">
                  <AlertTriangle size={20} />
                </div>
                <div>
                  <h4 className="text-sm font-extrabold text-slate-900 dark:text-zinc-100">
                    {previewConfirm.type === 'clear'
                      ? 'Kosongkan Keranjang Contoh?'
                      : `Hapus ${previewConfirm.item?.name}?`}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                    Pengaman salah pencet sedang aktif.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewConfirm(null)}
                    className="flex-1 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-bold text-slate-700 dark:text-zinc-200 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmPreviewDelete}
                    className="flex-1 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-xs font-bold text-white cursor-pointer"
                  >
                    Ya, Hapus
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* KOLOM KIRI (Desktop) / BAWAH (Mobile): 8 KONTROL KUSTOMISASI */}
      <div className="space-y-3">
        {/* 1. Ukuran Huruf (Preset + Slider) */}
        <div className={`p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 ${hcCardBorder} space-y-3`}>
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <Type size={16} className="text-[var(--accent-text)] mt-0.5 flex-shrink-0" />
              <div>
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-zinc-100">
                  1. Ukuran Huruf Seluruh Layar
                </h3>
                <p className={`text-[11px] ${hcMutedText}`}>
                  Memperbesar teks aplikasi tanpa mengubah ukuran cetak struk &amp; PDF
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)] text-xs font-black tabular-nums">
              {displayPrefs.fontScale}%
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {FONT_SCALE_PRESETS.map((preset) => {
              const active = displayPrefs.fontScale === preset.value;
              return (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => onUpdateDisplayPrefs({ fontScale: preset.value })}
                  className={`py-2 px-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent)] border-[var(--accent)] text-white shadow-xs'
                      : 'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:border-slate-300'
                  }`}
                >
                  {preset.label} ({preset.value}%)
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <span className={`text-[11px] font-bold tabular-nums ${hcMutedText}`}>85%</span>
            <input
              type="range"
              min="85"
              max="130"
              step="5"
              value={displayPrefs.fontScale}
              onChange={(e) =>
                onUpdateDisplayPrefs({ fontScale: Number(e.target.value) })
              }
              aria-label="Skala ukuran huruf"
              className="flex-1 accent-[var(--accent)] cursor-pointer"
            />
            <span className={`text-[11px] font-bold tabular-nums ${hcMutedText}`}>130%</span>
          </div>

          <div className="px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 flex items-center justify-between text-xs">
            <span className={hcMutedText}>Indikator teks:</span>
            <span className="font-bold text-slate-900 dark:text-zinc-100 tabular-nums">
              Ayam Geprek — {formatIDR(15000)}
            </span>
          </div>
        </div>

        {/* 2. Ukuran Tombol & Kerapatan Kartu */}
        <div className={`p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 ${hcCardBorder} space-y-2.5`}>
          <div className="flex items-start gap-2.5">
            <Maximize2 size={16} className="text-[var(--accent-text)] mt-0.5 flex-shrink-0" />
            <div>
              <h3 className="text-xs font-extrabold text-slate-900 dark:text-zinc-100">
                2. Ukuran Tombol &amp; Kerapatan Kartu
              </h3>
              <p className={`text-[11px] ${hcMutedText}`}>
                Mode Lega memperbesar tombol (min 48px) &amp; membuat kartu menu lebih luas
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'ringkas', label: 'Ringkas', desc: '4 kol desktop · 3 tablet' },
              { id: 'lega', label: 'Lega', desc: '3 kol desktop · 2 tablet' },
            ].map((opt) => {
              const active = displayPrefs.density === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateDisplayPrefs({ density: opt.id })}
                  className={`p-2.5 rounded-xl border-2 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-slate-900 dark:text-zinc-100'
                      : 'border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-300'
                  }`}
                >
                  <div className="text-xs font-extrabold">{opt.label}</div>
                  <div className={`text-[10px] mt-0.5 ${hcMutedText}`}>{opt.desc}</div>
                </button>
              );
            })}
          </div>

          <div className="px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 flex items-center justify-between gap-2 text-[11px]">
            <span className={hcMutedText}>
              {isLega ? 'Target sentuh lega (min 48px)' : 'Kerapatan ringkas (muat banyak)'}
            </span>
            <span
              className={`inline-flex items-center justify-center rounded-lg bg-[var(--accent)] text-white font-bold px-3 ${
                isLega ? 'min-h-[48px]' : 'py-1.5'
              }`}
            >
              Contoh Tombol
            </span>
          </div>
        </div>

        {/* 3. Kontras Tinggi */}
        <div className={`p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 ${hcCardBorder} space-y-2.5`}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Contrast size={16} className="text-[var(--accent-text)] mt-0.5 flex-shrink-0" />
              <div>
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-zinc-100">
                  3. Kontras Tinggi
                </h3>
                <p className={`text-[11px] ${hcMutedText}`}>
                  Perjelas warna teks kecil &amp; tebalkan batas garis kartu di mode Terang/Gelap
                </p>
              </div>
            </div>
            <SwitchControl
              label="Aktifkan Kontras Tinggi"
              checked={isHC}
              onChange={(val) => onUpdateDisplayPrefs({ highContrast: val })}
            />
          </div>
          <div
            className={`px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 flex items-center justify-between text-[11px] ${
              isHC
                ? 'border-2 border-slate-700 dark:border-zinc-300 text-slate-900 dark:text-zinc-100 font-bold'
                : 'border border-slate-200 dark:border-zinc-800 text-slate-500 dark:text-zinc-400'
            }`}
          >
            <span>Label jam · catatan · batas kartu</span>
            <span>{isHC ? 'Tegas & Tebal' : 'Standar'}</span>
          </div>
        </div>

        {/* 4. Tebalkan Harga & Total */}
        <div className={`p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 ${hcCardBorder} space-y-2.5`}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Banknote size={16} className="text-[var(--accent-text)] mt-0.5 flex-shrink-0" />
              <div>
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-zinc-100">
                  4. Tebalkan Harga &amp; Total
                </h3>
                <p className={`text-[11px] ${hcMutedText}`}>
                  Nominal harga menu, subtotal, total tagihan, dan kembalian tampil ekstra tebal
                </p>
              </div>
            </div>
            <SwitchControl
              label="Tebalkan Harga dan Total"
              checked={isBoldPrice}
              onChange={(val) => onUpdateDisplayPrefs({ boldPrices: val })}
            />
          </div>
          <div className="px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 flex items-center justify-between text-xs tabular-nums">
            <span className={hcMutedText}>Contoh Total &amp; Kembali:</span>
            <span className={isBoldPrice ? 'text-sm font-black text-[var(--accent-text)]' : 'font-bold text-slate-800 dark:text-zinc-200'}>
              {formatIDR(35000)} · {formatIDR(15000)}
            </span>
          </div>
        </div>

        {/* 5. Tampilkan Label Tombol */}
        <div className={`p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 ${hcCardBorder} space-y-2.5`}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Tag size={16} className="text-[var(--accent-text)] mt-0.5 flex-shrink-0" />
              <div>
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-zinc-100">
                  5. Tampilkan Label Tombol
                </h3>
                <p className={`text-[11px] ${hcMutedText}`}>
                  Sertakan tulisan jelas pada tombol ikon (Catatan, Ubah, Hapus, Struk, Dapur)
                </p>
              </div>
            </div>
            <SwitchControl
              label="Tampilkan Label Tombol"
              checked={showLabels}
              onChange={(val) => onUpdateDisplayPrefs({ showButtonLabels: val })}
            />
          </div>
          <div className="px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
            {[
              { icon: MessageSquare, label: 'Catatan' },
              { icon: Edit3, label: 'Ubah' },
              { icon: Trash2, label: 'Hapus' },
              { icon: Printer, label: 'Struk' },
              { icon: ChefHat, label: 'Dapur' },
            ].map((btn) => {
              const Icon = btn.icon;
              return (
                <span
                  key={btn.label}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200"
                >
                  <Icon size={11} />
                  {showLabels && <span>{btn.label}</span>}
                </span>
              );
            })}
          </div>
        </div>

        {/* 6. Pengaman Salah Pencet */}
        <div className={`p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 ${hcCardBorder} space-y-2.5`}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldCheck size={16} className="text-[var(--accent-text)] mt-0.5 flex-shrink-0" />
              <div>
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-zinc-100">
                  6. Pengaman Salah Pencet
                </h3>
                <p className={`text-[11px] ${hcMutedText}`}>
                  Minta konfirmasi sebelum hapus item keranjang, kurangi 1 ke 0, atau kosongkan
                </p>
              </div>
            </div>
            <SwitchControl
              label="Aktifkan Pengaman Salah Pencet"
              checked={isConfirmDel}
              onChange={(val) => onUpdateDisplayPrefs({ confirmDelete: val })}
            />
          </div>
          <div className={`px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-[11px] ${hcMutedText}`}>
            {isConfirmDel
              ? 'Aktif: Dialog konfirmasi muncul sebelum menghapus pesanan.'
              : 'Nonaktif: Tombol hapus & kosongkan langsung berjalan tanpa dialog.'}
          </div>
        </div>

        {/* 7. Bunyi "Pip" & Getar Sentuhan */}
        <div className={`p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 ${hcCardBorder} space-y-2.5`}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Volume2 size={16} className="text-[var(--accent-text)] mt-0.5 flex-shrink-0" />
              <div>
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-zinc-100">
                  7. Bunyi &ldquo;Pip&rdquo; &amp; Getar Sentuhan
                </h3>
                <p className={`text-[11px] ${hcMutedText}`}>
                  Suara klik lembut (880 Hz) &amp; getar singkat saat tambah menu, ubah qty, atau bayar
                </p>
              </div>
            </div>
            <SwitchControl
              label="Aktifkan Bunyi dan Getar Sentuhan"
              checked={isTouchSound}
              onChange={(val) => {
                onUpdateDisplayPrefs({ touchFeedback: val });
                if (val) {
                  playTouchFeedback(true);
                }
              }}
            />
          </div>
          <div className="px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 flex items-center justify-between gap-2 text-[11px]">
            <span className={hcMutedText}>
              {isTouchSound ? 'Bunyi & getar aktif di perangkat ini' : 'Hening (tanpa suara sentuhan)'}
            </span>
            <button
              type="button"
              onClick={() => playTouchFeedback(true)}
              className="px-2.5 py-1 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)] font-bold cursor-pointer hover:opacity-90"
            >
              Tes Bunyi Pip
            </button>
          </div>
        </div>

        {/* 8. Mode Kasir Sederhana */}
        <div className={`p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 ${hcCardBorder} space-y-2.5`}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Sparkles size={16} className="text-[var(--accent-text)] mt-0.5 flex-shrink-0" />
              <div>
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-zinc-100">
                  8. Mode Kasir Sederhana
                </h3>
                <p className={`text-[11px] ${hcMutedText}`}>
                  Sembunyikan kolom diskon &amp; badge dekoratif agar fokus ke menu, keranjang &amp; bayar
                </p>
              </div>
            </div>
            <SwitchControl
              label="Aktifkan Mode Kasir Sederhana"
              checked={isSimple}
              onChange={(val) => onUpdateDisplayPrefs({ simpleCashier: val })}
            />
          </div>
          <div className={`px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-[11px] ${hcMutedText}`}>
            {isSimple
              ? 'Aktif: Kolom diskon & hiasan angka kategori disembunyikan.'
              : 'Nonaktif: Semua fitur kasir (termasuk kolom diskon) ditampilkan.'}
          </div>
        </div>

        {/* 9. Tombol Kembalikan ke Standar */}
        <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span className={`text-[11px] ${hcMutedText}`}>
            Tersimpan khusus di perangkat ini (tidak mengubah perangkat lain)
          </span>
          <button
            type="button"
            onClick={onResetDisplayPrefs}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-bold text-slate-800 dark:text-zinc-200 cursor-pointer min-h-[44px]"
          >
            <RotateCcw size={14} />
            <span>Kembalikan ke Standar</span>
          </button>
        </div>
      </div>
    </div>
  );
}
