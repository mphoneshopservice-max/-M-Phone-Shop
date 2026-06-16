/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { 
  Search, 
  ShoppingCart, 
  Trash2, 
  Check, 
  Package, 
  ChevronRight, 
  ShoppingBag,
  Clock,
  Send,
  MessageSquare,
  AlertTriangle,
  History,
  CheckCircle2,
  AlertCircle,
  QrCode,
  User,
  ChevronLeft,
  X,
  Bell,
  Sparkles,
  ArrowRight,
  RefreshCw,
  Layers,
  CheckSquare,
  Square
} from 'lucide-react';
import { Product, OrderRequest, Category, CATEGORIES, RequestItem, BranchName, RequestStatus, getProductUnit } from '../types';
import { playNotificationSound } from './AudioNotification';

interface BranchPortalProps {
  branchName: BranchName;
  products: Product[];
  orders: OrderRequest[];
  onAddOrderRequest: (items: RequestItem[], remarks: string, requesterName: string) => void;
  onConfirmReceipt: (orderId: string) => void;
  onSendRestockAlert: (product: Product, branch: string) => void;
}

export default function BranchPortal({
  branchName,
  products,
  orders,
  onAddOrderRequest,
  onConfirmReceipt,
  onSendRestockAlert
}: BranchPortalProps) {
  // Mobile Bottom Navigation Tabs: 'home' | 'shop' | 'cart' | 'notifications' | 'account'
  const [activeTab, setActiveTab] = useState<'home' | 'shop' | 'cart' | 'notifications' | 'account'>('home');
  
  // Search & Filtering
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<Category | 'ทั้งหมด'>('ทั้งหมด');

  // Shopping Cart state: { [productId]: { quantity: number; remarks: string; customItem?: any } }
  const [cart, setCart] = useState<Record<string, { quantity: number; remarks: string; customItem?: any }>>({});
  const [cartRemarks, setCartRemarks] = useState('');
  const [requesterName, setRequesterName] = useState(() => localStorage.getItem('lastRequesterName') || '');
  const [checkoutError, setCheckoutError] = useState('');

  // Special custom item request states
  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customModel, setCustomModel] = useState('');
  const [customCategory, setCustomCategory] = useState<Category>('อุปกรณ์เสริม');
  const [customQty, setCustomQty] = useState(1);
  const [customRemarks, setCustomRemarks] = useState('');
  const [customError, setCustomError] = useState('');
  
  // Checkout success view triggers
  const [checkoutSuccessOrder, setCheckoutSuccessOrder] = useState<{ id: string; timestamp: string } | null>(null);

  // Bottom Sheet target
  const [bottomSheetProduct, setBottomSheetProduct] = useState<Product | null>(null);
  const [bottomSheetQty, setBottomSheetQty] = useState(1);
  const [bottomSheetRemarks, setBottomSheetRemarks] = useState('');

  // Barcode / QR Scanner Simulator Overlay
  const [showScanner, setShowScanner] = useState(false);
  const [scannerStatus, setScannerStatus] = useState<'idle' | 'scanning' | 'success'>('idle');

  // Map Category to beautiful emoji icons
  const categoryEmojis: Record<Category, string> = {
    'โทรศัพท์': '📱',
    'แท็บเล็ต': '💻',
    'สายชาร์จ': '🔌',
    'หัวชาร์จ': '⚡',
    'Power Bank': '🔋',
    'ฟิล์มกระจก': '🛡️',
    'ฟิล์มไฮโดรเจล': '🧪',
    'Memory Card': '💾',
    'Case โทรศัพท์': '📦',
    'ซิมการ์ด': '📶',
    'ซิมรายเดือน': '📅',
    'ของแถม': '🎁',
    'อุปกรณ์เสริม': '🎧'
  };

  // Filter products based on live search & category selection
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const q = searchQuery.toLowerCase().trim();
      const matchSearch = 
        p.name.toLowerCase().includes(q) ||
        p.model.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        // Barcode / QR Match simulation using ID or names
        (p.id.toLowerCase() === q) ||
        p.category.toLowerCase().includes(q);
      const matchCategory = selectedCategory === 'ทั้งหมด' || p.category === selectedCategory;
      return matchSearch && matchCategory;
    });
  }, [products, searchQuery, selectedCategory]);

  // Sync bottom sheet quantities when stock updates or selected product changes
  useEffect(() => {
    if (bottomSheetProduct) {
      setBottomSheetQty(1);
      setBottomSheetRemarks(cart[bottomSheetProduct.id]?.remarks || '');
    }
  }, [bottomSheetProduct]);

  // Handle quantity adjustments
  const handleCartQtyUpdate = (productId: string, newQty: number, maxQty: number) => {
    if (newQty <= 0) {
      setCart(prev => {
        const copy = { ...prev };
        delete copy[productId];
        return copy;
      });
      playNotificationSound('alert');
      return;
    }
    if (newQty > maxQty) {
      return; // Stock block limit
    }
    setCart(prev => ({
      ...prev,
      [productId]: { ...prev[productId], quantity: newQty }
    }));
  };

  const handleAddToCart = () => {
    if (!bottomSheetProduct) return;
    if (bottomSheetProduct.quantity <= 0) return;

    const validatedQty = Math.min(bottomSheetQty, bottomSheetProduct.quantity);
    if (validatedQty <= 0) return;

    setCart(prev => ({
      ...prev,
      [bottomSheetProduct.id]: {
        quantity: validatedQty,
        remarks: bottomSheetRemarks
      }
    }));

    setBottomSheetProduct(null);
    playNotificationSound('success');
  };

  const handleAddCustomProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) {
      setCustomError('กรุณากรอกระบุชื่อสินค้า!');
      return;
    }
    if (!customModel.trim()) {
      setCustomError('กรุณากรอกระบุรุ่นสินค้า!');
      return;
    }
    if (customQty <= 0) {
      setCustomError('กรุณากรอกระบุจำนวนพัสดุ!');
      return;
    }

    const newCustomId = `CUSTOM-${Date.now()}`;
    const customItemData = {
      name: customName.trim(),
      model: customModel.trim(),
      category: customCategory,
    };

    setCart(prev => ({
      ...prev,
      [newCustomId]: {
        quantity: customQty,
        remarks: customRemarks.trim() || undefined,
        customItem: customItemData
      }
    }));

    setIsCustomModalOpen(false);
    playNotificationSound('success');

    // Reset fields
    setCustomName('');
    setCustomModel('');
    setCustomCategory('อุปกรณ์เสริม');
    setCustomQty(1);
    setCustomRemarks('');
    setCustomError('');
  };

  // Calculate cart counts
  const cartItemCount = useMemo(() => {
    return Object.keys(cart).length;
  }, [cart]);

  const totalItemQty = useMemo(() => {
    return (Object.values(cart) as Array<{ quantity: number; remarks: string }>).reduce((sum, item) => sum + item.quantity, 0);
  }, [cart]);

  // Filter orders related to this branch
  const branchOrders = useMemo(() => {
    return orders
      .filter((o) => o.branchName === branchName)
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [orders, branchName]);

  // Extract recent events for chat-like notifications feed
  const orderLogsFeed = useMemo(() => {
    const feed: Array<{ id: string; orderId: string; status: RequestStatus; timestamp: string; itemsSummary: string }> = [];
    branchOrders.forEach(o => {
      // Create a status change simulated event if historical
      feed.push({
        id: `${o.id}-${o.status}`,
        orderId: o.id,
        status: o.status,
        timestamp: o.timestamp,
        itemsSummary: o.items.map(i => `${i.name} (${i.quantity} ${getProductUnit(i.category)})`).join(', ')
      });
    });
    return feed;
  }, [branchOrders]);

  // Submit order request
  const handleCheckoutSubmit = () => {
    if (!requesterName.trim()) {
      setCheckoutError('กรุณากรอกระบุชื่อผู้เบิกของก่อนส่งคำขอ!');
      playNotificationSound('alert');
      return;
    }

    setCheckoutError('');

    const itemsToSubmit: RequestItem[] = (Object.entries(cart) as Array<[string, { quantity: number; remarks: string; customItem?: any }]>).map(([pId, details]) => {
      if (details.customItem) {
        return {
          productId: pId,
          name: details.customItem.name,
          model: details.customItem.model,
          category: details.customItem.category,
          quantity: details.quantity,
          remarks: details.remarks || undefined
        };
      }
      
      const product = products.find(p => p.id === pId);
      return {
        productId: pId,
        name: product ? product.name : 'พัสดุจัดหาพิเศษ',
        model: product ? product.model : 'สั่งเบิกนอกรายการ',
        category: product ? product.category : 'อุปกรณ์เสริม',
        quantity: details.quantity,
        remarks: details.remarks || undefined
      };
    });

    if (itemsToSubmit.length === 0) return;

    // Save requester's name to localStorage
    localStorage.setItem('lastRequesterName', requesterName.trim());

    // Call upstream trigger
    onAddOrderRequest(itemsToSubmit, cartRemarks, requesterName.trim());

    // Capture simulated details for checkout success screen
    // Generate order ID match (or grab latest generated)
    const localDateStr = new Date().toISOString().split('T')[0].replace(/-/g, '');
    const todaysOrders = orders.filter(o => o.id.startsWith(`REQ-${localDateStr}`));
    const nextSeqIndex = todaysOrders.length + 1;
    const nextId = `REQ-${localDateStr}-${String(nextSeqIndex).padStart(4, '0')}`;

    setCheckoutSuccessOrder({
      id: nextId,
      timestamp: new Date().toISOString()
    });

    setCart({});
    setCartRemarks('');
  };

  // Simulate barcode scanner success
  const simulateScan = (barcode: string) => {
    setScannerStatus('scanning');
    playNotificationSound('alert');
    
    setTimeout(() => {
      setSearchQuery(barcode);
      setSelectedCategory('ทั้งหมด');
      setScannerStatus('success');
      playNotificationSound('success');
      
      setTimeout(() => {
        setShowScanner(false);
        setScannerStatus('idle');
        setActiveTab('shop'); // Navigate to shop to see the scanned product!
      }, 700);
    }, 1200);
  };

  return (
    <div className="relative max-w-[480px] mx-auto min-h-[720px] bg-zinc-950 text-white rounded-[40px] border-[10px] border-zinc-900 shadow-2xl overflow-hidden flex flex-col font-sans" id="mobile-viewport-container">
      
      {/* STATUS BAR (Dynamic Mobile UI Decoration) */}
      <div className="bg-zinc-950 shrink-0 px-6 pt-3 pb-2 flex justify-between items-center text-[11px] font-bold text-zinc-400 select-none border-b border-zinc-900">
        <span className="font-sans">09:41 น.</span>
        <div className="w-24 h-4 rounded-full bg-zinc-900/80 mx-2 border border-zinc-800/10 flex items-center justify-center shrink-0">
          <div className="w-12 h-1.5 rounded-full bg-zinc-800"></div>
        </div>
        <div className="flex items-center space-x-1.5 font-mono">
          <span className="text-[9px] text-emerald-500 bg-emerald-950/40 px-1 py-0.2 rounded border border-emerald-900/50">WiFi 5G</span>
          <span className="text-zinc-500">100%</span>
        </div>
      </div>

      {/* HEADER LOGO GREETINGS */}
      <div className="bg-zinc-950 text-white pt-4 px-5 pb-3 border-b border-zinc-900 shrink-0">
        <div className="flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <div className="w-3.5 h-3.5 rounded-full bg-red-650 animate-pulse"></div>
            <div>
              <h2 className="text-sm font-black tracking-widest uppercase text-red-500 font-mono">
                {branchName}
              </h2>
              <p className="text-[10px] text-zinc-400 font-semibold leading-none mt-0.5">พนักงานหน้าร้านประจำการแล้ว</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            {cartItemCount > 0 && (
              <button 
                onClick={() => setActiveTab('cart')}
                className="relative p-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-red-600 transition-colors"
                id="header-shortcut-cart"
              >
                <ShoppingCart className="w-4 h-4 text-red-500" />
                <span className="absolute -top-1 -right-1 w-4.5 h-4.5 bg-red-600 text-[10px] flex items-center justify-center rounded-full font-bold">
                  {cartItemCount}
                </span>
              </button>
            )}
            <button 
              onClick={() => {
                setShowScanner(true);
                setScannerStatus('idle');
              }}
              className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-850 text-zinc-300"
              title="เปิดกล้องสแกนบาร์โค้ด"
              id="header-scanner-btn"
            >
              <QrCode className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* RENDER ACTIVE TABS VIEWPORT */}
      <div className="flex-1 overflow-y-auto pb-20 p-4 bg-zinc-950" id="mobile-tab-viewport">
        
        {/* CHECKOUT SUCCESS OVERLAY SCREEN */}
        {checkoutSuccessOrder && (
          <div className="absolute inset-0 bg-zinc-950 z-50 flex flex-col items-center justify-center p-6 text-center animate-fade-in" id="checkout-success-portal">
            <div className="w-20 h-20 rounded-full bg-emerald-600/10 border-2 border-emerald-500 flex items-center justify-center mb-6 animate-bounce">
              <Check className="w-10 h-10 text-emerald-400" />
            </div>

            <span className="text-[10px] font-black uppercase text-emerald-500 tracking-widest bg-emerald-950/60 border border-emerald-900/50 px-3 py-1 rounded-full font-mono">
              SUCCESSFUL
            </span>

            <h2 className="text-2xl font-black text-white mt-4 uppercase">ส่งคำขอสำเร็จ!</h2>
            <p className="text-xs text-zinc-400 mt-2 max-w-xs leading-relaxed">
              หมายเลขคำขอจัดเบิกเข้าระบบคลังสินค้ากลางเรียบร้อย เจ้าหน้าที่จะได้รับสัญญาณแจ้งเตือนสีแดงและดำเนินการทันที
            </p>

            <div className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl p-4 my-6 text-left">
              <div className="flex justify-between items-center border-b border-zinc-850 pb-2 mb-2">
                <span className="text-[10px] text-zinc-400 font-bold uppercase">หมายเลขคำขอ</span>
                <span className="text-xs font-mono font-black text-red-500">{checkoutSuccessOrder.id}</span>
              </div>
              <div className="flex justify-between items-center text-[11px]">
                <span className="text-zinc-500 font-bold uppercase">สถานะรับคำสั่ง</span>
                <span className="text-yellow-500 font-extrabold bg-yellow-950/30 px-2 py-0.5 rounded border border-yellow-900/30">⏳ รออนุมัติ</span>
              </div>
              <div className="flex justify-between items-center text-[11px] mt-2">
                <span className="text-zinc-500 font-bold uppercase">เวลาส่งรายการ</span>
                <span className="text-zinc-300 font-mono">{new Date(checkoutSuccessOrder.timestamp).toLocaleTimeString()} น.</span>
              </div>
            </div>

            <button
              id="success-btn-dismiss"
              onClick={() => {
                setCheckoutSuccessOrder(null);
                setActiveTab('home');
              }}
              className="w-full py-4 bg-red-600 hover:bg-red-700 text-white font-black rounded-2xl shadow-xl shadow-red-500/10 transition-all text-sm uppercase tracking-wider"
            >
              กลับหน้าแรก
            </button>
          </div>
        )}

        {/* ----------------------------------------------------------- */}
        {/* VIEW 1: HOME DASHBOARD */}
        {/* ----------------------------------------------------------- */}
        {activeTab === 'home' && (
          <div className="space-y-6" id="home-view-container">
            
            {/* Ambient greeting */}
            <div className="relative overflow-hidden bg-gradient-to-br from-red-600/10 to-red-950/20 border border-red-500/20 p-5 rounded-3xl" id="home-ambient-card">
              <div className="absolute -right-4 -bottom-4 opacity-10 font-bold font-mono text-8xl text-red-500 pointer-events-none select-none">
                M
              </div>
              <div className="relative z-10 space-y-1.5">
                <span className="text-[10px] font-black text-red-500 tracking-widest uppercase font-mono bg-red-950/40 border border-red-900/60 px-2 py-0.5 rounded">
                  {branchName} Client
                </span>
                <h3 className="text-xl font-black text-white">ระบบจัดการหน้าร้านด่วน</h3>
                <p className="text-[11px] text-zinc-400 leading-relaxed max-w-[280px]">
                  เลือกเมนูด้านล่างนี้เพื่อทำธุรกรรมเบิก ตรวจนับ ตรวจรับ หรือรายงานความคืบหน้ารวดเร็วด้วยมือเดียว
                </p>
              </div>
            </div>

            {/* 4 GRAND BUTTONS GRID */}
            <div className="space-y-3">
              <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest font-mono">
                เมนูหลักการใช้งานด่วน (TOUCH MENU)
              </span>
              
              <div className="grid grid-cols-2 gap-3" id="home-four-buttons">
                {/* Button 1: Request Products */}
                <button
                  id="hbtn-request-products"
                  onClick={() => {
                    setSelectedCategory('ทั้งหมด');
                    setActiveTab('shop');
                  }}
                  className="h-28 bg-zinc-900 border border-zinc-800 hover:border-red-650 rounded-3xl p-4 text-left flex flex-col justify-between transition-all group cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-red-600 text-white flex items-center justify-center font-bold text-lg shadow-md shrink-0">
                    📦
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-white group-hover:text-red-500 transition-colors">เบิกสินค้า</h4>
                    <p className="text-[9px] text-zinc-500 -mt-0.5 font-semibold">ส่งคำขอเบิกสินค้าคลัง</p>
                  </div>
                </button>

                {/* Button 2: My Cart */}
                <button
                  id="hbtn-my-cart"
                  onClick={() => setActiveTab('cart')}
                  className="relative h-28 bg-zinc-900 border border-zinc-800 hover:border-red-650 rounded-3xl p-4 text-left flex flex-col justify-between transition-all group cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-zinc-800 text-red-500 flex items-center justify-center font-bold text-lg shrink-0">
                    🛒
                  </div>
                  {cartItemCount > 0 && (
                    <span className="absolute top-4 right-4 bg-red-600 text-white text-[9px] font-black px-1.5 py-0.5 rounded-full shrink-0">
                      {cartItemCount} รายการ
                    </span>
                  )}
                  <div>
                    <h4 className="text-xs font-black text-white group-hover:text-red-500 transition-colors">ตะกร้าของฉัน</h4>
                    <p className="text-[9px] text-zinc-500 -mt-0.5 font-semibold">ตรวจสอบรายการค้างส่ง</p>
                  </div>
                </button>

                {/* Button 3: Track Requests */}
                <button
                  id="hbtn-track-requests"
                  onClick={() => {
                    setActiveTab('notifications'); // Or direct list view
                  }}
                  className="h-28 bg-zinc-900 border border-zinc-800 hover:border-red-650 rounded-3xl p-4 text-left flex flex-col justify-between transition-all group cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-zinc-800 text-zinc-300 flex items-center justify-center font-bold text-lg shrink-0">
                    📋
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-white group-hover:text-red-500 transition-colors">ติดตามคำขอ</h4>
                    <p className="text-[9px] text-zinc-500 -mt-0.5 font-semibold">เช็กสถานะ Kerry / รถส้ม</p>
                  </div>
                </button>

                {/* Button 4: Profile / Identity details */}
                <button
                  id="hbtn-profile"
                  onClick={() => setActiveTab('account')}
                  className="h-28 bg-zinc-900 border border-zinc-800 hover:border-red-650 rounded-3xl p-4 text-left flex flex-col justify-between transition-all group cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-zinc-800 text-zinc-300 flex items-center justify-center font-bold text-lg shrink-0">
                    👤
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-white group-hover:text-red-500 transition-colors">โปรไฟล์</h4>
                    <p className="text-[9px] text-zinc-500 -mt-0.5 font-semibold">สลับสิทธิ์การทดสอบร้าน</p>
                  </div>
                </button>
              </div>

            </div>

            {/* QUICK STATS FOR STORE STAFF */}
            <div className="bg-zinc-900/55 border border-zinc-900 rounded-3xl p-4 space-y-3">
              <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest font-mono block">
                ข้อมูลภาพรวมสำหรับ {branchName}
              </span>
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-zinc-950 p-2.5 rounded-2xl border border-zinc-900/30">
                  <span className="text-[9px] font-bold text-zinc-500 uppercase">เบิกเสร็จเรียบร้อย</span>
                  <div className="text-base font-black text-emerald-500 font-mono mt-1">
                    {branchOrders.filter(o => o.status === 'รับสินค้าแล้ว').length} คำขอ
                  </div>
                </div>
                <div className="bg-zinc-950 p-2.5 rounded-2xl border border-zinc-900/30">
                  <span className="text-[9px] font-bold text-zinc-500 uppercase">กำลังประสานงานคลัง</span>
                  <div className="text-base font-black text-amber-500 font-mono mt-1">
                    {branchOrders.filter(o => o.status === 'รออนุมัติ' || o.status === 'กำลังจัดสินค้า').length} คำขอ
                  </div>
                </div>
              </div>
            </div>

            {/* RECENT OUTSTANDING ORDERS BANNER */}
            {branchOrders.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex justify-between items-center text-[10px] font-black text-zinc-500 uppercase tracking-widest font-mono">
                  <span>คำขอล่าสุดค้างดำเนินการ</span>
                  <button onClick={() => setActiveTab('notifications')} className="text-red-500 hover:underline">ดูทั้งหมด</button>
                </div>

                <div className="p-3 bg-zinc-900 border border-zinc-850 rounded-2xl flex items-center justify-between" id="recent-outstanding-card">
                  <div className="min-w-0 flex-1 pr-2.5">
                    <span className="text-[9px] font-mono font-bold text-red-500 block">{branchOrders[0].id}</span>
                    <span className="text-[11px] font-bold text-zinc-200 block truncate mt-0.5">
                      {branchOrders[0].items.map(item => `${item.name} (${item.quantity}${getProductUnit(item.category)})`).join(', ')}
                    </span>
                  </div>
                  <span className="text-[10px] font-black text-zinc-300 shrink-0 bg-zinc-950 border border-zinc-800 px-2 py-1 rounded-xl">
                    {branchOrders[0].status}
                  </span>
                </div>
              </div>
            )}

            {/* PWA Tip footer */}
            <p className="text-[10px] text-zinc-650 leading-relaxed text-center font-bold px-4 py-2 border-t border-zinc-900">
              * รองรับมาตราฐาน PWA สามารถเปิดเมนู 'เพิ่มลงในหน้าจอโฮม' ได้ทันทีบน Safari / Chrome Mobile
            </p>

          </div>
        )}

        {/* ----------------------------------------------------------- */}
        {/* VIEW 2: PRODUCT CATALOG (SHOP) */}
        {/* ----------------------------------------------------------- */}
        {activeTab === 'shop' && (
          <div className="space-y-4" id="shop-catalog-portal">
            
            {/* GIANT TOP LIVE SEARCH CONTAINER */}
            <div className="space-y-2.5">
              <div className="relative">
                <Search className="absolute left-3.5 top-3.5 w-4.5 h-4.5 text-zinc-500" />
                <input
                  id="branch-search-input"
                  type="text"
                  placeholder="ค้นหาชื่อ, รุ่น, รหัส หรือบาร์โค้ดอุปกรณ์..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-11 pr-11 py-3.5 rounded-2xl text-xs font-bold border border-zinc-800 bg-zinc-900 text-white placeholder-zinc-500 focus:outline-none focus:border-red-600 transition-colors"
                />
                {searchQuery && (
                  <button 
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3.5 top-3.5 p-0.5 rounded-md bg-zinc-800 text-zinc-400 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* DYNAMIC EMOTICONS CATEGORIES HORIZONTAL SLIDEBAR */}
            <div className="space-y-2">
              <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest font-mono">
                เลื่อนเพื่อกรองหมวดหมู่ที่ต้องการ
              </span>
              
              <div className="flex gap-2.5 overflow-x-auto pb-2 -mx-4 px-4 scrollbar-none" id="categories-horizontal-scroller">
                <button
                  id="mobile-cat-all"
                  onClick={() => setSelectedCategory('ทั้งหมด')}
                  className={`flex-shrink-0 px-4 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center space-x-1.5 ${
                    selectedCategory === 'ทั้งหมด'
                      ? 'bg-red-650 text-white shadow-lg shadow-red-500/10'
                      : 'bg-zinc-900 hover:bg-zinc-850 text-zinc-400 border border-zinc-850'
                  }`}
                >
                  <span>📦 ทั้งหมด ({products.length})</span>
                </button>
                {CATEGORIES.map((cat, idx) => {
                  const emoji = categoryEmojis[cat] || '🔌';
                  const isCurMatch = selectedCategory === cat;
                  const countInCat = products.filter(p => p.category === cat).length;
                  
                  return (
                    <button
                      key={idx}
                      id={`mobile-cat-select-${idx}`}
                      onClick={() => setSelectedCategory(cat)}
                      className={`flex-shrink-0 px-4 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center space-x-1.5 ${
                        isCurMatch
                          ? 'bg-red-650 text-white shadow-lg shadow-red-500/10'
                          : 'bg-zinc-900 hover:bg-zinc-850 text-zinc-400 border border-zinc-850'
                      }`}
                    >
                      <span className="text-sm font-normal">{emoji}</span>
                      <span>{cat} ({countInCat})</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* PRODUCT CARDS MATRIX */}
            {filteredProducts.length === 0 ? (
              <div className="bg-zinc-900/40 p-12 text-center rounded-3xl border border-zinc-850 border-dashed" id="empty-catalog-feed">
                <Package className="w-12 h-12 mx-auto text-zinc-650 mb-3" />
                <h3 className="text-xs font-bold text-zinc-400">ไม่พบสินค้าในหมวดหมู่นี้</h3>
                <p className="text-[10px] text-zinc-650 mt-1">ลองพิมพ์ลบผลเสิร์ชหรือสลับหมวดหมู่สินค้าอื่น</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3" id="mobile-products-grid">
                {filteredProducts.map((p) => {
                  const isLow = p.quantity <= p.minStock && p.quantity > 0;
                  const isOut = p.quantity === 0;
                  const countInCart = cart[p.id]?.quantity || 0;
                  
                  return (
                    <div
                      key={p.id}
                      id={`mproduct-card-${p.id}`}
                      onClick={() => {
                        if (isOut) return;
                        setBottomSheetProduct(p);
                      }}
                      className={`p-3.5 rounded-3xl border transition-all duration-200 bg-zinc-900 flex items-center gap-3 relative cursor-pointer hover:border-zinc-800 ${
                        isOut
                          ? 'opacity-60 border-zinc-900'
                          : countInCart > 0
                          ? 'border-red-650'
                          : 'border-zinc-850/80'
                      }`}
                    >
                      {/* Product Image on Left (No wide tables on mobile viewport!) */}
                      <div className="w-16 h-16 rounded-2xl bg-zinc-950 border border-zinc-850/40 overflow-hidden shrink-0 relative flex items-center justify-center">
                        <img
                          src={p.image}
                          alt=""
                          className={`w-full h-full object-cover select-none ${isOut ? 'opacity-30 grayscale' : ''}`}
                          referrerPolicy="no-referrer"
                        />
                        {countInCart > 0 && (
                          <div className="absolute top-0 right-0 bg-red-600 text-white text-[9px] font-black w-5 h-5 rounded-bl-xl flex items-center justify-center font-mono">
                            {countInCart}
                          </div>
                        )}
                      </div>

                      {/* Name/Model middle details */}
                      <div className="flex-1 min-w-0 text-left">
                        <span className="text-[9px] font-black text-red-500 uppercase tracking-widest block font-mono">
                          {p.category}
                        </span>
                        <h4 className="text-xs font-black text-zinc-100 truncate mt-0.5">
                          {p.name}
                        </h4>
                        <p className="text-[10px] text-zinc-400 truncate">
                          รุ่น: {p.model}
                        </p>
                        
                        {/* Status color-coded badge as requested */}
                        <div className="flex items-center space-x-1.5 mt-1.5">
                          {isOut ? (
                            <span className="px-2 py-0.5 rounded text-[8px] font-black uppercase bg-red-950/50 text-red-500 border border-red-900/50">
                              🔴 หมดสต๊อก (เบิกไม่ได้)
                            </span>
                          ) : isLow ? (
                            <span className="px-2 py-0.5 rounded text-[8px] font-black uppercase bg-amber-950/50 text-amber-500 border border-amber-900/50">
                              🟠 ใกล้หมด ({p.quantity} {getProductUnit(p.category)})
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[8px] font-black uppercase bg-emerald-950/50 text-emerald-400 border border-emerald-900/50 animate-pulse">
                              🟢 พร้อมเบิก ({p.quantity} {getProductUnit(p.category)})
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Right action indicator */}
                      <div className="shrink-0 flex flex-col justify-center items-end pl-1">
                        {isOut ? (
                          <button
                            type="button"
                            id={`btn-notify-restock-${p.id}`}
                            onClick={(e) => {
                              e.stopPropagation(); // Stop opening modal
                              onSendRestockAlert(p, branchName);
                            }}
                            className="p-2 border border-red-900/80 bg-red-955/20 text-red-500 hover:bg-red-500 hover:text-white rounded-xl transition-all"
                            title="แจ้งให้คลังเติมสต๊อกด่วน"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-zinc-950 border border-zinc-800 flex items-center justify-center text-zinc-500 hover:text-white group-hover:border-zinc-750">
                            <ChevronRight className="w-4 h-4" />
                          </div>
                        )}
                      </div>

                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ----------------------------------------------------------- */}
        {/* VIEW 3: SIMPLIFIED MOBILE CART */}
        {/* ----------------------------------------------------------- */}
        {activeTab === 'cart' && (
          <div className="space-y-5 animate-fade-in" id="cart-viewport-portal">
            
            <div className="flex justify-between items-center border-b border-zinc-900 pb-3">
              <div className="flex items-center space-x-2">
                <ShoppingCart className="w-5 h-5 text-red-500" />
                <h3 className="text-sm font-black uppercase tracking-tight text-white font-sans">ตะกร้าสั่งเบิกหน้าร้าน</h3>
              </div>
              
              <span className="px-2.5 py-0.5 bg-red-950 border border-red-900 text-red-500 text-[10px] font-black rounded-full font-mono">
                {cartItemCount} รายการ
              </span>
            </div>

            {/* QUICK ACTIONS FOR REQUESTING CUSTOM SPECIAL GOODS */}
            <div className="p-3 bg-zinc-900/60 rounded-2xl border border-zinc-800 flex justify-between items-center">
              <div className="text-left space-y-0.5">
                <h5 className="text-[11px] font-black text-zinc-100 flex items-center gap-1 font-sans">
                  <Sparkles className="w-3 h-3 text-purple-400" />
                  <span>ต้องการสินค้านอกรายการ?</span>
                </h5>
                <p className="text-[9px] text-zinc-500 font-sans">สำหรับสินค้าจัดหาพิเศษหรือของสั่งเบิกเฉพาะ</p>
              </div>
              <button
                type="button"
                id="btn-trigger-custom-request"
                onClick={() => {
                  setCustomName('');
                  setCustomModel('');
                  setCustomCategory('อุปกรณ์เสริม');
                  setCustomQty(1);
                  setCustomRemarks('');
                  setCustomError('');
                  setIsCustomModalOpen(true);
                }}
                className="px-2.5 py-1.5 bg-purple-950/80 hover:bg-purple-950 border border-purple-900/50 text-purple-400 text-[10px] font-black rounded-xl transition-all flex items-center space-x-1 cursor-pointer font-sans"
              >
                <span>➕ สั่งสินค้าพิเศษ</span>
              </button>
            </div>

            {cartItemCount === 0 ? (
              <div className="py-16 text-center" id="empty-cart-view">
                <ShoppingBag className="w-14 h-14 mx-auto text-zinc-800 mb-3" />
                <p className="text-xs font-black text-zinc-400">ยังไม่มีรายการสินค้าในตะกร้า</p>
                <p className="text-[10px] text-zinc-600 mt-1 max-w-[200px] mx-auto leading-relaxed">
                  สืบค้นในรายการเพื่อกดเบิก หรือใช้ปุ่มสั่งสินค้าพิเศษเพื่อเพิ่มรายการนอกคลัง
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                
                {/* List items scrollable container */}
                <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1" id="cart-list-container">
                  {(Object.entries(cart) as Array<[string, { quantity: number; remarks: string; customItem?: any }]>).map(([productId, details]) => {
                    const isCustom = !!details.customItem;
                    const product = isCustom ? details.customItem : products.find(p => p.id === productId);
                    if (!product) return null;
                    const maxQty = isCustom ? 99 : (product.quantity || 0);
                    
                    return (
                      <div key={productId} className="p-3 bg-zinc-900 rounded-2xl border border-zinc-850 flex gap-3 relative">
                        {/* Photo preview */}
                        <img
                          src={isCustom ? "https://images.unsplash.com/photo-1531403009284-440f080d1e12?auto=format&fit=crop&w=600&q=80" : product.image}
                          alt=""
                          className="w-12 h-12 rounded-xl object-cover bg-zinc-950 border border-zinc-800 shrink-0"
                          referrerPolicy="no-referrer"
                        />

                        {/* Middle info */}
                        <div className="flex-1 min-w-0 text-left">
                          <div className="flex items-center gap-1.5">
                            {isCustom ? (
                              <span className="px-1.5 py-0.2 rounded text-[7px] font-black bg-purple-950 text-purple-400 border border-purple-900/50">พิเศษ</span>
                            ) : null}
                            <h5 className="text-xs font-black text-white truncate">
                              {product.name}
                            </h5>
                          </div>
                          <span className="text-[9px] text-zinc-400 font-bold block truncate">
                            รุ่น: {product.model}
                          </span>
                          
                          {details.remarks ? (
                            <p className="text-[9px] text-zinc-400 bg-zinc-950/60 px-1.5 py-0.5 rounded border border-zinc-800/10 inline-block mt-0.5 truncate max-w-[150px]">
                              ✍️ {details.remarks}
                            </p>
                          ) : null}

                          {/* Minus/Plus selectors with safety */}
                          <div className="flex items-center justify-between mt-2 pt-2 border-t border-zinc-800/50">
                            <div className="flex items-center space-x-2 bg-zinc-950 rounded-xl p-0.5 border border-zinc-855">
                              <button
                                type="button"
                                id={`cart-decrease-${productId}`}
                                onClick={() => handleCartQtyUpdate(productId, details.quantity - 1, maxQty)}
                                className="w-8 h-8 flex items-center justify-center rounded-lg bg-zinc-900 text-white font-black text-xs hover:bg-zinc-800"
                                aria-label="ลดจำนวน"
                              >
                                -
                              </button>
                              <span className="text-xs font-mono font-black text-white px-2.5">
                                {details.quantity}
                              </span>
                              <button
                                type="button"
                                id={`cart-increase-${productId}`}
                                onClick={() => handleCartQtyUpdate(productId, details.quantity + 1, maxQty)}
                                className="w-8 h-8 flex items-center justify-center rounded-lg bg-zinc-900 text-white font-black text-xs hover:bg-zinc-850 disabled:opacity-40"
                                disabled={details.quantity >= maxQty}
                                title={isCustom ? "จำกัดจำนวน 99 ชิ้นต่อรายการพิเศษ" : "ครบโควต้าคงคลังสินค้าส่วนกลางแล้ว"}
                              >
                                +
                              </button>
                            </div>

                            <button
                              type="button"
                              id={`cart-remove-icon-${productId}`}
                              onClick={() => handleCartQtyUpdate(productId, 0, maxQty)}
                              className="p-2 text-zinc-500 hover:text-red-500 bg-zinc-950 border border-zinc-850 rounded-xl transition-all"
                              title="ลบออกจากตะกร้า"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* GENERAL DETAILS SUMMARY & ACTION FORM */}
                <div className="space-y-3 pt-3 border-t border-zinc-900">
                  <div className="flex justify-between items-center text-[11px] font-bold">
                    <span className="text-zinc-500 uppercase font-mono">จำนวนพัสดุจัดเบิกทั้งหมด</span>
                    <span className="text-white font-mono">{totalItemQty} ชิ้น</span>
                  </div>

                                    {/* Requester Name input field */}
                  <div className="space-y-1 text-left">
                    <label className="text-[9px] font-black text-zinc-500 uppercase tracking-widest flex items-center space-x-1 font-mono">
                      <User className="w-3 h-3 text-red-500" />
                      <span>ชื่อผู้เบิกพัสดุ / พนักงานผู้เบิกจ่าย *</span>
                    </label>
                    <input
                      id="cart-requester-name"
                      type="text"
                      placeholder="ระบุชื่อของคุณ เพื่อแจ้งคลังกลาง เช่น สมจิต แข็งแกร่ง"
                      value={requesterName}
                      onChange={(e) => {
                        setRequesterName(e.target.value);
                      }}
                      className="w-full text-xs p-2.5 rounded-xl border border-zinc-920 bg-zinc-900 text-white placeholder-zinc-500 focus:outline-none focus:border-red-650 font-sans"
                      required
                    />
                  </div>
                </div>

                {/* GENERAL SUMMARY OVERVIEW */}
                <div className="space-y-3 pt-3 border-t border-zinc-900">
                  <div className="flex justify-between items-center text-[11px] font-bold">
                    <span className="text-zinc-500 uppercase font-mono">จำนวนพัสดุจัดเบิกทั้งหมด</span>
                    <span className="text-white font-mono">{totalItemQty} ชิ้น</span>
                  </div>

                  {/* General remarks note */}
                  <div className="space-y-1">
                    <label className="text-[9px] font-black text-zinc-500 uppercase tracking-widest flex items-center space-x-1 font-mono">
                      <MessageSquare className="w-3 h-3 text-red-500" />
                      <span>บันทึกแจ้งพนักงานจัดเตรียมพัสดุคลังกลาง</span>
                    </label>
                    <textarea
                      id="cart-general-remarks"
                      rows={2}
                      placeholder="ระบุจุดส่งด่วนพิเศษ, แนะนำวิธีห่อ, หรือคำร้องขอระบุพัสดุอื่นๆ..."
                      value={cartRemarks}
                      onChange={(e) => setCartRemarks(e.target.value)}
                      className="w-full text-xs p-2.5 rounded-xl border border-zinc-900 bg-zinc-900 text-white placeholder-zinc-650 focus:outline-none focus:border-red-600"
                    />
                  </div>

                  {/* SUBMIT BUTTON HEIGHT >= 48px */}
                  <button
                    id="btn-cart-submit-request"
                    onClick={handleCheckoutSubmit}
                    className="w-full py-4 bg-red-650 hover:bg-red-700 text-white text-xs font-black rounded-2xl shadow-xl shadow-red-500/10 transition-all flex items-center justify-center space-x-2 uppercase tracking-widest cursor-pointer mt-2"
                  >
                    <Send className="w-4 h-4" />
                    <span>ส่งคำขอเบิกสินค้า ({totalItemQty} ชิ้น)</span>
                  </button>
                </div>

              </div>
            )}

          </div>
        )}

        {/* ----------------------------------------------------------- */}
        {/* VIEW 4: CHAT-STYLE NOTIFICATIONS FEED */}
        {/* ----------------------------------------------------------- */}
        {activeTab === 'notifications' && (
          <div className="space-y-4 animate-fade-in" id="notifications-portal">
            
            <div className="flex justify-between items-center border-b border-zinc-900 pb-3">
              <div className="flex items-center space-x-2">
                <Bell className="w-5 h-5 text-red-500" />
                <h3 className="text-sm font-black uppercase tracking-tight text-white">ห้องสนทนาสถานะคำขอ</h3>
              </div>
              <span className="text-[10px] bg-red-950 font-mono text-red-500 px-2 py-0.5 rounded border border-red-900/40">Real-time</span>
            </div>

            {orderLogsFeed.length === 0 ? (
              <div className="py-12 text-center" id="empty-logs-view">
                <History className="w-12 h-12 mx-auto text-zinc-800 mb-3" />
                <p className="text-xs font-black text-zinc-400">ไม่มีความกังวลหรือการสนทนาสถานะ</p>
                <p className="text-[10px] text-zinc-650 mt-1">หลังจากคลังแก้อัปเดตสถานะขนส่ง รายงานจะแจ้งแบบแคลนช่องนี้</p>
              </div>
            ) : (
              <div className="space-y-4" id="notifications-feed-list">
                {branchOrders.map((o) => {
                  const itemsSummaryStr = o.items.map(item => `${item.name} (${item.quantity}${getProductUnit(item.category)})`).join(', ');
                  
                  // Color codes
                  const cMap: Record<RequestStatus, { bg: string; text: string; light: string }> = {
                    'รออนุมัติ': { bg: 'bg-amber-950/20 border-amber-900/50', text: 'text-amber-500', light: '⏳ รออนุมัติ' },
                    'กำลังจัดสินค้า': { bg: 'bg-blue-950/20 border-blue-900/50', text: 'text-blue-400', light: '📦 กำลังจัดสินค้า' },
                    'จัดส่งแล้ว': { bg: 'bg-purple-950/20 border-purple-900/50', text: 'text-purple-400', light: '🚚 จัดส่งแล้ว (กำลังไปส่ง)' },
                    'รับสินค้าแล้ว': { bg: 'bg-emerald-950/20 border-emerald-900/50', text: 'text-emerald-400', light: '✅ เสร็จเรียบร้อย (รับแล้ว)' },
                    'ยกเลิก': { bg: 'bg-red-950/20 border-red-900/50', text: 'text-red-500', light: '❌ ยกเลิกโดยคลัง' }
                  };

                  const currentMeta = cMap[o.status] || { bg: 'bg-zinc-900', text: 'text-zinc-300', light: o.status };

                  return (
                    <div
                      key={o.id}
                      id={`notif-card-${o.id}`}
                      className={`p-3.5 rounded-3xl border ${currentMeta.bg} text-left space-y-2.5`}
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <span className="text-[9px] font-mono text-zinc-500 font-bold block">
                            {new Date(o.timestamp).toLocaleDateString('th-TH')} • {new Date(o.timestamp).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })} น.
                          </span>
                          <span className="text-xs font-black font-mono text-red-500">{o.id}</span>
                        </div>

                        <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${currentMeta.text} bg-zinc-950 border border-zinc-850`}>
                          {currentMeta.light}
                        </span>
                      </div>

                      <div className="text-[11px] leading-relaxed text-zinc-300 bg-zinc-950/60 p-2.5 rounded-xl border border-zinc-900/40">
                        <strong className="text-zinc-400">อุปกรณ์จัดเบิก:</strong> {itemsSummaryStr}
                      </div>

                      {/* Reply from backend show */}
                      {o.replyRemarks && (
                        <div className="p-2.5 bg-red-650/10 border border-red-900/30 rounded-xl">
                          <span className="text-[8px] font-mono font-bold text-red-500 block uppercase">
                            📝 คลังกลางส่งข้อความตอบกลับ:
                          </span>
                          <p className="text-xs text-zinc-200 font-semibold mt-0.5">
                            "{o.replyRemarks}"
                          </p>
                        </div>
                      )}

                      {/* ACTIONS TO CONFIRM RECEIPT */}
                      {o.status === 'จัดส่งแล้ว' && (
                        <button
                          id={`btn-confirm-receipt-${o.id}`}
                          onClick={() => {
                            onConfirmReceipt(o.id);
                            playNotificationSound('success');
                          }}
                          className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black rounded-xl transition-all shadow-md shadow-emerald-500/10 flex items-center justify-center space-x-1.5 cursor-pointer uppercase tracking-widest font-mono"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>กดเพื่อยืนยันว่าถึงร้านแล้ว</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

          </div>
        )}

        {/* ----------------------------------------------------------- */}
        {/* VIEW 5: ACCOUNT & PROFILE (CHANGE ROLE PORTAL & THEME) */}
        {/* ----------------------------------------------------------- */}
        {activeTab === 'account' && (
          <div className="space-y-5 animate-fade-in text-left font-sans" id="account-portal">
            
            <div className="flex items-center space-x-3 border-b border-zinc-900 pb-3">
              <div className="w-10 h-10 rounded-full bg-zinc-900 text-zinc-400 border border-zinc-800 flex items-center justify-center">
                <User className="w-5 h-5 text-red-500" />
              </div>
              <div>
                <h3 className="text-sm font-black text-white">{branchName}</h3>
                <p className="text-[10px] text-zinc-550 font-bold leading-none font-mono">Central Access Node</p>
              </div>
            </div>

            {/* Simulated hardware details or profile description */}
            <div className="bg-zinc-900 border border-zinc-850 p-4 rounded-3xl space-y-2 text-xs">
              <span className="text-[9px] font-black block text-zinc-400 uppercase tracking-widest font-mono">
                ข้อมูลสถานีพนักงานเครือข่าย
              </span>
              <p className="text-zinc-300 leading-relaxed">
                สถานีพนักงานจำหน่ายหน้าร้าน {branchName} เชื่อมโยงบัญชีคลังกลางอัตโนมัติ รองรับรายงานประสิทธิภาพยอดพิมพ์ใบรับพัสดุและวิเคราะห์ขั้นต่ำ
              </p>
              <div className="pt-2 border-t border-zinc-800/80 flex justify-between text-[10px] text-zinc-500 font-bold">
                <span>เวอร์ชั่นแอป: 2.4.0-LUX</span>
                <span className="text-emerald-500">● LIVE CONNECTION</span>
              </div>
            </div>

            {/* INSTRUCTIONS */}
            <div className="space-y-2">
              <span className="text-[10px] font-black text-zinc-550 uppercase tracking-widest font-mono">
                คู่มือการใช้งานหน้าร้าน
              </span>
              <ul className="text-[11px] text-zinc-500 space-y-1 pl-4 list-disc font-semibold">
                <li>เปิดเมนูเบิกสินค้าเพื่อส่งออกคำขอ</li>
                <li>ใส่หมายเหตุในรูป Bottom Sheet เมื่อเลือกสินค้า</li>
                <li>กดยืนยันได้รับของในหน้า 'แจ้งเตือน' เมื่อระบบจัดส่งถึงร้าน</li>
              </ul>
            </div>

          </div>
        )}

      </div>

      {/* ----------------------------------------------------------- */}
      {/* SOLID STATIC CHROME BOTTOM NAVIGATION BAR (TOUCH HEIGHT 48px) */}
      {/* ----------------------------------------------------------- */}
      <nav className="absolute bottom-0 inset-x-0 bg-zinc-950 border-t border-zinc-850/80 p-1 bg-zinc-950/95 backdrop-blur-md z-45 shrink-0" id="bottom-navigation-mobile">
        <ul className="flex items-center justify-around h-14">
          
          {/* HOME MENU */}
          <li>
            <button
              id="bot-tab-home"
              onClick={() => setActiveTab('home')}
              className={`flex flex-col items-center justify-center w-14 h-12 rounded-xl transition-all ${
                activeTab === 'home' ? 'text-red-500 font-bold' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <span className="text-xl leading-none">🏠</span>
              <span className="text-[9px] mt-0.5 font-bold uppercase tracking-widest">หน้าแรก</span>
            </button>
          </li>

          {/* SEARCH/SHOP MENU */}
          <li>
            <button
              id="bot-tab-shop"
              onClick={() => {
                setActiveTab('shop');
              }}
              className={`flex flex-col items-center justify-center w-14 h-12 rounded-xl transition-all ${
                activeTab === 'shop' ? 'text-red-500 font-bold' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <span className="text-xl leading-none">🔍</span>
              <span className="text-[9px] mt-0.5 font-bold uppercase tracking-widest">ค้นหา</span>
            </button>
          </li>

          {/* CART MENU WITH BADGE */}
          <li>
            <button
              id="bot-tab-cart"
              onClick={() => setActiveTab('cart')}
              className={`relative flex flex-col items-center justify-center w-14 h-12 rounded-xl transition-all ${
                activeTab === 'cart' ? 'text-red-500 font-bold' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <span className="text-xl leading-none">🛒</span>
              {cartItemCount > 0 && (
                <span className="absolute top-1 right-2.5 w-4 h-4 bg-red-650 text-white text-[9px] font-black flex items-center justify-center rounded-full">
                  {cartItemCount}
                </span>
              )}
              <span className="text-[9px] mt-0.5 font-bold uppercase tracking-widest">ตะกร้า</span>
            </button>
          </li>

          {/* CHAT/NOTIFICATIONS */}
          <li>
            <button
              id="bot-tab-notifications"
              onClick={() => setActiveTab('notifications')}
              className={`relative flex flex-col items-center justify-center w-14 h-12 rounded-xl transition-all ${
                activeTab === 'notifications' ? 'text-red-500 font-bold' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <span className="text-xl leading-none">🔔</span>
              {branchOrders.filter(o => o.status === 'รออนุมัติ' || o.status === 'กำลังจัดสินค้า' || o.status === 'จัดส่งแล้ว').length > 0 && (
                <span className="absolute top-2 right-4.5 w-2 h-2 bg-red-600 rounded-full animate-ping"></span>
              )}
              <span className="text-[9px] mt-0.5 font-bold uppercase tracking-widest">แจ้งเตือน</span>
            </button>
          </li>

          {/* ACCOUNT/PROFILE */}
          <li>
            <button
              id="bot-tab-account"
              onClick={() => setActiveTab('account')}
              className={`flex flex-col items-center justify-center w-14 h-12 rounded-xl transition-all ${
                activeTab === 'account' ? 'text-red-500 font-bold' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <span className="text-xl leading-none">👤</span>
              <span className="text-[9px] mt-0.5 font-bold uppercase tracking-widest">บัญชี</span>
            </button>
          </li>

        </ul>
      </nav>

      {/* ----------------------------------------------------------- */}
      {/* BOTTOM SHEET LAYOUT MODAL ON PRODUCTS SELECTION */}
      {/* ----------------------------------------------------------- */}
      {bottomSheetProduct && (
        <div className="absolute inset-0 z-50 flex flex-col justify-end">
          {/* Dimmed backdrop overlay */}
          <div 
            onClick={() => setBottomSheetProduct(null)}
            className="absolute inset-0 bg-black/75 backdrop-blur-sm transition-all"
          ></div>

          {/* Sliding Bottom Sheet container */}
          <div className="relative bg-zinc-900 rounded-t-[32px] border-t border-zinc-800 p-5 space-y-4 shadow-2xl animate-slide-up z-10 text-left">
            
            {/* Grab drag bar aesthetic handle */}
            <div className="w-12 h-1.5 rounded-full bg-zinc-800 mx-auto -mt-1 mb-2"></div>

            {/* Header / Dismiss row */}
            <div className="flex justify-between items-start">
              <div>
                <span className="text-[9px] font-black text-red-500 tracking-wider uppercase font-mono block">
                  ระบุจำนวนสั่งจ่าย
                </span>
                <h4 className="text-sm font-black text-white leading-tight">
                  {bottomSheetProduct.name}
                </h4>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  รุ่น: {bottomSheetProduct.model}
                </p>
              </div>
              <button 
                onClick={() => setBottomSheetProduct(null)}
                className="p-1.5 bg-zinc-950 hover:bg-zinc-800 rounded-full text-zinc-500 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body: Thumbnail and Stock status info */}
            <div className="flex items-center gap-3 bg-zinc-950 p-3 rounded-2xl border border-zinc-850/50">
              <img
                src={bottomSheetProduct.image}
                alt=""
                className="w-14 h-14 rounded-xl object-cover bg-zinc-900 border border-zinc-800 shrink-0"
                referrerPolicy="no-referrer"
              />
              <div>
                <span className="text-[10px] text-zinc-550 block font-bold uppercase font-mono">สถานะสต๊อกกองกลาง</span>
                <div className="text-xs font-black text-zinc-300 mt-0.5 flex items-center space-x-1">
                  <span>{bottomSheetProduct.quantity} {getProductUnit(bottomSheetProduct.category)}พร้อมจัดจ่าย</span>
                </div>
                {bottomSheetProduct.quantity <= bottomSheetProduct.minStock ? (
                  <span className="text-[9px] bg-amber-955/30 text-amber-500 px-2 py-0.2 rounded border border-amber-900/30 font-bold block mt-1 w-max">
                    🟠 ระดับน้อยผิดสังเกต
                  </span>
                ) : (
                  <span className="text-[9px] bg-emerald-955/30 text-emerald-400 px-2 py-0.2 rounded border border-emerald-900/30 font-bold block mt-1 w-max">
                    🟢 ปริมาณปกติ
                  </span>
                )}
              </div>
            </div>

            {/* QUANTITY CHANGER CONTROL [-] 1 [+] */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-zinc-550 uppercase tracking-widest font-mono">
                จำนวนที่ต้องการเบิกจ่าย
              </label>
              
              <div className="flex items-center justify-between bg-zinc-950 rounded-2xl p-2 border border-zinc-850">
                <button
                  id="bottom-sheet-minus"
                  onClick={() => setBottomSheetQty(prev => Math.max(1, prev - 1))}
                  className="w-11 h-11 flex items-center justify-center rounded-xl bg-zinc-900 text-white font-black text-sm hover:bg-zinc-800"
                  aria-label="ลดจำนวนเบิก"
                >
                  -
                </button>
                <div className="text-center">
                  <span className="text-lg font-mono font-black text-white block">
                    {bottomSheetQty}
                  </span>
                  <span className="text-[9px] text-zinc-500 font-bold">{getProductUnit(bottomSheetProduct.category)}</span>
                </div>
                <button
                  id="bottom-sheet-plus"
                  onClick={() => setBottomSheetQty(prev => Math.min(bottomSheetProduct.quantity, prev + 1))}
                  className="w-11 h-11 flex items-center justify-center rounded-xl bg-zinc-900 text-white font-black text-xs hover:bg-zinc-800 disabled:opacity-40"
                  disabled={bottomSheetQty >= bottomSheetProduct.quantity}
                  aria-label="เพิ่มจำนวนเบิก"
                >
                  +
                </button>
              </div>
            </div>

            {/* REMARKS INPUT FIELD */}
            <div className="space-y-1">
              <label className="text-[10px] font-black text-zinc-550 uppercase tracking-widest font-mono">
                ระบุหมายเหตุอุปกรณ์รายข้อ (Optional)
              </label>
              <input
                id="bottom-sheet-remarks"
                type="text"
                placeholder="เช่น ขอเฉพาะกล่องสภาพสวยๆ, ขอสีเทา, ปะชื่อลูกค้า VIP ไว..."
                value={bottomSheetRemarks}
                onChange={(e) => setBottomSheetRemarks(e.target.value)}
                className="w-full text-xs p-3 rounded-xl border border-zinc-850 bg-zinc-950 text-white placeholder-zinc-650 focus:outline-none focus:border-red-650"
              />
            </div>

            {/* GIANT RED ADD BUTTON */}
            <button
              id="bottom-sheet-submit-add"
              onClick={handleAddToCart}
              className="w-full py-3.5 bg-red-650 hover:bg-red-700 text-white font-black text-xs rounded-2xl shadow-xl shadow-red-500/10 transition-all flex items-center justify-center space-x-1.5 uppercase tracking-widest cursor-pointer"
            >
              <span>➕ เพิ่มลงตะกร้า</span>
            </button>

          </div>
        </div>
      )}

      {/* ----------------------------------------------------------- */}
      {/* QR SCREEN SCANNER SIMULATOR MODAL */}
      {/* ----------------------------------------------------------- */}
      {showScanner && (
        <div className="absolute inset-0 bg-black/95 z-55 flex flex-col justify-between p-6 animate-fade-in" id="mobile-scanner-modal">
          
          {/* Header */}
          <div className="flex justify-between items-center shrink-0">
            <span className="text-xs font-black tracking-widest text-red-500 uppercase font-mono">
              จำลองกล้องพนักงาน SCANNER v2
            </span>
            <button 
              onClick={() => setShowScanner(false)}
              className="p-1 text-zinc-500 hover:text-white bg-zinc-900 border border-zinc-800 rounded-full"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Scanner Box Simulator with moving horizontal red laser bar */}
          <div className="flex-1 flex flex-col items-center justify-center space-y-4">
            
            <div className="relative w-64 h-64 border-4 border-red-500 rounded-3xl overflow-hidden shadow-2xl bg-zinc-900">
              
              {/* Corner target braces */}
              <div className="absolute top-2 left-2 w-4 h-4 border-t-2 border-l-2 border-white"></div>
              <div className="absolute top-2 right-2 w-4 h-4 border-t-2 border-r-2 border-white"></div>
              <div className="absolute bottom-2 left-2 w-4 h-4 border-b-2 border-l-2 border-white"></div>
              <div className="absolute bottom-2 right-2 w-4 h-4 border-b-2 border-r-2 border-white"></div>

              {/* Laser animation bar */}
              <div className="absolute w-full h-1 bg-red-500 shadow-[0_0_15px_rgba(239,68,68,0.8)] animate-laser-scroll"></div>

              {/* Status scan badge */}
              <div className="absolute inset-0 flex flex-col items-center justify-center p-4">
                {scannerStatus === 'scanning' ? (
                  <div className="bg-black/80 px-3 py-1.5 rounded-lg text-[10px] font-black text-rose-500 border border-rose-900 flex items-center space-x-1 animate-pulse">
                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping"></span>
                    <span>กำลังอ่านบาร์โค้ด...</span>
                  </div>
                ) : scannerStatus === 'success' ? (
                  <div className="bg-emerald-900/90 px-3 py-1.5 rounded-lg text-xs font-bold text-emerald-300 border border-emerald-500">
                    ✅ ถอดรหัสสำร็จ!
                  </div>
                ) : (
                  <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">จับคู่วางกล่องในกรอบ</span>
                )}
              </div>

            </div>

            <p className="text-[11px] text-zinc-400 text-center max-w-[200px] leading-relaxed">
              นำกล้องบาร์โค้ดสิทธิ หรือ QR Code ตราสินค้า มาเจือจางในกรอบแดงเพื่อสืบค้นสต็อค
            </p>
          </div>

          {/* QUICK SCAN TRIGGERS SHORTCUTS! */}
          <div className="bg-zinc-900 border border-zinc-850 p-4 rounded-3xl shrink-0 space-y-2.5">
            <span className="text-[9px] font-black text-zinc-400 tracking-wider uppercase block font-mono">
              ปุ่มกดสแกนสินค้าแบบจำลอง (QUICK INJECT)
            </span>
            
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                id="scan-iphone"
                onClick={() => simulateScan('iPhone 15')}
                className="py-2.5 bg-zinc-950 text-white font-bold border border-zinc-800 rounded-xl hover:border-red-650"
              >
                📱 สแกนกล่อง iPhone
              </button>
              <button
                id="scan-s24"
                onClick={() => simulateScan('S24 Ultra')}
                className="py-2.5 bg-zinc-950 text-white font-bold border border-zinc-800 rounded-xl hover:border-red-650"
              >
                📱 สแกนกล่อง S24
              </button>
              <button
                id="scan-cable"
                onClick={() => simulateScan('Baseus')}
                className="py-2.5 bg-zinc-950 text-white font-bold border border-zinc-800 rounded-xl hover:border-red-650"
              >
                🔌 สแกนซองสายชาร์จ
              </button>
              <button
                id="scan-sim"
                onClick={() => simulateScan('AIS Giga')}
                className="py-2.5 bg-zinc-950 text-white font-bold border border-zinc-800 rounded-xl hover:border-red-650"
              >
                📶 สแกนซองซิม AIS
              </button>
            </div>
          </div>

        </div>
      )}

      {/* ----------------------------------------------------------- */}
      {/* ADD SPECIAL CUSTOM PRODUCT MODAL Overlay */}
      {/* ----------------------------------------------------------- */}
      {isCustomModalOpen && (
        <div 
          id="custom-request-modal-backdrop"
          className="fixed inset-0 z-55 flex items-center justify-center p-4 bg-zinc-950/90 backdrop-blur-md"
          onClick={() => setIsCustomModalOpen(false)}
        >
          <div 
            id="custom-request-modal"
            className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 shadow-2xl max-w-md w-full text-white animate-fade-in text-left"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex justify-between items-center border-b border-zinc-800 pb-4 mb-5">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-purple-955 text-purple-400 rounded-xl border border-purple-900/50">
                  <Sparkles className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-sm font-black tracking-tight font-sans">สั่งสินค้าจัดหาพิเศษ / นอกคลัง</h3>
                  <p className="text-[10px] text-zinc-500 font-medium font-sans">ระบุชื่อและรุ่นนอกสต็อกส่วนกลางเพื่อแจ้งคลังจัดหาด่วน</p>
                </div>
              </div>
              <button 
                type="button"
                id="btn-close-custom-modal"
                onClick={() => {
                  setIsCustomModalOpen(false);
                  playNotificationSound('alert');
                }}
                className="p-1.5 rounded-xl text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddCustomProduct} className="space-y-4">
              
              {customError && (
                <div className="p-3 bg-red-950/50 border border-red-900 rounded-xl text-[11px] font-bold text-red-400 flex items-center space-x-2 animate-pulse">
                  <span>⚠️</span>
                  <span>{customError}</span>
                </div>
              )}

              {/* Item Name */}
              <div className="space-y-1">
                <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest font-mono">
                  ชื่อสินค้าพิเศษ *
                </label>
                <input
                  id="custom-item-name"
                  type="text"
                  placeholder="เช่น สายชาร์จด่วนพิเศษ, แบตเตอรี่ไอแพด..."
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  className="w-full text-xs p-3 rounded-xl border border-zinc-800 bg-zinc-950 text-white placeholder-zinc-650 focus:outline-none focus:border-purple-600 font-sans font-bold"
                  required
                />
              </div>

              {/* Item Model */}
              <div className="space-y-1">
                <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest font-mono">
                  รุ่น / ขนาด / รายละเอียดเฉพาะ *
                </label>
                <input
                  id="custom-item-model"
                  type="text"
                  placeholder="เช่น ความยาว 2 เมตร สีเทาพาสเทล, มิลลิแอมป์..."
                  value={customModel}
                  onChange={(e) => setCustomModel(e.target.value)}
                  className="w-full text-xs p-3 rounded-xl border border-zinc-800 bg-zinc-950 text-white placeholder-zinc-650 focus:outline-none focus:border-purple-600 font-sans"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                {/* Category 选择 Selector */}
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest font-mono">
                    หมวดหมู่สินค้า
                  </label>
                  <select
                    id="custom-item-category"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value as Category)}
                    className="w-full text-xs p-3 rounded-xl border border-zinc-800 bg-zinc-950 text-white focus:outline-none focus:border-purple-600 font-sans cursor-pointer font-bold"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat} className="bg-zinc-905 block text-zinc-350">
                        {(categoryEmojis as any)[cat] || '🔌'} {cat}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Custom Quantity */}
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest font-mono">
                    จำนวนสั่งเบิก ({getProductUnit(customCategory)})
                  </label>
                  <div className="flex items-center justify-between bg-zinc-950 rounded-xl p-0.5 border border-zinc-800 h-[44px]">
                    <button
                      type="button"
                      id="btn-custom-qty-minus"
                      onClick={() => setCustomQty(prev => Math.max(1, prev - 1))}
                      className="w-9 h-9 flex items-center justify-center rounded-lg bg-zinc-900 text-white font-black text-sm hover:bg-zinc-800 cursor-pointer"
                    >
                      -
                    </button>
                    <span className="text-xs font-mono font-black text-white px-2">
                      {customQty}
                    </span>
                    <button
                      type="button"
                      id="btn-custom-qty-plus"
                      onClick={() => setCustomQty(prev => Math.min(99, prev + 1))}
                      className="w-9 h-9 flex items-center justify-center rounded-lg bg-zinc-900 text-white font-black text-sm hover:bg-zinc-800 cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              {/* Remarks/Optional specification */}
              <div className="space-y-1">
                <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest font-mono">
                  บันทึกความต้องการ / ข้อมูลจัดหาราคาส่ง (พิ่มเติม)
                </label>
                <textarea
                  id="custom-item-remarks"
                  rows={2}
                  placeholder="เช่น ยี่ห้อแท้เท่านั้น, ลูกค้าโอนจองมัดจำเต็มจำนวนเรียบร้อย..."
                  value={customRemarks}
                  onChange={(e) => setCustomRemarks(e.target.value)}
                  className="w-full text-xs p-3 rounded-xl border border-zinc-800 bg-zinc-950 text-white placeholder-zinc-650 focus:outline-none focus:border-purple-600 font-sans"
                />
              </div>

              {/* Submit / Confirm Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  id="btn-confirm-add-custom"
                  className="w-full py-3 bg-purple-650 hover:bg-purple-700 active:bg-purple-800 font-black text-xs uppercase tracking-wider text-white rounded-2xl transition-all shadow-md shadow-purple-500/10 hover:shadow-lg hover:shadow-purple-500/20 cursor-pointer font-sans"
                >
                  ➕ เพิ่มรายการพิเศษลงตะกร้า
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

    </div>
  );
}
