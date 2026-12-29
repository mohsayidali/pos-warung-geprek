import React, { useRef, useState, useEffect } from 'react';
import {
  X,
  CreditCard,
  Banknote,
  QrCode,
  Landmark,
  Printer,
  Bluetooth,
  ChefHat,
  Edit3,
  Image as ImageIcon,
  Settings,
  RefreshCw,
  Trash2,
  LogOut,
  AlertTriangle,
  ShieldAlert,
  Flame,
  Palette,
  Store,
  Database,
  Sun,
  Moon,
  Check,
  RotateCcw,
  Save,
  CalendarClock,
  SlidersHorizontal,
  TicketPercent,
  ChevronDown,
  Plus,
} from 'lucide-react';
import {
  formatIDR,
  isImageSource,
  formatDeadlineDateTime,
  formatPickupDateTimeWib,
  getOrderPaidAmount,
  getReceiptOrderDetails,
  isPickupOrder,
} from '../utils/formatters';
import { buildCustomerReceiptLines } from '../utils/bluetoothPrinter';
import { THEME_PRESETS } from '../utils/theme';
import DisplayComfortPanel from './DisplayComfortPanel';
import VoucherPanel from './VoucherPanel';

/* 1. MODAL PEMBAYARAN (CHECKOUT) */
export function CheckoutModal({
  isOpen,
  onClose,
  customerName,
  orderType,
  deliveryAddress,
  deadlineAt,
  totalTagihan,
  calculatedDiscount,
  paymentMethod,
  setPaymentMethod,
  cashGiven,
  setCashGiven,
  kembalian,
  isCashSufficient,
  preOrderPaymentOption,
  setPreOrderPaymentOption,
  dpAmount,
  setDpAmount,
  settings,
  submittingOrder,
  onConfirmPay,
  displayPrefs,
}) {
  if (!isOpen) return null;

  const isLega = displayPrefs?.density === 'lega';
  const boldPrices = Boolean(displayPrefs?.boldPrices);
  const isPreOrderMode = orderType === 'Pesanan';
  const orderTypeDisplay =
    (orderType === 'Delivery' || orderType === 'Pesanan') &&
    deliveryAddress?.trim()
      ? `${orderType} - ${deliveryAddress.trim()}`
      : orderType;

  const dpNum = Math.max(0, Number(dpAmount) || 0);
  const isDpAmountValid = dpNum > 0 && dpNum < totalTagihan;
  const remainingBill = Math.max(0, totalTagihan - dpNum);

  const amountDueNow = isPreOrderMode
    ? preOrderPaymentOption === 'Belum Bayar'
      ? 0
      : preOrderPaymentOption === 'DP'
      ? dpNum
      : totalTagihan
    : totalTagihan;

  const canConfirm = isPreOrderMode
    ? preOrderPaymentOption === 'Belum Bayar'
      ? !submittingOrder
      : preOrderPaymentOption === 'DP'
      ? isDpAmountValid && isCashSufficient && !submittingOrder
      : isCashSufficient && !submittingOrder
    : isCashSufficient && !submittingOrder;

  const quickNominals = [
    {
      label:
        isPreOrderMode && preOrderPaymentOption === 'DP'
          ? 'Uang Pas DP'
          : 'Uang Pas',
      value: amountDueNow,
    },
    { label: 'Rp 20.000', value: 20000 },
    { label: 'Rp 50.000', value: 50000 },
    { label: 'Rp 100.000', value: 100000 },
  ];

  const methods = [
    {
      id: 'Tunai',
      title: 'Tunai',
      desc: 'Uang & kembalian',
      icon: Banknote,
    },
    {
      id: 'QRIS',
      title: 'QRIS',
      desc: 'Scan QR toko',
      icon: QrCode,
    },
    {
      id: 'Transfer',
      title: 'Transfer',
      desc: 'Mutasi rekening',
      icon: Landmark,
    },
  ];

  const preOrderOptions = [
    {
      id: 'Lunas',
      title: 'Lunas',
      desc: 'Bayar penuh di awal',
    },
    {
      id: 'DP',
      title: 'DP (Uang Muka)',
      desc: 'Bayar sebagian dulu',
    },
    {
      id: 'Belum Bayar',
      title: 'Bayar Nanti',
      desc: 'Bayar saat ambil',
    },
  ];

  const handleSelectPreOrderOption = (optId) => {
    setPreOrderPaymentOption(optId);
    if (optId === 'Lunas') {
      setCashGiven(totalTagihan);
    } else if (optId === 'DP') {
      const suggestedDp =
        dpNum > 0 && dpNum < totalTagihan
          ? dpNum
          : totalTagihan >= 2000
          ? Math.round((totalTagihan * 0.5) / 1000) * 1000
          : Math.max(1, Math.floor(totalTagihan / 2));
      setDpAmount(suggestedDp);
      setCashGiven(suggestedDp);
    } else {
      setCashGiven(0);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/65 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-lg bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] border border-slate-200 dark:border-zinc-800">
        {/* Banner Gelap Atas */}
        <div className="bg-zinc-950 text-white px-5 sm:px-6 py-4 sm:py-5 relative">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3.5 right-3.5 p-1.5 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
          >
            <X size={16} />
          </button>
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 text-center px-8 truncate">
            Total Tagihan · {customerName.trim() || 'Pelanggan'} ({orderTypeDisplay})
          </p>
          <h3
            className={`text-center text-white mt-1 tabular-nums ${
              boldPrices
                ? 'text-3xl sm:text-4xl font-black'
                : 'text-2xl sm:text-3xl font-extrabold'
            }`}
          >
            {formatIDR(totalTagihan)}
          </h3>
          {calculatedDiscount > 0 && (
            <p className="text-center text-[11px] font-semibold text-emerald-400 mt-1 tabular-nums">
              Sudah termasuk diskon -{formatIDR(calculatedDiscount)}
            </p>
          )}
          {isPreOrderMode && deadlineAt && (
            <p className="text-center text-[11px] font-semibold text-amber-300 mt-1 flex items-center justify-center gap-1">
              <CalendarClock size={12} />
              <span>Deadline: {formatDeadlineDateTime(deadlineAt)}</span>
            </p>
          )}
        </div>

        {/* Konten Pembayaran */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4 sm:space-y-5 custom-scrollbar">
          {/* Opsi Pembayaran Khusus Pesanan (Pre-Order) */}
          {isPreOrderMode && (
            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mb-2">
                  Status Pembayaran Pesanan
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {preOrderOptions.map((opt) => {
                    const active = preOrderPaymentOption === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectPreOrderOption(opt.id)}
                        className={`p-2.5 rounded-2xl border-2 text-left transition-colors cursor-pointer ${
                          isLega ? 'min-h-[54px]' : ''
                        } ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-slate-900 dark:text-zinc-100'
                            : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-slate-300 dark:hover:border-zinc-700 text-slate-700 dark:text-zinc-300'
                        }`}
                      >
                        <div className="text-xs font-extrabold leading-tight">
                          {opt.title}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-zinc-400 leading-tight mt-0.5">
                          {opt.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {preOrderPaymentOption === 'DP' && (
                <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-amber-900 dark:text-amber-200">
                      Nominal DP / Uang Muka (Rp)
                    </label>
                    <div className="flex items-center gap-1">
                      {[0.3, 0.5].map((pct) => {
                        const presetVal =
                          totalTagihan >= 2000
                            ? Math.min(
                                totalTagihan - 1,
                                Math.max(
                                  1,
                                  Math.round((totalTagihan * pct) / 1000) * 1000
                                )
                              )
                            : Math.max(1, Math.floor(totalTagihan * pct));
                        return (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => {
                              setDpAmount(presetVal);
                              if (paymentMethod === 'Tunai') {
                                setCashGiven(presetVal);
                              }
                            }}
                            className="px-2 py-0.5 rounded-md bg-white dark:bg-zinc-900 border border-amber-300 dark:border-amber-800 text-[10px] font-bold text-amber-800 dark:text-amber-300 cursor-pointer"
                          >
                            {Math.round(pct * 100)}%
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <input
                    type="number"
                    min="1"
                    max={Math.max(1, totalTagihan - 1)}
                    value={dpAmount || ''}
                    onChange={(e) => {
                      const val = Math.max(0, Number(e.target.value));
                      setDpAmount(val);
                      if (paymentMethod === 'Tunai') {
                        setCashGiven(val);
                      }
                    }}
                    placeholder="Masukkan nominal DP"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-amber-300 dark:border-amber-800 bg-white dark:bg-zinc-900 text-base font-extrabold text-slate-900 dark:text-zinc-100 focus:border-[var(--accent)] outline-none tabular-nums"
                  />
                  {!isDpAmountValid ? (
                    <p className="text-[11px] font-bold text-red-600 dark:text-red-400">
                      Nominal DP harus lebih dari Rp 0 dan kurang dari total tagihan ({formatIDR(totalTagihan)}).
                    </p>
                  ) : (
                    <div className="flex items-center justify-between pt-1 text-xs font-bold tabular-nums">
                      <span className="text-amber-800 dark:text-amber-300">
                        Sisa Tagihan (Saat Ambil)
                      </span>
                      <span
                        className={`text-amber-900 dark:text-amber-100 ${
                          boldPrices ? 'text-base font-black' : 'text-sm font-black'
                        }`}
                      >
                        {formatIDR(remainingBill)}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {preOrderPaymentOption === 'Belum Bayar' && (
                <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 space-y-1.5 text-center">
                  <p className="text-xs font-extrabold text-red-700 dark:text-red-300 uppercase tracking-wider">
                    Bayar Nanti Saat Pengambilan
                  </p>
                  <p className="text-xs text-slate-600 dark:text-zinc-300 leading-relaxed">
                    Pesanan dicatat ke daftar Pesanan Aktif dengan status{' '}
                    <span className="font-bold text-red-600 dark:text-red-400">
                      Belum Bayar
                    </span>
                    . Pelunasan sebesar{' '}
                    <span className="font-extrabold tabular-nums">
                      {formatIDR(totalTagihan)}
                    </span>{' '}
                    dilakukan saat pesanan diambil.
                  </p>
                </div>
              )}
            </div>
          )}

          {(!isPreOrderMode || preOrderPaymentOption !== 'Belum Bayar') && (
            <>
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mb-2">
                  {isPreOrderMode && preOrderPaymentOption === 'DP'
                    ? 'Pilih Metode Pembayaran DP'
                    : 'Pilih Metode Pembayaran'}
                </label>
                <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                  {methods.map((m) => {
                    const Icon = m.icon;
                    const active = paymentMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setPaymentMethod(m.id);
                          setCashGiven(amountDueNow);
                        }}
                        className={`p-2.5 sm:p-3 rounded-2xl border-2 text-left transition-colors cursor-pointer ${
                          isLega ? 'min-h-[54px]' : ''
                        } ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-slate-900 dark:text-zinc-100'
                            : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-slate-300 dark:hover:border-zinc-700 text-slate-700 dark:text-zinc-300'
                        }`}
                      >
                        <Icon
                          size={18}
                          className={
                            active
                              ? 'text-[var(--accent-text)] mb-1.5'
                              : 'text-slate-500 dark:text-zinc-400 mb-1.5'
                          }
                        />
                        <div className="text-xs font-extrabold">{m.title}</div>
                        <div className="text-[10px] text-slate-500 dark:text-zinc-400 leading-tight mt-0.5">
                          {m.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {paymentMethod === 'Tunai' && (
                <div className="space-y-3.5">
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mb-1.5">
                      Nominal Cepat
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {quickNominals.map((nom) => (
                        <button
                          key={nom.label}
                          type="button"
                          onClick={() => setCashGiven(nom.value)}
                          className={`py-2 px-2.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer tabular-nums ${
                            isLega ? 'min-h-[48px]' : ''
                          } ${
                            cashGiven === nom.value
                              ? 'bg-slate-900 dark:bg-zinc-100 border-slate-900 dark:border-zinc-100 text-white dark:text-zinc-900'
                              : 'bg-slate-50 dark:bg-zinc-800 border-slate-200 dark:border-zinc-700 text-slate-800 dark:text-zinc-200 hover:border-slate-300 dark:hover:border-zinc-600'
                          }`}
                        >
                          {nom.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mb-1.5">
                      Uang Diterima (Rp)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={cashGiven || ''}
                      onChange={(e) =>
                        setCashGiven(Math.max(0, Number(e.target.value)))
                      }
                      placeholder="Masukkan nominal uang diterima"
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-lg font-extrabold text-slate-900 dark:text-zinc-100 focus:border-[var(--accent)] outline-none tabular-nums"
                    />
                  </div>

                  {!isCashSufficient && cashGiven > 0 && (
                    <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 text-xs font-bold text-red-700 dark:text-red-300 text-center tabular-nums">
                      Uang tunai kurang {formatIDR(Math.max(0, amountDueNow - cashGiven))}
                    </div>
                  )}

                  {isCashSufficient && (
                    <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 flex items-center justify-between tabular-nums">
                      <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
                        Kembalian
                      </span>
                      <span
                        className={`text-emerald-600 dark:text-emerald-400 ${
                          boldPrices ? 'text-2xl font-black' : 'text-xl font-extrabold'
                        }`}
                      >
                        {formatIDR(Math.max(0, kembalian))}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {paymentMethod === 'QRIS' && (
                <div className="flex flex-col items-center justify-center p-4 bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-800 rounded-2xl">
                  <div className="bg-white p-3 rounded-2xl border-2 border-[var(--accent)] shadow-sm mb-2.5">
                    {settings.qrisPic ? (
                      <img
                        src={settings.qrisPic}
                        alt="QRIS Warung"
                        referrerPolicy="no-referrer"
                        className="w-44 h-44 object-contain rounded-lg"
                      />
                    ) : (
                      <div className="w-44 h-44 flex items-center justify-center text-xs font-semibold text-slate-400 text-center px-4">
                        Belum ada gambar QRIS. Atur di menu Pengaturan.
                      </div>
                    )}
                  </div>
                  <p className="text-xs font-bold text-slate-600 dark:text-zinc-300">
                    Minta pelanggan memindai QRIS di atas
                  </p>
                </div>
              )}

              {paymentMethod === 'Transfer' && (
                <div className="p-5 rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900/60 text-center space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                    Transfer ke Rekening
                  </p>
                  <p className="text-xl font-extrabold text-slate-900 dark:text-zinc-100">
                    {settings.bankName || 'BCA'}
                  </p>
                  <p className="inline-block px-4 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-sky-200 dark:border-sky-800 text-sm font-mono font-bold text-sky-700 dark:text-sky-300 select-all">
                    {settings.bankAccount || '-'}
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer Tombol Konfirmasi */}
        <div className="p-4 border-t border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900">
          <button
            type="button"
            disabled={!canConfirm}
            onClick={onConfirmPay}
            className={`w-full py-3.5 px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:bg-slate-300 dark:disabled:bg-zinc-800 disabled:text-slate-500 dark:disabled:text-zinc-600 text-white text-sm font-extrabold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed tabular-nums ${
              isLega ? 'min-h-[52px]' : 'min-h-[46px]'
            }`}
          >
            <CreditCard size={17} />
            <span>
              {submittingOrder
                ? 'Menyimpan Transaksi...'
                : isPreOrderMode && preOrderPaymentOption === 'Belum Bayar'
                ? 'Simpan Pesanan (Bayar Nanti)'
                : isPreOrderMode && preOrderPaymentOption === 'DP'
                ? `Konfirmasi DP ${formatIDR(amountDueNow)}`
                : `Konfirmasi Bayar ${formatIDR(totalTagihan)}`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* 2. MODAL STRUK GABUNGAN (STRUK KASIR | STRUK DAPUR) */
function ReceiptLogo({ src, alt }) {
  const [failed, setFailed] = useState(false);
  if (!src || !isImageSource(src) || failed) return null;
  return (
    <div className="flex justify-center mb-2">
      <img
        src={src}
        alt={alt || 'Logo Warung'}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-16 h-16 object-contain grayscale contrast-125 print:grayscale"
      />
    </div>
  );
}

export function UnifiedReceiptModal({
  isOpen,
  order,
  activeTab,
  setActiveTab,
  settings,
  onClose,
  onPrintCashierBT,
  onPrintKitchenBT,
}) {
  if (!isOpen || !order) return null;

  const receiptLines =
    activeTab === 'kasir' ? buildCustomerReceiptLines(order, settings) : [];
  const kitchenDetails =
    activeTab === 'dapur' ? getReceiptOrderDetails(order) : null;
  const receiptLogoSrc = settings.profilePic || settings.profile_pic || '';

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-[60] flex items-center justify-center p-3 sm:p-4 overflow-y-auto print-modal-overlay">
      <div className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl overflow-hidden border border-slate-200 dark:border-zinc-800 flex flex-col my-auto print:shadow-none print:border-none print:rounded-none">
        {/* Header Tab Switcher (No-print) */}
        <div className="bg-zinc-950 text-white px-4 py-3 flex items-center justify-between gap-2 no-print">
          <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-full border border-zinc-800">
            <button
              type="button"
              onClick={() => setActiveTab('kasir')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'kasir'
                  ? 'bg-[var(--accent)] text-white'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              Struk Kasir
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('dapur')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'dapur'
                  ? 'bg-blue-600 text-white'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              Struk Dapur
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => window.print()}
              className="p-2 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
              title="Cetak via Browser / PDF"
            >
              <Printer size={15} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full bg-zinc-800 hover:bg-red-600 text-zinc-200 hover:text-white cursor-pointer"
              title="Tutup"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Preview Konten Thermal (Tetap Kertas Putih Akurat) */}
        <div className="p-4 sm:p-6 max-h-[68vh] overflow-y-auto bg-slate-100 dark:bg-zinc-950 custom-scrollbar print:p-0 print:max-h-none print:overflow-visible print:bg-white">
          <div
            className={`bg-white text-black rounded-xl border border-slate-200 font-mono shadow-xs mx-auto print-receipt-area print:border-none print:shadow-none print:rounded-none ${
              activeTab === 'kasir'
                ? 'p-4 sm:p-5 w-fit max-w-full overflow-x-auto print:p-1 print:mx-0'
                : 'p-5 text-xs max-w-[340px]'
            }`}
          >
            {activeTab === 'kasir' ? (
              <div className="w-[32ch] mx-auto text-[11px] sm:text-xs leading-[1.4] tabular-nums select-text">
                <ReceiptLogo
                  key={receiptLogoSrc}
                  src={receiptLogoSrc}
                  alt={settings.storeName}
                />
                {receiptLines.map((line, idx) => (
                  <div
                    key={idx}
                    className={`whitespace-pre ${
                      line.align === 'center' ? 'text-center' : 'text-left'
                    } ${
                      line.large || line.total
                        ? 'font-black'
                        : line.bold
                        ? 'font-bold'
                        : 'font-normal'
                    } ${line.divider ? 'text-slate-400 my-0.5 select-none' : ''} ${
                      line.italic ? 'italic' : ''
                    } ${
                      line.danger
                        ? 'text-red-600 print:text-black'
                        : line.muted
                        ? 'text-slate-600 print:text-black'
                        : 'text-black'
                    }`}
                  >
                    {line.text}
                  </div>
                ))}
              </div>
            ) : (
              <>
                <div className="text-center border-b-2 border-dashed border-slate-400 pb-3 mb-3">
                  <h2 className="text-base font-black uppercase tracking-wider">
                    *** TIKET DAPUR / KOKI ***
                  </h2>
                  <p className="text-xs font-bold mt-1">{order.id}</p>
                  <p className="text-[11px] text-slate-600">
                    {new Date(order.date).toLocaleTimeString('id-ID', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    · {new Date(order.date).toLocaleDateString('id-ID')}
                  </p>
                </div>

                <div className="mb-3 p-2.5 rounded-lg bg-slate-100 text-xs space-y-0.5">
                  <p className="font-black uppercase">
                    PEMESAN: {order.customerName || 'Pelanggan'}
                  </p>
                  <p className="font-bold">
                    TIPE: {kitchenDetails?.typeLabel || 'Di Tempat'}
                  </p>
                  {kitchenDetails?.customerPhone && (
                    <p className="font-bold tabular-nums">
                      NO. WA: {kitchenDetails.customerPhone}
                    </p>
                  )}
                  {kitchenDetails?.cleanAddress && (
                    <p className="font-semibold break-words">
                      ALAMAT: {kitchenDetails.cleanAddress}
                    </p>
                  )}
                  {order.deadlineAt && (
                    <p
                      className={`font-black pt-0.5 ${
                        kitchenDetails?.isPickup
                          ? 'text-purple-700'
                          : 'text-red-700'
                      }`}
                    >
                      {kitchenDetails?.isPickup
                        ? `JAM AMBIL: ${formatPickupDateTimeWib(order.deadlineAt)}`
                        : `DEADLINE: ${formatDeadlineDateTime(order.deadlineAt)}`}
                    </p>
                  )}
                </div>

                <div className="space-y-2.5 border-b-2 border-dashed border-slate-400 pb-4 mb-3">
                  {(order.items || []).map((item, idx) => (
                    <div key={idx}>
                      <div className="text-sm font-black flex items-start gap-2">
                        <span className="px-1.5 py-0.5 bg-black text-white rounded text-xs">
                          {item.qty}x
                        </span>
                        <span>{item.name}</span>
                      </div>
                      {item.note && (
                        <div className="mt-1 pl-8 text-xs font-bold text-red-600 italic">
                          &gt;&gt;&gt; Catatan: {item.note}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <p className="text-center font-black uppercase text-xs">
                  HARAP SEGERA DISIAPKAN!
                </p>
              </>
            )}
          </div>
        </div>

        {/* Footer 2 Tombol Cetak Langsung (No-print) */}
        <div className="p-4 bg-white dark:bg-zinc-900 border-t border-slate-200 dark:border-zinc-800 grid grid-cols-2 gap-2.5 no-print">
          <button
            type="button"
            onClick={() => onPrintCashierBT(order)}
            className="py-3 px-3 rounded-xl bg-white dark:bg-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-700 border border-slate-300 dark:border-zinc-700 text-slate-900 dark:text-zinc-100 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Bluetooth size={14} />
            <span>Cetak Struk</span>
          </button>

          <button
            type="button"
            onClick={() => onPrintKitchenBT(order)}
            className="py-3 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <ChefHat size={14} />
            <span>Cetak Dapur</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* 3. MODAL TAMBAH / EDIT MENU */
function CategoryDropdown({ value, options, onSelect, onCreateNew }) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
          open
            ? 'border-[var(--accent)] bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 ring-2 ring-[var(--accent)]/15'
            : 'border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 hover:border-slate-300 dark:hover:border-zinc-600 text-slate-900 dark:text-zinc-100'
        }`}
      >
        <span className="truncate">{value || 'Pilih kategori'}</span>
        <ChevronDown
          size={15}
          className={`flex-shrink-0 text-slate-400 dark:text-zinc-500 transition-transform duration-200 ${
            open ? 'rotate-180 text-[var(--accent-text)]' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 mt-1.5 z-40 rounded-2xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xl overflow-hidden"
        >
          <div className="max-h-60 overflow-y-auto custom-scrollbar p-1.5 space-y-0.5">
            {options.length === 0 ? (
              <div className="px-3 py-2.5 text-[11px] font-medium text-slate-400 dark:text-zinc-500 text-center">
                Belum ada kategori
              </div>
            ) : (
              options.map((cat) => {
                const isSelected = cat === value;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onSelect(cat);
                      setOpen(false);
                    }}
                    className={`w-full px-3 py-2 rounded-xl text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] font-bold'
                        : 'text-slate-700 dark:text-zinc-200 font-semibold hover:bg-slate-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <span className="truncate">{cat}</span>
                    {isSelected && <Check size={14} className="flex-shrink-0" />}
                  </button>
                );
              })
            )}
          </div>

          <div className="border-t border-slate-100 dark:border-zinc-800 p-1.5 bg-slate-50/80 dark:bg-zinc-950/60">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onCreateNew();
              }}
              className="w-full px-3 py-2 rounded-xl text-left text-xs font-extrabold text-[var(--accent-text)] hover:bg-[var(--accent-soft)] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus size={14} />
              <span>Kategori Baru...</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function MenuFormModal({
  isOpen,
  editingMenu,
  menuForm,
  setMenuForm,
  categoriesList,
  isCustomCategoryMode,
  setIsCustomCategoryMode,
  customCategoryInput,
  setCustomCategoryInput,
  onImageUpload,
  onSave,
  onClose,
}) {
  const menuImageRef = useRef(null);
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/65 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-zinc-800 p-5 sm:p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
            <Edit3 size={18} className="text-[var(--accent-text)]" />
            <span>{editingMenu ? 'Edit Menu' : 'Tambah Menu Baru'}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mb-1">
              Nama Menu
            </label>
            <input
              type="text"
              value={menuForm.name}
              onChange={(e) => setMenuForm({ ...menuForm, name: e.target.value })}
              placeholder="Cth: Ayam Geprek Sambal Ijo"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-semibold text-slate-900 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-900 focus:border-[var(--accent)] outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                Harga (Rp)
              </label>
              <input
                type="number"
                value={menuForm.price}
                onChange={(e) => setMenuForm({ ...menuForm, price: e.target.value })}
                placeholder="15000"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-semibold text-slate-900 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-900 focus:border-[var(--accent)] outline-none tabular-nums"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                  Kategori
                </label>
                {isCustomCategoryMode && (
                  <button
                    type="button"
                    onClick={() => setIsCustomCategoryMode(false)}
                    className="text-[11px] font-bold text-[var(--accent-text)] hover:underline cursor-pointer"
                  >
                    Pilih Daftar
                  </button>
                )}
              </div>
              {isCustomCategoryMode ? (
                <input
                  type="text"
                  autoFocus
                  value={customCategoryInput}
                  onChange={(e) => setCustomCategoryInput(e.target.value)}
                  placeholder="Kategori baru..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--accent)] bg-white dark:bg-zinc-900 text-xs font-semibold text-slate-900 dark:text-zinc-100 outline-none"
                />
              ) : (
                <CategoryDropdown
                  value={menuForm.category}
                  options={categoriesList}
                  onSelect={(cat) =>
                    setMenuForm({ ...menuForm, category: cat })
                  }
                  onCreateNew={() => {
                    setCustomCategoryInput('');
                    setIsCustomCategoryMode(true);
                  }}
                />
              )}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mb-1.5">
              Gambar Menu (Upload Foto / Emoji)
            </label>
            <div className="flex items-center gap-3">
              <div
                onClick={() => menuImageRef.current?.click()}
                className="w-14 h-14 rounded-xl border-2 border-dashed border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 hover:border-[var(--accent)] flex items-center justify-center text-2xl cursor-pointer overflow-hidden flex-shrink-0"
              >
                {isImageSource(menuForm.image) ? (
                  <img
                    src={menuForm.image}
                    alt="Preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  menuForm.image || (
                    <ImageIcon size={18} className="text-slate-400 dark:text-zinc-500" />
                  )
                )}
              </div>
              <input
                type="file"
                ref={menuImageRef}
                accept="image/*"
                onChange={(e) =>
                  onImageUpload(e, (url) => setMenuForm({ ...menuForm, image: url }))
                }
                className="hidden"
              />
              <input
                type="text"
                value={typeof menuForm.image === 'string' ? menuForm.image : ''}
                onChange={(e) => setMenuForm({ ...menuForm, image: e.target.value })}
                placeholder="Ketik emoji 🍗 atau klik kotak di kiri"
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-medium text-slate-900 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-900 focus:border-[var(--accent)] outline-none"
              />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onSave}
          className="w-full mt-6 py-3 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-extrabold uppercase tracking-wider transition-colors cursor-pointer"
        >
          {editingMenu ? 'Simpan Perubahan' : 'Tambahkan Menu'}
        </button>
      </div>
    </div>
  );
}

/* 4. MODAL PENGATURAN TERSTRUKTUR (PROFIL & BAYAR | TAMPILAN & TEMA | SISTEM & DATA) */
function SettingsModalBody({
  onClose,
  settings,
  onSaveSettings,
  onToggleStoreOpen,
  onImageUpload,
  onRequestReset,
  onLogout,
  theme,
  onUpdateTheme,
  onResetTheme,
  displayPrefs,
  onUpdateDisplayPrefs,
  onResetDisplayPrefs,
  btStatus,
  onConnectBluetooth,
  userEmail,
  onShowToast,
}) {
  const [activeSection, setActiveSection] = useState('profil');
  const [draft, setDraft] = useState(() => ({
    ...settings,
    isOpen: settings.isOpen !== undefined ? Boolean(settings.isOpen) : true,
  }));
  const [saving, setSaving] = useState(false);
  const [togglingStoreOpen, setTogglingStoreOpen] = useState(false);
  const [logoErr, setLogoErr] = useState(false);
  const profilePicRef = useRef(null);
  const qrisPicRef = useRef(null);

  const isStoreOpen =
    draft.isOpen !== undefined ? Boolean(draft.isOpen) : true;
  const savedStoreOpen =
    settings.isOpen !== undefined ? Boolean(settings.isOpen) : true;

  const isDirty =
    draft.storeName !== settings.storeName ||
    draft.phone !== settings.phone ||
    draft.profilePic !== settings.profilePic ||
    draft.qrisPic !== settings.qrisPic ||
    draft.bankName !== settings.bankName ||
    draft.bankAccount !== settings.bankAccount ||
    isStoreOpen !== savedStoreOpen;

  const handleSaveProfile = async () => {
    setSaving(true);
    await onSaveSettings(draft);
    setSaving(false);
  };

  const handleToggleOpen = async () => {
    if (togglingStoreOpen) return;
    const prevValue = isStoreOpen;
    const nextValue = !prevValue;
    setDraft((prev) => ({ ...prev, isOpen: nextValue }));
    if (typeof onToggleStoreOpen !== 'function') return;
    setTogglingStoreOpen(true);
    const ok = await onToggleStoreOpen(nextValue);
    if (!ok) {
      setDraft((prev) => ({ ...prev, isOpen: prevValue }));
    }
    setTogglingStoreOpen(false);
  };

  const SECTION_TABS = [
    { id: 'profil', label: 'Profil & Bayar', icon: Store },
    { id: 'voucher', label: 'Voucher', icon: TicketPercent },
    { id: 'tema', label: 'Tema', icon: Palette },
    { id: 'kenyamanan', label: 'Kenyamanan', icon: SlidersHorizontal },
    { id: 'sistem', label: 'Sistem', icon: Database },
  ];

  return (
    <div className="fixed inset-0 bg-black/65 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div
        className={`w-full bg-white dark:bg-zinc-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-zinc-800 flex flex-col max-h-[92vh] overflow-hidden transition-[max-width] duration-200 ${
          activeSection === 'kenyamanan'
            ? 'sm:max-w-5xl'
            : activeSection === 'voucher'
            ? 'sm:max-w-3xl'
            : 'sm:max-w-2xl'
        }`}
      >
        {/* Header Modal */}
        <div className="bg-zinc-950 text-white px-5 py-3.5 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2">
            <Settings size={17} className="text-[var(--accent-text)]" />
            <h2 className="text-xs sm:text-sm font-extrabold uppercase tracking-wide">
              Pengaturan Warung &amp; Tampilan
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Sub-Tab Navigasi */}
        <div className="px-4 sm:px-5 pt-3 pb-2.5 bg-slate-50 dark:bg-zinc-950/60 border-b border-slate-200 dark:border-zinc-800 flex-shrink-0">
          <div className="flex items-center overflow-x-auto custom-scrollbar sm:grid sm:grid-cols-5 gap-1.5 bg-slate-200/70 dark:bg-zinc-800 p-1 rounded-xl">
            {SECTION_TABS.map((t) => {
              const Icon = t.icon;
              const active = activeSection === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveSection(t.id)}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-xs'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                  }`}
                >
                  <Icon
                    size={13}
                    className={active ? 'text-[var(--accent-text)]' : ''}
                  />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Konten Tab Aktif */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4 custom-scrollbar">
          {/* TAB 1: PROFIL & PEMBAYARAN */}
          {activeSection === 'profil' && (
            <div className="space-y-4">
              {/* Saklar Status Warung Online (Buka / Tutup) */}
              <div
                className={`p-4 rounded-2xl border transition-colors ${
                  isStoreOpen
                    ? 'bg-emerald-50/75 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60'
                    : 'bg-red-50/75 dark:bg-red-950/30 border-red-200 dark:border-red-900/60'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-zinc-200">
                      Status Warung Online
                    </h3>
                    <div className="flex items-center gap-2 mt-1">
                      <span
                        className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${
                          isStoreOpen ? 'bg-emerald-500' : 'bg-red-500'
                        }`}
                      />
                      <span
                        className={`text-xs sm:text-sm font-extrabold leading-snug ${
                          isStoreOpen
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-700 dark:text-red-400'
                        }`}
                      >
                        {isStoreOpen
                          ? 'Buka (Menerima Pesanan Online)'
                          : 'Tutup (Sementara Tidak Menerima Pesanan)'}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={isStoreOpen}
                    aria-label="Status Warung Online Buka atau Tutup"
                    disabled={togglingStoreOpen}
                    onClick={handleToggleOpen}
                    className={`relative inline-flex h-8 w-14 flex-shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-60 ${
                      isStoreOpen
                        ? 'bg-emerald-500 border-emerald-600'
                        : 'bg-red-500 border-red-600'
                    }`}
                  >
                    <span
                      className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                        isStoreOpen ? 'translate-x-7' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Identitas Warung */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800 space-y-4">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-zinc-300">
                  Identitas Usaha &amp; Struk
                </h3>
                <div className="flex flex-col sm:flex-row gap-4 items-center">
                  <div
                    onClick={() => profilePicRef.current?.click()}
                    className="relative w-20 h-20 rounded-2xl overflow-hidden border-2 border-[var(--accent)] cursor-pointer flex-shrink-0 bg-white dark:bg-zinc-900 flex items-center justify-center group"
                  >
                    {isImageSource(draft.profilePic) && !logoErr ? (
                      <img
                        key={draft.profilePic}
                        src={draft.profilePic}
                        alt="Logo Warung"
                        referrerPolicy="no-referrer"
                        onError={() => setLogoErr(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Flame size={28} className="text-[var(--accent-text)]" />
                    )}
                    <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-[10px] font-bold text-center px-1">
                      Ganti Logo
                    </div>
                    <input
                      type="file"
                      ref={profilePicRef}
                      accept="image/*"
                      onChange={(e) =>
                        onImageUpload(e, (url) => {
                          setLogoErr(false);
                          setDraft((prev) => ({ ...prev, profilePic: url }));
                        })
                      }
                      className="hidden"
                    />
                  </div>

                  <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 dark:text-zinc-400 block mb-1">
                        Nama Usaha / Warung
                      </label>
                      <input
                        type="text"
                        value={draft.storeName}
                        onChange={(e) =>
                          setDraft({ ...draft, storeName: e.target.value })
                        }
                        placeholder="Warung Cobek Geprek"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm font-bold text-slate-900 dark:text-zinc-100 focus:border-[var(--accent)] outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 dark:text-zinc-400 block mb-1">
                        No. Telepon / WA (Tampil di Struk)
                      </label>
                      <input
                        type="text"
                        value={draft.phone || ''}
                        onChange={(e) =>
                          setDraft({ ...draft, phone: e.target.value })
                        }
                        placeholder="0812-3456-7890"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm font-semibold text-slate-900 dark:text-zinc-100 focus:border-[var(--accent)] outline-none tabular-nums"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Info Pembayaran QRIS & Bank */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800 space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-zinc-300">
                  Info Pembayaran (QRIS &amp; Transfer Bank)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 dark:text-zinc-400 block mb-1.5">
                      Gambar QRIS Warung
                    </label>
                    <div
                      onClick={() => qrisPicRef.current?.click()}
                      className="h-36 rounded-xl border-2 border-dashed border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-[var(--accent)] flex flex-col items-center justify-center p-3 cursor-pointer"
                    >
                      {draft.qrisPic ? (
                        <img
                          src={draft.qrisPic}
                          alt="QRIS"
                          referrerPolicy="no-referrer"
                          className="max-h-20 object-contain mb-2"
                        />
                      ) : (
                        <span className="text-xs text-slate-400 dark:text-zinc-500 mb-2">
                          Belum ada foto QRIS
                        </span>
                      )}
                      <span className="px-3 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)] text-[10px] font-bold">
                        Klik Upload QRIS
                      </span>
                      <input
                        type="file"
                        ref={qrisPicRef}
                        accept="image/*"
                        onChange={(e) =>
                          onImageUpload(e, (url) =>
                            setDraft((prev) => ({ ...prev, qrisPic: url }))
                          )
                        }
                        className="hidden"
                      />
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 dark:text-zinc-400 block mb-1">
                        Nama Bank
                      </label>
                      <input
                        type="text"
                        value={draft.bankName}
                        onChange={(e) =>
                          setDraft({ ...draft, bankName: e.target.value })
                        }
                        placeholder="BCA / BRI / Mandiri"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-slate-900 dark:text-zinc-100 focus:border-[var(--accent)] outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 dark:text-zinc-400 block mb-1">
                        No. Rekening &amp; Atas Nama
                      </label>
                      <input
                        type="text"
                        value={draft.bankAccount}
                        onChange={(e) =>
                          setDraft({ ...draft, bankAccount: e.target.value })
                        }
                        placeholder="1234567890 a/n Warung Geprek"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-slate-900 dark:text-zinc-100 focus:border-[var(--accent)] outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: KUSTOMISASI TEMA & TAMPILAN */}
          {activeSection === 'tema' && (
            <div className="space-y-4">
              {/* Mode Permukaan: Terang / Gelap */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-extrabold text-slate-800 dark:text-zinc-100">
                      Mode Tampilan
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                      Sesuaikan kenyamanan mata kasir siang &amp; malam
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'light', label: 'Mode Terang', icon: Sun },
                    { id: 'dark', label: 'Mode Gelap', icon: Moon },
                  ].map((m) => {
                    const Icon = m.icon;
                    const active = theme.mode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onUpdateTheme({ mode: m.id })}
                        className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border-2 text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                            : 'border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-300'
                        }`}
                      >
                        <Icon size={15} />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Warna Aksen Utama */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800 space-y-2.5">
                <div>
                  <h3 className="text-xs font-extrabold text-slate-800 dark:text-zinc-100">
                    Warna Aksen Utama
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    Berlaku untuk tombol aksi, menu aktif, grafik, dan sorotan harga
                  </p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {Object.values(THEME_PRESETS).map((preset) => {
                    const active = theme.accent === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => onUpdateTheme({ accent: preset.id })}
                        className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border-2 text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? 'border-[var(--accent)] bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-xs'
                            : 'border-slate-200 dark:border-zinc-700 bg-white/70 dark:bg-zinc-900/60 text-slate-700 dark:text-zinc-300 hover:border-slate-300 dark:hover:border-zinc-600'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-4 h-4 rounded-full flex-shrink-0 border border-black/15"
                            style={{ backgroundColor: preset.swatch }}
                          />
                          <span className="truncate">{preset.label}</span>
                        </div>
                        {active && (
                          <Check
                            size={14}
                            className="text-[var(--accent-text)] flex-shrink-0"
                          />
                        )}
                      </button>
                    );
                  })}

                  {/* Kartu Pilihan Warna Custom Bebas */}
                  <label
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border-2 text-xs font-bold transition-colors cursor-pointer ${
                      theme.accent === 'custom'
                        ? 'border-[var(--accent)] bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-xs'
                        : 'border-dashed border-slate-300 dark:border-zinc-700 bg-white/70 dark:bg-zinc-900/60 text-slate-700 dark:text-zinc-300 hover:border-slate-400 dark:hover:border-zinc-600'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        type="color"
                        value={theme.customColor || '#db2777'}
                        onChange={(e) =>
                          onUpdateTheme({
                            accent: 'custom',
                            customColor: e.target.value,
                          })
                        }
                        aria-label="Pilih warna tema custom"
                        className="w-5 h-5 rounded-full border-0 p-0 bg-transparent cursor-pointer flex-shrink-0"
                      />
                      <div className="min-w-0">
                        <span className="block truncate leading-tight">
                          Custom
                        </span>
                        <span className="block text-[10px] font-mono text-slate-400 dark:text-zinc-500 uppercase leading-tight">
                          {theme.customColor || '#db2777'}
                        </span>
                      </div>
                    </div>
                    {theme.accent === 'custom' && (
                      <Check
                        size={14}
                        className="text-[var(--accent-text)] flex-shrink-0"
                      />
                    )}
                  </label>
                </div>
              </div>

              {/* Gaya Header, Radius & Kepadatan */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800 space-y-2">
                  <h3 className="text-xs font-extrabold text-slate-800 dark:text-zinc-100">
                    Gaya Header Atas
                  </h3>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'dark', label: 'Gelap' },
                      { id: 'accent', label: 'Aksen' },
                      { id: 'surface', label: 'Minimalis' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateTheme({ headerStyle: opt.id })}
                        className={`py-2 px-2 rounded-lg border text-[11px] font-bold cursor-pointer ${
                          theme.headerStyle === opt.id
                            ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                            : 'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800 space-y-2">
                  <h3 className="text-xs font-extrabold text-slate-800 dark:text-zinc-100">
                    Sudut Kartu &amp; Tombol
                  </h3>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'sharp', label: 'Tegas' },
                      { id: 'modern', label: 'Modern' },
                      { id: 'soft', label: 'Lembut' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateTheme({ radius: opt.id })}
                        className={`py-2 px-2 rounded-lg border text-[11px] font-bold cursor-pointer ${
                          theme.radius === opt.id
                            ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                            : 'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Toggle Fitur Kasir & Reset Tema */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800 space-y-3">
                <div className="space-y-2.5">
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <div>
                      <p className="text-xs font-bold text-slate-800 dark:text-zinc-100">
                        Tampilkan Foto Menu di Kasir
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                        Matikan untuk tampilan teks cepat &amp; muat lebih banyak menu
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={theme.showMenuImages !== false}
                      onChange={(e) =>
                        onUpdateTheme({ showMenuImages: e.target.checked })
                      }
                      className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <div>
                      <p className="text-xs font-bold text-slate-800 dark:text-zinc-100">
                        Tampilkan Jam WIB di Header
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                        Menampilkan penunjuk waktu real-time pada layar desktop
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={theme.showClock !== false}
                      onChange={(e) =>
                        onUpdateTheme({ showClock: e.target.checked })
                      }
                      className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
                    />
                  </label>
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-zinc-700/60 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveSection('kenyamanan')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)] text-[11px] font-bold cursor-pointer hover:opacity-90"
                  >
                    <SlidersHorizontal size={12} />
                    <span>Atur Ukuran Huruf &amp; Kenyamanan</span>
                  </button>
                  <button
                    type="button"
                    onClick={onResetTheme}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-100 dark:hover:bg-zinc-800 text-[11px] font-bold text-slate-700 dark:text-zinc-300 cursor-pointer"
                  >
                    <RotateCcw size={12} />
                    <span>Reset Tema Default</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: VOUCHER PROMO */}
          {activeSection === 'voucher' && (
            <VoucherPanel
              displayPrefs={displayPrefs}
              onShowToast={onShowToast}
            />
          )}

          {/* TAB 3: KUSTOMISASI TAMPILAN & KENYAMANAN (RAMAH ORANG TUA) */}
          {activeSection === 'kenyamanan' && (
            <DisplayComfortPanel
              displayPrefs={displayPrefs}
              onUpdateDisplayPrefs={onUpdateDisplayPrefs}
              onResetDisplayPrefs={onResetDisplayPrefs}
            />
          )}

          {/* TAB 3: SISTEM, PRINTER, AKUN & RESET */}
          {activeSection === 'sistem' && (
            <div className="space-y-4">
              {/* Printer & Akun */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800 flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-zinc-300">
                      Printer Thermal Bluetooth
                    </h3>
                    <p className="text-xs font-bold mt-1.5 text-slate-900 dark:text-zinc-100">
                      Status:{' '}
                      <span
                        className={
                          btStatus === 'Terhubung'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-zinc-400'
                        }
                      >
                        {btStatus}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onConnectBluetooth}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-900 dark:bg-zinc-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-zinc-900 text-xs font-bold cursor-pointer"
                  >
                    <Bluetooth size={14} />
                    <span>
                      {btStatus === 'Terhubung'
                        ? 'Printer Siap Digunakan'
                        : 'Hubungkan Printer BT'}
                    </span>
                  </button>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800 flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-zinc-300">
                      Sesi Akun Aktif
                    </h3>
                    <p className="text-xs font-bold text-slate-900 dark:text-zinc-100 mt-1.5 truncate">
                      {userEmail || 'Kasir Warung'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-red-600 hover:border-red-600 hover:text-white text-slate-800 dark:text-zinc-200 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <LogOut size={14} />
                    <span>Keluar Akun (Logout)</span>
                  </button>
                </div>
              </div>

              {/* Pembersihan & Reset Data */}
              <div className="p-4 rounded-2xl bg-red-50/70 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-red-700 dark:text-red-400">
                  Zona Berbahaya (Pembersihan Data)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => onRequestReset('transactions')}
                    className="p-3 rounded-xl bg-white dark:bg-zinc-900 border border-orange-300 dark:border-orange-800/70 hover:bg-orange-50 dark:hover:bg-orange-950/30 text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-orange-600 dark:text-orange-400">
                      <RefreshCw size={14} />
                      <span>Clear Riwayat Transaksi</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1">
                      Menghapus semua nota &amp; omset. Katalog menu &amp; profil aman.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => onRequestReset('factory')}
                    className="p-3 rounded-xl bg-white dark:bg-zinc-900 border border-red-300 dark:border-red-800/70 hover:bg-red-50 dark:hover:bg-red-950/30 text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-red-600 dark:text-red-400">
                      <Trash2 size={14} />
                      <span>Reset Total Aplikasi</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1">
                      Mengosongkan profil warung, katalog menu, dan seluruh omset.
                    </p>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Sticky Modal */}
        <div className="px-4 sm:px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 flex items-center justify-between gap-2.5 flex-shrink-0">
          {activeSection === 'profil' ? (
            <>
              <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                {isDirty ? 'Ada perubahan belum disimpan' : 'Data tersinkron'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-bold text-slate-700 dark:text-zinc-300 cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  disabled={!isDirty || saving}
                  onClick={handleSaveProfile}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:bg-slate-200 dark:disabled:bg-zinc-800 disabled:text-slate-400 dark:disabled:text-zinc-600 text-white text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <Save size={14} />
                  <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
                </button>
              </div>
            </>
          ) : (
            <div className="w-full flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                {activeSection === 'voucher'
                  ? 'Perubahan voucher langsung tersinkron ke Supabase'
                  : activeSection === 'tema'
                  ? 'Perubahan tema langsung diterapkan'
                  : activeSection === 'kenyamanan'
                  ? 'Tersimpan lokal di perangkat ini'
                  : 'Pengaturan perangkat & akun'}
              </span>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-zinc-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-zinc-900 text-xs font-bold cursor-pointer"
              >
                Selesai
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function SettingsModal(props) {
  if (!props.isOpen) return null;
  return <SettingsModalBody {...props} />;
}

/* 5. MODAL KONFIRMASI RESET / HAPUS / SELESAIKAN PESANAN */
export function ConfirmResetModal({ config, onCancel, onConfirm }) {
  if (!config.isOpen) return null;

  const isCompleteOrder = config.type === 'complete_order';
  const isRemoveCartItem = config.type === 'remove_cart_item';
  const isClearCart = config.type === 'clear_cart';

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-[80] flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-zinc-800 p-6 text-center">
        <div
          className={`mx-auto w-12 h-12 rounded-2xl border flex items-center justify-center mb-3 ${
            isCompleteOrder
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900/60 text-emerald-600 dark:text-emerald-400'
              : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400'
          }`}
        >
          {isCompleteOrder ? (
            <Check size={24} />
          ) : config.type === 'factory' ? (
            <ShieldAlert size={24} />
          ) : (
            <AlertTriangle size={24} />
          )}
        </div>

        <h3 className="text-base font-extrabold text-slate-900 dark:text-zinc-100 mb-1.5">
          {config.type === 'factory'
            ? 'Konfirmasi Reset Total'
            : config.type === 'transactions'
            ? 'Clear Semua Transaksi?'
            : isCompleteOrder
            ? `Tandai Pesanan ${config.payload?.id} Selesai?`
            : isRemoveCartItem
            ? `Hapus ${config.payload?.name || 'Item'}?`
            : isClearCart
            ? 'Kosongkan Keranjang?'
            : `Hapus Order ${config.payload?.id}?`}
        </h3>

        <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed mb-5">
          {config.type === 'factory'
            ? 'Tindakan ini akan MENGHAPUS SEMUA DATA: Profil Warung, Katalog Menu, dan Omset dikosongkan total.'
            : config.type === 'transactions'
            ? 'Semua riwayat pesanan & laporan keuangan akan dihapus. Katalog Menu tetap aman.'
            : isCompleteOrder
            ? `Pesanan atas nama "${config.payload?.customerName}" (${formatIDR(config.payload?.total || 0)}) akan ditandai selesai dan dipindahkan dari antrean aktif.${
                config.payload?.paymentStatus !== 'Lunas'
                  ? ' Catatan: status pembayaran pesanan ini masih belum lunas.'
                  : ''
              }`
            : isRemoveCartItem
            ? `Pengaman salah pencet aktif. Item "${config.payload?.name || 'Menu'}" (${config.payload?.qty || 1}x) akan dihapus dari keranjang.`
            : isClearCart
            ? 'Pengaman salah pencet aktif. Semua item di keranjang saat ini akan dihapus.'
            : `Nota pesanan ${config.payload?.id} atas nama "${config.payload?.customerName}" (${formatIDR(config.payload?.total || 0)}) akan dihapus permanen.`}
        </p>

        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-700 text-xs font-bold text-slate-700 dark:text-zinc-200 cursor-pointer min-h-[44px]"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer min-h-[44px] ${
              isCompleteOrder
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-red-600 hover:bg-red-700'
            }`}
          >
            {isCompleteOrder
              ? 'Ya, Selesai'
              : isClearCart
              ? 'Ya, Kosongkan'
              : 'Ya, Hapus'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* 5B. MODAL PELUNASAN PESANAN (PRE-ORDER) */
function SettlementModalBody({
  order,
  settings,
  submitting,
  onClose,
  onConfirmSettlement,
  displayPrefs,
}) {
  const isLega = displayPrefs?.density === 'lega';
  const boldPrices = Boolean(displayPrefs?.boldPrices);
  const remaining = Math.max(
    0,
    Number(order.remainingAmount ?? order.total) || 0
  );
  const initialMethod = ['Tunai', 'QRIS', 'Transfer'].includes(order.paymentMethod)
    ? order.paymentMethod
    : 'Tunai';
  const [method, setMethod] = useState(initialMethod);
  const [cashGiven, setCashGiven] = useState(remaining);

  const isCashSufficient = method !== 'Tunai' || cashGiven >= remaining;
  const kembalian = cashGiven - remaining;

  const quickNominals = [
    { label: 'Uang Pas', value: remaining },
    { label: 'Rp 20.000', value: 20000 },
    { label: 'Rp 50.000', value: 50000 },
    { label: 'Rp 100.000', value: 100000 },
  ];

  const methods = [
    {
      id: 'Tunai',
      title: 'Tunai',
      desc: 'Uang & kembalian',
      icon: Banknote,
    },
    {
      id: 'QRIS',
      title: 'QRIS',
      desc: 'Scan QR toko',
      icon: QrCode,
    },
    {
      id: 'Transfer',
      title: 'Transfer',
      desc: 'Mutasi rekening',
      icon: Landmark,
    },
  ];

  return (
    <div className="fixed inset-0 bg-black/65 backdrop-blur-xs z-[65] flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-lg bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] border border-slate-200 dark:border-zinc-800">
        {/* Banner Gelap Atas */}
        <div className="bg-zinc-950 text-white px-5 sm:px-6 py-4 sm:py-5 relative">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3.5 right-3.5 p-1.5 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
          >
            <X size={16} />
          </button>
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 text-center px-8 truncate">
            Pelunasan · {order.id} · {order.customerName}
          </p>
          <h3
            className={`text-center text-white mt-1 tabular-nums ${
              boldPrices
                ? 'text-3xl sm:text-4xl font-black'
                : 'text-2xl sm:text-3xl font-extrabold'
            }`}
          >
            {formatIDR(remaining)}
          </h3>
          <div className="mt-1.5 flex items-center justify-center flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-zinc-300 tabular-nums">
            <span>Total: {formatIDR(order.total)}</span>
            {order.dpAmount > 0 && (
              <span className="text-emerald-400 font-semibold">
                Sudah DP: {formatIDR(order.dpAmount)}
              </span>
            )}
          </div>
          {order.deadlineAt && (
            <p className="text-center text-[11px] font-semibold text-amber-300 mt-1 flex items-center justify-center gap-1">
              <CalendarClock size={12} />
              <span>
                {isPickupOrder(order)
                  ? `Jam Ambil: ${formatPickupDateTimeWib(order.deadlineAt)}`
                  : `Deadline: ${formatDeadlineDateTime(order.deadlineAt)}`}
              </span>
            </p>
          )}
        </div>

        {/* Konten Pelunasan */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4 sm:space-y-5 custom-scrollbar">
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mb-2">
              Pilih Metode Pelunasan
            </label>
            <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
              {methods.map((m) => {
                const Icon = m.icon;
                const active = method === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setMethod(m.id);
                      setCashGiven(remaining);
                    }}
                    className={`p-2.5 sm:p-3 rounded-2xl border-2 text-left transition-colors cursor-pointer ${
                      isLega ? 'min-h-[54px]' : ''
                    } ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-slate-900 dark:text-zinc-100'
                        : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-slate-300 dark:hover:border-zinc-700 text-slate-700 dark:text-zinc-300'
                    }`}
                  >
                    <Icon
                      size={18}
                      className={
                        active
                          ? 'text-[var(--accent-text)] mb-1.5'
                          : 'text-slate-500 dark:text-zinc-400 mb-1.5'
                      }
                    />
                    <div className="text-xs font-extrabold">{m.title}</div>
                    <div className="text-[10px] text-slate-500 dark:text-zinc-400 leading-tight mt-0.5">
                      {m.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {method === 'Tunai' && (
            <div className="space-y-3.5">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mb-1.5">
                  Nominal Cepat
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {quickNominals.map((nom) => (
                    <button
                      key={nom.label}
                      type="button"
                      onClick={() => setCashGiven(nom.value)}
                      className={`py-2 px-2.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer tabular-nums ${
                        isLega ? 'min-h-[48px]' : ''
                      } ${
                        cashGiven === nom.value
                          ? 'bg-slate-900 dark:bg-zinc-100 border-slate-900 dark:border-zinc-100 text-white dark:text-zinc-900'
                          : 'bg-slate-50 dark:bg-zinc-800 border-slate-200 dark:border-zinc-700 text-slate-800 dark:text-zinc-200 hover:border-slate-300 dark:hover:border-zinc-600'
                      }`}
                    >
                      {nom.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mb-1.5">
                  Uang Diterima (Rp)
                </label>
                <input
                  type="number"
                  min="0"
                  value={cashGiven || ''}
                  onChange={(e) =>
                    setCashGiven(Math.max(0, Number(e.target.value)))
                  }
                  placeholder="Masukkan nominal uang pelunasan"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-lg font-extrabold text-slate-900 dark:text-zinc-100 focus:border-[var(--accent)] outline-none tabular-nums"
                />
              </div>

              {!isCashSufficient && cashGiven > 0 && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 text-xs font-bold text-red-700 dark:text-red-300 text-center tabular-nums">
                  Uang tunai kurang {formatIDR(remaining - cashGiven)}
                </div>
              )}

              {isCashSufficient && (
                <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 flex items-center justify-between tabular-nums">
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
                    Kembalian
                  </span>
                  <span
                    className={`text-emerald-600 dark:text-emerald-400 ${
                      boldPrices ? 'text-2xl font-black' : 'text-xl font-extrabold'
                    }`}
                  >
                    {formatIDR(Math.max(0, kembalian))}
                  </span>
                </div>
              )}
            </div>
          )}

          {method === 'QRIS' && (
            <div className="flex flex-col items-center justify-center p-4 bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-800 rounded-2xl">
              <div className="bg-white p-3 rounded-2xl border-2 border-[var(--accent)] shadow-sm mb-2.5">
                {settings.qrisPic ? (
                  <img
                    src={settings.qrisPic}
                    alt="QRIS Warung"
                    referrerPolicy="no-referrer"
                    className="w-44 h-44 object-contain rounded-lg"
                  />
                ) : (
                  <div className="w-44 h-44 flex items-center justify-center text-xs font-semibold text-slate-400 text-center px-4">
                    Belum ada gambar QRIS. Atur di menu Pengaturan.
                  </div>
                )}
              </div>
              <p className="text-xs font-bold text-slate-600 dark:text-zinc-300">
                Minta pelanggan memindai QRIS untuk pelunasan
              </p>
            </div>
          )}

          {method === 'Transfer' && (
            <div className="p-5 rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900/60 text-center space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                Transfer ke Rekening
              </p>
              <p className="text-xl font-extrabold text-slate-900 dark:text-zinc-100">
                {settings.bankName || 'BCA'}
              </p>
              <p className="inline-block px-4 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-sky-200 dark:border-sky-800 text-sm font-mono font-bold text-sky-700 dark:text-sky-300 select-all">
                {settings.bankAccount || '-'}
              </p>
            </div>
          )}
        </div>

        {/* Footer Tombol Konfirmasi Pelunasan */}
        <div className="p-4 border-t border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900">
          <button
            type="button"
            disabled={!isCashSufficient || submitting}
            onClick={() =>
              onConfirmSettlement(order, {
                method,
                cashGiven: method === 'Tunai' ? cashGiven : remaining,
              })
            }
            className={`w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 dark:disabled:bg-zinc-800 disabled:text-slate-500 dark:disabled:text-zinc-600 text-white text-sm font-extrabold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed tabular-nums ${
              isLega ? 'min-h-[52px]' : 'min-h-[46px]'
            }`}
          >
            <CreditCard size={17} />
            <span>
              {submitting
                ? 'Memproses Pelunasan...'
                : `Konfirmasi Pelunasan ${formatIDR(remaining)}`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function SettlementModal(props) {
  if (!props.isOpen || !props.order) return null;
  return <SettlementModalBody key={props.order.id} {...props} />;
}

/* 6. MODAL PREVIEW & CETAK PDF LAPORAN A4 MULTI-HALAMAN (EKSEKUTIF + REKAP BAYAR + TABEL PADAT) */
export function PdfReportModal({
  isOpen,
  onClose,
  orders,
  periodLabel,
  paymentFilter,
  setPaymentFilter,
  settings,
  printedAtLabel,
}) {
  if (!isOpen) return null;

  const filteredOrders = orders.filter(
    (o) => paymentFilter === 'ALL' || o.method === paymentFilter
  );
  const totalOmset = filteredOrders.reduce(
    (s, o) => s + getOrderPaidAmount(o),
    0
  );
  const totalDiskon = filteredOrders.reduce(
    (s, o) => s + (Number(o.discountAmount) || 0),
    0
  );
  const totalKomisiOjol = filteredOrders.reduce(
    (s, o) => s + (Number(o.platformFee) || 0),
    0
  );
  const totalItemsSold = filteredOrders.reduce(
    (s, o) =>
      s +
      (o.items || []).reduce((itemSum, i) => itemSum + (Number(i.qty) || 0), 0),
    0
  );
  const avgNota =
    filteredOrders.length > 0 ? totalOmset / filteredOrders.length : 0;

  const topStats = {};
  filteredOrders.forEach((o) => {
    (o.items || []).forEach((item) => {
      if (!topStats[item.name]) topStats[item.name] = { qty: 0, omset: 0 };
      const q = Number(item.qty) || 0;
      topStats[item.name].qty += q;
      topStats[item.name].omset += (Number(item.price) || 0) * q;
    });
  });
  const topMenus = Object.entries(topStats)
    .map(([name, d]) => ({ name, qty: d.qty, omset: d.omset }))
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);

  const summaryMethods = ['Tunai', 'QRIS', 'Transfer'];
  ['ShopeeFood', 'GrabFood', 'GoFood', 'Bayar Nanti'].forEach((m) => {
    if (filteredOrders.some((o) => o.method === m) || paymentFilter === m) {
      summaryMethods.push(m);
    }
  });

  const paymentSummary = summaryMethods.map((method) => {
    const mOrders = filteredOrders.filter((o) => o.method === method);
    const mTotal = mOrders.reduce((s, o) => s + getOrderPaidAmount(o), 0);
    const pct = totalOmset > 0 ? ((mTotal / totalOmset) * 100).toFixed(1) : '0.0';
    return {
      method,
      count: mOrders.length,
      pct,
      total: mTotal,
    };
  });

  return (
    <div className="fixed inset-0 bg-black/90 z-[70] flex flex-col backdrop-blur-md overflow-hidden print-modal-overlay">
      {/* Top Toolbar Preview (No-print) */}
      <div className="sticky top-0 z-50 bg-zinc-950 border-b border-zinc-800 px-4 sm:px-5 py-3 flex flex-wrap justify-between items-center gap-2.5 text-white no-print flex-shrink-0">
        <div className="flex items-center gap-2">
          <Printer className="text-[var(--accent-text)]" size={18} />
          <span className="font-extrabold text-xs sm:text-sm uppercase tracking-wider">
            Preview PDF (A4)
          </span>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-bold text-white outline-none"
          >
            <option value="ALL">Semua Metode</option>
            <option value="Tunai">Tunai</option>
            <option value="QRIS">QRIS</option>
            <option value="Transfer">Transfer</option>
            <option value="ShopeeFood">ShopeeFood</option>
            <option value="GrabFood">GrabFood</option>
            <option value="GoFood">GoFood</option>
            <option value="Bayar Nanti">Bayar Nanti</option>
          </select>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 sm:px-4 py-2 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-bold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Printer size={15} />
            <span>Cetak / Simpan PDF</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-2 bg-zinc-800 hover:bg-zinc-700 rounded-full text-zinc-300 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Konten Kertas A4 (Tetap Putih Cetak Resmi) */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-6 md:p-8 custom-scrollbar print:p-0 print:overflow-visible">
        <div className="w-full max-w-[210mm] bg-white text-slate-900 p-5 sm:p-6 md:p-8 relative font-sans shadow-2xl print:shadow-none mx-auto rounded-xl print:rounded-none print:w-full print-area min-h-[297mm]">
          {/* 1. KOP LAPORAN RESMI */}
          <div className="flex flex-col sm:flex-row justify-between items-start gap-3 border-b-2 border-slate-900 pb-3.5 mb-4">
            <div className="flex items-center gap-3.5">
              {isImageSource(settings.profilePic) && (
                <img
                  src={settings.profilePic}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 aspect-square max-w-[44px] max-h-[44px] rounded-xl object-cover border border-slate-300 flex-shrink-0"
                  alt="Logo"
                />
              )}
              <div>
                <h1 className="text-lg font-black text-slate-900 uppercase tracking-wide leading-tight">
                  {settings.storeName || 'Warung Cobek Geprek'}
                </h1>
                <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  Laporan Penjualan Resmi
                </p>
                {settings.phone && (
                  <p className="text-[10px] text-slate-500">
                    Telp / WA: {settings.phone}
                  </p>
                )}
              </div>
            </div>
            <div className="sm:text-right text-[11px] tabular-nums space-y-0.5">
              <p className="font-bold text-slate-800">Periode: {periodLabel}</p>
              <p className="text-slate-600">
                Metode Bayar: <span className="font-semibold">{paymentFilter}</span>
              </p>
              <p className="text-[10px] text-slate-400">Dicetak: {printedAtLabel}</p>
            </div>
          </div>

          {/* 2. RINGKASAN EKSEKUTIF (4 KPI) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4 print-page-break">
            <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50">
              <p className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">
                Total Omset Bersih
              </p>
              <p className="text-sm font-black text-emerald-700 mt-0.5 tabular-nums">
                {formatIDR(totalOmset)}
              </p>
            </div>
            <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50">
              <p className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">
                Transaksi / Porsi
              </p>
              <p className="text-sm font-black text-slate-900 mt-0.5 tabular-nums">
                {filteredOrders.length} Nota · {totalItemsSold} Item
              </p>
            </div>
            <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50">
              <p className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">
                {totalKomisiOjol > 0 ? 'Diskon / Komisi Ojol' : 'Total Diskon'}
              </p>
              <p className="text-sm font-black text-red-600 mt-0.5 tabular-nums">
                {formatIDR(totalDiskon)}
                {totalKomisiOjol > 0 && (
                  <span className="block text-[9px] font-bold text-orange-600">
                    Komisi Ojol: {formatIDR(totalKomisiOjol)}
                  </span>
                )}
              </p>
            </div>
            <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50">
              <p className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">
                Rata-rata / Nota
              </p>
              <p className="text-sm font-black text-slate-900 mt-0.5 tabular-nums">
                {formatIDR(avgNota)}
              </p>
            </div>
          </div>

          {/* 3. REKAP METODE PEMBAYARAN & TOP 5 MENU TERLARIS (2 KOLOM SEJAJAR) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4 print-page-break">
            {/* Rekap Metode Bayar */}
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <div className="bg-slate-900 text-white px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider">
                Rekap Metode Pembayaran
              </div>
              <table className="w-full text-left text-[10px] border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-600 font-bold border-b border-slate-200">
                    <th className="py-1.5 px-2.5">Metode</th>
                    <th className="py-1.5 px-2 text-right">Nota</th>
                    <th className="py-1.5 px-2 text-right">Porsi</th>
                    <th className="py-1.5 px-2.5 text-right">Nominal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {paymentSummary.map((row) => (
                    <tr key={row.method}>
                      <td className="py-1.5 px-2.5 font-bold text-slate-800">
                        {row.method}
                      </td>
                      <td className="py-1.5 px-2 text-right text-slate-600">
                        {row.count}x
                      </td>
                      <td className="py-1.5 px-2 text-right text-slate-500">
                        {row.pct}%
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-bold text-slate-900">
                        {formatIDR(row.total)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50 font-black border-t border-slate-300">
                    <td className="py-1.5 px-2.5">TOTAL</td>
                    <td className="py-1.5 px-2 text-right">
                      {filteredOrders.length}x
                    </td>
                    <td className="py-1.5 px-2 text-right">100%</td>
                    <td className="py-1.5 px-2.5 text-right text-emerald-700">
                      {formatIDR(totalOmset)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Top 5 Menu Terlaris */}
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <div className="bg-slate-900 text-white px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider">
                Top 5 Menu Terlaris
              </div>
              <table className="w-full text-left text-[10px] border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-600 font-bold border-b border-slate-200">
                    <th className="py-1.5 px-2 w-6">#</th>
                    <th className="py-1.5 px-2">Nama Menu</th>
                    <th className="py-1.5 px-2 text-right">Qty</th>
                    <th className="py-1.5 px-2.5 text-right">Omset</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {topMenus.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="py-4 text-center text-slate-400">
                        Belum ada data menu terjual
                      </td>
                    </tr>
                  ) : (
                    topMenus.map((item, idx) => (
                      <tr key={item.name}>
                        <td className="py-1.5 px-2 font-bold text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-1.5 px-2 font-bold text-slate-800 truncate max-w-[130px]">
                          {item.name}
                        </td>
                        <td className="py-1.5 px-2 text-right font-semibold text-red-600">
                          {item.qty}
                        </td>
                        <td className="py-1.5 px-2.5 text-right font-bold text-slate-900">
                          {formatIDR(item.omset)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* 4. TABEL RINCIAN TRANSAKSI PADAT MULTI-HALAMAN */}
          <div className="mb-4 overflow-x-auto">
            <div className="bg-slate-900 text-white px-3 py-1.5 rounded-t-lg text-[10px] font-bold uppercase tracking-wider flex justify-between items-center print-keep-with-next min-w-[600px]">
              <span>Rincian Transaksi ({filteredOrders.length} Nota)</span>
              <span className="text-emerald-400 tabular-nums">
                Total: {formatIDR(totalOmset)}
              </span>
            </div>

            <table className="w-full min-w-[600px] text-left text-[10px] border-collapse border border-slate-200">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-bold uppercase text-[9px] border-b border-slate-300">
                  <th className="py-1.5 px-2 w-[74px]">No. Struk</th>
                  <th className="py-1.5 px-2 w-[82px]">Waktu</th>
                  <th className="py-1.5 px-2 w-[135px]">Pelanggan &amp; Tipe</th>
                  <th className="py-1.5 px-2">Rincian Item</th>
                  <th className="py-1.5 px-2 w-[58px]">Metode</th>
                  <th className="py-1.5 px-2 text-right w-[62px]">Diskon</th>
                  <th className="py-1.5 px-2 text-right w-[78px]">Total Net</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td
                      colSpan="7"
                      className="py-8 text-center text-xs text-slate-400"
                    >
                      Tidak ada transaksi untuk periode dan filter yang dipilih.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((o) => (
                    <tr key={o.id} className="print-page-break align-top">
                      <td className="py-1.5 px-2 font-mono font-bold text-red-600 whitespace-nowrap tabular-nums">
                        {o.id}
                      </td>
                      <td className="py-1.5 px-2 text-slate-600 whitespace-nowrap tabular-nums">
                        <div>
                          {new Date(o.date).toLocaleDateString('id-ID', {
                            day: '2-digit',
                            month: '2-digit',
                            year: '2-digit',
                          })}
                        </div>
                        <div className="text-[9px] text-slate-400">
                          {new Date(o.date).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </td>
                      <td className="py-1.5 px-2">
                        <div className="font-bold text-slate-900 leading-tight">
                          {o.customerName || 'Pelanggan'}
                        </div>
                        <div className="text-[9px] text-slate-500 leading-tight mt-0.5">
                          {o.address || 'Di Tempat'}
                        </div>
                      </td>
                      <td className="py-1.5 px-2 text-slate-700 leading-snug">
                        {(o.items || [])
                          .map(
                            (i) =>
                              `${i.qty}x ${i.name}${i.note ? ` [${i.note}]` : ''}`
                          )
                          .join(', ')}
                      </td>
                      <td className="py-1.5 px-2 font-semibold text-slate-700 whitespace-nowrap">
                        <div>{o.method}</div>
                        {o.paymentStatus && o.paymentStatus !== 'Lunas' && (
                          <div className="text-[9px] font-bold text-amber-600">
                            {o.paymentStatus}
                          </div>
                        )}
                      </td>
                      <td className="py-1.5 px-2 text-right text-red-600 whitespace-nowrap tabular-nums">
                        {o.discountAmount
                          ? `-${formatIDR(o.discountAmount)}`
                          : '-'}
                      </td>
                      <td className="py-1.5 px-2 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums">
                        <div>{formatIDR(getOrderPaidAmount(o))}</div>
                        {getOrderPaidAmount(o) !== o.total && (
                          <div className="text-[9px] font-normal text-slate-500">
                            Tagihan {formatIDR(o.total)}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {filteredOrders.length > 0 && (
                <tfoot>
                  <tr className="bg-slate-100 border-t-2 border-slate-300 font-black text-[10px] tabular-nums">
                    <td colSpan="5" className="py-2 px-2 text-right uppercase">
                      Grand Total ({filteredOrders.length} Transaksi)
                    </td>
                    <td className="py-2 px-2 text-right text-red-600">
                      {totalDiskon > 0 ? `-${formatIDR(totalDiskon)}` : '-'}
                    </td>
                    <td className="py-2 px-2 text-right text-emerald-700">
                      {formatIDR(totalOmset)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {/* 5. TANDA TANGAN */}
          <div className="mt-6 pt-3 border-t border-slate-200 flex justify-between items-end text-[11px] print-page-break">
            <div className="text-slate-400 text-[10px]">
              Dokumen ini dihasilkan otomatis oleh Sistem POS{' '}
              {settings.storeName || 'Warung Cobek Geprek'}.
            </div>
            <div className="text-center w-48">
              <p className="text-slate-500 mb-9">Penanggung Jawab,</p>
              <p className="font-bold text-slate-900 underline uppercase">
                {settings.storeName || 'Warung Cobek Geprek'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
