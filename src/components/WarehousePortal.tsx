/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { 
  Package, 
  Plus, 
  Edit, 
  Trash2, 
  RefreshCw, 
  ArrowRight,
  CheckCircle2, 
  XCircle, 
  Clock, 
  FileSpreadsheet, 
  Upload, 
  Download, 
  MessageSquare, 
  AlertTriangle, 
  TrendingDown, 
  Layers, 
  Truck,
  UserCheck,
  ClipboardList,
  Search,
  Check,
  ChevronRight
} from 'lucide-react';
import { 
  Product, 
  OrderRequest, 
  Category, 
  CATEGORIES, 
  RequestStatus, 
  OperationLog, 
  RestockLog,
  getProductUnit
} from '../types';
import { parseExcelFile, exportToExcel } from '../utils/excel';
import { playNotificationSound } from './AudioNotification';

interface WarehousePortalProps {
  products: Product[];
  orders: OrderRequest[];
  logs: OperationLog[];
  restocks: RestockLog[];
  onAddProduct: (product: Omit<Product, 'id'>) => void;
  onEditProduct: (pId: string, updated: Partial<Product>) => void;
  onDeleteProduct: (pId: string) => void;
  onRestockProduct: (pId: string, amount: number, operator: string, remarks: string) => void;
  onUpdateOrderStatus: (orderId: string, status: RequestStatus, replyRemarks?: string) => void;
  onImportProducts: (imported: Omit<Product, 'id'>[]) => void;
  currentUser: string;
}

