import React, { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Edit3,
  Trash2,
  TicketPercent,
  Truck,
  Banknote,
  Percent,
  X,
  Save,
  Calendar,
  RefreshCw,
} from 'lucide-react';
import { supabase } from '../supabase';
import { formatIDR } from '../utils/formatters';

const DAY_OPTIONS = [
  { id: 0, short: 'Min', full: 'Minggu' },
  { id: 1, short: 'Sen', full: 'Senin' },
  { id: 2, short: 'Sel', full: 'Selasa' },
  { id: 3, short: 'Rab', full: 'Rabu' },
  { id: 4, short: 'Kam', full: 'Kamis' },
  { id: 5, short: 'Jum', full: 'Jumat' },
  { id: 6, short: 'Sab', full: 'Sabtu' },
];

const VOUCHER_TYPES = [
  {
    id: 'free_shipping',
    label: 'Gratis Ongkir',
    icon: Truck,
    badgeClass:
      'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800/70',
  },
  {
    id: 'percent',
    label: 'Diskon Persen (%)',
    shortLabel: 'Diskon %',
    icon: Percent,
    badgeClass:
      'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/70',
  },
  {
    id: 'fixed',
    label: 'Potongan Nominal (Rp)',
    shortLabel: 'Potongan Rp',
    icon: Banknote,
    badgeClass:
      'bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-800/70',
  },
];

const EMPTY_FORM = {
  code: '',
  description: '',
  type: 'free_shipping',
  value: '',
  max_discount: '',
  min_order: '',
  valid_days: [],
  quota: '',
  is_active: true,
};

function normalizeVoucherRow(row) {
  return {
    id: row.id,
    code: String(row.code || '').toUpperCase().replace(/\s+/g, ''),
    description: row.description || '',
    type: ['free_shipping', 'percent', 'fixed'].includes(row.type)
      ? row.type
      : 'fixed',
    value: Number(row.value) || 0,
    max_discount: Number(row.max_discount) || 0,
    min_order: Number(row.min_order) || 0,
    valid_days: Array.isArray(row.valid_days)
      ? row.valid_days
          .map((d) => Number(d))
          .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
          .sort((a, b) => a - b)
      : [],
    quota: Math.max(0, Number(row.quota) || 0),
    used_count: Math.max(0, Number(row.used_count) || 0),
    is_active: Boolean(row.is_active),
  };
}

function formatValidDays(days) {
  if (!Array.isArray(days) || days.length === 0) {
    return 'Berlaku Setiap Hari';
  }
  return days
    .slice()
    .sort((a, b) => a - b)
    .map((d) => DAY_OPTIONS.find((opt) => opt.id === d)?.short)
    .filter(Boolean)
    .join(', ');
}

function getTypeMeta(type) {
  return VOUCHER_TYPES.find((t) => t.id === type) || VOUCHER_TYPES[2];
}

function formatPromoSummary(voucher) {
  if (voucher.type === 'free_shipping') {
    const cap =
      voucher.max_discount > 0
        ? voucher.max_discount
        : voucher.value > 0
        ? voucher.value
        : 0;
    return cap > 0
      ? `Gratis Ongkir (maks ${formatIDR(cap)})`
      : 'Gratis Ongkir Penuh';
  }
  if (voucher.type === 'percent') {
    const maxText =
      voucher.max_discount > 0
        ? ` (maks ${formatIDR(voucher.max_discount)})`
        : '';
    return `Diskon ${voucher.value}%${maxText}`;
  }
  return `Potongan ${formatIDR(voucher.value)}`;
}

