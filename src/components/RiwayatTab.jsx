import React, { useMemo, useState, useEffect } from 'react';
import {
  Search,
  Printer,
  ChefHat,
  Trash2,
  ReceiptText,
  X,
  CalendarClock,
  MapPin,
  ExternalLink,
} from 'lucide-react';
import {
  formatIDR,
  formatDateInput,
  formatDeadlineDateTime,
  formatPickupDateTimeWib,
  getOrderPaidAmount,
  isMarketplaceOrder,
  isPickupOrder,
  isPreOrder,
  parseAddressWithMapUrl,
} from '../utils/formatters';
import { getOjolPlatformMeta, getOrderChannelKey } from '../utils/ojol';

const SOURCE_FILTERS = [
  { id: 'all', label: 'Semua' },
  { id: 'pos', label: 'Kasir' },
  { id: 'marketplace', label: 'Online Web' },
  { id: 'shopeefood', label: 'ShopeeFood' },
  { id: 'grabfood', label: 'GrabFood' },
  { id: 'gofood', label: 'GoFood' },
];

export default function RiwayatTab({
  orders,
  historyStartDate,
  setHistoryStartDate,
  historyEndDate,
  setHistoryEndDate,
  historySearchQuery,
  setHistorySearchQuery,
  selectedPaymentFilter,
  setSelectedPaymentFilter,
  onOpenReceiptModal,
  onDeleteOrder,
  displayPrefs,
}) {
  const [todayAnchor, setTodayAnchor] = useState(() => formatDateInput(new Date()));
  const [selectedSourceFilter, setSelectedSourceFilter] = useState('all');
  const isLega = displayPrefs?.density === 'lega';
  const boldPrices = Boolean(displayPrefs?.boldPrices);
  const showButtonLabels = Boolean(displayPrefs?.showButtonLabels);

  useEffect(() => {
    const timer = setInterval(() => {
      const next = formatDateInput(new Date());
      setTodayAnchor((prev) => (prev === next ? prev : next));
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  const activePreset = useMemo(() => {
    if (!historyStartDate && !historyEndDate) return 'all';
    if (historyStartDate === todayAnchor && historyEndDate === todayAnchor) {
      return 'today';
    }
    const base = new Date(`${todayAnchor}T00:00:00`);
    const d7 = new Date(base);
    d7.setDate(d7.getDate() - 6);
    if (
      historyStartDate === formatDateInput(d7) &&
      historyEndDate === todayAnchor
    ) {
      return '7days';
    }
    const firstMonth = new Date(base.getFullYear(), base.getMonth(), 1);
    if (
      historyStartDate === formatDateInput(firstMonth) &&
      historyEndDate === todayAnchor
    ) {
      return 'month';
    }
    return 'custom';
  }, [historyStartDate, historyEndDate, todayAnchor]);

  const filteredOrders = useMemo(() => {
    const query = historySearchQuery.toLowerCase().trim();
    return orders.filter((o) => {
      const orderDateStr = formatDateInput(new Date(o.date));
      const matchStart = !historyStartDate || orderDateStr >= historyStartDate;
      const matchEnd = !historyEndDate || orderDateStr <= historyEndDate;
      const matchPayment =
        selectedPaymentFilter === 'ALL' || o.method === selectedPaymentFilter;
      const matchSource =
        selectedSourceFilter === 'all' ||
        getOrderChannelKey(o) === selectedSourceFilter;
      const matchQuery =
        !query ||
        o.id.toLowerCase().includes(query) ||
        (o.customerName && o.customerName.toLowerCase().includes(query)) ||
        (o.address && o.address.toLowerCase().includes(query));

      return matchStart && matchEnd && matchPayment && matchSource && matchQuery;
    });
  }, [
    orders,
    historyStartDate,
    historyEndDate,
    historySearchQuery,
    selectedPaymentFilter,
    selectedSourceFilter,
  ]);

  const totalRevenue = useMemo(
    () => filteredOrders.reduce((sum, o) => sum + getOrderPaidAmount(o), 0),
    [filteredOrders]
  );

  const applyPreset = (preset) => {
    const now = new Date();
    const today = formatDateInput(now);
    if (preset === 'today') {
      setHistoryStartDate(today);
      setHistoryEndDate(today);
    } else if (preset === '7days') {
      const d = new Date(now);
      d.setDate(d.getDate() - 6);
      setHistoryStartDate(formatDateInput(d));
      setHistoryEndDate(today);
    } else if (preset === 'month') {
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      setHistoryStartDate(formatDateInput(first));
      setHistoryEndDate(today);
    } else if (preset === 'all') {
      setHistoryStartDate('');
      setHistoryEndDate('');
    }
  };

  const PRESETS = [
    { id: 'today', label: 'Hari Ini' },
    { id: '7days', label: '7 Hari' },
    { id: 'month', label: 'Bulan Ini' },
    { id: 'all', label: 'Semua' },
  ];

  const getOrderMeta = (order) => {
    const addrLower = (order.address || '').toLowerCase();
    const ojolMeta = getOjolPlatformMeta(order.orderSource);
    const isOnline = isMarketplaceOrder(order);
    const isPickup = !ojolMeta && isPickupOrder(order);
    const preOrder = !ojolMeta && isPreOrder(order);
    const isDelivery =
      !ojolMeta && !isPickup && !preOrder && addrLower.startsWith('delivery');
    const isBungkus =
      !ojolMeta &&
      !isPickup &&
      !preOrder &&
      (addrLower.includes('bungkus') || addrLower.includes('takeaway'));

    const methodBadgeClass = ojolMeta
      ? ojolMeta.badgeClass
      : order.method === 'Tunai'
      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
      : order.method === 'QRIS'
      ? 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800/60'
      : order.method === 'Bayar Nanti' || order.paymentStatus === 'Belum Bayar'
      ? 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800/60'
      : 'bg-orange-50 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800/60';

    const typeBadgeClass = ojolMeta
      ? ojolMeta.badgeClass
      : isPickup
      ? 'bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800/60'
      : preOrder
      ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/60'
      : isDelivery
      ? 'bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-800/60'
      : isBungkus
      ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
      : 'bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-700';

    const paymentStatusBadge =
      order.paymentStatus === 'DP'
        ? {
            label: `DP ${formatIDR(order.dpAmount)} • Sisa ${formatIDR(order.remainingAmount)}`,
            shortLabel: `DP • Sisa ${formatIDR(order.remainingAmount)}`,
            className:
              'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60',
          }
        : order.paymentStatus === 'Belum Bayar'
        ? {
            label: 'Belum Bayar',
            shortLabel: 'Belum Bayar',
            className:
              'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800/60',
          }
        : {
            label: 'Lunas',
            shortLabel: 'Lunas',
            className:
              'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60',
          };

    return {
      ojolMeta,
      isOnline,
      isPickup,
      preOrder,
      isDelivery,
      methodBadgeClass,
      typeBadgeClass,
      paymentStatusBadge,
    };
  };

  return (
    <div className="h-full flex flex-col overflow-hidden pb-16 md:pb-0">
      {/* Header & Ringkasan */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3 flex-shrink-0">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-zinc-100">
            Riwayat Transaksi
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-zinc-400">
            Cetak ulang struk kasir atau tiket dapur kapan saja
          </p>
        </div>

        <div className="inline-flex items-center justify-between sm:justify-start gap-2 px-3.5 py-2 theme-ctrl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs font-bold text-slate-700 dark:text-zinc-300 tabular-nums self-stretch sm:self-auto">
          <span>{filteredOrders.length} transaksi</span>
          <span className="text-slate-300 dark:text-zinc-700 hidden sm:inline" aria-hidden="true">
            •
          </span>
          <span
            className={`text-[var(--accent-text)] ${
              boldPrices ? 'text-sm font-black' : 'font-extrabold'
            }`}
          >
            {formatIDR(totalRevenue)}
          </span>
        </div>
      </div>

      {/* Bar Filter Tanggal & Pencarian (Proporsional di HP & Desktop) */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 theme-card p-3 sm:p-3.5 mb-3 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 flex-shrink-0">
        <div className="flex flex-col lg:flex-row lg:items-center gap-2 w-full xl:w-auto">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 w-full lg:w-auto">
            <input
              type="date"
              value={historyStartDate}
              onChange={(e) => setHistoryStartDate(e.target.value)}
              className="w-full min-w-0 px-2.5 py-2 sm:py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-semibold text-slate-800 dark:text-zinc-100 outline-none focus:border-[var(--accent)] tabular-nums"
            />
            <span className="text-[11px] text-slate-400 dark:text-zinc-500 font-semibold px-0.5">
              s/d
            </span>
            <input
              type="date"
              value={historyEndDate}
              onChange={(e) => setHistoryEndDate(e.target.value)}
              className="w-full min-w-0 px-2.5 py-2 sm:py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-semibold text-slate-800 dark:text-zinc-100 outline-none focus:border-[var(--accent)] tabular-nums"
            />
          </div>

          <div className="grid grid-cols-4 sm:flex sm:items-center gap-1.5 w-full lg:w-auto">
            {PRESETS.map((p) => {
              const isActive = activePreset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.id)}
                  className={`px-2 sm:px-3 py-2 sm:py-1.5 rounded-lg border text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer text-center ${
                    isLega ? 'min-h-[44px]' : ''
                  } ${
                    isActive
                      ? 'bg-[var(--accent)] border-[var(--accent)] text-white shadow-xs'
                      : 'border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2 w-full xl:w-auto">
          <div className="relative w-full sm:w-56">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500"
            />
            <input
              type="text"
              placeholder="Cari no. struk / nama..."
              value={historySearchQuery}
              onChange={(e) => setHistorySearchQuery(e.target.value)}
              className="w-full pl-8 pr-7 py-2 sm:py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-900 focus:border-[var(--accent)] outline-none"
            />
            {historySearchQuery && (
              <button
                type="button"
                onClick={() => setHistorySearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <select
            value={selectedPaymentFilter}
            onChange={(e) => setSelectedPaymentFilter(e.target.value)}
            className="w-full sm:w-auto px-3 py-2 sm:py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-bold text-slate-800 dark:text-zinc-100 outline-none focus:border-[var(--accent)] cursor-pointer"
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
        </div>
      </div>

      {/* Filter Sumber Pesanan */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 mb-2.5 custom-scrollbar flex-shrink-0">
        {SOURCE_FILTERS.map((src) => {
          const active = selectedSourceFilter === src.id;
          const ojolMeta = getOjolPlatformMeta(src.id);
          return (
            <button
              key={src.id}
              type="button"
              onClick={() => setSelectedSourceFilter(src.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap flex-shrink-0 border transition-colors cursor-pointer ${
                active
                  ? ojolMeta
                    ? ojolMeta.solidBadgeClass
                    : src.id === 'marketplace'
                    ? 'bg-indigo-600 text-white border-indigo-700'
                    : 'bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-slate-900 dark:border-zinc-100'
                  : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
              }`}
            >
              {src.label}
            </button>
          );
        })}
      </div>

      {/* TAMPILAN MOBILE (< md): Kartu Transaksi Tanpa Scroll Horizontal */}
      <div className="md:hidden flex-1 overflow-y-auto space-y-2.5 pr-0.5 custom-scrollbar pb-4">
        {filteredOrders.length === 0 ? (
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 theme-card py-12 px-4 text-center flex flex-col items-center justify-center text-slate-400 dark:text-zinc-500">
            <ReceiptText size={32} className="mb-2 opacity-50" />
            <p className="text-sm font-bold text-slate-600 dark:text-zinc-300">
              Tidak ada transaksi ditemukan
            </p>
            <p className="text-xs text-slate-400 dark:text-zinc-500 mt-0.5">
              Sesuaikan rentang tanggal atau kata kunci pencarian.
            </p>
          </div>
        ) : (
          filteredOrders.map((order) => {
            const {
              ojolMeta,
              isOnline,
              isPickup,
              preOrder,
              isDelivery,
              methodBadgeClass,
              typeBadgeClass,
              paymentStatusBadge,
            } = getOrderMeta(order);
            return (
              <div
                key={order.id}
                className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 theme-card p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center flex-wrap gap-1.5">
                      <span className="font-mono text-xs font-extrabold text-[var(--accent-text)] tabular-nums">
                        {order.id}
                      </span>
                      {ojolMeta && (
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold tracking-wide border ${ojolMeta.solidBadgeClass}`}
                        >
                          {ojolMeta.badgeText}
                        </span>
                      )}
                      {isOnline && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold tracking-wide bg-indigo-600 text-white border border-indigo-700">
                          ONLINE
                        </span>
                      )}
                      {isPickup && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold tracking-wide bg-purple-600 text-white border border-purple-700">
                          PICKUP
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${methodBadgeClass}`}
                      >
                        {order.method}
                      </span>
                      {(preOrder || order.paymentStatus !== 'Lunas') && (
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border tabular-nums ${paymentStatusBadge.className}`}
                        >
                          {paymentStatusBadge.shortLabel}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                      {new Date(order.date).toLocaleDateString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}{' '}
                      ·{' '}
                      {new Date(order.date).toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>

                  <div className="text-right">
                    <p
                      className={`text-slate-900 dark:text-zinc-100 tabular-nums ${
                        boldPrices ? 'text-base font-black' : 'text-sm font-extrabold'
                      }`}
                    >
                      {formatIDR(order.total)}
                    </p>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border mt-0.5 ${typeBadgeClass}`}
                    >
                      {ojolMeta
                        ? ojolMeta.label
                        : isPickup
                        ? 'Pickup'
                        : preOrder
                        ? 'Pesanan'
                        : isDelivery || isOnline || Boolean(parseAddressWithMapUrl(order.address).mapUrl)
                        ? 'Delivery'
                        : order.address || 'Di Tempat'}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 space-y-1">
                  <p className="text-xs font-bold text-slate-900 dark:text-zinc-100">
                    {order.customerName || 'Pelanggan'}
                  </p>
                  {ojolMeta && Number(order.platformFee) > 0 && (
                    <p className="text-[11px] font-semibold text-red-600 dark:text-red-400 tabular-nums">
                      Komisi Platform: -{formatIDR(order.platformFee)} • Bersih{' '}
                      {formatIDR(Math.max(0, order.total - order.platformFee))}
                    </p>
                  )}
                  {!ojolMeta && !isPickup && (isDelivery || preOrder || isOnline || parseAddressWithMapUrl(order.address).mapUrl) && (() => {
                    const parsedAddr = parseAddressWithMapUrl(order.address);
                    return (
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-medium text-violet-700 dark:text-violet-300 break-words">
                          Alamat:{' '}
                          {parsedAddr.text ||
                            (parsedAddr.mapUrl ? 'Lokasi tersemat di peta' : '-')}
                        </p>
                        {parsedAddr.mapUrl && (
                          <a
                            href={parsedAddr.mapUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-600 border border-blue-200 dark:border-blue-800/70 text-blue-700 dark:text-blue-300 hover:text-white text-[11px] font-bold transition-colors"
                          >
                            <MapPin size={12} className="flex-shrink-0" />
                            <span>
                              {parsedAddr.isGoogleMaps
                                ? 'Buka Google Maps'
                                : 'Buka Lokasi'}
                            </span>
                            <ExternalLink size={11} className="flex-shrink-0" />
                          </a>
                        )}
                      </div>
                    );
                  })()}
                  {(preOrder || isPickup) && order.deadlineAt && (
                    <p
                      className={`text-[11px] font-bold flex items-center gap-1 tabular-nums ${
                        isPickup
                          ? 'text-purple-700 dark:text-purple-300'
                          : 'text-indigo-700 dark:text-indigo-300'
                      }`}
                    >
                      <CalendarClock size={12} />
                      <span>
                        {isPickup
                          ? `Jam Ambil: ${formatPickupDateTimeWib(order.deadlineAt)}`
                          : `Deadline: ${formatDeadlineDateTime(order.deadlineAt)}`}
                      </span>
                    </p>
                  )}
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-snug">
                    {(order.items || [])
                      .map((i) => `${i.qty}x ${i.name}`)
                      .join(', ')}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenReceiptModal(order, 'kasir')}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-xs font-bold cursor-pointer ${
                      isLega ? 'min-h-[48px]' : ''
                    }`}
                  >
                    <Printer size={13} />
                    <span>Struk</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenReceiptModal(order, 'dapur')}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer ${
                      isLega ? 'min-h-[48px]' : ''
                    }`}
                  >
                    <ChefHat size={13} />
                    <span>Dapur</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteOrder(order)}
                    className={`inline-flex items-center justify-center gap-1 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 hover:bg-red-600 text-red-600 dark:text-red-400 hover:text-white text-xs font-bold cursor-pointer ${
                      isLega ? 'min-h-[48px] px-3' : showButtonLabels ? 'py-2 px-2.5' : 'p-2'
                    }`}
                    title="Hapus Nota"
                    aria-label={`Hapus ${order.id}`}
                  >
                    <Trash2 size={15} />
                    {showButtonLabels && <span>Hapus</span>}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* TAMPILAN TABLET / DESKTOP (md+): Tabel Riwayat Transaksi */}
      <div className="hidden md:flex flex-1 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 theme-card overflow-hidden flex-col">
        <div className="flex-1 overflow-auto custom-scrollbar">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-slate-50 dark:bg-zinc-800/90 border-b border-slate-200 dark:border-zinc-800 z-10">
              <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                <th className="py-3 px-4">No. Struk</th>
                <th className="py-3 px-4">Waktu</th>
                <th className="py-3 px-4">Pelanggan &amp; Pesanan</th>
                <th className="py-3 px-4">Tipe</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4">Metode</th>
                <th className="py-3 px-4 text-center">Cetak</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-14 text-center">
                    <div className="flex flex-col items-center justify-center text-slate-400 dark:text-zinc-500">
                      <ReceiptText size={32} className="mb-2 opacity-50" />
                      <p className="text-sm font-bold text-slate-600 dark:text-zinc-300">
                        Tidak ada transaksi ditemukan
                      </p>
                      <p className="text-xs text-slate-400 dark:text-zinc-500 mt-0.5">
                        Sesuaikan rentang tanggal atau kata kunci pencarian.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => {
                  const {
                    ojolMeta,
                    isOnline,
                    isPickup,
                    preOrder,
                    isDelivery,
                    methodBadgeClass,
                    typeBadgeClass,
                    paymentStatusBadge,
                  } = getOrderMeta(order);

                  return (
                    <tr
                      key={order.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-zinc-800/50 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono font-bold text-[var(--accent-text)] whitespace-nowrap tabular-nums">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span>{order.id}</span>
                          {ojolMeta && (
                            <span
                              className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-extrabold font-sans tracking-wide border ${ojolMeta.solidBadgeClass}`}
                            >
                              {ojolMeta.badgeText}
                            </span>
                          )}
                          {isOnline && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-extrabold font-sans tracking-wide bg-indigo-600 text-white">
                              ONLINE
                            </span>
                          )}
                          {isPickup && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-extrabold font-sans tracking-wide bg-purple-600 text-white">
                              PICKUP
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-zinc-300 whitespace-nowrap tabular-nums">
                        <div>
                          {new Date(order.date).toLocaleDateString('id-ID', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                          })}
                        </div>
                        <div className="text-[11px] text-slate-400 dark:text-zinc-500">
                          {new Date(order.date).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </td>
                      <td className="py-3 px-4 max-w-[260px]">
                        <div className="font-bold text-slate-900 dark:text-zinc-100 truncate">
                          {order.customerName || 'Pelanggan'}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                          {(order.items || [])
                            .map((i) => `${i.qty}x ${i.name}`)
                            .join(', ')}
                        </div>
                        {ojolMeta && Number(order.platformFee) > 0 && (
                          <div className="text-[10px] font-semibold text-red-600 dark:text-red-400 mt-0.5 tabular-nums">
                            Komisi: -{formatIDR(order.platformFee)} · Bersih{' '}
                            {formatIDR(Math.max(0, order.total - order.platformFee))}
                          </div>
                        )}
                        {(preOrder || isPickup) && order.deadlineAt && (
                          <div
                            className={`text-[11px] font-semibold flex items-center gap-1 mt-0.5 tabular-nums ${
                              isPickup
                                ? 'text-purple-700 dark:text-purple-300'
                                : 'text-indigo-700 dark:text-indigo-300'
                            }`}
                          >
                            <CalendarClock size={11} />
                            <span>
                              {isPickup
                                ? `Jam Ambil: ${formatPickupDateTimeWib(order.deadlineAt)}`
                                : `Deadline: ${formatDeadlineDateTime(order.deadlineAt)}`}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 max-w-[210px]">
                        {(() => {
                          if (ojolMeta) {
                            return (
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border whitespace-nowrap ${typeBadgeClass}`}
                              >
                                {ojolMeta.label}
                              </span>
                            );
                          }
                          if (isPickup) {
                            return (
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border whitespace-nowrap ${typeBadgeClass}`}
                              >
                                Pickup
                              </span>
                            );
                          }
                          const parsedAddr = parseAddressWithMapUrl(order.address);
                          const showDetails =
                            isDelivery || preOrder || isOnline || Boolean(parsedAddr.mapUrl);
                          return (
                            <div className="space-y-1">
                              <span
                                title={parsedAddr.text || order.address || 'Di Tempat'}
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border whitespace-nowrap ${typeBadgeClass}`}
                              >
                                {preOrder
                                  ? 'Pesanan'
                                  : isDelivery || isOnline || Boolean(parsedAddr.mapUrl)
                                  ? 'Delivery'
                                  : parsedAddr.text || order.address || 'Di Tempat'}
                              </span>
                              {showDetails && (
                                <div className="space-y-1">
                                  {parsedAddr.text && (
                                    <div
                                      title={parsedAddr.text}
                                      className="text-[11px] text-slate-500 dark:text-zinc-400 truncate"
                                    >
                                      {parsedAddr.text}
                                    </div>
                                  )}
                                  {parsedAddr.mapUrl && (
                                    <a
                                      href={parsedAddr.mapUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={(e) => e.stopPropagation()}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-600 border border-blue-200 dark:border-blue-800/70 text-blue-700 dark:text-blue-300 hover:text-white text-[10px] font-bold transition-colors whitespace-nowrap"
                                    >
                                      <MapPin size={10} className="flex-shrink-0" />
                                      <span>
                                        {parsedAddr.isGoogleMaps
                                          ? 'Buka Google Maps'
                                          : 'Buka Lokasi'}
                                      </span>
                                      <ExternalLink size={10} className="flex-shrink-0" />
                                    </a>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                      <td
                        className={`py-3 px-4 text-right text-slate-900 dark:text-zinc-100 whitespace-nowrap tabular-nums ${
                          boldPrices ? 'text-sm font-black' : 'font-extrabold'
                        }`}
                      >
                        <div>{formatIDR(order.total)}</div>
                        {(preOrder || order.paymentStatus !== 'Lunas') && (
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border mt-1 ${paymentStatusBadge.className}`}
                          >
                            {paymentStatusBadge.shortLabel}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border ${methodBadgeClass}`}
                        >
                          {order.method}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenReceiptModal(order, 'kasir')}
                            className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-[11px] font-bold transition-colors cursor-pointer ${
                              isLega ? 'min-h-[48px] px-3' : ''
                            }`}
                            title="Cetak Ulang Struk Kasir"
                          >
                            <Printer size={12} />
                            <span>Struk</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenReceiptModal(order, 'dapur')}
                            className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold transition-colors cursor-pointer ${
                              isLega ? 'min-h-[48px] px-3' : ''
                            }`}
                            title="Cetak Ulang Tiket Dapur"
                          >
                            <ChefHat size={12} />
                            <span>Dapur</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteOrder(order)}
                            className={`inline-flex items-center justify-center gap-1 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 hover:bg-red-600 text-red-600 dark:text-red-400 hover:text-white text-[11px] font-bold transition-colors cursor-pointer ${
                              isLega ? 'min-h-[48px] px-3' : showButtonLabels ? 'px-2 py-1.5' : 'p-1.5'
                            }`}
                            title="Hapus Nota"
                          >
                            <Trash2 size={13} />
                            {showButtonLabels && <span>Hapus</span>}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
