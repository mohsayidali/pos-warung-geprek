import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ChefHat,
  CreditCard,
  MapPin,
  Printer,
  Search,
  User,
  X,
  AlertTriangle,
  Clock,
  Phone,
  MessageCircle,
  Truck,
  ExternalLink,
  ShoppingBag,
} from 'lucide-react';
import {
  buildWhatsAppUrl,
  formatClockHHMM,
  formatDeadlineDateTime,
  formatIDR,
  formatPickupDateTimeWib,
  isMarketplaceOrder,
  isPickupOrder,
  normalizeWhatsAppNumber,
  parseAddressWithMapUrl,
  stripOrderAddressPrefix,
} from '../utils/formatters';

export default function PesananTab({
  orders,
  onOpenSettlement,
  onOpenReceiptModal,
  onRequestCompleteOrder,
  displayPrefs,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const isLega = displayPrefs?.density === 'lega';
  const boldPrices = Boolean(displayPrefs?.boldPrices);

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  const activePreOrders = useMemo(() => {
    return orders
      .filter((o) => o.orderStatus === 'active')
      .slice()
      .sort((a, b) => {
        const ta = a.deadlineAt
          ? new Date(a.deadlineAt).getTime()
          : Number.MAX_SAFE_INTEGER;
        const tb = b.deadlineAt
          ? new Date(b.deadlineAt).getTime()
          : Number.MAX_SAFE_INTEGER;
        if (ta !== tb) return ta - tb;
        return new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime();
      });
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return activePreOrders.filter((o) => {
      const matchStatus =
        statusFilter === 'ALL'
          ? true
          : statusFilter === 'ONLINE'
          ? isMarketplaceOrder(o)
          : statusFilter === 'UNSETTLED'
          ? o.paymentStatus === 'DP' || o.paymentStatus === 'Belum Bayar'
          : o.paymentStatus === 'Lunas';

      const matchQuery =
        !q ||
        o.id.toLowerCase().includes(q) ||
        (o.customerName && o.customerName.toLowerCase().includes(q)) ||
        (o.customerPhone && o.customerPhone.toLowerCase().includes(q)) ||
        (o.address && o.address.toLowerCase().includes(q)) ||
        (o.items || []).some((i) => i.name.toLowerCase().includes(q));

      return matchStatus && matchQuery;
    });
  }, [activePreOrders, searchQuery, statusFilter]);

  const totalRemainingAll = useMemo(
    () =>
      activePreOrders.reduce(
        (sum, o) => sum + (Number(o.remainingAmount) || 0),
        0
      ),
    [activePreOrders]
  );

  const getDeadlineBadge = (deadlineAt) => {
    if (!deadlineAt) {
      return {
        label: 'Tanpa Deadline',
        className:
          'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-700',
        urgent: false,
      };
    }

    const d = new Date(deadlineAt);
    const dMs = d.getTime();
    if (Number.isNaN(dMs)) {
      return {
        label: 'Jadwal Tidak Valid',
        className:
          'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-700',
        urgent: false,
      };
    }

    if (dMs < nowMs) {
      return {
        label: 'TERLEWAT',
        className:
          'bg-red-600 text-white border-red-700 shadow-xs',
        urgent: true,
      };
    }

    const nowDate = new Date(nowMs);
    const isToday =
      d.getFullYear() === nowDate.getFullYear() &&
      d.getMonth() === nowDate.getMonth() &&
      d.getDate() === nowDate.getDate();

    if (isToday) {
      return {
        label: 'HARI INI',
        className:
          'bg-amber-500 text-white border-amber-600 shadow-xs',
        urgent: true,
      };
    }

    return {
      label: 'TERJADWAL',
      className:
        'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800/60',
      urgent: false,
    };
  };

  const getPaymentBadge = (order) => {
    if (order.paymentStatus === 'Lunas') {
      return {
        text: 'LUNAS',
        className:
          'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60',
      };
    }
    if (order.paymentStatus === 'DP') {
      return {
        text: `DP ${formatIDR(order.dpAmount)} • Sisa ${formatIDR(order.remainingAmount)}`,
        className:
          'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60',
      };
    }
    return {
      text: `BELUM BAYAR • ${formatIDR(order.total)}`,
      className:
        'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800/60',
    };
  };

  return (
    <div className="h-full flex flex-col overflow-hidden pb-16 md:pb-0">
      {/* Header Antrean Pesanan Aktif */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3 flex-shrink-0">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-zinc-100">
            Antrean Pesanan (Pre-Order)
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-zinc-400">
            Diurutkan otomatis berdasarkan jadwal deadline terdekat
          </p>
        </div>

        <div className="inline-flex items-center justify-between sm:justify-start gap-2.5 px-3.5 py-2 theme-ctrl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs font-bold text-slate-700 dark:text-zinc-300 tabular-nums self-stretch sm:self-auto">
          <span>{activePreOrders.length} pesanan aktif</span>
          <span className="text-slate-300 dark:text-zinc-700" aria-hidden="true">
            •
          </span>
          <span
            className={`text-[var(--accent-text)] ${
              boldPrices ? 'text-sm font-black' : 'font-extrabold'
            }`}
          >
            Piutang: {formatIDR(totalRemainingAll)}
          </span>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 theme-card p-3 mb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 flex-shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar">
          {[
            { id: 'ALL', label: `Semua (${activePreOrders.length})` },
            {
              id: 'ONLINE',
              label: `Online (${
                activePreOrders.filter((o) => isMarketplaceOrder(o)).length
              })`,
            },
            {
              id: 'UNSETTLED',
              label: `Belum Lunas (${
                activePreOrders.filter(
                  (o) =>
                    o.paymentStatus === 'DP' ||
                    o.paymentStatus === 'Belum Bayar'
                ).length
              })`,
            },
            {
              id: 'PAID',
              label: `Lunas (${
                activePreOrders.filter((o) => o.paymentStatus === 'Lunas').length
              })`,
            },
          ].map((f) => {
            const active = statusFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  isLega ? 'min-h-[44px]' : ''
                } ${
                  active
                    ? 'bg-[var(--accent)] text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 hover:bg-slate-200 dark:hover:bg-zinc-700'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500"
          />
          <input
            type="text"
            placeholder="Cari nama, WA, alamat, menu..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-7 py-2 sm:py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-900 focus:border-[var(--accent)] outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 cursor-pointer"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Daftar Kartu Pesanan Aktif */}
      <div className="flex-1 overflow-y-auto pr-0.5 custom-scrollbar pb-6">
        {filteredOrders.length === 0 ? (
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 theme-card py-14 px-4 text-center flex flex-col items-center justify-center text-slate-400 dark:text-zinc-500">
            <CalendarClock size={36} className="mb-2.5 opacity-50" />
            <p className="text-sm font-bold text-slate-700 dark:text-zinc-200">
              {activePreOrders.length === 0
                ? 'Belum ada pesanan aktif saat ini'
                : 'Tidak ada pesanan yang cocok'}
            </p>
            <p className="text-xs text-slate-400 dark:text-zinc-500 mt-1 max-w-sm">
              {activePreOrders.length === 0
                ? 'Pilih tipe "Pesanan" pada tab Kasir untuk mencatat pre-order beserta deadline dan status DP/Lunas.'
                : 'Ubah kata kunci pencarian atau pilih filter status pembayaran lain.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {filteredOrders.map((order) => {
              const deadlineMeta = getDeadlineBadge(order.deadlineAt);
              const payBadge = getPaymentBadge(order);
              const isOnline = isMarketplaceOrder(order);
              const isPickup = isPickupOrder(order);
              const deliveryFee = isPickup ? 0 : Number(order.deliveryFee) || 0;
              const canSettle =
                order.paymentStatus === 'DP' ||
                order.paymentStatus === 'Belum Bayar';
              const cleanAddress = stripOrderAddressPrefix(order.address);
              const parsedAddress = parseAddressWithMapUrl(order.address);
              const customerDisplayName = order.customerName || 'Pelanggan';
              const pickupTimeHHMM = formatClockHHMM(order.deadlineAt);
              const pickupDisplayTime = formatPickupDateTimeWib(
                order.deadlineAt,
                nowMs
              );
              const hasValidPhone = Boolean(
                normalizeWhatsAppNumber(order.customerPhone)
              );
              const waProcessingUrl = hasValidPhone
                ? buildWhatsAppUrl(
                    order.customerPhone,
                    isPickup
                      ? `Halo Kak ${customerDisplayName}, pesanan #${order.id} (Pickup) di Warung Cobek Geprek sudah kami terima, pembayaran terkonfirmasi, dan saat ini sedang kami proses ya.${pickupTimeHHMM ? ` Perkiraan siap diambil pukul ${pickupTimeHHMM} WIB.` : ''} Mohon ditunggu! 🙏`
                      : `Halo Kak ${customerDisplayName}, pesanan #${order.id} di Warung Cobek Geprek sudah kami terima, pembayaran terkonfirmasi, dan saat ini sedang kami proses ya. Mohon ditunggu! 🙏`
                  )
                : '';
              const waReadyUrl = hasValidPhone
                ? buildWhatsAppUrl(
                    order.customerPhone,
                    isPickup
                      ? `Halo Kak ${customerDisplayName}, pesanan #${order.id} sudah siap diambil di Warung Cobek Geprek ya! Ditunggu kedatangannya. Terima kasih sudah memesan! 🍗🔥`
                      : `Halo Kak ${customerDisplayName}, pesanan #${order.id} sudah siap dan segera diantar ke alamat: ${cleanAddress || '-'}. Mohon standby di lokasi ya. Terima kasih sudah memesan di Warung Cobek Geprek! 🍗🔥`
                  )
                : '';

              return (
                <div
                  key={order.id}
                  className={`bg-white dark:bg-zinc-900 border theme-card p-4 flex flex-col justify-between gap-3 shadow-xs ${
                    isPickup
                      ? 'border-purple-300 dark:border-purple-700/80'
                      : isOnline
                      ? 'border-indigo-300 dark:border-indigo-700/80'
                      : 'border-slate-200 dark:border-zinc-800'
                  }`}
                >
                  <div className="space-y-3">
                    {/* Baris Atas: Badge ONLINE + PICKUP/DELIVERY + Deadline/Jam Ambil + Status Bayar */}
                    <div className="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-zinc-800">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {isOnline && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold tracking-wide bg-indigo-600 text-white border border-indigo-700 shadow-xs">
                              ONLINE
                            </span>
                          )}
                          {isPickup ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold tracking-wide bg-purple-600 text-white border border-purple-700 shadow-xs">
                              <ShoppingBag size={10} />
                              <span>PICKUP</span>
                            </span>
                          ) : (
                            isOnline && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold tracking-wide bg-sky-600 text-white border border-sky-700 shadow-xs">
                                <Truck size={10} />
                                <span>DELIVERY</span>
                              </span>
                            )
                          )}
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold border tracking-wide ${deadlineMeta.className}`}
                          >
                            {deadlineMeta.urgent ? (
                              <AlertTriangle size={11} />
                            ) : (
                              <Clock size={11} />
                            )}
                            <span>{deadlineMeta.label}</span>
                          </span>
                          <span className="font-mono text-xs font-bold text-[var(--accent-text)] tabular-nums">
                            {order.id}
                          </span>
                        </div>
                        <div
                          className={`flex items-center gap-1.5 text-sm font-extrabold tabular-nums ${
                            isPickup
                              ? 'text-purple-700 dark:text-purple-300'
                              : 'text-slate-900 dark:text-zinc-100'
                          }`}
                        >
                          <CalendarClock
                            size={15}
                            className={`flex-shrink-0 ${
                              isPickup
                                ? 'text-purple-600 dark:text-purple-400'
                                : 'text-[var(--accent-text)]'
                            }`}
                          />
                          <span>
                            {isPickup
                              ? `Jam Ambil: ${pickupDisplayTime}`
                              : formatDeadlineDateTime(order.deadlineAt)}
                          </span>
                        </div>
                      </div>

                      <div className="text-right space-y-1">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-extrabold border tabular-nums ${payBadge.className}`}
                        >
                          {payBadge.text}
                        </span>
                        <p
                          className={`text-slate-900 dark:text-zinc-100 tabular-nums ${
                            boldPrices ? 'text-base font-black' : 'text-sm font-extrabold'
                          }`}
                        >
                          Total: {formatIDR(order.total)}
                        </p>
                        {order.paymentMethod && (
                          <p className="text-[10px] font-bold text-slate-500 dark:text-zinc-400">
                            Metode: {order.paymentMethod}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Info Pemesan, Alamat & Nomor WA */}
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900 dark:text-zinc-100">
                        <User
                          size={14}
                          className="text-slate-400 dark:text-zinc-500 flex-shrink-0"
                        />
                        <span>{customerDisplayName}</span>
                      </div>
                      {isPickup ? (
                        <div className="flex items-center gap-1.5 text-xs font-bold text-purple-700 dark:text-purple-300">
                          <ShoppingBag
                            size={14}
                            className="text-purple-600 dark:text-purple-400 flex-shrink-0"
                          />
                          <span>Pickup / Ambil Sendiri di Warung</span>
                        </div>
                      ) : (
                        <div className="flex items-start gap-1.5 text-xs font-medium text-slate-600 dark:text-zinc-300">
                          <MapPin
                            size={14}
                            className="text-[var(--accent-text)] flex-shrink-0 mt-0.5"
                          />
                          <div className="min-w-0 space-y-1.5">
                            <span className="block break-words">
                              {parsedAddress.text ||
                                (parsedAddress.mapUrl ? 'Lokasi tersemat di peta' : '-')}
                            </span>
                            {parsedAddress.mapUrl && (
                              <a
                                href={parsedAddress.mapUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-600 border border-blue-200 dark:border-blue-800/70 text-blue-700 dark:text-blue-300 hover:text-white text-[11px] font-bold transition-colors"
                              >
                                <MapPin size={12} className="flex-shrink-0" />
                                <span>
                                  {parsedAddress.isGoogleMaps
                                    ? 'Buka Google Maps'
                                    : 'Buka Lokasi'}
                                </span>
                                <ExternalLink size={11} className="flex-shrink-0" />
                              </a>
                            )}
                          </div>
                        </div>
                      )}
                      {order.customerPhone && (
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                          <Phone
                            size={13}
                            className="flex-shrink-0"
                          />
                          <span>{order.customerPhone}</span>
                        </div>
                      )}
                    </div>

                    {/* Daftar Item Menu + Catatan + Ongkir */}
                    <div className="rounded-xl bg-slate-50 dark:bg-zinc-800/60 hc-box border border-slate-100 dark:border-zinc-800 p-3 space-y-1.5">
                      {(order.items || []).map((item, idx) => (
                        <div key={idx} className="text-xs">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-bold text-slate-900 dark:text-zinc-100">
                              <span className="text-[var(--accent-text)] font-extrabold tabular-nums mr-1.5">
                                {item.qty}x
                              </span>
                              {item.name}
                            </span>
                            <span
                              className={`tabular-nums whitespace-nowrap ${
                                boldPrices
                                  ? 'font-black text-slate-900 dark:text-zinc-100'
                                  : 'font-semibold text-slate-600 dark:text-zinc-300'
                              }`}
                            >
                              {formatIDR(item.price * item.qty)}
                            </span>
                          </div>
                          {item.note && (
                            <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 pl-6 mt-0.5">
                              Catatan: {item.note}
                            </p>
                          )}
                        </div>
                      ))}

                      {deliveryFee > 0 && (
                        <div className="pt-2 mt-1 border-t border-slate-200 dark:border-zinc-700 flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-indigo-700 dark:text-indigo-300">
                            <Truck size={13} />
                            <span>Ongkos Kirim</span>
                          </span>
                          <span
                            className={`tabular-nums whitespace-nowrap ${
                              boldPrices
                                ? 'font-black text-indigo-800 dark:text-indigo-200'
                                : 'font-bold text-indigo-700 dark:text-indigo-300'
                            }`}
                          >
                            {formatIDR(deliveryFee)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Baris Pintas WhatsApp Admin */}
                  {hasValidPhone && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      <a
                        href={waProcessingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-600 hover:border-emerald-600 hover:text-white text-emerald-700 dark:text-emerald-300 text-xs font-bold transition-colors ${
                          isLega ? 'min-h-[48px]' : 'min-h-[40px]'
                        }`}
                      >
                        <MessageCircle size={14} className="flex-shrink-0" />
                        <span>WA: Diproses</span>
                      </a>
                      <a
                        href={waReadyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold transition-colors ${
                          isPickup
                            ? 'border border-purple-300 dark:border-purple-800 bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-600 hover:border-purple-600 hover:text-white text-purple-700 dark:text-purple-300'
                            : 'border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-600 hover:border-sky-600 hover:text-white text-sky-700 dark:text-sky-300'
                        } ${isLega ? 'min-h-[48px]' : 'min-h-[40px]'}`}
                      >
                        {isPickup ? (
                          <ShoppingBag size={14} className="flex-shrink-0" />
                        ) : (
                          <Truck size={14} className="flex-shrink-0" />
                        )}
                        <span>{isPickup ? 'WA: Siap Diambil' : 'WA: Siap Diantar'}</span>
                      </a>
                    </div>
                  )}

                  {/* Baris Tombol Aksi Kartu */}
                  <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 flex flex-wrap items-center gap-2">
                    {canSettle && (
                      <button
                        type="button"
                        onClick={() => onOpenSettlement(order)}
                        className={`flex-1 min-w-[120px] inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-extrabold transition-colors cursor-pointer ${
                          isLega ? 'min-h-[48px]' : 'min-h-[42px]'
                        }`}
                      >
                        <CreditCard size={14} />
                        <span>Pelunasan</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onOpenReceiptModal(order, 'kasir')}
                      className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-xs font-bold transition-colors cursor-pointer ${
                        isLega ? 'min-h-[48px]' : 'min-h-[42px]'
                      }`}
                    >
                      <Printer size={14} />
                      <span>Struk</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenReceiptModal(order, 'dapur')}
                      className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer ${
                        isLega ? 'min-h-[48px]' : 'min-h-[42px]'
                      }`}
                    >
                      <ChefHat size={14} />
                      <span>Dapur</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onRequestCompleteOrder(order)}
                      className={`flex-1 min-w-[125px] inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors cursor-pointer ${
                        isLega ? 'min-h-[48px]' : 'min-h-[42px]'
                      }`}
                    >
                      <CheckCircle2 size={14} />
                      <span>Tandai Selesai</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
