import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { flushSync } from 'react-dom';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import { supabase } from './supabase';
import Login from './Login';
import Header from './components/Header';
import KasirTab from './components/KasirTab';
import PesananTab from './components/PesananTab';
import RiwayatTab from './components/RiwayatTab';
import MenuTab from './components/MenuTab';
import LaporanTab from './components/LaporanTab';
import IncomingOrderAlertModal from './components/IncomingOrderAlertModal';
import {
  CheckoutModal,
  UnifiedReceiptModal,
  MenuFormModal,
  SettingsModal,
  ConfirmResetModal,
  SettlementModal,
  PdfReportModal,
} from './components/Modals';
import { getTodayFormattedDate } from './utils/formatters';
import {
  connectBluetoothDevice,
  buildCustomerReceiptEscPosBytes,
  buildKitchenTicketEscPos,
  sendEscPosToCharOrFallback,
} from './utils/bluetoothPrinter';
import { exportOrdersToExcel } from './utils/exportExcel';
import {
  isOjolSource,
  insertOjolOrdersWithFallback,
} from './utils/ojol';
import {
  DEFAULT_THEME,
  loadThemePrefs,
  saveThemePrefs,
  applyThemeToDocument,
} from './utils/theme';
import {
  DEFAULT_DISPLAY_PREFS,
  loadDisplayPrefs,
  saveDisplayPrefs,
  applyDisplayPrefsToDocument,
  playTouchFeedback,
} from './utils/displayPrefs';
import {
  loadOrderAlertEnabled,
  saveOrderAlertEnabled,
  unlockOrderAlertAudio,
  playOrderAlertRingtone,
  playOrderAlertTestSound,
  requestOrderAlertPermissions,
  showBrowserOrderNotification,
} from './utils/orderAlerts';

const VALID_TABS = ['pos', 'pesanan', 'riwayat', 'menu', 'laporan'];

const mapOrderRow = (o) => {
  const total = Number(o.total) || 0;
  const paymentStatus = o.payment_status || 'Lunas';
  const dpAmount =
    o.dp_amount !== null && o.dp_amount !== undefined
      ? Number(o.dp_amount) || 0
      : paymentStatus === 'Belum Bayar'
      ? 0
      : total;
  const remainingAmount =
    o.remaining_amount !== null && o.remaining_amount !== undefined
      ? Number(o.remaining_amount) || 0
      : paymentStatus === 'Belum Bayar'
      ? total
      : 0;

  const isOjol = isOjolSource(o.order_source);
  const hasPlatformFeeCol =
    o.platform_fee !== undefined && o.platform_fee !== null;
  const rawPlatformFee = hasPlatformFeeCol ? Number(o.platform_fee) || 0 : 0;
  const fallbackFee =
    isOjol && !hasPlatformFeeCol && Number(o.discount_amount) > 0
      ? Number(o.discount_amount) || 0
      : 0;
  const platformFee = rawPlatformFee > 0 ? rawPlatformFee : fallbackFee;
  const discountAmount =
    isOjol && fallbackFee > 0 ? 0 : Number(o.discount_amount) || 0;

  return {
    id: o.id,
    date: o.date,
    customerName: o.customer_name,
    customerPhone: o.customer_phone || '',
    address: o.address,
    orderSource: o.order_source || 'pos',
    deliveryFee: Number(o.delivery_fee) || 0,
    platformFee,
    paymentMethod:
      o.payment_method || (o.method === 'Bayar Nanti' ? '' : o.method || ''),
    items: o.items || [],
    subTotal: Number(o.sub_total) || 0,
    discountAmount,
    voucherCode: o.voucher_code || o.voucherCode || '',
    extraCharge: Number(o.extra_charge) || 0,
    total,
    method: o.method || o.payment_method || '',
    cashGiven: Number(o.cash_given) || 0,
    kembalian: Number(o.kembalian) || 0,
    status: o.status,
    deadlineAt: o.deadline_at || null,
    paymentStatus,
    dpAmount,
    remainingAmount,
    orderStatus: o.order_status || 'completed',
  };
};

