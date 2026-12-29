import {
  RECEIPT_WIDTH,
  formatBTPrice,
  formatPlainPrice,
  formatDeadlineDateTime,
  formatPickupDateTimeWib,
  formatReceiptRow,
  wrapTextByWidth,
  formatReceiptPhoneLines,
  getReceiptOrderDetails,
  isImageSource,
} from './formatters';

export const BLUETOOTH_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '49535343-fe7d-4158-6b44-508a0d9cd86e',
  '00001101-0000-1000-8000-00805f9b34fb',
  '0000180a-0000-1000-8000-00805f9b34fb',
  '0000ff00-0000-1000-8000-00805f9b34fb',
];

export const connectBluetoothDevice = async (existingDevice, existingChar) => {
  if (!navigator.bluetooth) {
    return {
      supported: false,
      device: null,
      characteristic: null,
      status: 'Terputus',
    };
  }

  if (existingDevice && existingDevice.gatt?.connected && existingChar) {
    return {
      supported: true,
      device: existingDevice,
      characteristic: existingChar,
      status: 'Terhubung',
    };
  }

  try {
    let device = existingDevice;
    if (!device || !device.gatt?.connected) {
      device = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: BLUETOOTH_SERVICES,
      });
    }

    const server = await device.gatt.connect();
    const services = await server.getPrimaryServices();
    let foundChar = null;

    for (const service of services) {
      try {
        const chars = await service.getCharacteristics();
        for (const c of chars) {
          if (c.properties.write || c.properties.writeWithoutResponse) {
            foundChar = c;
            break;
          }
        }
      } catch {
        // Skip inaccessible service characteristics
      }
      if (foundChar) break;
    }

    if (foundChar) {
      return {
        supported: true,
        device,
        characteristic: foundChar,
        status: 'Terhubung',
      };
    }

    return {
      supported: true,
      device: null,
      characteristic: null,
      status: 'Terputus',
    };
  } catch {
    return {
      supported: true,
      device: null,
      characteristic: null,
      status: 'Terputus',
    };
  }
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const concatBytes = (...arrays) => {
  const valid = arrays.filter((arr) => arr && arr.length > 0);
  const totalLen = valid.reduce((sum, arr) => sum + arr.length, 0);
  const merged = new Uint8Array(totalLen);
  let offset = 0;
  for (const arr of valid) {
    merged.set(arr, offset);
    offset += arr.length;
  }
  return merged;
};

const writeEscPosBytes = async (char, bytes) => {
  const chunkSize = 100;
  const shouldThrottle = bytes.length > 250;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.slice(i, i + chunkSize);
    if (char.properties.writeWithoutResponse) {
      await char.writeValueWithoutResponse(chunk);
    } else {
      await char.writeValue(chunk);
    }
    if (shouldThrottle && i + chunkSize < bytes.length) {
      await sleep(12);
    }
  }
};

const loadImageForCanvas = (src, timeoutMs = 4000) =>
  new Promise((resolve) => {
    if (typeof Image === 'undefined' || !isImageSource(src)) {
      resolve(null);
      return;
    }

    const img = new Image();
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      resolve(result);
    };

    const timer = setTimeout(() => finish(null), timeoutMs);

    // Avoid cross-origin taint for remote URLs; skip for data/blob/same-origin paths
    const isExternal = /^https?:\/\//i.test(src);
    if (isExternal) {
      try {
        if (
          typeof window !== 'undefined' &&
          new URL(src).origin !== window.location.origin
        ) {
          img.crossOrigin = 'anonymous';
        }
      } catch {
        img.crossOrigin = 'anonymous';
      }
    }

    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        finish(img);
      } else {
        finish(null);
      }
    };
    img.onerror = () => finish(null);
    img.src = src;
  });

/**
 * Converts a logo image (data URI, local path, or CORS-enabled URL) into
 * ESC/POS GS v 0 monochrome raster bitmap bytes (width 120-160px, default 144px).
 * Returns null gracefully on empty source, load error, timeout, or CORS taint.
 */
