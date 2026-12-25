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