export default function WarehousePortal({
  products,
  orders,
  logs,
  restocks,
  onAddProduct,
  onEditProduct,
  onDeleteProduct,
  onRestockProduct,
  onUpdateOrderStatus,
  onImportProducts,
  currentUser
}: WarehousePortalProps) {
  // Navigation tabs 'requests' | 'inventory' | 'restock-history' | 'audit'
  const [activeSubTab, setActiveSubTab] = useState<'requests' | 'inventory' | 'restock-history' | 'audit'>('requests');

  // Search & Filter state for stocks layout
  const [inventorySearch, setInventorySearch] = useState('');
  const [inventoryCategory, setInventoryCategory] = useState<Category | 'ทั้งหมด'>('ทั้งหมด');
  const [stockStatusFilter, setStockStatusFilter] = useState<'all' | 'normal' | 'low' | 'out'>('all');

  // Request status search & filter (enables filtering requests by statuses)
  const [orderStatusFilter, setOrderStatusFilter] = useState<RequestStatus | 'all'>('all');

  // Interactive fulfillment checkboxes map per order: Record<OrderId, { picked: boolean; waitingOrder: boolean; awaitingArrival: boolean; ordered: boolean }>
  const [orderChecklist, setOrderChecklist] = useState<Record<string, { picked: boolean; waitingOrder: boolean; awaitingArrival: boolean; ordered: boolean }>>({});

  // Local Add/Edit product states
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState<Product | null>(null);
  
  // Product state model
  const [productForm, setProductForm] = useState({
    name: '',
    model: '',
    category: 'โทรศัพท์' as Category,
    quantity: 10,
    minStock: 5,
    image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=400&auto=format&fit=crop&q=80'
  });

  // Local restock overlay state
  const [restockTarget, setRestockTarget] = useState<Product | null>(null);
  const [restockAmount, setRestockAmount] = useState(10);
  const [restockRemarks, setRestockRemarks] = useState('');

  // Order status details notes
  const [orderReplyId, setOrderReplyId] = useState<string | null>(null);
  const [tempReplyRemarks, setTempReplyRemarks] = useState('');

  // Import excel mapping flow
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importStatus, setImportStatus] = useState<{
    headers: string[];
    mapping: Record<string, string>;
    preview: Partial<Product>[];
  } | null>(null);

  // Executive filter exports
  const [exportCategory, setExportCategory] = useState<Category | 'ทั้งหมด'>('ทั้งหมด');

  // Compute stock health category counts
  const counts = useMemo(() => {
    let normal = 0;
    let low = 0;
    let out = 0;

    products.forEach((p) => {
      if (p.quantity === 0) out++;
      else if (p.quantity <= p.minStock) low++;
      else normal++;
    });

    return { normal, low, out, total: products.length };
  }, [products]);

  // Compute pending orders counts for states
  const pendingOrdersCount = useMemo(() => {
    return orders.filter(o => o.status === 'รออนุมัติ').length;
  }, [orders]);

  const prepOrdersCount = useMemo(() => {
    return orders.filter(o => o.status === 'กำลังจัดสินค้า').length;
  }, [orders]);

  const shippedOrdersCount = useMemo(() => {
    return orders.filter(o => o.status === 'จัดส่งแล้ว' || o.status === 'รับสินค้าแล้ว').length;
  }, [orders]);

  // Handle excel drop or select upload
  const triggerExcelSelect = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleExcelUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const data = evt.target?.result;
        if (data instanceof ArrayBuffer) {
          const result = await parseExcelFile(data);
          
          setImportStatus({
            headers: result.headers,
            mapping: result.suggestedMapping,
            preview: result.mappedRows
          });
          playNotificationSound('ding');
        }
      } catch (err: any) {
        alert('เกิดข้อผิดพลาดในการอ่านไฟล์ Excel: ' + err.message);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // Finalize excel import confirmation
  const submitExcelImport = () => {
    if (!importStatus) return;
    
    const finalImportList: Omit<Product, 'id'>[] = importStatus.preview.map((row) => ({
      name: row.name || 'ไม่มีชื่อสินค้า',
      model: row.model || 'ไม่มีระบุรุ่น',
      category: row.category || 'อุปกรณ์เสริม',
      quantity: row.quantity || 0,
      minStock: row.minStock || 5,
      image: row.image || 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=400&auto=format&fit=crop&q=80'
    }));

    onImportProducts(finalImportList);
    setImportStatus(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Trigger Excel Report Download
  const handleExportAll = () => {
    const dataToExport = products
      .filter((p) => exportCategory === 'ทั้งหมด' || p.category === exportCategory)
      .map((p) => ({
        'รหัสสินค้า': p.id,
        'ชื่อสินค้า': p.name,
        'รุ่น': p.model,
        'หมวดหมู่': p.category,
        'จำนวนคงเหลือ': p.quantity,
        'สต๊อกขั้นต่ำ': p.minStock,
        'สถานะคงเหลือ': p.quantity === 0 ? '🔴 หมดสต๊อก' : p.quantity <= p.minStock ? '🟠 ใกล้หมด' : '🟢 ปกติ'
      }));

    exportToExcel(dataToExport, `Inventory-Report-${exportCategory}`);
    playNotificationSound('success');
  };

  // Download clean Excel file template with an image URL column
  const handleDownloadTemplate = () => {
    const templateData = [
      {
        'ชื่อสินค้า': 'iPhone 15 Pro Max',
        'รุ่น': '256GB Titanium Gray',
        'หมวดหมู่': 'โทรศัพท์',
        'จำนวนคงเหลือ': 50,
        'สต๊อกขั้นต่ำ': 10,
        'ที่อยู่รูปภาพ': 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?w=400&q=80'
      },
      {
        'ชื่อสินค้า': 'iPad Air M2',
        'รุ่น': '128GB Wi-Fi Blue',
        'หมวดหมู่': 'แท็บเล็ต',
        'จำนวนคงเหลือ': 15,
        'สต๊อกขั้นต่ำ': 5,
        'ที่อยู่รูปภาพ': 'https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?w=400&q=80'
      },
      {
        'ชื่อสินค้า': 'สายชาร์จ Anker USB-C to Lightning',
        'รุ่น': 'PowerLine III Flow 0.9m',
        'หมวดหมู่': 'สายชาร์จ',
        'จำนวนคงเหลือ': 120,
        'สต๊อกขั้นต่ำ': 20,
        'ที่อยู่รูปภาพ': 'https://images.unsplash.com/photo-1583394838336-acd977736f90?w=400&q=80'
      },
      {
        'ชื่อสินค้า': 'หัวชาร์จ Eloop C12 GaN 65W',
        'รุ่น': 'Multi Port Fast Charger',
        'หมวดหมู่': 'หัวชาร์จ',
        'จำนวนคงเหลือ': 80,
        'สต๊อกขั้นต่ำ': 15,
        'ที่อยู่รูปภาพ': 'https://images.unsplash.com/photo-1622445262465-2481c4574875?w=400&q=80'
      }
    ];

    exportToExcel(templateData, 'M-Phone-Shop-Template-Product-Additions');
    playNotificationSound('success');
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAddProduct(productForm);
    setShowAddModal(false);
    setProductForm({
      name: '',
      model: '',
      category: 'โทรศัพท์',
      quantity: 10,
      minStock: 5,
      image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=400&auto=format&fit=crop&q=80'
    });
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!showEditModal) return;
    onEditProduct(showEditModal.id, showEditModal);
    setShowEditModal(null);
    playNotificationSound('success');
  };

  const handleRestockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockTarget) return;
    onRestockProduct(restockTarget.id, restockAmount, currentUser, restockRemarks);
    setRestockTarget(null);
    setRestockAmount(10);
    setRestockRemarks('');
  };

  const handleStatusUpdate = (orderId: string, status: RequestStatus) => {
    onUpdateOrderStatus(orderId, status, tempReplyRemarks || undefined);
    setOrderReplyId(null);
    setTempReplyRemarks('');
    playNotificationSound(status === 'ยกเลิก' ? 'alert' : 'success');
  };

  // Checkbox togglers for active picking process
  const toggleFulfillmentCheck = (orderId: string, step: 'picked' | 'waitingOrder' | 'awaitingArrival' | 'ordered') => {
    setOrderChecklist(prev => {
      const existing = prev[orderId] || { picked: false, waitingOrder: false, awaitingArrival: false, ordered: false };
      const updated = {
        ...prev,
        [orderId]: {
          ...existing,
          [step]: !existing[step]
        }
      };
      
      // Play high end ding tone
      playNotificationSound('ding');
      return updated;
    });
  };

  // Filter requests list based on orderStatusFilter search state
  const filteredOrders = useMemo(() => {
    return orders
      .filter((o) => {
        if (orderStatusFilter === 'all') return true;
        if (orderStatusFilter === 'จัดส่งแล้ว') {
          // Both shipped or received are treated as completed shipped processes
          return o.status === 'จัดส่งแล้ว' || o.status === 'รับสินค้าแล้ว';
        }
        return o.status === orderStatusFilter;
      })
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [orders, orderStatusFilter]);

  // Filter central inventory products with search triggers
  const filteredInventory = useMemo(() => {
    return products.filter((p) => {
      const matchSearch = 
        p.name.toLowerCase().includes(inventorySearch.toLowerCase()) ||
        p.model.toLowerCase().includes(inventorySearch.toLowerCase());
      
      const matchCategory = inventoryCategory === 'ทั้งหมด' || p.category === inventoryCategory;
      
      const isLow = p.quantity <= p.minStock && p.quantity > 0;
      const isOut = p.quantity === 0;
      const isNormal = p.quantity > p.minStock;

      const matchStatus = 
        stockStatusFilter === 'all' ||
        (stockStatusFilter === 'normal' && isNormal) ||
        (stockStatusFilter === 'low' && isLow) ||
        (stockStatusFilter === 'out' && isOut);

      return matchSearch && matchCategory && matchStatus;
    });
  }, [products, inventorySearch, inventoryCategory, stockStatusFilter]);

  return (
    <div className="space-y-6" id="central-warehouse-portal">
      
      {/* 5 COLLAPSED LUXURY INTERACTIVE DASHBOARD CARDS FOR CENTRAL VIEW */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3" id="warehouse-unified-dashboard">
        
        {/* 1. คำขอใหม่ */}
        <div 
          onClick={() => { 
            setActiveSubTab('requests'); 
            setOrderStatusFilter('รออนุมัติ'); 
            playNotificationSound('ding');
          }} 
          className={`relative p-4 rounded-2xl border transition-all cursor-pointer select-none ${
            activeSubTab === 'requests' && orderStatusFilter === 'รออนุมัติ'
              ? 'bg-red-950/20 border-red-500 shadow-md shadow-red-950/40 ring-1 ring-red-500/20'
              : 'bg-zinc-900/60 border-zinc-800 hover:border-red-650/40 hover:bg-zinc-900'
          }`}
          style={{ minHeight: '90px' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold text-zinc-400 uppercase tracking-widest">📥 คำขอใหม่</span>
            {pendingOrdersCount > 0 && (
              <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-ping"></span>
            )}
          </div>
          <p className="text-3xl font-extrabold text-white mt-1.5 font-mono">{pendingOrdersCount}</p>
          <p className="text-[10px] text-zinc-500">รอตรวจสอบสถานะ</p>
        </div>

        {/* 2. กำลังจัด */}
        <div 
          onClick={() => { 
            setActiveSubTab('requests'); 
            setOrderStatusFilter('กำลังจัดสินค้า'); 
            playNotificationSound('ding');
          }} 
          className={`relative p-4 rounded-2xl border transition-all cursor-pointer select-none ${
            activeSubTab === 'requests' && orderStatusFilter === 'กำลังจัดสินค้า'
              ? 'bg-blue-950/20 border-blue-500 shadow-md shadow-blue-950/40 ring-1 ring-blue-500/20'
              : 'bg-zinc-900/60 border-zinc-800 hover:border-blue-550/40 hover:bg-zinc-900'
          }`}
          style={{ minHeight: '90px' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold text-zinc-400 uppercase tracking-widest">📦 กำลังจัด</span>
            <Clock className={`w-3.5 h-3.5 ${prepOrdersCount > 0 ? 'text-blue-550 animate-spin' : 'text-zinc-600'}`} style={{ animationDuration: '4s' }} />
          </div>
          <p className="text-3xl font-extrabold text-white mt-1.5 font-mono">{prepOrdersCount}</p>
          <p className="text-[10px] text-zinc-500">ขั้นตอนการแพ็กเก็ตสเปก</p>
        </div>

        {/* 3. ส่งแล้ว */}
        <div 
          onClick={() => { 
            setActiveSubTab('requests'); 
            setOrderStatusFilter('จัดส่งแล้ว'); 
            playNotificationSound('ding');
          }} 
          className={`relative p-4 rounded-2xl border transition-all cursor-pointer select-none ${
            activeSubTab === 'requests' && orderStatusFilter === 'จัดส่งแล้ว'
              ? 'bg-purple-950/20 border-purple-500 shadow-md shadow-purple-950/40 ring-1 ring-purple-500/20'
              : 'bg-zinc-900/60 border-zinc-800 hover:border-purple-650/40 hover:bg-zinc-900'
          }`}
          style={{ minHeight: '90px' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold text-zinc-400 uppercase tracking-widest">🚚 ส่งแล้ว</span>
            <Truck className="w-3.5 h-3.5 text-purple-400" />
          </div>
          <p className="text-3xl font-extrabold text-white mt-1.5 font-mono">{shippedOrdersCount}</p>
          <p className="text-[10px] text-zinc-500">จัดส่งเรียบร้อยแล้ว</p>
        </div>

        {/* 4. ใกล้หมด */}
        <div 
          onClick={() => { 
            setActiveSubTab('inventory'); 
            setStockStatusFilter('low'); 
            playNotificationSound('ding');
          }} 
          className={`relative p-4 rounded-2xl border transition-all cursor-pointer select-none ${
            activeSubTab === 'inventory' && stockStatusFilter === 'low'
              ? 'bg-amber-950/20 border-amber-500 shadow-md shadow-amber-950/40 ring-1 ring-amber-500/20'
              : 'bg-zinc-900/60 border-zinc-800 hover:border-amber-650/40 hover:bg-zinc-900'
          }`}
          style={{ minHeight: '90px' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold text-zinc-400 uppercase tracking-widest">⚠️ ใกล้หมด</span>
            <TrendingDown className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <p className="text-3xl font-extrabold text-amber-550 mt-1.5 font-mono">{counts.low}</p>
          <p className="text-[10px] text-zinc-500">ต่ำกว่าเกณฑ์ความปลอดภัย</p>
        </div>

        {/* 5. หมดสต๊อก */}
        <div 
          onClick={() => { 
            setActiveSubTab('inventory'); 
            setStockStatusFilter('out'); 
            playNotificationSound('ding');
          }} 
          className={`relative p-4 rounded-2xl border transition-all cursor-pointer select-none ${
            activeSubTab === 'inventory' && stockStatusFilter === 'out'
              ? 'bg-red-950/30 border-red-655 shadow-md shadow-red-950/40 ring-1 ring-red-500/20'
              : 'bg-zinc-900/60 border-zinc-800 hover:border-red-650/40 hover:bg-zinc-900'
          }`}
          style={{ minHeight: '90px' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold text-zinc-400 uppercase tracking-widest">❌ หมดสต๊อก</span>
            <AlertTriangle className="w-3.5 h-3.5 text-red-500 animate-bounce" />
          </div>
          <p className="text-3xl font-extrabold text-red-600 mt-1.5 font-mono">{counts.out}</p>
          <p className="text-[10px] text-zinc-500">เครื่องหมดชำรุดเสียหาย</p>
        </div>

      </div>

      {/* SUB TABS NAVIGATION */}
      <div className="grid grid-cols-4 gap-1 p-1 bg-zinc-900/80 rounded-xl border border-zinc-800/80">
        <button
          id="tab-btn-requests"
          onClick={() => { setActiveSubTab('requests'); playNotificationSound('ding'); }}
          className={`flex flex-col sm:flex-row items-center justify-center space-y-1 sm:space-y-0 sm:space-x-1.5 py-3 rounded-lg text-xs font-bold transition-all ${
            activeSubTab === 'requests'
              ? 'bg-zinc-800 text-red-500 shadow-md ring-1 ring-zinc-700/50'
              : 'text-zinc-400 hover:bg-zinc-800/30'
          }`}
        >
          <ClipboardList className="w-4 h-4 shrink-0" />
          <span className="text-[10px] sm:text-xs">ควบคุมคำขอเบิก</span>
        </button>
        <button
          id="tab-btn-inventory"
          onClick={() => { setActiveSubTab('inventory'); playNotificationSound('ding'); }}
          className={`flex flex-col sm:flex-row items-center justify-center space-y-1 sm:space-y-0 sm:space-x-1.5 py-3 rounded-lg text-xs font-bold transition-all ${
            activeSubTab === 'inventory'
              ? 'bg-zinc-800 text-red-500 shadow-md ring-1 ring-zinc-700/50'
              : 'text-zinc-400 hover:bg-zinc-800/30'
          }`}
        >
          <Layers className="w-4 h-4 shrink-0" />
          <span className="text-[10px] sm:text-xs">รายการคลังสต๊อก</span>
        </button>
        <button
          id="tab-btn-restocks"
          onClick={() => { setActiveSubTab('restock-history'); playNotificationSound('ding'); }}
          className={`flex flex-col sm:flex-row items-center justify-center space-y-1 sm:space-y-0 sm:space-x-1.5 py-3 rounded-lg text-xs font-bold transition-all ${
            activeSubTab === 'restock-history'
              ? 'bg-zinc-800 text-red-500 shadow-md ring-1 ring-zinc-700/50'
              : 'text-zinc-400 hover:bg-zinc-800/30'
          }`}
        >
          <RefreshCw className="w-4 h-4 shrink-0" />
          <span className="text-[10px] sm:text-xs">ประวัติเติมสต๊อก</span>
        </button>
        <button
          id="tab-btn-audit"
          onClick={() => { setActiveSubTab('audit'); playNotificationSound('ding'); }}
          className={`flex flex-col sm:flex-row items-center justify-center space-y-1 sm:space-y-0 sm:space-x-1.5 py-3 rounded-lg text-xs font-bold transition-all ${
            activeSubTab === 'audit'
              ? 'bg-zinc-800 text-red-500 shadow-md ring-1 ring-zinc-700/50'
              : 'text-zinc-400 hover:bg-zinc-800/30'
          }`}
        >
          <UserCheck className="w-4 h-4 shrink-0" />
          <span className="text-[10px] sm:text-xs">Log บันทึกทำงาน</span>
        </button>
      </div>

      {/* ======================= SUB TAB 1: BRANCH REQUESTS ======================= */}
      {activeSubTab === 'requests' && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 sm:p-6 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-zinc-800 pb-4 gap-3">
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-md font-extrabold text-white">คำสั่งซื้อและใบขอเบิกสินค้า</h3>
                {orderStatusFilter !== 'all' && (
                  <span className="px-2 py-0.5 bg-zinc-800 text-zinc-400 rounded-md text-[10px] font-mono">
                    กรอง: {orderStatusFilter}
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-400 mt-1">พิจารณาใบเสนอใบเบิก ดำเนินการตรวจสอบ หยิบสินค้า คัดสรร และอนุมัติขนส่งสต๊อกรายสาขา</p>
            </div>
            
            <div className="flex items-center space-x-1.5">
              <select
                id="requests-status-filter-dropdown"
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value as any)}
                className="bg-zinc-950 border border-zinc-800 text-xs font-extrabold rounded-xl px-2.5 py-2 text-white"
              >
                <option value="all">แสดงสถานะทั้งหมด</option>
                <option value="รออนุมัติ">⏳ รออนุมัติ</option>
                <option value="กำลังจัดสินค้า">📦 กำลังจัดพัสดุ</option>
                <option value="จัดส่งแล้ว">🚚 จัดส่งแล้ว</option>
                <option value="ยกเลิก">❌ ยกเลิก</option>
              </select>

              {orderStatusFilter !== 'all' && (
                <button 
                  onClick={() => setOrderStatusFilter('all')}
                  className="px-2.5 py-2 bg-zinc-800 hover:bg-zinc-755 text-zinc-300 text-xs rounded-xl"
                >
                  ล้าง
                </button>
              )}
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="py-16 text-center">
              <ClipboardList className="w-12 h-12 mx-auto text-zinc-700 mb-3 animate-pulse" />
              <p className="text-sm font-bold text-zinc-500">ไม่พบใบรายการขอเบิกที่ตรงกับกองกรองนี้</p>
              <button 
                onClick={() => setOrderStatusFilter('all')}
                className="mt-3 text-red-500 text-xs font-bold hover:underline"
              >
                แสดงใบคำขอเบิกทั้งหมด
              </button>
            </div>
          ) : (
            <div className="space-y-6" id="warehouse-requests-list">
              {filteredOrders.map((order) => {
                const isPendingNotes = orderReplyId === order.id;

                const statusStyles: Record<string, { bg: string; text: string; label: string }> = {
                  'รออนุมัติ': {
                    bg: 'bg-yellow-500/10 border-yellow-500/20',
                    text: 'text-yellow-400',
                    label: '⏳ รอคลังตรวจสอบ'
                  },
                  'กำลังจัดสินค้า': {
                    bg: 'bg-blue-500/10 border-blue-500/20',
                    text: 'text-blue-400',
                    label: '📦 กำลังเตรียมแพ็กเกจ'
                  },
                  'จัดส่งแล้ว': {
                    bg: 'bg-purple-500/10 border-purple-500/20',
                    text: 'text-purple-400',
                    label: '🚚 ขนส่งมอบออกคลังแล้ว'
                  },
                  'รับสินค้าแล้ว': {
                    bg: 'bg-emerald-500/10 border-emerald-500/30',
                    text: 'text-emerald-400',
                    label: '✅ ได้รับพัสดุเรียบร้อย'
                  },
                  'ยกเลิก': {
                    bg: 'bg-red-500/10 border-red-500/20',
                    text: 'text-red-400',
                    label: '❌ ยกเลิกคำสั่งซื้อ'
                  }
                };

                const currentStyle = statusStyles[order.status] || statusStyles['รออนุมัติ'];

                // Fulfillment steps checked state
                const checks = orderChecklist[order.id] || { picked: false, waitingOrder: false, awaitingArrival: false, ordered: false };
                const isFulfillmentFinished = checks.picked && checks.waitingOrder && checks.awaitingArrival && checks.ordered;

                return (
                  <div
                    key={order.id}
                    className={`p-4 sm:p-5 border rounded-2xl bg-zinc-950 shadow-xs space-y-4 transition-all relative overflow-hidden ${
                      order.status === 'รออนุมัติ' ? 'border-red-500/30 bg-red-950/5' : 'border-zinc-800'
                    }`}
                  >
                    {/* Top banner */}
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-zinc-800 gap-2">
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="px-2.5 py-0.5 bg-red-650 text-white text-[10px] font-black rounded-lg uppercase tracking-wide">
                            {order.branchName}
                          </span>
                          <span className="text-[10px] font-mono text-zinc-500">
                            {new Date(order.timestamp).toLocaleString('th-TH')}
                          </span>
                        </div>
                        <h4 className="text-sm font-bold text-white mt-1">
                          รหัสใบเบิก: <span className="font-mono text-red-500 text-medium font-bold">{order.id}</span>
                        </h4>
                      </div>

                      <div className="flex items-center">
                        <span className={`px-2.5 py-1 text-xs font-extrabold rounded-lg border ${currentStyle.bg} ${currentStyle.text}`}>
                          {currentStyle.label}
                        </span>
                      </div>
                    </div>

                    {/* Custom order items mapping list */}
                    <div className="space-y-2">
                      <span className="text-[9px] font-extrabold text-zinc-500 uppercase tracking-widest block font-mono">
                        รายการอุปกรณ์ทั้งหมดที่ขอเบิก
                      </span>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {order.items.map((item, index) => (
                          <div key={index} className="flex justify-between items-center bg-zinc-900 border border-zinc-800/80 p-3 rounded-xl">
                            <div className="min-w-0 pr-2">
                              <p className="text-xs font-black text-white truncate">
                                {item.name}
                              </p>
                              <p className="text-[10px] text-zinc-400 font-mono mt-0.5">
                                Spec: {item.model}
                              </p>
                              {item.remarks && (
                                <p className="text-[10px] text-amber-550 font-bold mt-1 bg-amber-500/10 px-1.5 py-0.5 rounded inline-block">
                                  📌 {item.remarks}
                                </p>
                              )}
                            </div>
                            <span className="text-xs font-black text-rose-500 bg-red-950/20 border border-red-900/30 px-2.5 py-1 rounded-lg font-mono">
                              {item.quantity} {getProductUnit(item.category)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Interactive Fulfillment Checklist (ONLY for 'กำลังจัดสินค้า' or 'รออนุมัติ') */}
                    {(order.status === 'กำลังจัดสินค้า' || order.status === 'รออนุมัติ') && (
                      <div className="p-4 bg-zinc-900/80 border border-zinc-800 rounded-xl space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-black text-red-500 uppercase tracking-widest block font-mono">
                            🛠️ ขั้นตอนจัดสินค้าขนส่งออกคลัง (Fulfillment Task Checklist)
                          </span>
                          {isFulfillmentFinished ? (
                            <span className="px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-bold rounded">
                              ครบถ้วน 100%
                            </span>
                          ) : (
                            <span className="text-[10px] text-zinc-500 font-mono">กรุณาเช็กถ้วนถี่ก่อนส่งงาน</span>
                          )}
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 pt-1">
                          
                          {/* Checklist 1 */}
                          <div 
                            onClick={() => toggleFulfillmentCheck(order.id, 'picked')}
                            className={`flex items-center space-x-2.5 p-3 rounded-xl border cursor-pointer select-none transition-all active:scale-95 ${
                              checks.picked 
                                ? 'bg-red-950/10 border-red-500/50 text-white' 
                                : 'bg-zinc-950 border-zinc-800/80 text-zinc-400 hover:border-zinc-700'
                            }`}
                            style={{ minHeight: '48px' }}
                          >
                            <div className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 transition-all ${
                              checks.picked ? 'bg-red-650 border-red-650 text-white' : 'border-zinc-700 bg-zinc-900'
                            }`}>
                              {checks.picked && <Check className="w-3.5 h-3.5" />}
                            </div>
                            <span className="text-xs font-bold font-mono">1. เบิกแล้ว</span>
                          </div>

                          {/* Checklist 2 */}
                          <div 
                            onClick={() => toggleFulfillmentCheck(order.id, 'waitingOrder')}
                            className={`flex items-center space-x-2.5 p-3 rounded-xl border cursor-pointer select-none transition-all active:scale-95 ${
                              checks.waitingOrder 
                                ? 'bg-red-950/10 border-red-500/50 text-white' 
                                : 'bg-zinc-950 border-zinc-800/80 text-zinc-400 hover:border-zinc-700'
                            }`}
                            style={{ minHeight: '48px' }}
                          >
                            <div className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 transition-all ${
                              checks.waitingOrder ? 'bg-red-650 border-red-650 text-white' : 'border-zinc-700 bg-zinc-900'
                            }`}>
                              {checks.waitingOrder && <Check className="w-3.5 h-3.5" />}
                            </div>
                            <span className="text-xs font-bold font-mono">2. รอสั่ง</span>
                          </div>

                          {/* Checklist 3 */}
                          <div 
                            onClick={() => toggleFulfillmentCheck(order.id, 'awaitingArrival')}
                            className={`flex items-center space-x-2.5 p-3 rounded-xl border cursor-pointer select-none transition-all active:scale-95 ${
                              checks.awaitingArrival 
                                ? 'bg-red-950/10 border-red-500/50 text-white' 
                                : 'bg-zinc-950 border-zinc-800/80 text-zinc-400 hover:border-zinc-700'
                            }`}
                            style={{ minHeight: '48px' }}
                          >
                            <div className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 transition-all ${
                              checks.awaitingArrival ? 'bg-red-650 border-red-650 text-white' : 'border-zinc-700 bg-zinc-900'
                            }`}>
                              {checks.awaitingArrival && <Check className="w-3.5 h-3.5" />}
                            </div>
                            <span className="text-xs font-bold font-mono">3. รอของเข้า</span>
                          </div>

                          {/* Checklist 4 */}
                          <div 
                            onClick={() => toggleFulfillmentCheck(order.id, 'ordered')}
                            className={`flex items-center space-x-2.5 p-3 rounded-xl border cursor-pointer select-none transition-all active:scale-95 ${
                              checks.ordered 
                                ? 'bg-red-950/10 border-red-500/50 text-white' 
                                : 'bg-zinc-950 border-zinc-800/80 text-zinc-400 hover:border-zinc-700'
                            }`}
                            style={{ minHeight: '48px' }}
                          >
                            <div className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 transition-all ${
                              checks.ordered ? 'bg-red-650 border-red-650 text-white' : 'border-zinc-700 bg-zinc-900'
                            }`}>
                              {checks.ordered && <Check className="w-3.5 h-3.5" />}
                            </div>
                            <span className="text-xs font-bold font-mono">4. สั่งแล้ว</span>
                          </div>

                        </div>
                      </div>
                    )}

                    {/* Remarks reply visual */}
                    {(order.remarks || order.replyRemarks) && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3.5 bg-zinc-900/60 rounded-xl border border-zinc-800/80">
                        {order.remarks && (
                          <div>
                            <span className="text-[9px] font-extrabold text-zinc-500 block uppercase font-mono">
                              หมายเหตุอ้างอิงจากสาขาแจงมา:
                            </span>
                            <p className="text-xs text-zinc-300 mt-1">
                              "{order.remarks}"
                            </p>
                          </div>
                        )}
                        {order.replyRemarks && (
                          <div>
                            <span className="text-[9px] font-extrabold text-red-400 block uppercase font-mono flex items-center">
                              📝 บันทึกตอบกลับคลัง:
                            </span>
                            <p className="text-xs font-bold text-zinc-200 mt-1">
                              {order.replyRemarks}
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Bottom Action controllers */}
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between py-1 gap-3 pt-3 border-t border-zinc-800">
                      
                      {/* Open reply overlay note builder */}
                      {!isPendingNotes ? (
                        <button
                          id={`btn-open-reply-${order.id}`}
                          onClick={() => {
                            setOrderReplyId(order.id);
                            setTempReplyRemarks(order.replyRemarks || '');
                          }}
                          className="text-xs font-bold text-zinc-400 hover:text-white flex items-center self-start space-x-1 py-2"
                          style={{ minHeight: '44px' }}
                        >
                          <MessageSquare className="w-4 h-4 text-zinc-500" />
                          <span>{order.replyRemarks ? '✍️ แก้ไขโน้ตบันทึก' : '➕ เขียนโน้ตตอบกลับสาขา'}</span>
                        </button>
                      ) : (
                        <div className="flex-1 max-w-sm space-y-1.5 py-1">
                          <input
                            id={`reply-input-${order.id}`}
                            type="text"
                            placeholder="พิมพ์ระบุเลขพัสดุ, วันส่งมอบ หรือปัญหา..."
                            value={tempReplyRemarks}
                            onChange={(e) => setTempReplyRemarks(e.target.value)}
                            className="w-full text-xs p-2 rounded-xl border border-zinc-850 bg-zinc-900 text-white focus:border-red-500 outline-none"
                            style={{ minHeight: '40px' }}
                          />
                          <div className="flex items-center space-x-1.5">
                            <button
                              id={`btn-save-reply-${order.id}`}
                              onClick={() => {
                                onUpdateOrderStatus(order.id, order.status, tempReplyRemarks);
                                setOrderReplyId(null);
                                playNotificationSound('success');
                              }}
                              className="px-3 py-1.5 text-[10px] font-extrabold bg-white text-zinc-900 rounded-lg"
                            >
                              บันทึก
                            </button>
                            <button
                              id={`btn-cancel-reply-${order.id}`}
                              onClick={() => setOrderReplyId(null)}
                              className="px-3 py-1.5 text-[10px] font-extrabold text-zinc-400 hover:underline"
                            >
                              ยกเลิก
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Giant Action status update buttons */}
                      <div className="flex flex-wrap gap-2 justify-end">
                        
                        {order.status === 'รออนุมัติ' && (
                          <>
                            <button
                              id={`status-btn-prepare-${order.id}`}
                              onClick={() => handleStatusUpdate(order.id, 'กำลังจัดสินค้า')}
                              className="px-4 py-3 bg-red-600 hover:bg-red-700 text-white text-xs font-black rounded-xl transition-all shadow-md flex items-center space-x-1.5"
                              style={{ minHeight: '48px' }}
                            >
                              <span>อนุมัติ & จัดพัสดุ 📦</span>
                            </button>
                            <button
                              id={`status-btn-cancel-${order.id}`}
                              onClick={() => handleStatusUpdate(order.id, 'ยกเลิก')}
                              className="px-3.5 py-3 border border-zinc-800 hover:bg-red-950/20 text-zinc-300 text-xs font-bold rounded-xl transition-all"
                              style={{ minHeight: '48px' }}
                            >
                              <span>ปฏิเสธคำขอ ✕</span>
                            </button>
                          </>
                        )}

                        {order.status === 'กำลังจัดสินค้า' && (
                          <div className="flex flex-col items-end gap-1.5 w-full sm:w-auto">
                            {!isFulfillmentFinished ? (
                              <div className="text-[10px] text-amber-500 font-bold bg-amber-500/10 border border-amber-550/20 px-3 py-1.5 rounded-lg text-center">
                                ⚠️ ต้องติ๊กเช็คลิสต์ ครบทั้ง 4 รายการก่อน จึงปุ่มกด "ส่งสินค้า" จะแสดงขึ้นมา
                              </div>
                            ) : null}

                            <div className="flex gap-2">
                              {/* Show Only If checklist completed */}
                              {isFulfillmentFinished ? (
                                <button
                                  id={`status-btn-ship-${order.id}`}
                                  onClick={() => handleStatusUpdate(order.id, 'จัดส่งแล้ว')}
                                  className="px-5 py-3.5 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white text-xs font-black rounded-xl transition-all shadow-lg animate-bounce flex items-center space-x-1.5 uppercase"
                                  style={{ minHeight: '48px' }}
                                >
                                  <span>🚚 ส่งสินค้าเรียบร้อย</span>
                                </button>
                              ) : (
                                <button
                                  disabled
                                  className="px-5 py-3.5 bg-zinc-800 text-zinc-500 text-xs font-black rounded-xl cursor-not-allowed opacity-50 flex items-center space-x-1.5"
                                  style={{ minHeight: '48px' }}
                                >
                                  <span>🚚 ติ๊กเช็คลิสต์ให้ครบก่อนส่ง</span>
                                </button>
                              )}

                              <button
                                id={`status-btn-cancel-prep-${order.id}`}
                                onClick={() => handleStatusUpdate(order.id, 'ยกเลิก')}
                                className="px-3 py-3 border border-zinc-800 rounded-xl text-zinc-400 hover:text-white hover:bg-red-950/20 text-xs font-bold"
                                style={{ minHeight: '48px' }}
                              >
                                ยกเลิก ✕
                              </button>
                            </div>
                          </div>
                        )}

                        {order.status === 'จัดส่งแล้ว' && (
                          <div className="flex items-center space-x-2 text-xs font-extrabold text-purple-400 bg-purple-500/10 px-3 py-2 rounded-xl border border-purple-500/20">
                            <Truck className="w-4 h-4 animate-pulse" />
                            <span>คลังส่งเรียบร้อยแล้ว — อยู่ระหว่างรอสาขาปลายทางกดยืนยันตรวจรับ</span>
                          </div>
                        )}

                        {order.status === 'รับสินค้าแล้ว' && (
                          <div className="flex items-center space-x-1.5 text-xs font-black text-emerald-400 bg-emerald-500/15 px-3.5 py-2 rounded-xl border border-emerald-500/20">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>ประมวลเสร็จสิ้นเรียบร้อย สต๊อกหักถอนแล้ว</span>
                          </div>
                        )}

                        {order.status === 'ยกเลิก' && (
                          <div className="flex items-center space-x-1.5 text-xs font-black text-red-400 bg-red-950/10 px-3.5 py-1.5 rounded-xl border border-red-950/30">
                            <XCircle className="w-4 h-4" />
                            <span>พิจารณายกเลิกใบสั่งเบิกแล้ว</span>
                          </div>
                        )}

                      </div>

                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ======================= SUB TAB 2: STOCK INVENTORY ======================= */}
      {activeSubTab === 'inventory' && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 sm:p-6 shadow-sm space-y-6">
          
          {/* Top Control Header bar */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between pb-4 border-b border-zinc-800 gap-4">
            <div>
              <h3 className="text-md font-extrabold text-white">ควบคุมคลังสต๊อกกลาง</h3>
              <p className="text-xs text-zinc-400 mt-1">อัปเดตสเปกคลัง เพิ่มจำนวน ล็อคยอด และแลกแผ่นรายงาน Excel อิมพอร์ตรวบรัด</p>
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx, .xls, .csv"
                onChange={handleExcelUpload}
                className="hidden"
                id="excel-file-uploader-element"
              />

              {/* STYLISH EXCEL IMPORT TRIGGER BUTTON */}
              <button
                id="btn-trigger-excel-upload"
                onClick={triggerExcelSelect}
                className="inline-flex items-center justify-center space-x-2 px-4 py-3 bg-emerald-650 hover:bg-emerald-700 text-white text-xs font-extrabold rounded-xl transition-all shadow-md shadow-emerald-900/10"
                style={{ minHeight: '48px' }}
              >
                <Upload className="w-4 h-4" />
                <span>⬆️ นำเข้า Excel (Import)</span>
              </button>

              {/* STYLISH EXCEL DOWNLOAD TEMPLATE BUTTON */}
              <button
                id="btn-trigger-excel-template"
                onClick={handleDownloadTemplate}
                className="inline-flex items-center justify-center space-x-2 px-4 py-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 hover:text-white text-xs font-extrabold rounded-xl transition-all shadow-md cursor-pointer"
                style={{ minHeight: '48px' }}
                title="ดาวน์โหลดไฟล์เทมเพลตสำหรับนำเข้าสินค้าผ่าน Excel"
              >
                <Download className="w-4 h-4" />
                <span>⬇️ โหลดเทมเพลต Excel (Template)</span>
              </button>

              <button
                id="btn-trigger-product-add"
                onClick={() => { setShowAddModal(true); playNotificationSound('ding'); }}
                className="inline-flex items-center justify-center space-x-2 px-4 py-3 bg-red-600 hover:bg-red-700 text-white text-xs font-black rounded-xl transition-all shadow-md shadow-red-950/40"
                style={{ minHeight: '48px' }}
              >
                <Plus className="w-4 h-4" />
                <span>เพิ่มสินค้าใหม่</span>
              </button>
            </div>
          </div>

          {/* Import mapping overlay sheet */}
          {importStatus && (
            <div className="bg-zinc-950 p-4 rounded-xl border border-emerald-500/30 space-y-4" id="excel-mapping-panel">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <FileSpreadsheet className="w-5 h-5 text-emerald-500" />
                  <h4 className="text-sm font-bold text-white">ตรวจและยืนยันข้อมูล Import Excel อัจฉริยะ</h4>
                </div>
                <button
                  onClick={() => setImportStatus(null)}
                  className="text-xs text-zinc-400 hover:text-red-500 p-1"
                >
                  ✕ ยกเลิก
                </button>
              </div>

              <p className="text-xs text-zinc-400 -mt-1">
                ตรวจพบข้อมูลทั้งหมด <span className="font-bold text-emerald-400">{importStatus.preview.length} รายการ</span> ในตารางไฟล์ ได้จัดจับคีย์อัตโนมัติแล้ว:
              </p>

              {/* Preview columns mappings list */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {Object.entries(importStatus.mapping).map(([field, mappedHeader]) => (
                  <div key={field} className="p-2 bg-zinc-900 rounded border border-zinc-800">
                    <span className="text-[9px] font-bold text-zinc-500 block uppercase font-mono">{field}</span>
                    <span className="text-[11px] font-black text-zinc-200 block truncate">✅ {mappedHeader || '(ไม่แมตช์)'}</span>
                  </div>
                ))}
              </div>

              {/* Spreadsheet horizontal block scroll */}
              <div className="max-h-40 overflow-y-auto overflow-x-auto border border-zinc-800 rounded bg-zinc-900">
                <table className="w-full text-left border-collapse text-xs min-w-[500px]">
                  <thead className="bg-zinc-950 text-[10px] uppercase font-bold sticky top-0 border-b border-zinc-800 text-zinc-400">
                    <tr>
                      <th className="p-2">ชื่อโทรศัพท์ / อุปกรณ์</th>
                      <th className="p-2">รุ่น</th>
                      <th className="p-2">หมวดหมู่</th>
                      <th className="p-2 text-right">จำนวน</th>
                      <th className="p-2 text-right">ต่ำสุด (Min)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importStatus.preview.map((row, index) => (
                      <tr key={index} className="border-b border-zinc-800 text-zinc-300">
                        <td className="p-2 font-black">{row.name}</td>
                        <td className="p-2">{row.model}</td>
                        <td className="p-2 text-zinc-500">{row.category}</td>
                        <td className="p-2 text-right font-mono font-bold text-rose-500">{row.quantity}</td>
                        <td className="p-2 text-right font-mono text-zinc-500">{row.minStock}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end space-x-2 pt-1">
                <button
                  id="btn-excel-mapping-cancel"
                  onClick={() => setImportStatus(null)}
                  className="px-4 py-2 bg-zinc-800 text-zinc-300 text-xs font-bold rounded-lg"
                >
                  ย้อนกลับ
                </button>
                <button
                  id="btn-excel-mapping-confirm"
                  onClick={submitExcelImport}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-lg transition-all"
                >
                  บันทึกเหมาทั้งหมด {importStatus.preview.length} แถว
                </button>
              </div>
            </div>
          )}

          {/* Filtering operations parameters bar */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between bg-zinc-950 p-4 rounded-xl border border-zinc-800 gap-4">
            
            {/* Search */}
            <div className="flex-1 max-w-md relative">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-zinc-500" />
              <input
                id="warehouse-search-inventory"
                type="text"
                placeholder="พิมพ์ค้นหาชื่อคลังสินค้า, สเปกเครื่อง..."
                value={inventorySearch}
                onChange={(e) => setInventorySearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs border border-zinc-800 rounded-lg bg-zinc-900 text-white focus:border-red-500 outline-none"
                style={{ minHeight: '40px' }}
              />
            </div>

            {/* Middle category filter dropdown */}
            <div className="flex flex-wrap gap-2 items-center">
              
              <div className="flex items-center space-x-1.5 text-xs bg-zinc-904 border border-zinc-800 px-3 py-1.5 rounded-lg text-white">
                <span className="text-[10px] font-extrabold text-zinc-500 uppercase tracking-widest font-mono">หมวดอุปกรณ์:</span>
                <select
                  id="warehouse-filter-category"
                  value={inventoryCategory}
                  onChange={(e) => setInventoryCategory(e.target.value as any)}
                  className="bg-transparent border-0 font-bold font-mono text-zinc-200 outline-none p-0 cursor-pointer"
                >
                  <option value="ทั้งหมด">ทั้งหมดทุกหมวด ({products.length})</option>
                  {CATEGORIES.map((cat, i) => (
                    <option key={i} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              {/* Horizontal Health status filters */}
              <div className="flex items-center space-x-1">
                <button
                  id="filter-stock-all"
                  onClick={() => { setStockStatusFilter('all'); playNotificationSound('ding'); }}
                  className={`px-3 py-2 text-[11px] font-bold rounded-lg transition-all ${
                    stockStatusFilter === 'all'
                      ? 'bg-white text-zinc-950 font-black'
                      : 'bg-zinc-900 text-zinc-400 hover:text-white'
                  }`}
                >
                  ทั้งหมด
                </button>
                <button
                  id="filter-stock-low"
                  onClick={() => { setStockStatusFilter('low'); playNotificationSound('ding'); }}
                  className={`px-3 py-2 text-[11px] font-bold rounded-lg transition-all flex items-center space-x-1 ${
                    stockStatusFilter === 'low'
                      ? 'bg-amber-500 text-white font-black'
                      : 'bg-zinc-900 text-amber-500 hover:bg-amber-950/20'
                  }`}
                >
                  <span>⚠️ ใกล้หมด ({counts.low})</span>
                </button>
                <button
                  id="filter-stock-out"
                  onClick={() => { setStockStatusFilter('out'); playNotificationSound('ding'); }}
                  className={`px-3 py-2 text-[11px] font-bold rounded-lg transition-all flex items-center space-x-1 ${
                    stockStatusFilter === 'out'
                      ? 'bg-red-655 text-white font-black'
                      : 'bg-zinc-900 text-red-500 hover:bg-red-950/20'
                  }`}
                >
                  <span>❌ หมดสต๊อก ({counts.out})</span>
                </button>
              </div>

            </div>

          </div>

          {/* Quick Export excel controls trigger box */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between text-xs text-zinc-400 py-3 bg-zinc-950 px-4 rounded-xl border border-zinc-800 gap-3" id="export-controls-bar">
            <span>⬇️ ส่งออกใบข้อมูลคลังกลางแบบ PDF/Excel</span>
            <div className="flex items-center space-x-2">
              <select
                id="export-category-selector"
                value={exportCategory}
                onChange={(e) => setExportCategory(e.target.value as any)}
                className="bg-zinc-900 border border-zinc-800 rounded-lg p-2 text-xs text-zinc-350 focus:border-red-500 outline-none"
              >
                <option value="ทั้งหมด">ส่งออกทั้งหมด</option>
                {CATEGORIES.map((cat, i) => (
                  <option key={i} value={cat}>{cat}</option>
                ))}
              </select>
              
              <button
                id="btn-export-excel-submit"
                onClick={handleExportAll}
                className="inline-flex items-center space-x-1.5 bg-white text-zinc-900 font-extrabold px-3 py-2 hover:opacity-95 rounded-lg whitespace-nowrap"
                style={{ minHeight: '38px' }}
              >
                <Download className="w-3.5 h-3.5" />
                <span>ดาวน์โหลด Excel</span>
              </button>
            </div>
          </div>

          {/* NO WRAP TABLES! RENDER MOBILE FIRST PRESTIGE CARD GRID */}
          {filteredInventory.length === 0 ? (
            <div className="py-20 text-center border border-dashed border-zinc-800 rounded-2xl">
              <Package className="w-12 h-12 mx-auto text-zinc-700 mb-2 animate-pulse" />
              <p className="text-sm font-bold text-zinc-500">ไม่พบรายการพัสดุตามข้อกำหนดค้นหา</p>
              <button 
                onClick={() => { setInventorySearch(''); setStockStatusFilter('all'); setInventoryCategory('ทั้งหมด'); }}
                className="text-red-500 font-bold hover:underline text-xs mt-2"
              >
                รีเซ็ตการค้นหา
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" id="warehouse-inventory-cards-grid">
              {filteredInventory.map((p) => {
                const isLow = p.quantity <= p.minStock && p.quantity > 0;
                const isOut = p.quantity === 0;

                return (
                  <div 
                    key={p.id}
                    id={`inventory-row-${p.id}`}
                    className={`p-4 bg-zinc-950 border rounded-2xl shadow-xs transition-all flex flex-col justify-between ${
                      isOut 
                        ? 'border-red-500/30 ring-1 ring-red-500/5 bg-red-950/5' 
                        : isLow 
                          ? 'border-amber-500/20 bg-amber-950/2' 
                          : 'border-zinc-800 hover:border-zinc-700'
                    }`}
                  >
                    <div>
                      {/* Card Category and Header */}
                      <div className="flex items-center justify-between pb-2 mb-2 border-b border-zinc-800/60">
                        <span className="text-[10px] font-mono text-zinc-500">รหัส: {p.id}</span>
                        <span className="px-2 py-0.5 bg-zinc-900 text-zinc-300 text-[9px] font-bold rounded-lg uppercase tracking-wide">
                          {p.category}
                        </span>
                      </div>

                      {/* Display image and text details adjacent to each other */}
                      <div className="flex items-start space-x-3.5">
                        <img 
                          src={p.image} 
                          alt={p.name} 
                          className="w-16 h-16 rounded-xl bg-zinc-900 object-cover border border-zinc-800 shrink-0"
                          referrerPolicy="no-referrer"
                        />
                        <div className="min-w-0 flex-1">
                          <h4 className="text-sm font-black text-white truncate leading-snug">
                            {p.name}
                          </h4>
                          <p className="text-[11px] text-zinc-400 font-mono mt-0.5 truncate">
                            Spec: {p.model}
                          </p>
                          
                          {/* Stock status indicator badges */}
                          <div className="mt-2">
                            {isOut ? (
                              <span className="px-2 py-0.5 rounded text-[8px] font-bold bg-red-500/10 border border-red-500/20 text-red-400 block w-max uppercase">
                                🔴 หมดสต๊อก (Empty)
                              </span>
                            ) : isLow ? (
                              <span className="px-2 py-0.5 rounded text-[8px] font-bold bg-amber-500/10 border border-amber-500/20 text-amber-400 block w-max uppercase">
                                🟠 ต่ำเกณฑ์เซฟตี้ ({p.quantity} {getProductUnit(p.category)})
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded text-[8px] font-bold bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 block w-max uppercase">
                                🟢 สแตนด์บาย ({p.quantity} {getProductUnit(p.category)})
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Key Indicators in transparent tablets */}
                      <div className="grid grid-cols-2 gap-2 mt-4 pt-1">
                        <div className="bg-zinc-900/60 p-2 rounded-xl text-center border border-zinc-800/40">
                          <span className="text-[9px] text-zinc-500 block uppercase font-mono">จำนวนพัสดุ</span>
                          <span className="text-sm font-black text-white font-mono mt-0.5 block">{p.quantity} {getProductUnit(p.category)}</span>
                        </div>
                        <div className="bg-zinc-900/60 p-2 rounded-xl text-center border border-zinc-800/40">
                          <span className="text-[9px] text-zinc-500 block uppercase font-mono">ขั้นต่ำเตือน</span>
                          <span className="text-sm font-black text-zinc-400 font-mono mt-0.5 block">{p.minStock} {getProductUnit(p.category)}</span>
                        </div>
                      </div>

                    </div>

                    {/* Highly accessible Touch target bottom actions panel */}
                    <div className="flex items-center space-x-1.5 mt-4 pt-3.5 border-t border-zinc-800/70">
                      
                      <button
                        id={`inventory-btn-restock-${p.id}`}
                        onClick={() => {
                          setRestockTarget(p);
                          setRestockAmount(10);
                          playNotificationSound('ding');
                        }}
                        className="flex-1 inline-flex items-center justify-center space-x-1 px-3 py-2 bg-white text-zinc-950 hover:bg-zinc-100 text-xs font-black rounded-xl transition-all"
                        style={{ minHeight: '44px' }}
                      >
                        <span>🔋 เติมสต๊อก</span>
                      </button>

                      <button
                        id={`inventory-btn-edit-${p.id}`}
                        onClick={() => { setShowEditModal(p); playNotificationSound('ding'); }}
                        className="p-2 border border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-550 rounded-xl transition-all"
                        title="ปรับสเปกคลัง"
                        style={{ minHeight: '44px', minWidth: '44px' }}
                      >
                        <Edit className="w-4 h-4 mx-auto" />
                      </button>

                      <button
                        id={`inventory-btn-delete-${p.id}`}
                        onClick={() => {
                          playNotificationSound('alert');
                          if (confirm(`🚨 ยืนยันการลบรายการ ${p.name} (${p.model}) ออกจากบัญชีคลังกลางถาวรหรือไม่?`)) {
                            onDeleteProduct(p.id);
                          }
                        }}
                        className="p-2 border border-zinc-800 text-zinc-500 hover:text-red-500 hover:border-red-950 rounded-xl transition-all"
                        title="ลบโทรศัพท์นี้"
                        style={{ minHeight: '44px', minWidth: '44px' }}
                      >
                        <Trash2 className="w-4 h-4 mx-auto" />
                      </button>

                    </div>
                  </div>
                );
              })}
            </div>
          )}

        </div>
      )}

      {/* ======================= SUB TAB 3: RESTOCK STATS HISTORY ======================= */}
      {activeSubTab === 'restock-history' && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 sm:p-6 shadow-sm space-y-6">
          <div>
            <h3 className="text-md font-extrabold text-white">ประวัติการนำเข้าและเติมสต๊อกคลัง</h3>
            <p className="text-xs text-zinc-400 mt-1">สมุดลงวันที่ บันทึกการเพิ่มระดับ ยอดสะสมความพร้อมจำหน่ายกลาง</p>
          </div>

          {restocks.length === 0 ? (
            <div className="py-16 text-center border border-dashed border-zinc-800 rounded-2xl text-zinc-500 text-xs">
              ยังไม่มีบันทึกประวัติการเติมสต๊อกในรอบการจำลองนี้
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4" id="warehouse-restocks-cards-grid">
              {restocks
                .slice()
                .sort((a,b) => b.timestamp.localeCompare(a.timestamp))
                .map((item) => (
                  <div key={item.id} className="p-4 bg-zinc-950 border border-zinc-800/80 rounded-2xl space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-zinc-800/50">
                      <span className="text-[10px] text-zinc-500 font-mono">บิล: {item.id}</span>
                      <span className="text-[10px] text-zinc-400 font-mono">
                        {new Date(item.timestamp).toLocaleString('th-TH')}
                      </span>
                    </div>

                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <span className="text-zinc-500 text-[9px] font-bold block uppercase font-mono">รายการที่ออมเงินสต๊อก</span>
                        <h4 className="text-xs font-black text-white truncate mt-0.5">{item.productName}</h4>
                        <p className="text-[10px] text-zinc-400 font-mono">{item.productModel}</p>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-xs text-zinc-500 block uppercase font-mono">ยอดรับเข้า</span>
                        <span className="text-base font-extrabold text-emerald-400 font-mono block">
                          + {item.amount} เครื่อง
                        </span>
                      </div>
                    </div>

                    <div className="p-2.5 bg-zinc-900 rounded-xl space-y-1 text-[11px] border border-zinc-850">
                      <div className="flex items-center text-zinc-400">
                        <span className="font-bold text-zinc-500 mr-1 font-mono uppercase">ผู้ทำรายการ:</span>
                        <span>{item.operator}</span>
                      </div>
                      {item.remarks && (
                        <div className="text-zinc-500 leading-snug">
                          <span className="font-bold text-zinc-500 mr-1 font-mono uppercase">หมายเหตุ:</span>
                          <span>{item.remarks}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* ======================= SUB TAB 4: AUDIT LOGS ======================= */}
      {activeSubTab === 'audit' && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
          <div>
            <h3 className="text-md font-extrabold text-white">ระบบตรวจสอบบันทึกความปลอดภัย (Audit Logs)</h3>
            <p className="text-xs text-zinc-400 mt-1">เกาะติดการเปลี่ยนสถานะใบเบิก แอดมินแก้ไขสต๊อก บันทึกลื่นไหลถาวร</p>
          </div>

          <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1" id="warehouse-audit-logs-list">
            {logs
              .slice()
              .sort((a,b) => b.timestamp.localeCompare(a.timestamp))
              .map((log) => (
                <div key={log.id} className="p-3 bg-zinc-950 border border-zinc-850 rounded-xl flex flex-col sm:flex-row sm:items-center sm:justify-between text-xs gap-3">
                  <div className="flex items-start space-x-2.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-red-600 mt-1.5 shrink-0 animate-pulse"></div>
                    <div>
                      <div className="flex items-center space-x-1.5 flex-wrap gap-1">
                        <span className="font-extrabold text-white bg-red-950/40 border border-red-900/30 px-2 py-0.5 rounded text-[9px] uppercase tracking-wide">
                          {log.action}
                        </span>
                        <span className="text-[10px] text-zinc-500">โดย: @{log.operator}</span>
                      </div>
                      <span className="font-bold text-zinc-200 mt-1 block leading-relaxed">{log.details}</span>
                    </div>
                  </div>
                  
                  <div className="text-zinc-500 text-[10px] font-mono shrink-0 whitespace-nowrap text-right">
                    <span>{new Date(log.timestamp).toLocaleString('th-TH')}</span>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* ============================================================================== */}
      {/* ============================== OVERLAY MODALS ============================== */}
      {/* ============================================================================== */}

      {/* Modals 1: ADD PRODUCT */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-zinc-950 rounded-2xl border border-zinc-800 w-full max-w-lg p-5 sm:p-6 shadow-2xl animate-scale-up text-white">
            
            <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
              <h3 className="text-md font-extrabold text-white">➕ เพิ่มชิ้นอุปการณ์เข้ารายการคลัง</h3>
              <button onClick={() => setShowAddModal(false)} className="text-zinc-500 hover:text-white p-1 text-lg">✕</button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-4 mt-4 text-xs text-zinc-300">
              
              <div className="space-y-1.5">
                <label className="font-extrabold text-zinc-400">ชื่ออุปกรณ์พัสดุ</label>
                <input
                  id="add-p-name"
                  type="text"
                  required
                  placeholder="เช่น Xiaomi Redmi Note 14 Pro, Samsung S51"
                  value={productForm.name}
                  onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                  className="w-full p-2.5 border border-zinc-800 bg-zinc-900 rounded-xl text-white outline-none focus:border-red-500"
                  style={{ minHeight: '44px' }}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="font-extrabold text-zinc-400">ขนาด / สเปก / สี</label>
                  <input
                    id="add-p-model"
                    type="text"
                    required
                    placeholder="เช่น 256GB Midnight Black"
                    value={productForm.model}
                    onChange={(e) => setProductForm({ ...productForm, model: e.target.value })}
                    className="w-full p-2.5 border border-zinc-800 bg-zinc-900 rounded-xl text-white outline-none focus:border-red-500"
                    style={{ minHeight: '44px' }}
                  />
                </div>
                
                <div className="space-y-1.5">
                  <label className="font-extrabold text-zinc-400">หมวดหมู่อุปกรณ์</label>
                  <select
                    id="add-p-category"
                    value={productForm.category}
                    onChange={(e) => setProductForm({ ...productForm, category: e.target.value as Category })}
                    className="w-full p-2.5 border border-zinc-800 bg-zinc-900 rounded-xl text-white outline-none focus:border-red-500"
                    style={{ minHeight: '44px' }}
                  >
                    {CATEGORIES.map((cat, idx) => (
                      <option key={idx} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="font-extrabold text-zinc-400">จำนวนสต๊อกเปิดตัว</label>
                  <input
                    id="add-p-qty"
                    type="number"
                    min={0}
                    required
                    value={productForm.quantity}
                    onChange={(e) => setProductForm({ ...productForm, quantity: Math.max(0, parseInt(e.target.value) || 0) })}
                    className="w-full p-2.5 border border-zinc-800 bg-zinc-900 rounded-xl text-white font-mono outline-none focus:border-red-500"
                    style={{ minHeight: '44px' }}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="font-extrabold text-zinc-400">ยอดเตือนต่ำ (Min Stock)</label>
                  <input
                    id="add-p-min"
                    type="number"
                    min={1}
                    required
                    value={productForm.minStock}
                    onChange={(e) => setProductForm({ ...productForm, minStock: Math.max(1, parseInt(e.target.value) || 1) })}
                    className="w-full p-2.5 border border-zinc-800 bg-zinc-900 rounded-xl text-white font-mono outline-none focus:border-red-500"
                    style={{ minHeight: '44px' }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-extrabold text-zinc-400">ที่อยู่อ้างอิงภาพ URL</label>
                <input
                  id="add-p-image"
                  type="text"
                  placeholder="https://images.unsplash.com/..."
                  value={productForm.image}
                  onChange={(e) => setProductForm({ ...productForm, image: e.target.value })}
                  className="w-full p-2.5 border border-zinc-800 bg-zinc-900 rounded-xl text-white outline-none focus:border-red-500"
                  style={{ minHeight: '44px' }}
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  id="btn-add-p-cancel"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2.5 bg-zinc-900 text-zinc-300 border border-zinc-800 font-bold rounded-lg"
                  style={{ minHeight: '44px' }}
                >
                  ย้อนกลับ
                </button>
                <button
                  type="submit"
                  id="btn-add-p-submit"
                  className="px-5 py-2.5 bg-red-600 text-white font-black rounded-lg hover:bg-red-750"
                  style={{ minHeight: '44px' }}
                >
                  บันทึกลงฐานสต๊อก 💾
                </button>
              </div>

            </form>
          </div>
        </div>
      )}


      {/* Modals 2: EDIT PRODUCT */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-zinc-950 rounded-2xl border border-zinc-800 w-full max-w-lg p-5 sm:p-6 shadow-2xl animate-scale-up text-white">
            
            <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
              <h3 className="text-md font-extrabold text-white">✍️ ปรับรายละเอียดสินค้า ({showEditModal.id})</h3>
              <button onClick={() => setShowEditModal(null)} className="text-zinc-500 hover:text-white p-1 text-lg">✕</button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4 mt-4 text-xs text-zinc-350">
              
              <div className="space-y-1.5">
                <label className="font-extrabold text-zinc-400">ชื่อโมเดลสินค้า</label>
                <input
                  id="edit-p-name"
                  type="text"
                  required
                  value={showEditModal.name}
                  onChange={(e) => setShowEditModal({ ...showEditModal, name: e.target.value })}
                  className="w-full p-2.5 border border-zinc-800 bg-zinc-900 rounded-xl text-white outline-none"
                  style={{ minHeight: '44px' }}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="font-extrabold text-zinc-400">ความจุ / รายละเอียด</label>
                  <input
                    id="edit-p-model"
                    type="text"
                    required
                    value={showEditModal.model}
                    onChange={(e) => setShowEditModal({ ...showEditModal, model: e.target.value })}
                    className="w-full p-2.5 border border-zinc-800 bg-zinc-900 rounded-xl text-white outline-none"
                    style={{ minHeight: '44px' }}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="font-extrabold text-zinc-400">หมวดหมู่</label>
                  <select
                    id="edit-p-category"
                    value={showEditModal.category}
                    onChange={(e) => setShowEditModal({ ...showEditModal, category: e.target.value as Category })}
                    className="w-full p-2.5 border border-zinc-800 bg-zinc-900 rounded-xl text-white outline-none"
                    style={{ minHeight: '44px' }}
                  >
                    {CATEGORIES.map((cat, idx) => (
                      <option key={idx} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="font-extrabold text-zinc-400">จำนวนที่มีอยู่ในสต๊อก</label>
                  <input
                    id="edit-p-qty"
                    type="number"
                    min={0}
                    required
                    value={showEditModal.quantity}
                    onChange={(e) => setShowEditModal({ ...showEditModal, quantity: Math.max(0, parseInt(e.target.value) || 0) })}
                    className="w-full p-2.5 border border-zinc-800 bg-zinc-900 rounded-xl text-white font-mono outline-none"
                    style={{ minHeight: '44px' }}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="font-extrabold text-zinc-400">จุดแจ้งเตือนสินค้าขาด (Min)</label>
                  <input
                    id="edit-p-min"
                    type="number"
                    min={1}
                    required
                    value={showEditModal.minStock}
                    onChange={(e) => setShowEditModal({ ...showEditModal, minStock: Math.max(1, parseInt(e.target.value) || 1) })}
                    className="w-full p-2.5 border border-zinc-800 bg-zinc-900 rounded-xl text-white font-mono outline-none"
                    style={{ minHeight: '44px' }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-extrabold text-zinc-400">รูปภาพปก URL</label>
                <input
                  id="edit-p-image"
                  type="text"
                  value={showEditModal.image}
                  onChange={(e) => setShowEditModal({ ...showEditModal, image: e.target.value })}
                  className="w-full p-2.5 border border-zinc-800 bg-zinc-900 rounded-xl text-white outline-none"
                  style={{ minHeight: '44px' }}
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  id="btn-edit-p-cancel"
                  onClick={() => setShowEditModal(null)}
                  className="px-4 py-2.5 bg-zinc-900 text-zinc-300 border border-zinc-800 rounded-lg"
                  style={{ minHeight: '44px' }}
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  id="btn-edit-p-submit"
                  className="px-5 py-2.5 bg-red-600 text-white font-black rounded-lg hover:bg-red-750"
                  style={{ minHeight: '44px' }}
                >
                  บันทึกความเปลี่ยนแปลง 💾
                </button>
              </div>

            </form>
          </div>
        </div>
      )}


      {/* Modals 3: RESTOCK SINGLE PRODUCT */}
      {restockTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-zinc-950 rounded-2xl border border-zinc-800 w-full max-w-md p-5 shadow-2xl animate-scale-up text-white">
            
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <h3 className="text-md font-extrabold text-white flex items-center space-x-1.5">
                <RefreshCw className="w-5 h-5 text-red-550 shrink-0" />
                <span>เพิ่มพัสดุนำเข้าคลังกลาง (Restock)</span>
              </h3>
              <button onClick={() => setRestockTarget(null)} className="text-zinc-500 hover:text-white p-1">✕</button>
            </div>

            <form onSubmit={handleRestockSubmit} className="space-y-4 mt-4 text-xs text-zinc-350">
              
              <div className="p-3 bg-zinc-905 border border-zinc-800 rounded-xl flex items-center space-x-3.5">
                <img src={restockTarget.image} alt="" className="w-11 h-11 object-cover rounded-lg bg-zinc-900 border border-zinc-800" referrerPolicy="no-referrer" />
                <div className="min-w-0 flex-1">
                  <span className="font-black text-white block truncate text-xs">{restockTarget.name}</span>
                  <p className="text-[10px] text-zinc-400 font-mono mt-0.5">คงคลังคลังปัจจุบัน: <span className="font-bold text-rose-500">{restockTarget.quantity} {getProductUnit(restockTarget.category)}</span></p>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-extrabold text-zinc-400">จำนวนพัสดุที่เติมรับเข้า ({getProductUnit(restockTarget.category)})</label>
                <input
                  id="restock-qty"
                  type="number"
                  min={1}
                  required
                  value={restockAmount}
                  onChange={(e) => setRestockAmount(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full p-2.5 border border-zinc-800 bg-zinc-900 text-white rounded-xl font-mono text-sm font-black focus:border-red-500 outline-none"
                  style={{ minHeight: '44px' }}
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-extrabold text-zinc-400">เจ้าหน้าที่ผู้ลงประเมินรับของ</label>
                <input
                  id="restock-operator"
                  type="text"
                  disabled
                  value={`${currentUser} (คลังพัสดุกลาง)`}
                  className="w-full p-2.5 border border-zinc-800 bg-zinc-900 rounded-xl text-zinc-500 font-bold"
                  style={{ minHeight: '44px' }}
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-extrabold text-zinc-400">จุดหมายเหตุประเมินรับของล็อตนี้</label>
                <textarea
                  id="restock-remarks"
                  rows={2}
                  placeholder="เช่น ยอดแอร์รถส่งมอบรอบบ่าย ตัวเครื่องประกันศูนย์ไทย..."
                  value={restockRemarks}
                  onChange={(e) => setRestockRemarks(e.target.value)}
                  className="w-full p-2.5 border border-zinc-800 bg-zinc-900 text-white rounded-xl outline-none focus:border-red-500"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  id="btn-restock-cancel"
                  onClick={() => setRestockTarget(null)}
                  className="px-4 py-2.5 bg-zinc-900 text-zinc-400 border border-zinc-800 rounded-lg hover:text-white"
                  style={{ minHeight: '44px' }}
                >
                  ย้อนกลับ
                </button>
                <button
                  type="submit"
                  id="btn-restock-submit"
                  className="px-5 py-2.5 bg-red-600 text-white font-black rounded-lg hover:bg-red-750"
                  style={{ minHeight: '44px' }}
                >
                  ยืนยันเติมคลัง 🔋
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
}