export const buildEscPosLogoBytes = async (
  logoSrc,
  { targetWidth = 144, maxHeight = 160, threshold = 155 } = {}
) => {
  try {
    if (!logoSrc || typeof document === 'undefined') return null;

    const img = await loadImageForCanvas(logoSrc);
    if (!img) return null;

    const ratio = img.naturalHeight / img.naturalWidth;
    let drawW = Math.min(160, Math.max(120, Math.round(targetWidth / 8) * 8));
    let drawH = Math.round(drawW * ratio);
    if (drawH > maxHeight) {
      drawH = maxHeight;
      drawW = Math.max(8, Math.round((drawH / ratio) / 8) * 8);
    }

    const canvasW = Math.ceil(drawW / 8) * 8;
    const canvasH = Math.max(8, drawH);

    const canvas = document.createElement('canvas');
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    // Paint white background so transparent PNG logos print cleanly
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvasW, canvasH);

    const offsetX = Math.floor((canvasW - drawW) / 2);
    ctx.drawImage(img, offsetX, 0, drawW, canvasH);

    const imageData = ctx.getImageData(0, 0, canvasW, canvasH);
    const { data } = imageData;
    const bytesPerRow = canvasW / 8;
    const raster = new Uint8Array(bytesPerRow * canvasH);

    let hasBlackPixel = false;
    for (let y = 0; y < canvasH; y++) {
      for (let byteX = 0; byteX < bytesPerRow; byteX++) {
        let byteVal = 0;
        for (let bit = 0; bit < 8; bit++) {
          const x = byteX * 8 + bit;
          const idx = (y * canvasW + x) * 4;
          const alpha = data[idx + 3] / 255;
          const r = data[idx] * alpha + 255 * (1 - alpha);
          const g = data[idx + 1] * alpha + 255 * (1 - alpha);
          const b = data[idx + 2] * alpha + 255 * (1 - alpha);
          const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
          if (luminance < threshold) {
            byteVal |= 1 << (7 - bit);
            hasBlackPixel = true;
          }
        }
        raster[y * bytesPerRow + byteX] = byteVal;
      }
    }

    if (!hasBlackPixel) return null;

    const xL = bytesPerRow & 0xff;
    const xH = (bytesPerRow >> 8) & 0xff;
    const yL = canvasH & 0xff;
    const yH = (canvasH >> 8) & 0xff;

    // GS v 0 m xL xH yL yH d1...dk
    const header = new Uint8Array([0x1d, 0x76, 0x30, 0x00, xL, xH, yL, yH]);
    const newline = new Uint8Array([0x0a]);
    return concatBytes(header, raster, newline);
  } catch {
    return null;
  }
};

const DIVIDER_32 = '-'.repeat(RECEIPT_WIDTH);

const appendLabeledField = (lines, label, value, { bold = false } = {}) => {
  const prefix = `${label.padEnd(9, ' ')}: `;
  const valStr = String(value || '').trim();
  if (!valStr) return;

  if (prefix.length + valStr.length <= RECEIPT_WIDTH) {
    lines.push({ text: prefix + valStr, align: 'left', bold });
    return;
  }

  lines.push({ text: prefix.trimEnd(), align: 'left', bold });
  wrapTextByWidth(valStr, RECEIPT_WIDTH).forEach((wLine) => {
    lines.push({ text: wLine, align: 'left', bold });
  });
};

const appendIndentedWrap = (
  lines,
  text,
  indent = '  ',
  { italic = false, muted = false, bold = false } = {}
) => {
  const maxInnerWidth = Math.max(8, RECEIPT_WIDTH - indent.length);
  wrapTextByWidth(text, maxInnerWidth).forEach((wLine) => {
    lines.push({
      text: indent + wLine,
      align: 'left',
      italic,
      muted,
      bold,
    });
  });
};

/**
 * Generates an exact 32-character-wide line model shared by both
 * the Bluetooth ESC/POS thermal printer and the Receipt Preview modal.
 */
