export const OJOL_PLATFORMS = {
  shopeefood: {
    key: 'shopeefood',
    label: 'ShopeeFood',
    shortCode: 'SF',
    badgeText: 'SHOPEEFOOD',
    barClass: 'bg-orange-500',
    dotClass: 'bg-orange-500',
    badgeClass:
      'bg-orange-50 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800/70',
    solidBadgeClass: 'bg-orange-500 text-white border-orange-600',
    cardActiveClass:
      'bg-orange-50 dark:bg-orange-950/40 border-orange-500 text-orange-700 dark:text-orange-300 ring-2 ring-orange-500/20',
    cardIdleClass:
      'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 hover:border-orange-300 dark:hover:border-orange-800',
  },
  grabfood: {
    key: 'grabfood',
    label: 'GrabFood',
    shortCode: 'GF',
    badgeText: 'GRABFOOD',
    barClass: 'bg-emerald-500',
    dotClass: 'bg-emerald-500',
    badgeClass:
      'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70',
    solidBadgeClass: 'bg-emerald-600 text-white border-emerald-700',
    cardActiveClass:
      'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-500/20',
    cardIdleClass:
      'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 hover:border-emerald-300 dark:hover:border-emerald-800',
  },
  gofood: {
    key: 'gofood',
    label: 'GoFood',
    shortCode: 'GOF',
    badgeText: 'GOFOOD',
    barClass: 'bg-red-500',
    dotClass: 'bg-red-500',
    badgeClass:
      'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800/70',
    solidBadgeClass: 'bg-red-600 text-white border-red-700',
    cardActiveClass:
      'bg-red-50 dark:bg-red-950/40 border-red-500 text-red-700 dark:text-red-300 ring-2 ring-red-500/20',
    cardIdleClass:
      'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 hover:border-red-300 dark:hover:border-red-800',
  },
};

export const OJOL_PLATFORM_LIST = [
  OJOL_PLATFORMS.shopeefood,
  OJOL_PLATFORMS.grabfood,
  OJOL_PLATFORMS.gofood,
];

export const isOjolSource = (source) =>
  Object.prototype.hasOwnProperty.call(OJOL_PLATFORMS, String(source || '').toLowerCase());

export const getOjolPlatformMeta = (source) => {
  const key = String(source || '').toLowerCase();
  return OJOL_PLATFORMS[key] || null;
};

export const isOjolOrder = (order) => isOjolSource(order?.orderSource);

export const getOrderChannelKey = (order) => {
  const src = String(order?.orderSource || '').toLowerCase();
  if (isOjolSource(src)) return src;
  if (src === 'marketplace') return 'marketplace';
  return 'pos';
};

export const generateOjolOrderId = (platformKey, dateStr) => {
  const meta = getOjolPlatformMeta(platformKey) || OJOL_PLATFORMS.shopeefood;
  const now = new Date();
  const fallbackDate = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const cleanDate = String(dateStr || '').replace(/\D/g, '').slice(0, 8);
  const yyyymmdd = cleanDate.length === 8 ? cleanDate : fallbackDate;
  const rand4 = Math.floor(1000 + Math.random() * 9000);
  return `REKAP-${meta.shortCode}-${yyyymmdd}-${rand4}`;
};

