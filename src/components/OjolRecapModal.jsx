import React, { useState, useMemo, useRef } from 'react';
import {
  X,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Plus,
  Bike,
} from 'lucide-react';
import { formatIDR, formatDateInput } from '../utils/formatters';
import {
  OJOL_PLATFORM_LIST,
  getOjolPlatformMeta,
  generateOjolOrderId,
  parseFlexibleNumber,
  parseFlexibleDateToIso,
  detectOjolColumnMapping,
} from '../utils/ojol';

function OjolRecapModalBody({ onClose, existingOrders, onSaveOjolOrders, onShowToast }) {
  const [activeTab, setActiveTab] = useState('manual');
  const [platformKey, setPlatformKey] = useState('shopeefood');

  // Manual form state
  const [saleDate, setSaleDate] = useState(() => formatDateInput(new Date()));
  const [grossAmount, setGrossAmount] = useState('');
  const [commissionFee, setCommissionFee] = useState('');
  const [txCount, setTxCount] = useState('');
  const [note, setNote] = useState('');
  const [savingManual, setSavingManual] = useState(false);

  // Import CSV/Excel state
  const fileInputRef = useRef(null);
  const xlsxRef = useRef(null);
  const [dragActive, setDragActive] = useState(false);
  const [fileName, setFileName] = useState('');
  const [workbook, setWorkbook] = useState(null);
  const [sheetNames, setSheetNames] = useState([]);
  const [selectedSheet, setSelectedSheet] = useState('');
  const [headers, setHeaders] = useState([]);
  const [rawRows, setRawRows] = useState([]);
  const [mapping, setMapping] = useState({
    dateCol: '',
    totalCol: '',
    orderIdCol: '',
    feeCol: '',
  });
  const [importing, setImporting] = useState(false);

  const selectedMeta = getOjolPlatformMeta(platformKey) || OJOL_PLATFORM_LIST[0];

  const grossNum = Math.max(0, Math.round(Number(grossAmount) || 0));
  const feeNum = Math.max(0, Math.round(Number(commissionFee) || 0));
  const netEstimate = Math.max(0, grossNum - feeNum);

  const existingIdSet = useMemo(
    () => new Set((existingOrders || []).map((o) => String(o.id || '').trim())),
    [existingOrders]
  );

  const loadSheetData = (wb, sheetName, xlsxMod = xlsxRef.current) => {
    const sheet = wb.Sheets[sheetName];
    if (!sheet || !xlsxMod) return;
    const rows = xlsxMod.utils.sheet_to_json(sheet, { defval: '', raw: true });
    if (!rows || rows.length === 0) {
      setHeaders([]);
      setRawRows([]);
      setMapping({ dateCol: '', totalCol: '', orderIdCol: '', feeCol: '' });
      onShowToast?.('File atau sheet yang dipilih kosong.', 'error');
      return;
    }

    const headerKeys = Object.keys(rows[0]).filter(
      (k) => String(k || '').trim() !== ''
    );
    setHeaders(headerKeys);
    setRawRows(rows);
    setMapping(detectOjolColumnMapping(headerKeys));
  };

  const handleFileSelected = async (file) => {
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.csv') && !lower.endsWith('.xlsx') && !lower.endsWith('.xls')) {
      onShowToast?.('Format file harus .csv, .xlsx, atau .xls.', 'error');
      return;
    }

    try {
      if (!xlsxRef.current) {
        xlsxRef.current = await import('xlsx');
      }
      const xlsxMod = xlsxRef.current;
      const buffer = await file.arrayBuffer();
      const wb = xlsxMod.read(buffer, { type: 'array', cellDates: true });
      if (!wb.SheetNames || wb.SheetNames.length === 0) {
        onShowToast?.('Tidak ada sheet yang dapat dibaca pada file ini.', 'error');
        return;
      }
      setFileName(file.name);
      setWorkbook(wb);
      setSheetNames(wb.SheetNames);
      const firstSheet = wb.SheetNames[0];
      setSelectedSheet(firstSheet);
      loadSheetData(wb, firstSheet, xlsxMod);
    } catch (err) {
      onShowToast?.(
        'Gagal membaca file: ' + (err?.message || 'format tidak valid'),
        'error'
      );
    }
  };

  const handleResetImport = () => {
    setFileName('');
    setWorkbook(null);
    setSheetNames([]);
    setSelectedSheet('');
    setHeaders([]);
    setRawRows([]);
    setMapping({ dateCol: '', totalCol: '', orderIdCol: '', feeCol: '' });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const parsedImport = useMemo(() => {
    if (!rawRows.length || !mapping.dateCol || !mapping.totalCol) {
      return {
        validRows: [],
        duplicateCount: 0,
        invalidCount: 0,
        totalGross: 0,
        totalFee: 0,
      };
    }

    const validRows = [];
    let duplicateCount = 0;
    let invalidCount = 0;
    let totalGross = 0;
    let totalFee = 0;
    const seenIds = new Set(existingIdSet);

    rawRows.forEach((row, index) => {
      const isoDate = parseFlexibleDateToIso(row[mapping.dateCol]);
      const gross = Math.round(parseFlexibleNumber(row[mapping.totalCol]));
      if (!isoDate || gross <= 0) {
        invalidCount += 1;
        return;
      }

      const rawFee = mapping.feeCol
        ? Math.round(
            parseFlexibleNumber(row[mapping.feeCol], { allowAbsolute: true })
          )
        : 0;
      const fee = Math.max(0, Math.min(rawFee, gross));

      const rawId = mapping.orderIdCol
        ? String(row[mapping.orderIdCol] ?? '').trim()
        : '';
      const dateStr = formatDateInput(new Date(isoDate));
      const orderId = rawId
        ? rawId
        : `${generateOjolOrderId(platformKey, dateStr)}-${String(index + 1).padStart(2, '0')}`;

      if (seenIds.has(orderId)) {
        duplicateCount += 1;
        return;
      }
      seenIds.add(orderId);

      const net = Math.max(0, gross - fee);
      totalGross += gross;
      totalFee += fee;

      validRows.push({
        id: orderId,
        date: isoDate,
        customer_name: rawId
          ? `${selectedMeta.label} #${rawId}`
          : `Import ${selectedMeta.label}`,
        customer_phone: '',
        address: `Import ${selectedMeta.label}`,
        order_source: selectedMeta.key,
        delivery_fee: 0,
        payment_method: selectedMeta.label,
        method: selectedMeta.label,
        items: [
          {
            name: `Pesanan ${selectedMeta.label}${rawId ? ` (${rawId})` : ''}`,
            price: gross,
            qty: 1,
            note: fileName ? `Sumber: ${fileName}` : '',
          },
        ],
        sub_total: gross,
        discount_amount: 0,
        platform_fee: fee,
        extra_charge: 0,
        total: gross,
        cash_given: net,
        kembalian: 0,
        status: 'Lunas',
        payment_status: 'Lunas',
        dp_amount: net,
        remaining_amount: 0,
        order_status: 'completed',
      });
    });

    return {
      validRows,
      duplicateCount,
      invalidCount,
      totalGross,
      totalFee,
    };
  }, [rawRows, mapping, existingIdSet, platformKey, selectedMeta, fileName]);

  const handleSaveManual = async (e) => {
    e.preventDefault();
    if (savingManual) return;

    if (!saleDate) {
      onShowToast?.('Tanggal penjualan wajib dipilih.', 'error');
      return;
    }
    if (grossNum <= 0) {
      onShowToast?.('Total omset kotor harus lebih dari Rp 0.', 'error');
      return;
    }
    if (feeNum > grossNum) {
      onShowToast?.('Potongan komisi tidak boleh melebihi omset kotor.', 'error');
      return;
    }

    const txNum = Math.max(0, Math.round(Number(txCount) || 0));
    const trimmedNote = note.trim();
    const dateIso = new Date(`${saleDate}T12:00:00`).toISOString();
    const id = generateOjolOrderId(selectedMeta.key, saleDate);

    const itemName = txNum > 0
      ? `Rekap Penjualan ${selectedMeta.label} (${txNum} transaksi)`
      : `Rekap Penjualan ${selectedMeta.label}`;

    const row = {
      id,
      date: dateIso,
      customer_name: `Rekap Harian ${selectedMeta.label}`,
      customer_phone: '',
      address: `Rekap ${selectedMeta.label}`,
      order_source: selectedMeta.key,
      delivery_fee: 0,
      payment_method: selectedMeta.label,
      method: selectedMeta.label,
      items: [
        {
          name: itemName,
          price: grossNum,
          qty: 1,
          note: trimmedNote,
        },
      ],
      sub_total: grossNum,
      discount_amount: 0,
      platform_fee: feeNum,
      extra_charge: 0,
      total: grossNum,
      cash_given: netEstimate,
      kembalian: 0,
      status: 'Lunas',
      payment_status: 'Lunas',
      dp_amount: netEstimate,
      remaining_amount: 0,
      order_status: 'completed',
    };

    setSavingManual(true);
    const ok = await onSaveOjolOrders([row], {
      mode: 'manual',
      platformLabel: selectedMeta.label,
    });
    setSavingManual(false);
    if (ok) {
      onClose();
    }
  };

  const handleConfirmImport = async () => {
    if (importing || parsedImport.validRows.length === 0) return;
    setImporting(true);
    const ok = await onSaveOjolOrders(parsedImport.validRows, {
      mode: 'import',
      platformLabel: selectedMeta.label,
      duplicateCount: parsedImport.duplicateCount,
    });
    setImporting(false);
    if (ok) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/65 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-2xl bg-white dark:bg-zinc-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-zinc-800 flex flex-col max-h-[92vh] overflow-hidden">
        {/* Header */}
        <div className="bg-zinc-950 text-white px-5 py-3.5 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2">
            <Bike size={18} className="text-orange-400" />
            <h2 className="text-xs sm:text-sm font-extrabold uppercase tracking-wide">
              Rekap Penjualan Ojol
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

        {/* Sub-Tab Switcher */}
        <div className="px-4 sm:px-5 pt-3 pb-2.5 bg-slate-50 dark:bg-zinc-950/60 border-b border-slate-200 dark:border-zinc-800 flex-shrink-0">
          <div className="grid grid-cols-2 gap-1.5 bg-slate-200/70 dark:bg-zinc-800 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('manual')}
              className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'manual'
                  ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-xs'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
              }`}
            >
              <Plus size={14} className={activeTab === 'manual' ? 'text-[var(--accent-text)]' : ''} />
              <span>Input Nominal</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('import')}
              className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'import'
                  ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-xs'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
              }`}
            >
              <FileSpreadsheet
                size={14}
                className={activeTab === 'import' ? 'text-emerald-600 dark:text-emerald-400' : ''}
              />
              <span>Import CSV / Excel</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4 custom-scrollbar">
          {/* Platform Picker (shared across both tabs) */}
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 block mb-2">
              Pilih Platform
            </label>
            <div className="grid grid-cols-3 gap-2">
              {OJOL_PLATFORM_LIST.map((p) => {
                const active = platformKey === p.key;
                return (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => setPlatformKey(p.key)}
                    className={`p-3 rounded-2xl border-2 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 ${
                      active ? p.cardActiveClass : p.cardIdleClass
                    }`}
                  >
                    <span className={`w-3 h-3 rounded-full ${p.dotClass}`} />
                    <span className="text-xs sm:text-sm font-extrabold">
                      {p.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {activeTab === 'manual' ? (
            <form id="ojol-manual-form" onSubmit={handleSaveManual} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                    Tanggal Penjualan
                  </label>
                  <input
                    type="date"
                    required
                    value={saleDate}
                    onChange={(e) => setSaleDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs sm:text-sm font-semibold text-slate-900 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-900 focus:border-[var(--accent)] outline-none tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                    Jumlah Transaksi / Pesanan{' '}
                    <span className="font-normal text-slate-400">(opsional)</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={txCount}
                    onChange={(e) => setTxCount(e.target.value)}
                    placeholder="Contoh: 12"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs sm:text-sm font-semibold text-slate-900 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-900 focus:border-[var(--accent)] outline-none tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                    Total Omset Kotor (Rp) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={grossAmount}
                    onChange={(e) => setGrossAmount(e.target.value)}
                    placeholder="Contoh: 450000"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs sm:text-sm font-extrabold text-slate-900 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-900 focus:border-[var(--accent)] outline-none tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                    Potongan Komisi Platform (Rp){' '}
                    <span className="font-normal text-slate-400">(opsional)</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={commissionFee}
                    onChange={(e) => setCommissionFee(e.target.value)}
                    placeholder="Contoh: 90000"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs sm:text-sm font-semibold text-slate-900 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-900 focus:border-[var(--accent)] outline-none tabular-nums"
                  />
                </div>
              </div>

              {grossNum > 0 && (
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700 flex flex-wrap items-center justify-between gap-2 tabular-nums">
                  <div className="text-xs text-slate-600 dark:text-zinc-300">
                    <span className="font-semibold">Estimasi Omset Bersih</span>
                    {feeNum > 0 && (
                      <span className="block text-[11px] text-slate-400 dark:text-zinc-500">
                        {formatIDR(grossNum)} − komisi {formatIDR(feeNum)}
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-base sm:text-lg font-black ${
                      feeNum > grossNum
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {feeNum > grossNum ? 'Komisi > Omset' : formatIDR(netEstimate)}
                  </span>
                </div>
              )}

              <div>
                <label className="text-[11px] font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                  Catatan Singkat{' '}
                  <span className="font-normal text-slate-400">(opsional)</span>
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Contoh: Tutup buku shift malam"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs sm:text-sm font-medium text-slate-900 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-900 focus:border-[var(--accent)] outline-none"
                />
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              {/* Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  const dropped = e.dataTransfer?.files?.[0];
                  handleFileSelected(dropped);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`p-5 rounded-2xl border-2 border-dashed text-center transition-colors cursor-pointer ${
                  dragActive
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]/50'
                    : 'border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/40 hover:border-[var(--accent)]'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={(e) => handleFileSelected(e.target.files?.[0])}
                  className="hidden"
                />
                {fileName ? (
                  <div className="flex items-center justify-between gap-3 text-left">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileSpreadsheet
                        size={22}
                        className="text-emerald-600 dark:text-emerald-400 flex-shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-zinc-100 truncate">
                          {fileName}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                          {rawRows.length} baris terbaca · klik untuk ganti file
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleResetImport();
                      }}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-[11px] font-bold text-slate-600 dark:text-zinc-300 hover:bg-red-50 hover:text-red-600 cursor-pointer flex-shrink-0"
                    >
                      Hapus
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <Upload
                      size={24}
                      className="mx-auto text-slate-400 dark:text-zinc-500"
                    />
                    <p className="text-xs sm:text-sm font-bold text-slate-700 dark:text-zinc-200">
                      Upload atau tarik file laporan merchant ke sini
                    </p>
                    <p className="text-[11px] text-slate-400 dark:text-zinc-500">
                      Mendukung format .CSV, .XLSX, dan .XLS (dibaca langsung di browser)
                    </p>
                  </div>
                )}
              </div>

              {/* Sheet Picker (if multiple sheets) */}
              {sheetNames.length > 1 && workbook && (
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-zinc-400 block mb-1">
                    Pilih Sheet
                  </label>
                  <select
                    value={selectedSheet}
                    onChange={(e) => {
                      setSelectedSheet(e.target.value);
                      loadSheetData(workbook, e.target.value);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-bold text-slate-800 dark:text-zinc-100 outline-none focus:border-[var(--accent)]"
                  >
                    {sheetNames.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Column Mapping */}
              {headers.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-zinc-200 flex items-center gap-1.5">
                      <Sparkles size={13} className="text-[var(--accent-text)]" />
                      <span>Pencocokan Kolom Otomatis</span>
                    </h3>
                    <span className="text-[10px] font-semibold text-slate-400 dark:text-zinc-500">
                      Ubah manual jika perlu
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 dark:text-zinc-400 block mb-1">
                        Kolom Tanggal <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={mapping.dateCol}
                        onChange={(e) =>
                          setMapping({ ...mapping, dateCol: e.target.value })
                        }
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-slate-800 dark:text-zinc-100 outline-none focus:border-[var(--accent)]"
                      >
                        <option value="">-- Pilih Kolom Tanggal --</option>
                        {headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate-600 dark:text-zinc-400 block mb-1">
                        Kolom Nominal / Total <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={mapping.totalCol}
                        onChange={(e) =>
                          setMapping({ ...mapping, totalCol: e.target.value })
                        }
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-slate-800 dark:text-zinc-100 outline-none focus:border-[var(--accent)]"
                      >
                        <option value="">-- Pilih Kolom Total --</option>
                        {headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate-600 dark:text-zinc-400 block mb-1">
                        Kolom ID Pesanan{' '}
                        <span className="font-normal text-slate-400">(opsional)</span>
                      </label>
                      <select
                        value={mapping.orderIdCol}
                        onChange={(e) =>
                          setMapping({ ...mapping, orderIdCol: e.target.value })
                        }
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-slate-800 dark:text-zinc-100 outline-none focus:border-[var(--accent)]"
                      >
                        <option value="">-- Generate Otomatis --</option>
                        {headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate-600 dark:text-zinc-400 block mb-1">
                        Kolom Potongan / Komisi{' '}
                        <span className="font-normal text-slate-400">(opsional)</span>
                      </label>
                      <select
                        value={mapping.feeCol}
                        onChange={(e) =>
                          setMapping({ ...mapping, feeCol: e.target.value })
                        }
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-slate-800 dark:text-zinc-100 outline-none focus:border-[var(--accent)]"
                      >
                        <option value="">-- Tanpa Potongan (Rp 0) --</option>
                        {headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Summary & Preview 5 Rows */}
              {headers.length > 0 && mapping.dateCol && mapping.totalCol && (
                <div className="space-y-2.5">
                  <div
                    className={`p-3 rounded-xl border flex flex-wrap items-center gap-2 text-xs font-bold tabular-nums ${
                      parsedImport.validRows.length > 0
                        ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300'
                        : 'bg-amber-50 dark:bg-amber-950/35 border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {parsedImport.validRows.length > 0 ? (
                      <CheckCircle2 size={15} className="flex-shrink-0" />
                    ) : (
                      <AlertTriangle size={15} className="flex-shrink-0" />
                    )}
                    <span>
                      Ditemukan {parsedImport.validRows.length} transaksi valid • Total{' '}
                      {formatIDR(parsedImport.totalGross)}
                    </span>
                    {parsedImport.totalFee > 0 && (
                      <span className="text-[11px] font-semibold opacity-90">
                        • Komisi {formatIDR(parsedImport.totalFee)}
                      </span>
                    )}
                    {parsedImport.duplicateCount > 0 && (
                      <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                        • {parsedImport.duplicateCount} duplikat dilewati
                      </span>
                    )}
                  </div>

                  {parsedImport.validRows.length > 0 && (
                    <div className="border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden">
                      <div className="px-3 py-1.5 bg-slate-100 dark:bg-zinc-800 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                        Preview 5 Baris Pertama
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-[11px] border-collapse">
                          <thead>
                            <tr className="border-b border-slate-200 dark:border-zinc-800 text-slate-500 dark:text-zinc-400">
                              <th className="py-1.5 px-2.5">ID Order</th>
                              <th className="py-1.5 px-2.5">Tanggal</th>
                              <th className="py-1.5 px-2.5 text-right">Omset</th>
                              <th className="py-1.5 px-2.5 text-right">Komisi</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-zinc-800 tabular-nums">
                            {parsedImport.validRows.slice(0, 5).map((r) => (
                              <tr key={r.id}>
                                <td className="py-1.5 px-2.5 font-mono font-bold text-slate-700 dark:text-zinc-200 whitespace-nowrap">
                                  {r.id}
                                </td>
                                <td className="py-1.5 px-2.5 text-slate-600 dark:text-zinc-300 whitespace-nowrap">
                                  {new Date(r.date).toLocaleDateString('id-ID')}
                                </td>
                                <td className="py-1.5 px-2.5 text-right font-bold text-slate-900 dark:text-zinc-100 whitespace-nowrap">
                                  {formatIDR(r.total)}
                                </td>
                                <td className="py-1.5 px-2.5 text-right text-red-600 dark:text-red-400 whitespace-nowrap">
                                  {r.platform_fee > 0 ? `-${formatIDR(r.platform_fee)}` : '-'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 flex items-center justify-end gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-bold text-slate-700 dark:text-zinc-300 cursor-pointer"
          >
            Batal
          </button>

          {activeTab === 'manual' ? (
            <button
              type="submit"
              form="ojol-manual-form"
              disabled={savingManual || grossNum <= 0 || feeNum > grossNum}
              className={`px-4 py-2.5 rounded-xl text-white text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${selectedMeta.solidBadgeClass}`}
            >
              {savingManual ? 'Menyimpan...' : 'Simpan Rekap'}
            </button>
          ) : (
            <button
              type="button"
              disabled={importing || parsedImport.validRows.length === 0}
              onClick={handleConfirmImport}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 dark:disabled:bg-zinc-800 disabled:text-slate-500 dark:disabled:text-zinc-600 text-white text-xs font-extrabold transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              {importing
                ? 'Mengimpor...'
                : `Import ${parsedImport.validRows.length} Transaksi ke Laporan`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function OjolRecapModal(props) {
  if (!props.isOpen) return null;
  return <OjolRecapModalBody {...props} />;
}