export const buildCustomerReceiptLines = (orderReceipt, settings = {}) => {
  const lines = [];
  const storeName = (settings.storeName || 'WARUNG COBEK GEPREK').toUpperCase();

  // Header: Store Name (centered, wrapped if > 32 chars)
  wrapTextByWidth(storeName, RECEIPT_WIDTH).forEach((l) => {
    lines.push({ text: l, align: 'center', bold: true, large: true });
  });

  // Header: Phone (split multi-admin strings per line, centered)
  formatReceiptPhoneLines(settings.phone, RECEIPT_WIDTH).forEach((l) => {
    lines.push({ text: l, align: 'center', bold: false });
  });

  // Header: Order ID & timestamp
  lines.push({
    text: `ID: ${orderReceipt.id || '-'}`,
    align: 'center',
    muted: true,
  });
  lines.push({
    text: new Date(orderReceipt.date).toLocaleString('id-ID'),
    align: 'center',
    muted: true,
  });
  lines.push({ text: DIVIDER_32, align: 'left', divider: true });

  // Order metadata: Customer, Type, WA (if applicable), Address (without Maps URL), Deadline / Jam Ambil
  const { typeLabel, cleanAddress, customerPhone, isPickup } =
    getReceiptOrderDetails(orderReceipt);

  appendLabeledField(
    lines,
    'Pelanggan',
    orderReceipt.customerName || 'Pelanggan'
  );
  appendLabeledField(lines, 'Tipe', typeLabel);
  if (customerPhone) {
    appendLabeledField(lines, 'No. WA', customerPhone);
  }
  if (cleanAddress) {
    appendLabeledField(lines, 'Alamat', cleanAddress);
  }
  if (orderReceipt.deadlineAt) {
    appendLabeledField(
      lines,
      isPickup ? 'Jam Ambil' : 'Deadline',
      isPickup
        ? formatPickupDateTimeWib(orderReceipt.deadlineAt)
        : formatDeadlineDateTime(orderReceipt.deadlineAt),
      { bold: true }
    );
  }

  lines.push({ text: DIVIDER_32, align: 'left', divider: true });

  // Items: Full name on line 1+ (never truncated), qty x price & subtotal on line 2, note on line 3+
  const items = Array.isArray(orderReceipt.items) ? orderReceipt.items : [];
  items.forEach((item) => {
    const itemName = String(item.name || '').trim() || 'Menu';
    const qty = Number(item.qty) || 0;
    const unitPrice = Number(item.price) || 0;
    const lineTotal = qty * unitPrice;

    wrapTextByWidth(itemName, RECEIPT_WIDTH).forEach((nameLine) => {
      lines.push({ text: nameLine, align: 'left', bold: true });
    });

    const leftMeta = `  ${qty} x ${formatPlainPrice(unitPrice)}`;
    const rightTotal = formatPlainPrice(lineTotal);
    formatReceiptRow(leftMeta, rightTotal, RECEIPT_WIDTH).forEach((row) => {
      lines.push({ text: row, align: 'left', bold: false });
    });

    if (item.note && String(item.note).trim()) {
      appendIndentedWrap(
        lines,
        `Catatan: ${String(item.note).trim()}`,
        '  ',
        { italic: true, muted: true }
      );
    }
  });

  lines.push({ text: DIVIDER_32, align: 'left', divider: true });

  // Totals Breakdown: Subtotal, Ongkir, Diskon/Voucher, TOTAL
  const computedSubTotal = items.reduce(
    (sum, item) => sum + (Number(item.price) || 0) * (Number(item.qty) || 0),
    0
  );
  const subTotal =
    Number(orderReceipt.subTotal) > 0
      ? Number(orderReceipt.subTotal)
      : computedSubTotal;
  const rawDeliveryFee = Number(orderReceipt.deliveryFee) || 0;
  const deliveryFee = isPickup ? 0 : rawDeliveryFee;
  const rawExtraCharge = Number(orderReceipt.extraCharge) || 0;
  const extraCharge =
    isPickup && rawExtraCharge === rawDeliveryFee ? 0 : rawExtraCharge;
  const discountAmount = Number(orderReceipt.discountAmount) || 0;
  const voucherCode = String(orderReceipt.voucherCode || '').trim();
  const total = Number(orderReceipt.total) || 0;

  formatReceiptRow('Subtotal', formatBTPrice(subTotal), RECEIPT_WIDTH).forEach(
    (row) => lines.push({ text: row, align: 'left' })
  );

  if (deliveryFee > 0) {
    formatReceiptRow('Ongkir', formatBTPrice(deliveryFee), RECEIPT_WIDTH).forEach(
      (row) => lines.push({ text: row, align: 'left' })
    );
  }
  if (extraCharge > 0 && extraCharge !== deliveryFee) {
    const extraLabel = isPickup || deliveryFee > 0 ? 'Biaya Extra' : 'Ongkir';
    formatReceiptRow(
      extraLabel,
      formatBTPrice(extraCharge),
      RECEIPT_WIDTH
    ).forEach((row) => lines.push({ text: row, align: 'left' }));
  }

  if (discountAmount > 0) {
    const discountLabel = voucherCode ? 'Voucher' : 'Diskon';
    formatReceiptRow(
      discountLabel,
      `-${formatBTPrice(discountAmount)}`,
      RECEIPT_WIDTH
    ).forEach((row) =>
      lines.push({ text: row, align: 'left', bold: true, danger: true })
    );
    if (voucherCode) {
      appendIndentedWrap(lines, `(${voucherCode})`, '  ', {
        muted: true,
        danger: true,
      });
    }
  }

  formatReceiptRow('TOTAL', formatBTPrice(total), RECEIPT_WIDTH).forEach(
    (row) => lines.push({ text: row, align: 'left', bold: true, total: true })
  );

  // Payment Status & Settlement Details
  const payStatus = orderReceipt.paymentStatus || 'Lunas';
  const methodLabel =
    orderReceipt.method && orderReceipt.method !== 'Bayar Nanti'
      ? orderReceipt.method
      : orderReceipt.paymentMethod || orderReceipt.method || '';

  lines.push({ text: DIVIDER_32, align: 'left', divider: true });
  formatReceiptRow('Status Bayar', payStatus.toUpperCase(), RECEIPT_WIDTH).forEach(
    (row) =>
      lines.push({
        text: row,
        align: 'left',
        bold: true,
        danger: payStatus !== 'Lunas',
      })
  );

  if (payStatus === 'DP') {
    formatReceiptRow(
      'DP Dibayar',
      formatBTPrice(orderReceipt.dpAmount || 0),
      RECEIPT_WIDTH
    ).forEach((row) => lines.push({ text: row, align: 'left' }));
    formatReceiptRow(
      'Sisa Tagihan',
      formatBTPrice(orderReceipt.remainingAmount || 0),
      RECEIPT_WIDTH
    ).forEach((row) =>
      lines.push({ text: row, align: 'left', bold: true, danger: true })
    );
  } else if (payStatus === 'Belum Bayar') {
    formatReceiptRow(
      'Sisa Tagihan',
      formatBTPrice(orderReceipt.remainingAmount ?? total),
      RECEIPT_WIDTH
    ).forEach((row) =>
      lines.push({ text: row, align: 'left', bold: true, danger: true })
    );
  }

  if (payStatus !== 'Belum Bayar' && methodLabel) {
    const paidDisplay =
      payStatus === 'DP'
        ? orderReceipt.cashGiven || orderReceipt.dpAmount || 0
        : orderReceipt.cashGiven || total;
    formatReceiptRow(
      `Bayar (${methodLabel})`,
      formatBTPrice(paidDisplay),
      RECEIPT_WIDTH
    ).forEach((row) => lines.push({ text: row, align: 'left' }));

    if (methodLabel === 'Tunai') {
      formatReceiptRow(
        'Kembali',
        formatBTPrice(orderReceipt.kembalian || 0),
        RECEIPT_WIDTH
      ).forEach((row) => lines.push({ text: row, align: 'left', bold: true }));
    }
  }

  lines.push({ text: DIVIDER_32, align: 'left', divider: true });
  lines.push({ text: '*** TERIMA KASIH ***', align: 'center', bold: true });
  lines.push({
    text: 'Simpan struk sebagai bukti bayar',
    align: 'center',
    muted: true,
  });

  return lines;
};