export const parseFlexibleNumber = (val, { allowAbsolute = false } = {}) => {
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return 0;
    return allowAbsolute ? Math.abs(val) : val;
  }
  const raw = String(val ?? '').trim();
  if (!raw) return 0;

  const isNegative = /^-|\(.*\)$/.test(raw);
  let cleaned = raw.replace(/[^\d.,]/g, '');
  if (!cleaned) return 0;

  const lastDot = cleaned.lastIndexOf('.');
  const lastComma = cleaned.lastIndexOf(',');

  if (lastDot !== -1 && lastComma !== -1) {
    if (lastComma > lastDot) {
      // Indonesian style: 125.000,50
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      // US style: 125,000.50
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (lastComma !== -1) {
    const afterComma = cleaned.length - lastComma - 1;
    if (afterComma === 3 && cleaned.split(',').length >= 2) {
      // Likely thousand separator: 25,000
      cleaned = cleaned.replace(/,/g, '');
    } else {
      cleaned = cleaned.replace(',', '.');
    }
  } else if (lastDot !== -1) {
    const afterDot = cleaned.length - lastDot - 1;
    const dotCount = (cleaned.match(/\./g) || []).length;
    if (dotCount > 1 || afterDot === 3) {
      // Likely thousand separator: 25.000 or 1.250.000
      cleaned = cleaned.replace(/\./g, '');
    }
  }

  const num = Number(cleaned);
  if (!Number.isFinite(num)) return 0;
  if (allowAbsolute) return Math.abs(num);
  return isNegative ? -num : num;
};

export const parseFlexibleDateToIso = (val) => {
  if (!val && val !== 0) return null;

  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString();
  }

  // Excel serial number
  if (typeof val === 'number' && val > 25000 && val < 90000) {
    const utcDays = Math.floor(val - 25569);
    const utcValue = utcDays * 86400;
    const fractionalDay = val - Math.floor(val) + 0.0000001;
    const seconds = Math.floor(86400 * fractionalDay);
    const dateObj = new Date((utcValue + seconds) * 1000);
    if (!Number.isNaN(dateObj.getTime())) {
      return dateObj.toISOString();
    }
  }

  const raw = String(val).trim();
  if (!raw) return null;

  // YYYY-MM-DD (keep noon local time to prevent timezone shift)
  const isoDateOnly = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (isoDateOnly) {
    const yyyy = Number(isoDateOnly[1]);
    const mm = Number(isoDateOnly[2]) - 1;
    const dd = Number(isoDateOnly[3]);
    const d = new Date(yyyy, mm, dd, 12, 0, 0);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }

  // DD/MM/YYYY or DD-MM-YYYY (with optional HH:mm[:ss])
  const dmyMatch = raw.match(
    /^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/
  );
  if (dmyMatch) {
    const dd = Number(dmyMatch[1]);
    const mm = Number(dmyMatch[2]) - 1;
    let yyyy = Number(dmyMatch[3]);
    if (yyyy < 100) yyyy += 2000;
    const hh = dmyMatch[4] !== undefined ? Number(dmyMatch[4]) : 12;
    const min = dmyMatch[5] !== undefined ? Number(dmyMatch[5]) : 0;
    const sec = dmyMatch[6] !== undefined ? Number(dmyMatch[6]) : 0;
    if (mm >= 0 && mm <= 11 && dd >= 1 && dd <= 31) {
      const d = new Date(yyyy, mm, dd, hh, min, sec);
      if (!Number.isNaN(d.getTime())) return d.toISOString();
    }
  }

  // Fallback native Date parse (ISO datetime, RFC strings, English month names)
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString();
  }

  return null;
};

export const detectOjolColumnMapping = (headers = []) => {
  const findMatch = (patterns) => {
    for (const pattern of patterns) {
      const found = headers.find((h) => pattern.test(String(h || '').toLowerCase()));
      if (found) return found;
    }
    return '';
  };

  const dateCol = findMatch([
    /tanggal|tgl/,
    /order\s*time|order\s*date|created|transaction\s*date|waktu/,
    /date/,
  ]);

  const totalCol = findMatch([
    /total\s*penjualan|omset|gross\s*sales|gross\s*amount|subtotal|sub\s*total/,
    /total\s*harga|total\s*order|total\s*bayar|nominal/,
    /net\s*sales|net\s*amount|amount|total/,
    /harga|price|pendapatan/,
  ]);

  const orderIdCol = findMatch([
    /order\s*id|id\s*pesanan|id\s*order|no\.?\s*pesanan|nomor\s*pesanan/,
    /kode\s*pesanan|receipt|transaction\s*id|invoice/,
    /\bid\b/,
  ]);

  const feeCol = findMatch([
    /komisi|commission|platform\s*fee|service\s*fee|biaya\s*layanan|merchant\s*fee/,
    /potongan|deduction|biaya\s*platform|\bfee\b/,
  ]);

  return { dateCol, totalCol, orderIdCol, feeCol };
};

export const isMissingPlatformFeeColumnError = (error) => {
  const msg = String(error?.message || error?.details || '').toLowerCase();
  return (
    msg.includes('platform_fee') &&
    (msg.includes('does not exist') ||
      msg.includes('schema cache') ||
      msg.includes('could not find'))
  );
};

/**
 * Inserts one or more ojol recap rows into Supabase `orders` table.
 * Gracefully falls back to storing commission in `discount_amount` if
 * the `platform_fee` column has not yet been added to the schema.
 */
export const insertOjolOrdersWithFallback = async (supabaseClient, rows) => {
  const { data, error } = await supabaseClient
    .from('orders')
    .insert(rows)
    .select();

  if (!error) {
    return { data: data || rows, error: null, usedFallback: false };
  }

  if (!isMissingPlatformFeeColumnError(error)) {
    return { data: null, error, usedFallback: false };
  }

  const fallbackRows = rows.map(({ platform_fee, ...rest }) => ({
    ...rest,
    discount_amount: Number(platform_fee) || 0,
  }));

  const retry = await supabaseClient
    .from('orders')
    .insert(fallbackRows)
    .select();

  if (retry.error) {
    return { data: null, error: retry.error, usedFallback: true };
  }

  return { data: retry.data || fallbackRows, error: null, usedFallback: true };
};