export default function App() {
  const [activeTab, setActiveTab] = useState(() => {
    const saved = localStorage.getItem('pos_active_tab');
    return VALID_TABS.includes(saved) ? saved : 'pos';
  });

  useEffect(() => {
    localStorage.setItem('pos_active_tab', activeTab);
  }, [activeTab]);

  const [theme, setTheme] = useState(loadThemePrefs);
  const [displayPrefs, setDisplayPrefs] = useState(loadDisplayPrefs);
  const [orderAlertEnabled, setOrderAlertEnabled] = useState(loadOrderAlertEnabled);
  const [incomingOrderQueue, setIncomingOrderQueue] = useState([]);
  const alertedOrderIdsRef = useRef(new Set());

  useEffect(() => {
    saveOrderAlertEnabled(orderAlertEnabled);
  }, [orderAlertEnabled]);

  // Silently unlock AudioContext on first user gesture if alerts were saved as enabled
  useEffect(() => {
    if (!orderAlertEnabled) return undefined;
    const handleUnlock = () => {
      unlockOrderAlertAudio();
    };
    window.addEventListener('pointerdown', handleUnlock, { once: true });
    window.addEventListener('keydown', handleUnlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, [orderAlertEnabled]);

  // Repeating Web Audio ringtone every 3s while an incoming order alert popup is open
  useEffect(() => {
    if (incomingOrderQueue.length === 0 || !orderAlertEnabled) return undefined;
    playOrderAlertRingtone();
    const timer = setInterval(() => {
      playOrderAlertRingtone();
    }, 3000);
    return () => clearInterval(timer);
  }, [incomingOrderQueue.length, orderAlertEnabled]);

  useEffect(() => {
    applyThemeToDocument(theme);
    saveThemePrefs(theme);
  }, [theme]);

  useEffect(() => {
    applyDisplayPrefsToDocument(displayPrefs);
    saveDisplayPrefs(displayPrefs);
  }, [displayPrefs]);

  const handleUpdateTheme = useCallback((patch) => {
    setTheme((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUpdateDisplayPrefs = useCallback((patch) => {
    setDisplayPrefs((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleToggleThemeMode = useCallback(
    (event) => {
      const nextTheme = {
        ...theme,
        mode: theme.mode === 'dark' ? 'light' : 'dark',
      };

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (
        typeof document === 'undefined' ||
        typeof document.startViewTransition !== 'function' ||
        prefersReducedMotion
      ) {
        applyThemeToDocument(nextTheme);
        setTheme(nextTheme);
        return;
      }

      let x = window.innerWidth / 2;
      let y = window.innerHeight / 2;
      if (event) {
        if (event.clientX > 0 || event.clientY > 0) {
          x = event.clientX;
          y = event.clientY;
        } else if (event.currentTarget) {
          const rect = event.currentTarget.getBoundingClientRect();
          x = rect.left + rect.width / 2;
          y = rect.top + rect.height / 2;
        }
      }

      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      const transition = document.startViewTransition(() => {
        applyThemeToDocument(nextTheme);
        flushSync(() => {
          setTheme(nextTheme);
        });
      });

      transition.ready
        .then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${endRadius}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: 500,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              pseudoElement: '::view-transition-new(root)',
            }
          );
        })
        .catch(() => {});
    },
    [theme]
  );

  const [currentUser, setCurrentUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [menus, setMenus] = useState([]);
  const [orders, setOrders] = useState([]);
  const [categoriesRecords, setCategoriesRecords] = useState([]);
  const [categoriesList, setCategoriesList] = useState([
    'Makanan',
    'Minuman',
    'Tambahan',
  ]);
  const [settings, setSettings] = useState({
    storeName: 'Warung Cobek Geprek',
    phone: '0812-3456-7890',
    profilePic: '/pwa-192x192.png',
    qrisPic: '',
    bankName: 'BCA',
    bankAccount: '1234567890 a/n Bapak Geprek',
    isOpen: true,
  });

  const [toast, setToast] = useState(null);
  const showToast = useCallback((message, type = 'success') => {
    setToast({ id: Date.now(), message, type });
  }, []);

  const handleResetTheme = useCallback(() => {
    setTheme(DEFAULT_THEME);
    showToast('Tema dikembalikan ke pengaturan awal.', 'success');
  }, [showToast]);

  const handleResetDisplayPrefs = useCallback(() => {
    setDisplayPrefs({ ...DEFAULT_DISPLAY_PREFS });
    showToast('Setelan tampilan & kenyamanan dikembalikan ke standar.', 'success');
  }, [showToast]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const fetchSettings = useCallback(async () => {
    try {
      const { data } = await supabase.from('settings').select('*').single();
      if (data) {
        setSettings({
          storeName: data.store_name || 'Warung Cobek Geprek',
          phone: data.phone || '',
          profilePic: data.profile_pic || '/pwa-192x192.png',
          qrisPic: data.qris_pic || '',
          bankName: data.bank_name || '',
          bankAccount: data.bank_account || '',
          isOpen:
            data.is_open !== undefined && data.is_open !== null
              ? Boolean(data.is_open)
              : true,
        });
      }
    } catch {
      // Keep default settings if record is missing
    }
  }, []);

  const fetchCategories = useCallback(async () => {
    const { data, error } = await supabase
      .from('categories')
      .select('id, name')
      .order('id', { ascending: true });
    if (!error && data) {
      setCategoriesRecords(data);
      if (data.length > 0) {
        setCategoriesList(data.map((c) => c.name));
      } else {
        setCategoriesList([]);
      }
    }
  }, []);

  const fetchMenus = useCallback(async () => {
    const { data } = await supabase
      .from('menus')
      .select('*')
      .order('id', { ascending: true });
    if (data) {
      setMenus(
        data.map((m) => ({
          id: m.id,
          name: m.name,
          price: Number(m.price) || 0,
          category: m.category,
          image: m.image,
          isAvailable: m.is_available,
        }))
      );
    }
  }, []);

  const fetchOrders = useCallback(async () => {
    const { data } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });
    if (data) {
      data.forEach((o) => {
        if (o?.id) alertedOrderIdsRef.current.add(String(o.id));
      });
      setOrders(data.map(mapOrderRow));
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setCurrentUser(session?.user ?? null);
      setCheckingAuth(false);
    });

    const {
      data: { subscription: authSub },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setCurrentUser(session?.user ?? null);
    });

    void Promise.resolve().then(() => {
      fetchSettings();
      fetchCategories();
      fetchMenus();
      fetchOrders();
    });

    const ordersSubscription = supabase
      .channel('public:orders')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const newOrd = mapOrderRow(payload.new);
            setOrders((prev) => [
              newOrd,
              ...prev.filter((o) => o.id !== newOrd.id),
            ]);
            if (newOrd.orderSource === 'marketplace') {
              const orderKey = String(newOrd.id);
              if (!alertedOrderIdsRef.current.has(orderKey)) {
                alertedOrderIdsRef.current.add(orderKey);
                setIncomingOrderQueue((prev) =>
                  prev.some((o) => String(o.id) === orderKey)
                    ? prev
                    : [...prev, newOrd]
                );
                showToast(
                  `Pesanan ONLINE baru masuk dari ${newOrd.customerName || 'Pelanggan'}!`,
                  'success'
                );
                showBrowserOrderNotification(newOrd, {
                  onClick: () => {
                    setIncomingOrderQueue([]);
                    setActiveTab('pesanan');
                  },
                });
              }
            }
          } else if (payload.eventType === 'UPDATE') {
            const updated = mapOrderRow(payload.new);
            setOrders((prev) =>
              prev.map((o) => (o.id === updated.id ? updated : o))
            );
          } else if (payload.eventType === 'DELETE') {
            setOrders((prev) => prev.filter((o) => o.id !== payload.old.id));
          }
        }
      )
      .subscribe();

    const menusSubscription = supabase
      .channel('public:menus')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'menus' },
        () => {
          fetchMenus();
        }
      )
      .subscribe();

    return () => {
      authSub.unsubscribe();
      supabase.removeChannel(ordersSubscription);
      supabase.removeChannel(menusSubscription);
    };
  }, [fetchSettings, fetchCategories, fetchMenus, fetchOrders, showToast]);

  useEffect(() => {
    if (!currentUser) return;
    void Promise.resolve().then(() => {
      fetchSettings();
      fetchCategories();
      fetchMenus();
      fetchOrders();
    });
  }, [currentUser, fetchSettings, fetchCategories, fetchMenus, fetchOrders]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setShowSettingsModal(false);
    setCurrentUser(null);
  };

  const saveSettingsToCloud = async (newSettings, silent = false) => {
    const normalizedSettings = {
      ...newSettings,
      isOpen:
        newSettings.isOpen !== undefined ? Boolean(newSettings.isOpen) : true,
    };
    setSettings(normalizedSettings);
    const { error } = await supabase.from('settings').upsert({
      id: 1,
      store_name: normalizedSettings.storeName,
      phone: normalizedSettings.phone,
      profile_pic: normalizedSettings.profilePic,
      qris_pic: normalizedSettings.qrisPic,
      bank_name: normalizedSettings.bankName,
      bank_account: normalizedSettings.bankAccount,
      is_open: normalizedSettings.isOpen,
    });
    if (error) {
      showToast('Gagal menyimpan pengaturan: ' + error.message, 'error');
      return;
    }
    if (!silent) {
      showToast('Pengaturan warung berhasil disimpan.', 'success');
    }
  };

  const handleToggleStoreOpen = useCallback(
    async (nextIsOpen) => {
      const value = Boolean(nextIsOpen);
      const prevValue =
        settings.isOpen !== undefined ? Boolean(settings.isOpen) : true;
      setSettings((prev) => ({ ...prev, isOpen: value }));

      const { data, error } = await supabase
        .from('settings')
        .update({ is_open: value })
        .eq('id', 1)
        .select('id');

      if (error) {
        setSettings((prev) => ({ ...prev, isOpen: prevValue }));
        showToast('Gagal mengubah status warung: ' + error.message, 'error');
        return false;
      }

      if (!data || data.length === 0) {
        const { error: upsertError } = await supabase.from('settings').upsert({
          id: 1,
          store_name: settings.storeName,
          phone: settings.phone,
          profile_pic: settings.profilePic,
          qris_pic: settings.qrisPic,
          bank_name: settings.bankName,
          bank_account: settings.bankAccount,
          is_open: value,
        });
        if (upsertError) {
          setSettings((prev) => ({ ...prev, isOpen: prevValue }));
          showToast(
            'Gagal mengubah status warung: ' + upsertError.message,
            'error'
          );
          return false;
        }
      }

      showToast(
        value
          ? 'Status warung: Buka (Menerima Pesanan Online).'
          : 'Status warung: Tutup (Sementara Tidak Menerima Pesanan).',
        'success'
      );
      return true;
    },
    [settings, showToast]
  );

  // --- PWA INSTALL ---
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  useEffect(() => {
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () =>
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  const handleInstallPWA = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  // --- BLUETOOTH PRINTER ---
  const [btDevice, setBtDevice] = useState(null);
  const [btPrintChar, setBtPrintChar] = useState(null);
  const [btStatus, setBtStatus] = useState('Terputus');

  const handleConnectBluetooth = async () => {
    if (btDevice?.gatt?.connected && btPrintChar) {
      setBtStatus('Terhubung');
      return btPrintChar;
    }

    setBtStatus('Menghubungkan...');
    const res = await connectBluetoothDevice(btDevice, btPrintChar);
    if (!res.supported) {
      setBtStatus('Terputus');
      showToast('Browser ini belum mendukung Web Bluetooth API.', 'error');
      return null;
    }

    setBtDevice(res.device);
    setBtPrintChar(res.characteristic);
    setBtStatus(res.status);
    if (res.status === 'Terhubung') {
      showToast('Printer thermal Bluetooth terhubung.', 'success');
    }
    return res.characteristic;
  };

  const handlePrintCashierBT = async (orderReceipt) => {
    let char = btPrintChar;
    if (!char || !btDevice?.gatt?.connected) {
      char = await handleConnectBluetooth();
    }
    const payload = await buildCustomerReceiptEscPosBytes(
      orderReceipt,
      settings
    );
    await sendEscPosToCharOrFallback(char, payload);
  };

  const handlePrintKitchenBT = async (orderTicket) => {
    let char = btPrintChar;
    if (!char || !btDevice?.gatt?.connected) {
      char = await handleConnectBluetooth();
    }
    const text = buildKitchenTicketEscPos(orderTicket);
    await sendEscPosToCharOrFallback(char, text);
  };

  // --- STATE MODUL KASIR ---
  const [selectedCategoryTab, setSelectedCategoryTab] = useState('Semua');
  const [menuSearchQuery, setMenuSearchQuery] = useState('');
  const [cart, setCart] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [orderType, setOrderType] = useState('Di Tempat');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deadlineAt, setDeadlineAt] = useState('');
  const [discountType, setDiscountType] = useState('rp');
  const [discountValue, setDiscountValue] = useState(0);

  // --- STATE CHECKOUT, PELUNASAN & DUAL-TAB RECEIPT MODAL ---
  const [showCheckout, setShowCheckout] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('Tunai');
  const [cashGiven, setCashGiven] = useState(0);
  const [preOrderPaymentOption, setPreOrderPaymentOption] = useState('Lunas');
  const [dpAmount, setDpAmount] = useState(0);
  const [submittingOrder, setSubmittingOrder] = useState(false);

  const [settlementOrder, setSettlementOrder] = useState(null);
  const [submittingSettlement, setSubmittingSettlement] = useState(false);

  const [receiptModalOrder, setReceiptModalOrder] = useState(null);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [activeReceiptTab, setActiveReceiptTab] = useState('kasir');

  // --- STATE MODUL MENU & SETTINGS MODAL ---
  const [showMenuModal, setShowMenuModal] = useState(false);
  const [editingMenu, setEditingMenu] = useState(null);
  const [menuForm, setMenuForm] = useState({
    name: '',
    price: '',
    category: 'Makanan',
    image: '🍽️',
    isAvailable: true,
  });
  const [customCategoryInput, setCustomCategoryInput] = useState('');
  const [isCustomCategoryMode, setIsCustomCategoryMode] = useState(false);

  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [resetModalConfig, setResetModalConfig] = useState({
    isOpen: false,
    type: '',
    payload: null,
  });

  // --- STATE MODUL RIWAYAT ---
  const [historyStartDate, setHistoryStartDate] = useState(getTodayFormattedDate);
  const [historyEndDate, setHistoryEndDate] = useState(getTodayFormattedDate);
  const [historySearchQuery, setHistorySearchQuery] = useState('');
  const [selectedPaymentFilter, setSelectedPaymentFilter] = useState('ALL');

  // --- STATE MODUL LAPORAN & PDF PREVIEW ---
  const [reportFilter, setReportFilter] = useState('Hari Ini');
  const [reportStartDate, setReportStartDate] = useState(getTodayFormattedDate);
  const [reportEndDate, setReportEndDate] = useState(getTodayFormattedDate);
  const [reportPaymentFilter, setReportPaymentFilter] = useState('ALL');

  const [showPdfReportModal, setShowPdfReportModal] = useState(false);
  const [pdfModalData, setPdfModalData] = useState({
    orders: [],
    periodLabel: '',
    printedAtLabel: '',
  });

  // --- CART OPERATIONS ---
  const executeRemoveCartItem = (cartId) => {
    if (!cartId) return;
    setCart((prev) => prev.filter((item) => item.cartId !== cartId));
    setResetModalConfig({ isOpen: false, type: '', payload: null });
  };

  const executeClearCartOnly = () => {
    setCart([]);
    setCustomerName('');
    setDeliveryAddress('');
    setDeadlineAt('');
    setDiscountValue(0);
    setResetModalConfig({ isOpen: false, type: '', payload: null });
  };

  const addToCart = (menu) => {
    if (!menu.isAvailable) return;
    playTouchFeedback(displayPrefs.touchFeedback);
    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (item) => item.id === menu.id && item.note === ''
      );
      if (existingIndex >= 0) {
        return prev.map((item, idx) =>
          idx === existingIndex ? { ...item, qty: Number(item.qty) + 1 } : item
        );
      }
      return [
        ...prev,
        { ...menu, qty: 1, note: '', cartId: Date.now() + Math.random() },
      ];
    });
  };

  const updateQty = (cartId, delta) => {
    const targetItem = cart.find((item) => item.cartId === cartId);
    if (!targetItem) return;
    const currentQty = Number(targetItem.qty) || 1;
    const nextQty = currentQty + delta;

    if (nextQty <= 0) {
      if (displayPrefs.confirmDelete) {
        setResetModalConfig({
          isOpen: true,
          type: 'remove_cart_item',
          payload: targetItem,
        });
        return;
      }
      setCart((prev) => prev.filter((item) => item.cartId !== cartId));
      return;
    }

    playTouchFeedback(displayPrefs.touchFeedback);
    setCart((prev) =>
      prev.map((item) =>
        item.cartId === cartId ? { ...item, qty: nextQty } : item
      )
    );
  };

  const updateQtyDirect = (cartId, value) => {
    if (value !== '' && Number(value) > 0) {
      playTouchFeedback(displayPrefs.touchFeedback);
    }
    setCart((prev) =>
      prev.map((item) => (item.cartId === cartId ? { ...item, qty: value } : item))
    );
  };

  const updateItemNote = (cartId, note) => {
    setCart((prev) =>
      prev.map((item) => (item.cartId === cartId ? { ...item, note } : item))
    );
  };

  const removeFromCart = (cartId) => {
    if (displayPrefs.confirmDelete) {
      const targetItem = cart.find((item) => item.cartId === cartId);
      if (targetItem) {
        setResetModalConfig({
          isOpen: true,
          type: 'remove_cart_item',
          payload: targetItem,
        });
        return;
      }
    }
    setCart((prev) => prev.filter((item) => item.cartId !== cartId));
  };

  const clearCart = () => {
    if (displayPrefs.confirmDelete && cart.length > 0) {
      setResetModalConfig({
        isOpen: true,
        type: 'clear_cart',
        payload: null,
      });
      return;
    }
    executeClearCartOnly();
  };

  const subTotal = useMemo(
    () =>
      cart.reduce(
        (sum, item) => sum + item.price * (Number(item.qty) || 0),
        0
      ),
    [cart]
  );

  const calculatedDiscount = useMemo(() => {
    const val = Number(discountValue) || 0;
    if (val <= 0) return 0;
    if (discountType === 'percent') {
      return Math.round((subTotal * Math.min(val, 100)) / 100);
    }
    return Math.min(val, subTotal);
  }, [subTotal, discountType, discountValue]);

  const totalTagihan = Math.max(0, subTotal - calculatedDiscount);
  const dpNum = Math.max(0, Number(dpAmount) || 0);
  const checkoutDueNow =
    orderType === 'Pesanan'
      ? preOrderPaymentOption === 'Belum Bayar'
        ? 0
        : preOrderPaymentOption === 'DP'
        ? dpNum
        : totalTagihan
      : totalTagihan;
  const kembalian = cashGiven - checkoutDueNow;
  const isCashSufficient =
    (orderType === 'Pesanan' && preOrderPaymentOption === 'Belum Bayar') ||
    paymentMethod !== 'Tunai' ||
    cashGiven >= checkoutDueNow;

  const activePreOrderCount = useMemo(
    () => orders.filter((o) => o.orderStatus === 'active').length,
    [orders]
  );

  const filteredMenus = useMemo(() => {
    const q = menuSearchQuery.toLowerCase().trim();
    return menus.filter((m) => {
      const matchesCategory =
        selectedCategoryTab === 'Semua' || m.category === selectedCategoryTab;
      const matchesSearch = !q || m.name.toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [menus, selectedCategoryTab, menuSearchQuery]);

  // --- CHECKOUT & PESANAN VALIDATION ---
  const validateOrderFormBeforeCheckout = () => {
    if (orderType === 'Delivery' || orderType === 'Pesanan') {
      const trimmedName = customerName.trim();
      const isNameValid =
        Boolean(trimmedName) && trimmedName.toLowerCase() !== 'pelanggan';
      const isAddressValid = Boolean(deliveryAddress.trim());

      if (!isNameValid && !isAddressValid) {
        showToast(
          `Mohon isi nama pemesan (selain "Pelanggan") dan alamat untuk metode ${orderType}.`,
          'error'
        );
        return false;
      }
      if (!isNameValid) {
        showToast(
          `Nama pemesan wajib diisi (tidak boleh kosong atau "Pelanggan") untuk ${orderType}.`,
          'error'
        );
        return false;
      }
      if (!isAddressValid) {
        showToast(
          `Alamat wajib diisi untuk metode ${orderType}.`,
          'error'
        );
        return false;
      }
    }

    if (orderType === 'Pesanan') {
      if (!deadlineAt) {
        showToast(
          'Mohon tentukan Tanggal & Jam Deadline untuk Pesanan.',
          'error'
        );
        return false;
      }
      if (Number.isNaN(new Date(deadlineAt).getTime())) {
        showToast('Format Tanggal & Jam Deadline tidak valid.', 'error');
        return false;
      }
    }

    return true;
  };

  // --- CHECKOUT HANDLER ---
  const handleOpenCheckout = () => {
    if (!validateOrderFormBeforeCheckout()) return;
    setPreOrderPaymentOption('Lunas');
    setDpAmount(0);
    setPaymentMethod('Tunai');
    setCashGiven(totalTagihan);
    setShowCheckout(true);
  };

  const handleConfirmPay = async () => {
    if (cart.length === 0 || submittingOrder) return;
    if (!validateOrderFormBeforeCheckout()) return;

    const isPreOrderMode = orderType === 'Pesanan';
    if (isPreOrderMode && preOrderPaymentOption === 'DP') {
      if (dpNum <= 0 || dpNum >= totalTagihan) {
        showToast(
          'Nominal DP harus lebih besar dari Rp 0 dan kurang dari total tagihan.',
          'error'
        );
        return;
      }
    }
    if (!isCashSufficient) return;

    setSubmittingOrder(true);

    const nextNum =
      orders.reduce((max, o) => {
        const num = parseInt(String(o.id).replace(/[^0-9]/g, ''), 10);
        return !Number.isNaN(num) && num > max ? num : max;
      }, 1000) + 1;

    const finalCustomerName = customerName.trim() || 'Pelanggan';
    const finalAddress =
      orderType === 'Delivery' || orderType === 'Pesanan'
        ? `${orderType} - ${deliveryAddress.trim()}`
        : orderType;

    const finalPaymentStatus = isPreOrderMode ? preOrderPaymentOption : 'Lunas';
    const finalDpAmount =
      finalPaymentStatus === 'Lunas'
        ? totalTagihan
        : finalPaymentStatus === 'DP'
        ? dpNum
        : 0;
    const finalRemainingAmount =
      finalPaymentStatus === 'Lunas'
        ? 0
        : finalPaymentStatus === 'DP'
        ? Math.max(0, totalTagihan - dpNum)
        : totalTagihan;
    const finalMethod =
      finalPaymentStatus === 'Belum Bayar' ? 'Bayar Nanti' : paymentMethod;
    const finalCashGiven =
      finalPaymentStatus === 'Belum Bayar'
        ? 0
        : paymentMethod === 'Tunai'
        ? cashGiven
        : finalDpAmount;
    const finalKembalian =
      finalPaymentStatus === 'Belum Bayar'
        ? 0
        : paymentMethod === 'Tunai'
        ? Math.max(0, cashGiven - finalDpAmount)
        : 0;
    const finalOrderStatus = isPreOrderMode ? 'active' : 'completed';
    const finalDeadlineAt =
      isPreOrderMode && deadlineAt ? new Date(deadlineAt).toISOString() : null;

    const finalPaymentMethod =
      finalPaymentStatus === 'Belum Bayar' ? null : paymentMethod;
    const newOrder = {
      id: `ORD-${nextNum}`,
      date: new Date().toISOString(),
      customerName: finalCustomerName,
      customerPhone: '',
      address: finalAddress,
      orderSource: 'pos',
      deliveryFee: 0,
      paymentMethod: finalPaymentMethod || '',
      items: cart.map((i) => ({
        id: i.id,
        name: i.name,
        price: i.price,
        category: i.category,
        qty: Number(i.qty) || 1,
        note: i.note || '',
      })),
      subTotal,
      discountAmount: calculatedDiscount,
      extraCharge: 0,
      total: totalTagihan,
      method: finalMethod,
      cashGiven: finalCashGiven,
      kembalian: finalKembalian,
      status: 'Masuk',
      deadlineAt: finalDeadlineAt,
      paymentStatus: finalPaymentStatus,
      dpAmount: finalDpAmount,
      remainingAmount: finalRemainingAmount,
      orderStatus: finalOrderStatus,
    };

    const { error } = await supabase.from('orders').insert({
      id: newOrder.id,
      date: newOrder.date,
      customer_name: newOrder.customerName,
      customer_phone: null,
      address: newOrder.address,
      order_source: newOrder.orderSource,
      delivery_fee: newOrder.deliveryFee,
      payment_method: finalPaymentMethod,
      items: newOrder.items,
      sub_total: newOrder.subTotal,
      discount_amount: newOrder.discountAmount,
      extra_charge: newOrder.extraCharge,
      total: newOrder.total,
      method: newOrder.method,
      cash_given: newOrder.cashGiven,
      kembalian: newOrder.kembalian,
      status: newOrder.status,
      deadline_at: newOrder.deadlineAt,
      payment_status: newOrder.paymentStatus,
      dp_amount: newOrder.dpAmount,
      remaining_amount: newOrder.remainingAmount,
      order_status: newOrder.orderStatus,
    });

    setSubmittingOrder(false);

    if (error) {
      showToast('Gagal menyimpan transaksi: ' + error.message, 'error');
      return;
    }

    setOrders((prev) => [newOrder, ...prev.filter((o) => o.id !== newOrder.id)]);
    playTouchFeedback(displayPrefs.touchFeedback);
    setShowCheckout(false);
    setCart([]);
    setCustomerName('');
    setDeliveryAddress('');
    setDeadlineAt('');
    setDiscountValue(0);
    setCashGiven(0);
    setDpAmount(0);
    setPreOrderPaymentOption('Lunas');

    setReceiptModalOrder(newOrder);
    setActiveReceiptTab('kasir');
    setShowReceiptModal(true);
    showToast(
      isPreOrderMode
        ? `Pesanan ${newOrder.id} masuk ke antrean Pesanan Aktif`
        : `Transaksi ${newOrder.id} berhasil disimpan`,
      'success'
    );
  };

  const handleConfirmSettlement = async (
    order,
    { method, cashGiven: settleCash }
  ) => {
    if (!order || submittingSettlement) return;
    setSubmittingSettlement(true);

    const remaining = Math.max(
      0,
      Number(order.remainingAmount ?? order.total) || 0
    );
    const finalCashGiven = method === 'Tunai' ? settleCash : remaining;
    const finalKembalian =
      method === 'Tunai' ? Math.max(0, settleCash - remaining) : 0;

    const { error } = await supabase
      .from('orders')
      .update({
        payment_status: 'Lunas',
        dp_amount: order.total,
        remaining_amount: 0,
        method,
        payment_method: method,
        cash_given: finalCashGiven,
        kembalian: finalKembalian,
      })
      .eq('id', order.id);

    setSubmittingSettlement(false);

    if (error) {
      showToast('Gagal memproses pelunasan: ' + error.message, 'error');
      return;
    }

    setOrders((prev) =>
      prev.map((o) =>
        o.id === order.id
          ? {
              ...o,
              paymentStatus: 'Lunas',
              dpAmount: o.total,
              remainingAmount: 0,
              method,
              paymentMethod: method,
              cashGiven: finalCashGiven,
              kembalian: finalKembalian,
            }
          : o
      )
    );
    setSettlementOrder(null);
    playTouchFeedback(displayPrefs.touchFeedback);
    showToast(`Pelunasan pesanan ${order.id} berhasil disimpan.`, 'success');
  };

  const executeCompletePreOrder = async (orderId) => {
    if (!orderId) return;
    const { error } = await supabase
      .from('orders')
      .update({ order_status: 'completed' })
      .eq('id', orderId);

    if (error) {
      showToast('Gagal menandai pesanan selesai: ' + error.message, 'error');
      return;
    }

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId ? { ...o, orderStatus: 'completed' } : o
      )
    );
    setResetModalConfig({ isOpen: false, type: '', payload: null });
    showToast(`Pesanan ${orderId} ditandai selesai.`, 'success');
  };

  const handleOpenReceiptFromHistory = (order, initialTab = 'kasir') => {
    setReceiptModalOrder(order);
    setActiveReceiptTab(initialTab);
    setShowReceiptModal(true);
  };

  // --- MENU CRUD ---
  const handleOpenMenuModal = (menu = null) => {
    if (menu) {
      setEditingMenu(menu);
      setMenuForm({ ...menu });
      setIsCustomCategoryMode(false);
      setCustomCategoryInput('');
    } else {
      setEditingMenu(null);
      setMenuForm({
        name: '',
        price: '',
        category: categoriesList[0] || 'Makanan',
        image: '🍽️',
        isAvailable: true,
      });
      setIsCustomCategoryMode(false);
      setCustomCategoryInput('');
    }
    setShowMenuModal(true);
  };

  const handleSaveMenu = async () => {
    const trimmedName = (menuForm.name || '').trim();
    const numericPrice = Number(menuForm.price);
    if (!trimmedName || Number.isNaN(numericPrice) || numericPrice <= 0) {
      showToast('Nama menu dan harga (> 0) wajib diisi.', 'error');
      return;
    }

    let finalCategory = menuForm.category;
    if (isCustomCategoryMode && customCategoryInput.trim()) {
      finalCategory = customCategoryInput.trim();
      const { error: catErr } = await supabase
        .from('categories')
        .insert([{ name: finalCategory }]);
      if (!catErr) await fetchCategories();
    }

    if (editingMenu) {
      const { error } = await supabase
        .from('menus')
        .update({
          name: trimmedName,
          price: numericPrice,
          category: finalCategory,
          image: menuForm.image,
          is_available: menuForm.isAvailable,
        })
        .eq('id', editingMenu.id);

      if (error) {
        showToast('Gagal mengedit menu: ' + error.message, 'error');
        return;
      }
      showToast('Menu berhasil diperbarui.', 'success');
    } else {
      const { error } = await supabase.from('menus').insert([
        {
          name: trimmedName,
          price: numericPrice,
          category: finalCategory,
          image: menuForm.image,
          is_available: menuForm.isAvailable,
        },
      ]);

      if (error) {
        showToast('Gagal menambah menu: ' + error.message, 'error');
        return;
      }
      showToast('Menu baru berhasil ditambahkan.', 'success');
    }

    await fetchMenus();
    setShowMenuModal(false);
  };

  const handleDeleteMenu = async (id) => {
    const { error } = await supabase.from('menus').delete().eq('id', id);
    if (error) {
      showToast('Gagal menghapus menu: ' + error.message, 'error');
      return;
    }
    await fetchMenus();
    showToast('Menu dihapus.', 'success');
  };

  const toggleMenuAvailability = async (id, currentStatus) => {
    const { error } = await supabase
      .from('menus')
      .update({ is_available: !currentStatus })
      .eq('id', id);
    if (error) {
      showToast('Gagal mengubah status menu.', 'error');
      return;
    }
    await fetchMenus();
  };

  const handleAddCategory = useCallback(
    async (rawName) => {
      const trimmed = String(rawName || '').trim();
      if (!trimmed) return false;
      const exists = categoriesRecords.some(
        (c) => c.name.toLowerCase() === trimmed.toLowerCase()
      );
      if (exists) {
        showToast(`Kategori "${trimmed}" sudah ada.`, 'error');
        return false;
      }

      const { data, error } = await supabase
        .from('categories')
        .insert([{ name: trimmed }])
        .select('id, name')
        .single();

      if (error) {
        showToast('Gagal menambah kategori: ' + error.message, 'error');
        return false;
      }

      if (data) {
        setCategoriesRecords((prev) => [...prev, data]);
        setCategoriesList((prev) => [...prev, data.name]);
      } else {
        await fetchCategories();
      }
      showToast(`Kategori "${trimmed}" berhasil ditambahkan.`, 'success');
      return true;
    },
    [categoriesRecords, fetchCategories, showToast]
  );

  const handleRenameCategory = useCallback(
    async (cat, rawNewName) => {
      const oldName = cat.name;
      const newName = String(rawNewName || '').trim();
      if (!newName) return false;

      const duplicate = categoriesRecords.some(
        (c) =>
          c.id !== cat.id && c.name.toLowerCase() === newName.toLowerCase()
      );
      if (duplicate) {
        showToast(`Nama kategori "${newName}" sudah dipakai.`, 'error');
        return false;
      }

      const { error: catErr } = await supabase
        .from('categories')
        .update({ name: newName })
        .eq('id', cat.id);

      if (catErr) {
        showToast('Gagal mengubah nama kategori: ' + catErr.message, 'error');
        return false;
      }

      const { error: menuErr } = await supabase
        .from('menus')
        .update({ category: newName })
        .eq('category', oldName);

      if (menuErr) {
        showToast(
          'Kategori berubah, namun gagal menyinkronkan menu: ' +
            menuErr.message,
          'error'
        );
        await fetchCategories();
        await fetchMenus();
        return false;
      }

      const affectedCount = menus.filter((m) => m.category === oldName).length;
      setCategoriesRecords((prev) =>
        prev.map((c) => (c.id === cat.id ? { ...c, name: newName } : c))
      );
      setCategoriesList((prev) =>
        prev.map((name) => (name === oldName ? newName : name))
      );
      setMenus((prev) =>
        prev.map((m) =>
          m.category === oldName ? { ...m, category: newName } : m
        )
      );
      setSelectedCategoryTab((prev) => (prev === oldName ? newName : prev));

      showToast(
        affectedCount > 0
          ? `Kategori diubah ke "${newName}" (${affectedCount} menu ikut diperbarui).`
          : `Kategori diubah ke "${newName}".`,
        'success'
      );
      return true;
    },
    [
      categoriesRecords,
      menus,
      fetchCategories,
      fetchMenus,
      showToast,
      setSelectedCategoryTab,
    ]
  );

  const handleDeleteCategory = useCallback(
    async (cat) => {
      const usedCount = menus.filter((m) => m.category === cat.name).length;
      if (usedCount > 0) {
        showToast(
          'Pindahkan atau ubah kategori menu terlebih dahulu.',
          'error'
        );
        return false;
      }

      const { error } = await supabase
        .from('categories')
        .delete()
        .eq('id', cat.id);

      if (error) {
        showToast('Gagal menghapus kategori: ' + error.message, 'error');
        return false;
      }

      setCategoriesRecords((prev) => prev.filter((c) => c.id !== cat.id));
      setCategoriesList((prev) => prev.filter((name) => name !== cat.name));
      setSelectedCategoryTab((prev) => (prev === cat.name ? 'Semua' : prev));

      showToast(`Kategori "${cat.name}" berhasil dihapus.`, 'success');
      return true;
    },
    [menus, showToast, setSelectedCategoryTab]
  );

  const handleImageUpload = (e, callback) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (uploadEvent) => {
      callback(uploadEvent.target.result);
    };
    reader.readAsDataURL(file);
  };

  // --- DELETE / RESET EXECUTION ---
  const executeClearTransactions = async () => {
    await supabase.from('orders').delete().neq('id', '');
    setOrders([]);
    setCart([]);
    setResetModalConfig({ isOpen: false, type: '', payload: null });
    showToast('Semua riwayat transaksi telah dibersihkan.', 'success');
  };

  const executeFactoryReset = async () => {
    const emptySettings = {
      storeName: '',
      phone: '',
      profilePic: '/pwa-192x192.png',
      qrisPic: '',
      bankName: '',
      bankAccount: '',
      isOpen: true,
    };
    await supabase.from('orders').delete().neq('id', '');
    await supabase.from('menus').delete().neq('id', 0);
    await saveSettingsToCloud(emptySettings, true);

    setOrders([]);
    setMenus([]);
    setCart([]);
    setResetModalConfig({ isOpen: false, type: '', payload: null });
    showToast('Aplikasi berhasil di-reset total.', 'success');
  };

  const executeDeleteSingleOrder = async (orderId) => {
    await supabase.from('orders').delete().eq('id', orderId);
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
    setResetModalConfig({ isOpen: false, type: '', payload: null });
    showToast(`Order ${orderId} dihapus.`, 'success');
  };

  // --- EXPORT & PDF PREVIEW HANDLERS ---
  const handleExportExcelReport = (activeOrders, periodLabel) => {
    exportOrdersToExcel({
      ordersToExport: activeOrders,
      settings,
      periodLabel,
      paymentFilter: reportPaymentFilter,
    });
    showToast('File laporan Excel (.XLSX) diunduh.', 'success');
  };

  const handleOpenPdfPreview = (activeOrders, periodLabel) => {
    setPdfModalData({
      orders: activeOrders,
      periodLabel,
      printedAtLabel: new Date().toLocaleString('id-ID'),
    });
    setShowPdfReportModal(true);
  };

  const handleSaveOjolOrders = async (
    rows,
    { mode = 'manual', platformLabel = 'Ojol', duplicateCount = 0 } = {}
  ) => {
    if (!Array.isArray(rows) || rows.length === 0) return false;
    const { data, error } = await insertOjolOrdersWithFallback(supabase, rows);
    if (error) {
      showToast('Gagal menyimpan rekap ojol: ' + error.message, 'error');
      return false;
    }

    const mappedNew = (data || rows).map(mapOrderRow);
    setOrders((prev) => {
      const existingIds = new Set(mappedNew.map((o) => o.id));
      return [...mappedNew, ...prev.filter((o) => !existingIds.has(o.id))].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );
    });

    if (mode === 'import') {
      const dupText =
        duplicateCount > 0 ? ` (${duplicateCount} duplikat dilewati)` : '';
      showToast(
        `${mappedNew.length} transaksi ${platformLabel} berhasil diimpor${dupText}.`,
        'success'
      );
    } else {
      showToast(
        `Rekap harian ${platformLabel} berhasil disimpan ke Laporan.`,
        'success'
      );
    }
    return true;
  };

  if (checkingAuth) return null;

  if (!currentUser) {
    return (
      <Login
        onLoginSuccess={(usr) => setCurrentUser(usr)}
        storeName={settings.storeName}
        logoPic={settings.profilePic}
      />
    );
  }

  return (
    <div className="h-[100dvh] w-full bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 flex flex-col overflow-hidden transition-colors">
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        activePreOrderCount={activePreOrderCount}
        settings={settings}
        theme={theme}
        onToggleThemeMode={handleToggleThemeMode}
        btStatus={btStatus}
        onConnectBluetooth={handleConnectBluetooth}
        orderAlertEnabled={orderAlertEnabled}
        onToggleOrderAlert={async () => {
          if (orderAlertEnabled) {
            setOrderAlertEnabled(false);
            showToast('Notifikasi suara pesanan dimatikan.', 'success');
            return;
          }
          setOrderAlertEnabled(true);
          const perm = await requestOrderAlertPermissions();
          playOrderAlertTestSound();
          if (perm === 'denied') {
            showToast(
              'Suara pesanan aktif! (Izin notifikasi browser diblokir di pengaturan)',
              'success'
            );
          } else {
            showToast('Notifikasi & suara pesanan aktif!', 'success');
          }
        }}
        onOpenSettings={() => setShowSettingsModal(true)}
        deferredPrompt={deferredPrompt}
        onInstallPWA={handleInstallPWA}
      />

      <main className="max-w-[1600px] w-full mx-auto px-3 sm:px-6 py-3 sm:py-4 flex-1 overflow-hidden">
        {activeTab === 'pos' && (
          <KasirTab
            menus={menus}
            filteredMenus={filteredMenus}
            categoriesList={categoriesList}
            selectedCategoryTab={selectedCategoryTab}
            setSelectedCategoryTab={setSelectedCategoryTab}
            menuSearchQuery={menuSearchQuery}
            setMenuSearchQuery={setMenuSearchQuery}
            cart={cart}
            onAddToCart={addToCart}
            onUpdateQty={updateQty}
            onUpdateQtyDirect={updateQtyDirect}
            onUpdateItemNote={updateItemNote}
            onRemoveFromCart={removeFromCart}
            onClearCart={clearCart}
            customerName={customerName}
            setCustomerName={setCustomerName}
            orderType={orderType}
            setOrderType={setOrderType}
            deliveryAddress={deliveryAddress}
            setDeliveryAddress={setDeliveryAddress}
            deadlineAt={deadlineAt}
            setDeadlineAt={setDeadlineAt}
            discountType={discountType}
            setDiscountType={setDiscountType}
            discountValue={discountValue}
            setDiscountValue={setDiscountValue}
            subTotal={subTotal}
            calculatedDiscount={calculatedDiscount}
            totalTagihan={totalTagihan}
            onOpenCheckout={handleOpenCheckout}
            theme={theme}
            displayPrefs={displayPrefs}
          />
        )}

        {activeTab === 'pesanan' && (
          <PesananTab
            orders={orders}
            onOpenSettlement={(order) => setSettlementOrder(order)}
            onOpenReceiptModal={handleOpenReceiptFromHistory}
            onRequestCompleteOrder={(order) =>
              setResetModalConfig({
                isOpen: true,
                type: 'complete_order',
                payload: order,
              })
            }
            displayPrefs={displayPrefs}
          />
        )}

        {activeTab === 'riwayat' && (
          <RiwayatTab
            orders={orders}
            historyStartDate={historyStartDate}
            setHistoryStartDate={setHistoryStartDate}
            historyEndDate={historyEndDate}
            setHistoryEndDate={setHistoryEndDate}
            historySearchQuery={historySearchQuery}
            setHistorySearchQuery={setHistorySearchQuery}
            selectedPaymentFilter={selectedPaymentFilter}
            setSelectedPaymentFilter={setSelectedPaymentFilter}
            onOpenReceiptModal={handleOpenReceiptFromHistory}
            onDeleteOrder={(order) =>
              setResetModalConfig({
                isOpen: true,
                type: 'single',
                payload: order,
              })
            }
            displayPrefs={displayPrefs}
          />
        )}

        {activeTab === 'menu' && (
          <MenuTab
            menus={menus}
            categoriesList={categoriesList}
            categoriesRecords={categoriesRecords}
            onOpenMenuModal={handleOpenMenuModal}
            onToggleMenuAvailability={toggleMenuAvailability}
            onDeleteMenu={handleDeleteMenu}
            onAddCategory={handleAddCategory}
            onRenameCategory={handleRenameCategory}
            onDeleteCategory={handleDeleteCategory}
            onRefreshCategories={fetchCategories}
            displayPrefs={displayPrefs}
          />
        )}

        {activeTab === 'laporan' && (
          <LaporanTab
            orders={orders}
            reportFilter={reportFilter}
            setReportFilter={setReportFilter}
            reportStartDate={reportStartDate}
            setReportStartDate={setReportStartDate}
            reportEndDate={reportEndDate}
            setReportEndDate={setReportEndDate}
            reportPaymentFilter={reportPaymentFilter}
            setReportPaymentFilter={setReportPaymentFilter}
            onExportExcel={handleExportExcelReport}
            onOpenPdfPreview={handleOpenPdfPreview}
            onSaveOjolOrders={handleSaveOjolOrders}
            onShowToast={showToast}
          />
        )}
      </main>

      {/* MODALS */}
      <CheckoutModal
        isOpen={showCheckout}
        onClose={() => setShowCheckout(false)}
        customerName={customerName}
        orderType={orderType}
        deliveryAddress={deliveryAddress}
        deadlineAt={deadlineAt}
        totalTagihan={totalTagihan}
        calculatedDiscount={calculatedDiscount}
        paymentMethod={paymentMethod}
        setPaymentMethod={setPaymentMethod}
        cashGiven={cashGiven}
        setCashGiven={setCashGiven}
        kembalian={kembalian}
        isCashSufficient={isCashSufficient}
        preOrderPaymentOption={preOrderPaymentOption}
        setPreOrderPaymentOption={setPreOrderPaymentOption}
        dpAmount={dpAmount}
        setDpAmount={setDpAmount}
        settings={settings}
        submittingOrder={submittingOrder}
        onConfirmPay={handleConfirmPay}
        displayPrefs={displayPrefs}
      />

      <SettlementModal
        isOpen={Boolean(settlementOrder)}
        order={settlementOrder}
        settings={settings}
        submitting={submittingSettlement}
        onClose={() => setSettlementOrder(null)}
        onConfirmSettlement={handleConfirmSettlement}
        displayPrefs={displayPrefs}
      />

      <UnifiedReceiptModal
        isOpen={showReceiptModal}
        order={receiptModalOrder}
        activeTab={activeReceiptTab}
        setActiveTab={setActiveReceiptTab}
        settings={settings}
        onClose={() => {
          setShowReceiptModal(false);
          setReceiptModalOrder(null);
        }}
        onPrintCashierBT={handlePrintCashierBT}
        onPrintKitchenBT={handlePrintKitchenBT}
      />

      <MenuFormModal
        isOpen={showMenuModal}
        editingMenu={editingMenu}
        menuForm={menuForm}
        setMenuForm={setMenuForm}
        categoriesList={categoriesList}
        isCustomCategoryMode={isCustomCategoryMode}
        setIsCustomCategoryMode={setIsCustomCategoryMode}
        customCategoryInput={customCategoryInput}
        setCustomCategoryInput={setCustomCategoryInput}
        onImageUpload={handleImageUpload}
        onSave={handleSaveMenu}
        onClose={() => setShowMenuModal(false)}
      />

      <SettingsModal
        isOpen={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
        settings={settings}
        onSaveSettings={saveSettingsToCloud}
        onToggleStoreOpen={handleToggleStoreOpen}
        onImageUpload={handleImageUpload}
        onRequestReset={(type) => {
          setShowSettingsModal(false);
          setResetModalConfig({ isOpen: true, type, payload: null });
        }}
        onLogout={handleLogout}
        theme={theme}
        onUpdateTheme={handleUpdateTheme}
        onResetTheme={handleResetTheme}
        displayPrefs={displayPrefs}
        onUpdateDisplayPrefs={handleUpdateDisplayPrefs}
        onResetDisplayPrefs={handleResetDisplayPrefs}
        btStatus={btStatus}
        onConnectBluetooth={handleConnectBluetooth}
        userEmail={currentUser?.email}
        onShowToast={showToast}
      />

      <ConfirmResetModal
        config={resetModalConfig}
        onCancel={() =>
          setResetModalConfig({ isOpen: false, type: '', payload: null })
        }
        onConfirm={
          resetModalConfig.type === 'factory'
            ? executeFactoryReset
            : resetModalConfig.type === 'transactions'
            ? executeClearTransactions
            : resetModalConfig.type === 'complete_order'
            ? () => executeCompletePreOrder(resetModalConfig.payload?.id)
            : resetModalConfig.type === 'remove_cart_item'
            ? () => executeRemoveCartItem(resetModalConfig.payload?.cartId)
            : resetModalConfig.type === 'clear_cart'
            ? executeClearCartOnly
            : () => executeDeleteSingleOrder(resetModalConfig.payload?.id)
        }
      />

      <PdfReportModal
        isOpen={showPdfReportModal}
        onClose={() => setShowPdfReportModal(false)}
        orders={pdfModalData.orders}
        periodLabel={pdfModalData.periodLabel}
        paymentFilter={reportPaymentFilter}
        setPaymentFilter={setReportPaymentFilter}
        settings={settings}
        printedAtLabel={pdfModalData.printedAtLabel}
      />

      <IncomingOrderAlertModal
        queue={incomingOrderQueue}
        soundEnabled={orderAlertEnabled}
        onViewOrders={() => {
          setIncomingOrderQueue([]);
          setActiveTab('pesanan');
        }}
        onDismissCurrent={() => {
          setIncomingOrderQueue((prev) => prev.slice(1));
        }}
      />

      {/* TOAST NOTIFICATION (POJOK KANAN BAWAH) */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-5 right-5 z-[90] max-w-sm no-print">
          <div
            className={`px-4 py-3 rounded-2xl shadow-xl border flex items-center gap-2.5 text-xs font-bold ${
              toast.type === 'error'
                ? 'bg-red-600 border-red-700 text-white'
                : 'bg-emerald-600 border-emerald-700 text-white'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle size={16} className="flex-shrink-0" />
            ) : (
              <CheckCircle2 size={16} className="flex-shrink-0" />
            )}
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="ml-1 opacity-80 hover:opacity-100 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}