const encodeCustomerReceiptBody = (orderReceipt, settings) => {
  const center = '\x1B\x61\x01';
  const left = '\x1B\x61\x00';
  const boldOn = '\x1B\x45\x01';
  const boldOff = '\x1B\x45\x00';
  const feed = '\x0A\x0A\x0A';

  const lines = buildCustomerReceiptLines(orderReceipt, settings);
  let text = '';
  let currentAlign = null;
  let currentBold = false;

  for (const line of lines) {
    if (line.align !== currentAlign) {
      text += line.align === 'center' ? center : left;
      currentAlign = line.align;
    }
    if (Boolean(line.bold) !== currentBold) {
      text += line.bold ? boldOn : boldOff;
      currentBold = Boolean(line.bold);
    }
    text += line.text + '\n';
  }

  if (currentBold) text += boldOff;
  text += '\n' + feed;

  return text;
};

export const buildCustomerReceiptEscPos = (orderReceipt, settings) => {
  const init = '\x1B\x40';
  const setCodePage = '\x1B\x74\x00';
  return init + setCodePage + encodeCustomerReceiptBody(orderReceipt, settings);
};

export const buildCustomerReceiptEscPosBytes = async (
  orderReceipt,
  settings = {}
) => {
  const encoder = new TextEncoder();
  const initCenter = new Uint8Array([
    0x1b, 0x40, // ESC @ initialize printer
    0x1b, 0x74, 0x00, // ESC t 0 code page
    0x1b, 0x61, 0x01, // ESC a 1 center align for logo
  ]);

  const logoSrc = settings.profilePic || settings.profile_pic || '';
  const logoBytes = await buildEscPosLogoBytes(logoSrc, {
    targetWidth: 144,
    maxHeight: 160,
    threshold: 155,
  });

  const bodyBytes = encoder.encode(
    encodeCustomerReceiptBody(orderReceipt, settings)
  );

  return logoBytes
    ? concatBytes(initCenter, logoBytes, bodyBytes)
    : concatBytes(initCenter, bodyBytes);
};

