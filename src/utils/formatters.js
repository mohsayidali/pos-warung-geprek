export const formatIDR = (val) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(val) || 0);

export const formatBTPrice = (val) => {
  const num = Number(val) || 0;
  return 'Rp ' + num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

export const formatDateInput = (dateObj = new Date()) => {
  const yyyy = dateObj.getFullYear();
  const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
  const dd = String(dateObj.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

export const getTodayFormattedDate = () => formatDateInput(new Date());

export const formatDisplayDateShort = (dateStr) => {
  if (!dateStr) return '-';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export const isImageSource = (img) =>
  typeof img === 'string' &&
  (img.startsWith('http') ||
    img.startsWith('blob:') ||
    img.startsWith('data:') ||
    img.startsWith('/'));

export const isPreOrder = (order) => {
  if (!order) return false;
  const addrLower = String(order.address || '').toLowerCase();
  return (
    Boolean(order.deadlineAt) ||
    order.orderStatus === 'active' ||
    addrLower.startsWith('pesanan')
  );
};

export const stripOrderAddressPrefix = (address) =>
  String(address || '').replace(/^(Delivery|Pesanan)\s*-\s*/i, '').trim();

export const formatDeadlineDateTime = (isoStr) => {
  if (!isoStr) return '-';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '-';
  const datePart = d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timePart = d.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${datePart}, ${timePart}`;
};

export const getOrderPaidAmount = (order) => {
  if (!order) return 0;
  if (order.paymentStatus === 'Belum Bayar') return 0;
  if (order.paymentStatus === 'DP') {
    return Math.max(0, Number(order.dpAmount) || 0);
  }
  return Math.max(0, Number(order.total) || 0);
};

export const isMarketplaceOrder = (order) =>
  order?.orderSource === 'marketplace';

export const isPickupOrder = (order) => {
  if (!order) return false;
  const addrLower = String(order.address || '').toLowerCase();
  return addrLower.includes('pickup') || addrLower.includes('ambil sendiri');
};

export const formatClockHHMM = (isoStr) => {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
};

export const formatPickupDateTimeWib = (isoStr, referenceNow = Date.now()) => {
  if (!isoStr) return '-';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '-';
  const hhmm = formatClockHHMM(isoStr);
  const ref = new Date(referenceNow);
  const isToday =
    d.getFullYear() === ref.getFullYear() &&
    d.getMonth() === ref.getMonth() &&
    d.getDate() === ref.getDate();
  if (isToday) {
    return `${hhmm} WIB`;
  }
  const dateOpts =
    d.getFullYear() === ref.getFullYear()
      ? { day: '2-digit', month: 'short' }
      : { day: '2-digit', month: 'short', year: 'numeric' };
  const datePart = d.toLocaleDateString('id-ID', dateOpts);
  return `${datePart}, ${hhmm} WIB`;
};

export const normalizeWhatsAppNumber = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  return digits;
};

export const buildWhatsAppUrl = (phone, message) => {
  const normalized = normalizeWhatsAppNumber(phone);
  if (!normalized) return '';
  return `https://wa.me/${normalized}?text=${encodeURIComponent(String(message || ''))}`;
};

export const parseAddressWithMapUrl = (address) => {
  const cleaned = stripOrderAddressPrefix(address);
  if (!cleaned) {
    return { text: '', mapUrl: '', isGoogleMaps: false };
  }

  const urlMatches = cleaned.match(/https?:\/\/[^\s)]+/gi) || [];
  if (urlMatches.length === 0) {
    return { text: cleaned, mapUrl: '', isGoogleMaps: false };
  }

  const mapsRegex =
    /^https?:\/\/(?:(?:www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl\/maps)/i;
  const rawPreferred =
    urlMatches.find((u) => mapsRegex.test(u)) || urlMatches[0];
  const mapUrl = rawPreferred.replace(/[.,;]+$/, '');
  const isGoogleMaps = mapsRegex.test(mapUrl);

  const escapedRaw = rawPreferred.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const textWithoutUrl = cleaned
    .replace(
      new RegExp(
        `(?:\\(\\s*)?(?:(?:pin\\s*peta|link\\s*(?:google\\s*)?maps|google\\s*maps|maps|peta|lokasi)\\s*:?\\s*)?${escapedRaw}(?:\\s*\\))?`,
        'i'
      ),
      ' '
    )
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,;|\-–—]+|[\s,;|\-–—]+$/g, '')
    .trim();

  return {
    text: textWithoutUrl,
    mapUrl,
    isGoogleMaps,
  };
};

export const RECEIPT_WIDTH = 32;

export const formatPlainPrice = (val) => {
  const num = Math.round(Number(val) || 0);
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

export const wrapTextByWidth = (text, maxWidth = RECEIPT_WIDTH) => {
  const rawLines = String(text ?? '').replace(/\r\n/g, '\n').split('\n');
  const result = [];

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const words = trimmed.split(/\s+/);
    let current = '';

    for (const word of words) {
      if (!current) {
        if (word.length <= maxWidth) {
          current = word;
        } else {
          // Hard-wrap single unbroken token longer than maxWidth without losing chars
          let remaining = word;
          while (remaining.length > maxWidth) {
            result.push(remaining.slice(0, maxWidth));
            remaining = remaining.slice(maxWidth);
          }
          current = remaining;
        }
      } else if (current.length + 1 + word.length <= maxWidth) {
        current += ' ' + word;
      } else {
        result.push(current);
        if (word.length <= maxWidth) {
          current = word;
        } else {
          let remaining = word;
          while (remaining.length > maxWidth) {
            result.push(remaining.slice(0, maxWidth));
            remaining = remaining.slice(maxWidth);
          }
          current = remaining;
        }
      }
    }

    if (current) result.push(current);
  }

  return result;
};

export const formatReceiptRow = (left, right, width = RECEIPT_WIDTH) => {
  const leftStr = String(left ?? '');
  const rightStr = String(right ?? '');
  const minGap = 1;

  if (leftStr.length + rightStr.length + minGap <= width) {
    const spaces = width - leftStr.length - rightStr.length;
    return [leftStr + ' '.repeat(spaces) + rightStr];
  }

  // If combined width exceeds 32 chars, wrap left text above and right-align value below
  const wrappedLeft = wrapTextByWidth(leftStr, width);
  if (wrappedLeft.length === 0) {
    return [rightStr.padStart(width, ' ')];
  }
  const lastLeft = wrappedLeft[wrappedLeft.length - 1];
  if (lastLeft.length + rightStr.length + minGap <= width) {
    wrappedLeft[wrappedLeft.length - 1] =
      lastLeft +
      ' '.repeat(width - lastLeft.length - rightStr.length) +
      rightStr;
    return wrappedLeft;
  }
  return [...wrappedLeft, rightStr.padStart(width, ' ')];
};

export const centerTextByWidth = (text, width = RECEIPT_WIDTH) => {
  const lines = wrapTextByWidth(text, width);
  return lines.map((line) => {
    if (line.length >= width) return line;
    const leftPad = Math.floor((width - line.length) / 2);
    return ' '.repeat(leftPad) + line;
  });
};

export const formatReceiptPhoneLines = (phone, width = RECEIPT_WIDTH) => {
  const raw = String(phone || '').trim();
  if (!raw) return [];

  // Split multi-admin strings like "(Admin 1) 0852xxx - (Admin 2) 0852xxx"
  // without breaking regular single phone numbers like "0812-3456-7890"
  const parts = raw
    .split(/\s+[-–—]\s+|(?<=\d{8,})[-–—](?=\s*\(?[A-Za-z0-9])/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length > 1) {
    return parts.flatMap((part) => wrapTextByWidth(part, width));
  }

  const single = parts[0];
  const withPrefix = `Telp: ${single}`;
  if (withPrefix.length <= width) {
    return [withPrefix];
  }
  return wrapTextByWidth(single, width);
};

export const stripAllUrlsFromAddress = (address) => {
  const parsed = parseAddressWithMapUrl(address);
  return String(parsed.text || '')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(
      /(?:\(\s*)?(?:pin\s*peta|link\s*(?:google\s*)?maps|google\s*maps|maps|peta|lokasi)\s*:?\s*(?=$|[\s,;|\-–—])/gi,
      ''
    )
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,;|\-–—]+|[\s,;|\-–—]+$/g, '')
    .trim();
};

export const getReceiptOrderDetails = (order) => {
  const rawAddress = String(order?.address || '').trim();
  const addrLower = rawAddress.toLowerCase();
  const isOnline = isMarketplaceOrder(order);
  const isPickup = isPickupOrder(order);

  let typeLabel = 'Di Tempat';
  if (isPickup) {
    typeLabel = 'Pickup (Ambil Sendiri)';
  } else if (isOnline) {
    typeLabel = 'Delivery (Online)';
  } else if (addrLower.startsWith('delivery')) {
    typeLabel = 'Delivery';
  } else if (addrLower.startsWith('pesanan') || isPreOrder(order)) {
    typeLabel = 'Pesanan';
  } else if (addrLower.startsWith('bungkus')) {
    typeLabel = 'Bungkus';
  } else if (!rawAddress || addrLower === 'di tempat') {
    typeLabel = 'Di Tempat';
  } else if (rawAddress.length > 0 && !addrLower.startsWith('di tempat')) {
    typeLabel = 'Delivery';
  }

  let cleanAddress = isPickup ? '' : stripAllUrlsFromAddress(rawAddress);
  const cleanLower = cleanAddress.toLowerCase();
  if (
    cleanLower === 'di tempat' ||
    cleanLower === 'bungkus' ||
    cleanLower === 'delivery' ||
    cleanLower === 'pesanan' ||
    cleanLower === '-'
  ) {
    cleanAddress = '';
  }

  const isDineInOrTakeaway =
    typeLabel === 'Di Tempat' || typeLabel === 'Bungkus';
  const hasLongAddress = cleanAddress.length > 15;
  const shouldHideContactAndAddress = isDineInOrTakeaway && !hasLongAddress;

  const customerPhone = String(order?.customerPhone || '').trim();

  return {
    typeLabel,
    cleanAddress: shouldHideContactAndAddress ? '' : cleanAddress,
    customerPhone: shouldHideContactAndAddress ? '' : customerPhone,
    isOnline,
    isPickup,
    isDineInOrTakeaway,
  };
};