export default function VoucherPanel({ displayPrefs, onShowToast }) {
  const [vouchers, setVouchers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const isLega = displayPrefs?.density === 'lega';
  const boldPrices = Boolean(displayPrefs?.boldPrices);
  const showButtonLabels = Boolean(displayPrefs?.showButtonLabels);

  const notify = useCallback(
    (msg, type = 'success') => {
      if (typeof onShowToast === 'function') {
        onShowToast(msg, type);
      }
    },
    [onShowToast]
  );

  const fetchVouchers = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    const { data, error } = await supabase
      .from('vouchers')
      .select('*')
      .order('id', { ascending: false });

    if (error) {
      setLoadError(error.message || 'Gagal memuat daftar voucher.');
      setLoading(false);
      return;
    }

    setVouchers((data || []).map(normalizeVoucherRow));
    setLoading(false);
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => {
      fetchVouchers();
    });

    const channel = supabase
      .channel('public:vouchers')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'vouchers' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const added = normalizeVoucherRow(payload.new);
            setVouchers((prev) => [
              added,
              ...prev.filter((v) => v.id !== added.id),
            ]);
          } else if (payload.eventType === 'UPDATE') {
            const updated = normalizeVoucherRow(payload.new);
            setVouchers((prev) =>
              prev.map((v) => (v.id === updated.id ? updated : v))
            );
          } else if (payload.eventType === 'DELETE') {
            setVouchers((prev) =>
              prev.filter((v) => v.id !== payload.old.id)
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchVouchers]);

  const openCreateForm = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM });
    setFormError('');
    setConfirmDeleteId(null);
    setShowForm(true);
  };

  const openEditForm = (voucher) => {
    setEditingId(voucher.id);
    setForm({
      code: voucher.code,
      description: voucher.description || '',
      type: voucher.type,
      value: voucher.value > 0 ? String(voucher.value) : '',
      max_discount:
        voucher.max_discount > 0 ? String(voucher.max_discount) : '',
      min_order: voucher.min_order > 0 ? String(voucher.min_order) : '',
      valid_days: Array.isArray(voucher.valid_days)
        ? [...voucher.valid_days]
        : [],
      quota: voucher.quota > 0 ? String(voucher.quota) : '',
      is_active: Boolean(voucher.is_active),
    });
    setFormError('');
    setConfirmDeleteId(null);
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm({ ...EMPTY_FORM });
    setFormError('');
  };

  const toggleDay = (dayId) => {
    setForm((prev) => {
      const exists = prev.valid_days.includes(dayId);
      const nextDays = exists
        ? prev.valid_days.filter((d) => d !== dayId)
        : [...prev.valid_days, dayId].sort((a, b) => a - b);
      return { ...prev, valid_days: nextDays };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');

    const normalizedCode = form.code.toUpperCase().replace(/\s+/g, '');
    if (!normalizedCode) {
      setFormError('Kode voucher wajib diisi.');
      return;
    }

    const numericValue = Math.max(0, Number(form.value) || 0);
    const numericMaxDiscount = Math.max(0, Number(form.max_discount) || 0);
    const numericMinOrder = Math.max(0, Number(form.min_order) || 0);
    const numericQuota = Math.max(0, Math.floor(Number(form.quota) || 0));

    if (form.type === 'percent' && (numericValue < 1 || numericValue > 100)) {
      setFormError('Nilai diskon persen harus antara 1 sampai 100.');
      return;
    }
    if (form.type === 'fixed' && numericValue <= 0) {
      setFormError('Nominal potongan (Rp) harus lebih dari 0.');
      return;
    }

    const payload = {
      code: normalizedCode,
      description: form.description.trim(),
      type: form.type,
      value: numericValue,
      max_discount: form.type === 'fixed' ? 0 : numericMaxDiscount,
      min_order: numericMinOrder,
      valid_days: form.valid_days,
      quota: numericQuota,
      is_active: Boolean(form.is_active),
    };

    setSaving(true);

    if (editingId !== null) {
      const { data, error } = await supabase
        .from('vouchers')
        .update(payload)
        .eq('id', editingId)
        .select()
        .single();

      setSaving(false);

      if (error) {
        const msg =
          error.code === '23505'
            ? `Kode voucher "${normalizedCode}" sudah digunakan.`
            : `Gagal memperbarui voucher: ${error.message}`;
        setFormError(msg);
        notify(msg, 'error');
        return;
      }

      if (data) {
        const updated = normalizeVoucherRow(data);
        setVouchers((prev) =>
          prev.map((v) => (v.id === updated.id ? updated : v))
        );
      }
      notify(`Voucher ${normalizedCode} berhasil diperbarui.`, 'success');
      closeForm();
    } else {
      const { data, error } = await supabase
        .from('vouchers')
        .insert([{ ...payload, used_count: 0 }])
        .select()
        .single();

      setSaving(false);

      if (error) {
        const msg =
          error.code === '23505'
            ? `Kode voucher "${normalizedCode}" sudah digunakan.`
            : `Gagal menambah voucher: ${error.message}`;
        setFormError(msg);
        notify(msg, 'error');
        return;
      }

      if (data) {
        const added = normalizeVoucherRow(data);
        setVouchers((prev) => [
          added,
          ...prev.filter((v) => v.id !== added.id),
        ]);
      }
      notify(`Voucher ${normalizedCode} berhasil ditambahkan.`, 'success');
      closeForm();
    }
  };

  const handleToggleActive = async (voucher) => {
    const nextState = !voucher.is_active;
    setTogglingId(voucher.id);
    setVouchers((prev) =>
      prev.map((v) =>
        v.id === voucher.id ? { ...v, is_active: nextState } : v
      )
    );

    const { error } = await supabase
      .from('vouchers')
      .update({ is_active: nextState })
      .eq('id', voucher.id);

    setTogglingId(null);

    if (error) {
      setVouchers((prev) =>
        prev.map((v) =>
          v.id === voucher.id ? { ...v, is_active: voucher.is_active } : v
        )
      );
      notify(`Gagal mengubah status ${voucher.code}: ${error.message}`, 'error');
      return;
    }

    notify(
      `Voucher ${voucher.code} ${nextState ? 'diaktifkan' : 'dinonaktifkan'}.`,
      'success'
    );
  };

  const handleDeleteVoucher = async (voucher) => {
    setDeletingId(voucher.id);
    const { error } = await supabase
      .from('vouchers')
      .delete()
      .eq('id', voucher.id);

    setDeletingId(null);

    if (error) {
      notify(`Gagal menghapus voucher: ${error.message}`, 'error');
      return;
    }

    setVouchers((prev) => prev.filter((v) => v.id !== voucher.id));
    setConfirmDeleteId(null);
    if (editingId === voucher.id) {
      closeForm();
    }
    notify(`Voucher ${voucher.code} dihapus.`, 'success');
  };

  const activeCount = vouchers.filter((v) => v.is_active).length;

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800 hc-box">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center flex-shrink-0">
            <TicketPercent size={18} />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-zinc-100">
              Kelola Voucher Promo
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums">
              {vouchers.length} voucher · {activeCount} aktif
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchVouchers}
            title="Muat ulang daftar voucher"
            className={`inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-600 dark:text-zinc-300 cursor-pointer ${
              isLega ? 'min-w-[44px] min-h-[44px]' : 'w-9 h-9'
            }`}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
          <button
            type="button"
            onClick={openCreateForm}
            className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
              isLega ? 'min-h-[48px]' : ''
            }`}
          >
            <Plus size={15} />
            <span>Tambah Voucher</span>
          </button>
        </div>
      </div>

      {/* Form Tambah / Edit Voucher */}
      {showForm && (
        <form
          onSubmit={handleSave}
          className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border-2 border-[var(--accent)] shadow-sm space-y-3.5"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-zinc-800">
            <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-zinc-100 flex items-center gap-1.5">
              <TicketPercent size={15} className="text-[var(--accent-text)]" />
              <span>
                {editingId !== null ? 'Edit Voucher Promo' : 'Tambah Voucher Baru'}
              </span>
            </h4>
            <button
              type="button"
              onClick={closeForm}
              className="p-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-300 cursor-pointer"
              aria-label="Tutup form voucher"
            >
              <X size={14} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                Kode Voucher <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={form.code}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    code: e.target.value.toUpperCase().replace(/\s+/g, ''),
                  }))
                }
                placeholder="Cth: JUMATBERKAH"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs sm:text-sm font-mono font-extrabold uppercase tracking-wide text-slate-900 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-900 focus:border-[var(--accent)] outline-none"
                required
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                Keterangan Singkat
              </label>
              <input
                type="text"
                value={form.description}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, description: e.target.value }))
                }
                placeholder="Cth: Gratis ongkir khusus Jumat Berkah"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-medium text-slate-900 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-900 focus:border-[var(--accent)] outline-none"
              />
            </div>
          </div>

          {/* Jenis Promo */}
          <div>
            <label className="text-[11px] font-bold text-slate-700 dark:text-zinc-300 block mb-1.5">
              Jenis Promo
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {VOUCHER_TYPES.map((t) => {
                const Icon = t.icon;
                const active = form.type === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        type: t.id,
                        value:
                          t.id === 'percent' && Number(prev.value) > 100
                            ? '10'
                            : prev.value,
                      }))
                    }
                    className={`flex items-center justify-center sm:justify-start gap-2 px-3 py-2.5 rounded-xl border-2 text-xs font-bold transition-colors cursor-pointer ${
                      isLega ? 'min-h-[48px]' : ''
                    } ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-slate-900 dark:text-zinc-100'
                        : 'border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 hover:border-slate-300 dark:hover:border-zinc-600'
                    }`}
                  >
                    <Icon
                      size={15}
                      className={
                        active
                          ? 'text-[var(--accent-text)] flex-shrink-0'
                          : 'text-slate-400 flex-shrink-0'
                      }
                    />
                    <span className="truncate">{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Nominal, Maks Potongan, Minimal Belanja & Kuota */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="text-[11px] font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                {form.type === 'percent'
                  ? 'Nilai Diskon (%)'
                  : form.type === 'free_shipping'
                  ? 'Maks Ongkir (Rp)'
                  : 'Potongan (Rp)'}
              </label>
              <input
                type="number"
                min={form.type === 'percent' ? 1 : 0}
                max={form.type === 'percent' ? 100 : undefined}
                value={form.value}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, value: e.target.value }))
                }
                placeholder={
                  form.type === 'percent'
                    ? '10'
                    : form.type === 'free_shipping'
                    ? '0 = penuh'
                    : '5000'
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-bold text-slate-900 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-900 focus:border-[var(--accent)] outline-none tabular-nums"
              />
            </div>

            {form.type !== 'fixed' && (
              <div>
                <label className="text-[11px] font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                  Maks Potongan (Rp)
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.max_discount}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      max_discount: e.target.value,
                    }))
                  }
                  placeholder="0 = tanpa batas"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-bold text-slate-900 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-900 focus:border-[var(--accent)] outline-none tabular-nums"
                />
              </div>
            )}

            <div>
              <label className="text-[11px] font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                Minimal Belanja (Rp)
              </label>
              <input
                type="number"
                min="0"
                value={form.min_order}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, min_order: e.target.value }))
                }
                placeholder="0 = tanpa minimal"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-bold text-slate-900 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-900 focus:border-[var(--accent)] outline-none tabular-nums"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                Kuota Pemakaian
              </label>
              <input
                type="number"
                min="0"
                value={form.quota}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, quota: e.target.value }))
                }
                placeholder="0 = tanpa batas"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-bold text-slate-900 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-900 focus:border-[var(--accent)] outline-none tabular-nums"
              />
            </div>
          </div>

          {/* Hari Berlaku */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-[11px] font-bold text-slate-700 dark:text-zinc-300 flex items-center gap-1">
                <Calendar size={12} className="text-[var(--accent-text)]" />
                <span>Hari Berlaku</span>
              </label>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
                {form.valid_days.length === 0
                  ? 'Berlaku Setiap Hari'
                  : formatValidDays(form.valid_days)}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {DAY_OPTIONS.map((day) => {
                const selected = form.valid_days.includes(day.id);
                return (
                  <button
                    key={day.id}
                    type="button"
                    onClick={() => toggleDay(day.id)}
                    title={day.full}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                      isLega ? 'min-h-[42px] px-4' : ''
                    } ${
                      selected
                        ? 'bg-[var(--accent)] border-[var(--accent)] text-white shadow-xs'
                        : 'bg-slate-50 dark:bg-zinc-800 border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 hover:border-slate-300 dark:hover:border-zinc-600'
                    }`}
                  >
                    {day.short}
                  </button>
                );
              })}
              {form.valid_days.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, valid_days: [] }))
                  }
                  className="px-2.5 py-1.5 rounded-full text-[11px] font-semibold text-slate-500 dark:text-zinc-400 hover:text-[var(--accent-text)] cursor-pointer"
                >
                  Reset (Setiap Hari)
                </button>
              )}
            </div>
          </div>

          {formError && (
            <p className="text-xs font-bold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-xl px-3 py-2">
              {formError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
            <button
              type="button"
              onClick={closeForm}
              className={`px-4 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-700 text-xs font-bold text-slate-700 dark:text-zinc-300 cursor-pointer ${
                isLega ? 'min-h-[48px]' : ''
              }`}
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer ${
                isLega ? 'min-h-[48px]' : ''
              }`}
            >
              <Save size={14} />
              <span>
                {saving
                  ? 'Menyimpan...'
                  : editingId !== null
                  ? 'Simpan Perubahan'
                  : 'Simpan Voucher'}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* State Error / Loading / Kosong */}
      {loadError && (
        <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs font-bold text-red-700 dark:text-red-300">
          Gagal memuat tabel vouchers: {loadError}
        </div>
      )}

      {loading && vouchers.length === 0 ? (
        <div className="py-10 text-center text-xs font-semibold text-slate-400 dark:text-zinc-500">
          Memuat daftar voucher promo...
        </div>
      ) : vouchers.length === 0 ? (
        <div className="py-10 px-4 text-center rounded-2xl bg-slate-50 dark:bg-zinc-800/40 border border-dashed border-slate-300 dark:border-zinc-700 space-y-2">
          <TicketPercent size={30} className="mx-auto text-slate-400 dark:text-zinc-500 opacity-60" />
          <p className="text-xs font-bold text-slate-700 dark:text-zinc-200">
            Belum ada voucher promo tersimpan
          </p>
          <p className="text-[11px] text-slate-500 dark:text-zinc-400">
            Tekan &ldquo;+ Tambah Voucher&rdquo; untuk membuat promo Gratis Ongkir, Diskon %, atau Potongan Rp.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {vouchers.map((voucher) => {
            const typeMeta = getTypeMeta(voucher.type);
            const TypeIcon = typeMeta.icon;
            const isConfirmingDel = confirmDeleteId === voucher.id;
            const quotaLabel =
              voucher.quota > 0
                ? `${voucher.used_count} / ${voucher.quota}`
                : `${voucher.used_count} / Tanpa batas`;

            return (
              <div
                key={voucher.id}
                className={`p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border hc-box transition-colors space-y-2.5 ${
                  voucher.is_active
                    ? 'border-slate-200 dark:border-zinc-700'
                    : 'border-slate-200/80 dark:border-zinc-800 opacity-75'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-sm font-black tracking-wide text-slate-900 dark:text-zinc-100">
                        {voucher.code}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${typeMeta.badgeClass}`}
                      >
                        <TypeIcon size={11} />
                        <span>{typeMeta.shortLabel || typeMeta.label}</span>
                      </span>
                    </div>

                    {voucher.description && (
                      <p className="text-xs text-slate-600 dark:text-zinc-300 leading-snug">
                        {voucher.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums pt-0.5">
                      <span
                        className={
                          boldPrices
                            ? 'font-black text-[var(--accent-text)] text-xs'
                            : 'font-bold text-[var(--accent-text)]'
                        }
                      >
                        {formatPromoSummary(voucher)}
                      </span>
                      {voucher.min_order > 0 && (
                        <span>Min. belanja {formatIDR(voucher.min_order)}</span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Calendar size={11} />
                        <span>{formatValidDays(voucher.valid_days)}</span>
                      </span>
                      <span>Terpakai: {quotaLabel}</span>
                    </div>
                  </div>

                  {/* Saklar ON/OFF is_active */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={voucher.is_active}
                    aria-label={`Status aktif voucher ${voucher.code}`}
                    disabled={togglingId === voucher.id}
                    onClick={() => handleToggleActive(voucher)}
                    className={`relative inline-flex h-7 w-12 flex-shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-60 ${
                      voucher.is_active
                        ? 'bg-emerald-500 border-emerald-600'
                        : 'bg-slate-300 dark:bg-zinc-700 border-slate-400/60 dark:border-zinc-600'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                        voucher.is_active ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {/* Baris Aksi Kartu Voucher */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
                  <span
                    className={`text-[10px] font-extrabold uppercase tracking-wider ${
                      voucher.is_active
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-400 dark:text-zinc-500'
                    }`}
                  >
                    {voucher.is_active ? 'Aktif' : 'Nonaktif'}
                  </span>

                  {isConfirmingDel ? (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-bold text-red-600 dark:text-red-400 mr-1">
                        Hapus voucher?
                      </span>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-[11px] font-bold text-slate-600 dark:text-zinc-300 cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === voucher.id}
                        onClick={() => handleDeleteVoucher(voucher)}
                        className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-60"
                      >
                        {deletingId === voucher.id ? 'Menghapus...' : 'Ya, Hapus'}
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditForm(voucher)}
                        className={`inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-[11px] font-bold cursor-pointer ${
                          isLega
                            ? 'min-h-[44px] px-3'
                            : showButtonLabels
                            ? 'px-2.5 py-1.5'
                            : 'p-1.5'
                        }`}
                        title="Edit Voucher"
                      >
                        <Edit3 size={13} />
                        {(showButtonLabels || isLega) && <span>Edit</span>}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(voucher.id)}
                        className={`inline-flex items-center justify-center gap-1 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 hover:bg-red-600 text-red-600 dark:text-red-400 hover:text-white text-[11px] font-bold transition-colors cursor-pointer ${
                          isLega
                            ? 'min-h-[44px] px-3'
                            : showButtonLabels
                            ? 'px-2.5 py-1.5'
                            : 'p-1.5'
                        }`}
                        title="Hapus Voucher"
                      >
                        <Trash2 size={13} />
                        {(showButtonLabels || isLega) && <span>Hapus</span>}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