export const buildKitchenTicketEscPos = (orderTicket) => {
  const init = '\x1B\x40';
  const center = '\x1B\x61\x01';
  const left = '\x1B\x61\x00';
  const boldOn = '\x1B\x45\x01';
  const boldOff = '\x1B\x45\x00';
  const feed = '\x0A\x0A\x0A';

  const { typeLabel, cleanAddress, customerPhone, isPickup } =
    getReceiptOrderDetails(orderTicket);

  let text = init + center + boldOn + '*** TIKET DAPUR / KOKI ***\n' + boldOff;
  text +=
    'ID: ' +
    orderTicket.id +
    ' | ' +
    new Date(orderTicket.date).toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    }) +
    '\n';
  text += DIVIDER_32 + '\n' + left;
  text += boldOn;
  wrapTextByWidth(
    `PEMESAN : ${(orderTicket.customerName || 'Pelanggan').toUpperCase()}`,
    RECEIPT_WIDTH
  ).forEach((l) => {
    text += l + '\n';
  });
  text += boldOff;

  wrapTextByWidth(`TIPE    : ${typeLabel}`, RECEIPT_WIDTH).forEach((l) => {
    text += l + '\n';
  });
  if (customerPhone) {
    wrapTextByWidth(`NO. WA  : ${customerPhone}`, RECEIPT_WIDTH).forEach((l) => {
      text += l + '\n';
    });
  }
  if (cleanAddress) {
    text += 'ALAMAT  :\n';
    wrapTextByWidth(cleanAddress, RECEIPT_WIDTH).forEach((l) => {
      text += l + '\n';
    });
  }
  if (orderTicket.deadlineAt) {
    text += boldOn;
    wrapTextByWidth(
      isPickup
        ? `JAM AMBIL: ${formatPickupDateTimeWib(orderTicket.deadlineAt)}`
        : `DEADLINE: ${formatDeadlineDateTime(orderTicket.deadlineAt)}`,
      RECEIPT_WIDTH
    ).forEach((l) => {
      text += l + '\n';
    });
    text += boldOff;
  }

  text += DIVIDER_32 + '\n';
  text += boldOn + 'QTY  NAMA MENU & CATATAN\n' + boldOff;

  (orderTicket.items || []).forEach((item) => {
    const qtyPrefix = `${item.qty}x  `;
    const wrappedName = wrapTextByWidth(
      item.name || 'Menu',
      RECEIPT_WIDTH - qtyPrefix.length
    );
    text += boldOn;
    wrappedName.forEach((line, idx) => {
      text += (idx === 0 ? qtyPrefix : ' '.repeat(qtyPrefix.length)) + line + '\n';
    });
    text += boldOff;
    if (item.note) {
      wrapTextByWidth(
        `CATATAN: ${item.note}`,
        RECEIPT_WIDTH - 4
      ).forEach((line) => {
        text += `    ${line}\n`;
      });
    }
  });

  text += DIVIDER_32 + '\n' + center;
  text += 'HARAP SEGERA DISIAPKAN!\n\n' + feed;

  return text;
};

export const sendEscPosToCharOrFallback = async (char, escPosPayload) => {
  if (!char) {
    window.print();
    return false;
  }
  try {
    const bytes =
      escPosPayload instanceof Uint8Array
        ? escPosPayload
        : new TextEncoder().encode(String(escPosPayload || ''));
    await writeEscPosBytes(char, bytes);
    return true;
  } catch {
    window.print();
    return false;
  }
};
