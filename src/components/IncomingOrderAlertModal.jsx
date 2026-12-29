import React from 'react';
import {
  BellRing,
  ShoppingBag,
  Truck,
  User,
  Package,
  CalendarClock,
  ClipboardList,
  X,
  Volume2,
} from 'lucide-react';
import {
  formatIDR,
  formatPickupDateTimeWib,
  isPickupOrder,
} from '../utils/formatters';

export default function IncomingOrderAlertModal({
  queue,
  soundEnabled,
  onViewOrders,
  onDismissCurrent,
}) {
  if (!Array.isArray(queue) || queue.length === 0) return null;

  const order = queue[0];
  const remainingCount = queue.length - 1;
  const isPickup = isPickupOrder(order);
  const items = Array.isArray(order.items) ? order.items : [];
  const totalQty = items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 no-print"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="incoming-order-title"
    >
      <div
        className={`w-full max-w-md bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl overflow-hidden border-2 ${
          isPickup
            ? 'border-purple-500 dark:border-purple-500'
            : 'border-indigo-500 dark:border-indigo-500'
        }`}
      >
        {/* Banner Atas Mencolok */}
        <div
          className={`px-5 py-5 text-white relative overflow-hidden ${
            isPickup
              ? 'bg-gradient-to-r from-purple-600 via-fuchsia-600 to-purple-700'
              : 'bg-gradient-to-r from-indigo-600 via-blue-600 to-indigo-700'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center flex-shrink-0 animate-bounce shadow-md">
                <BellRing size={24} className="text-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap mb-1">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black tracking-wider uppercase bg-white text-slate-900 shadow-xs">
                    {isPickup ? <ShoppingBag size={11} /> : <Truck size={11} />}
                    <span>{isPickup ? 'PICKUP' : 'DELIVERY'}</span>
                  </span>
                  {soundEnabled && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-black/25 text-white/95">
                      <Volume2 size={10} />
                      <span>Dering Aktif</span>
                    </span>
                  )}
                </div>
                <h2
                  id="incoming-order-title"
                  className="text-lg sm:text-xl font-black leading-tight tracking-tight"
                >
                  Pesanan Online Baru Masuk!
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismissCurrent}
              aria-label="Tutup peringatan"
              className="p-1.5 rounded-full bg-white/15 hover:bg-white/30 text-white transition-colors cursor-pointer flex-shrink-0"
            >
              <X size={16} />
            </button>
          </div>

          {remainingCount > 0 && (
            <div className="mt-3 inline-flex items-center px-2.5 py-1 rounded-full bg-black/25 text-white text-[11px] font-bold">
              +{remainingCount} pesanan online lainnya menunggu di antrean
            </div>
          )}
        </div>

        {/* Detail Ringkas Pesanan */}
        <div className="p-5 space-y-4">
          <div className="rounded-2xl bg-slate-50 dark:bg-zinc-800/70 border border-slate-200 dark:border-zinc-700 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-zinc-700">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Nomor Order
              </span>
              <span className="font-mono text-sm font-black text-[var(--accent-text)] tabular-nums">
                #{order.id}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-zinc-300 font-semibold">
                <User size={14} className="text-slate-400 dark:text-zinc-500" />
                <span>Pelanggan</span>
              </span>
              <span className="font-extrabold text-slate-900 dark:text-zinc-100 text-right truncate max-w-[200px]">
                {order.customerName || 'Pelanggan'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-zinc-300 font-semibold">
                <Package size={14} className="text-slate-400 dark:text-zinc-500" />
                <span>Jumlah Item</span>
              </span>
              <span className="font-bold text-slate-900 dark:text-zinc-100 tabular-nums">
                {totalQty} item{items.length > 0 ? ` (${items.length} menu)` : ''}
              </span>
            </div>

            {isPickup && order.deadlineAt && (
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="inline-flex items-center gap-1.5 text-purple-700 dark:text-purple-300 font-semibold">
                  <CalendarClock size={14} />
                  <span>Jam Ambil</span>
                </span>
                <span className="font-extrabold text-purple-700 dark:text-purple-300 tabular-nums">
                  {formatPickupDateTimeWib(order.deadlineAt)}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-200 dark:border-zinc-700">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Total Harga
              </span>
              <span className="text-xl font-black text-slate-900 dark:text-zinc-100 tabular-nums">
                {formatIDR(order.total)}
              </span>
            </div>
          </div>

          {order.paymentMethod && (
            <p className="text-center text-xs font-bold text-slate-500 dark:text-zinc-400">
              Metode Pembayaran:{' '}
              <span className="text-slate-800 dark:text-zinc-200">
                {order.paymentMethod}
              </span>
            </p>
          )}

          {/* 2 Tombol Aksi */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={onDismissCurrent}
              className="w-full py-3 px-4 rounded-2xl border border-slate-300 dark:border-zinc-700 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-sm font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <X size={16} />
              <span>Tutup</span>
            </button>
            <button
              type="button"
              onClick={onViewOrders}
              className={`w-full py-3 px-4 rounded-2xl text-white text-sm font-black inline-flex items-center justify-center gap-1.5 shadow-lg transition-colors cursor-pointer ${
                isPickup
                  ? 'bg-purple-600 hover:bg-purple-700 shadow-purple-600/30'
                  : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/30'
              }`}
            >
              <ClipboardList size={16} />
              <span>Lihat Pesanan</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
