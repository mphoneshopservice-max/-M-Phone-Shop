/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { 
  Smartphone, 
  Warehouse, 
  BarChart3, 
  Moon, 
  Sun, 
  ArrowRight, 
  Bell, 
  AlertTriangle, 
  Check, 
  X,
  User,
  Activity,
  UserCheck,
  Monitor,
  Palette
} from 'lucide-react';

import { 
  Category, 
  UserRole, 
  BranchName, 
  Product, 
  OrderRequest, 
  RequestItem, 
  OperationLog, 
  RestockLog, 
  RequestStatus,
  SystemNotification,
  ThemeMode
} from './types';

import { 
  initialProducts, 
  initialRequests, 
  initialRestockLogs, 
  initialOperationLogs 
} from './initialData';

import { db, handleFirestoreError, OperationType, sanitizeForFirestore } from './firebase';
import { collection, doc, getDocs, onSnapshot, setDoc, updateDoc, deleteDoc, writeBatch } from 'firebase/firestore';

import Header from './components/Header';
import BranchPortal from './components/BranchPortal';
import WarehousePortal from './components/WarehousePortal';
import ExecutiveDashboard from './components/ExecutiveDashboard';
import { playNotificationSound } from './components/AudioNotification';

export default function App() {
  // Theme state settings (Light, Dark, System)
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('mph_theme_mode') as ThemeMode | null;
    if (saved === 'dark' || saved === 'light' || saved === 'system') {
      return saved;
    }
    // Backward compatibility with legacy mph_dark_mode
    const oldSaved = localStorage.getItem('mph_dark_mode');
    if (oldSaved !== null) {
      return oldSaved === 'true' ? 'dark' : 'light';
    }
    return 'system';
  });

  // State to manage theme settings modal visibility
  const [isThemeModalOpen, setIsThemeModalOpen] = useState<boolean>(false);

  // Current session/role state
  // null represents the elegant initial welcome screen where user picks their persona
  const [currentRole, setCurrentRole] = useState<UserRole | null>(null);
  const [selectedBranch, setSelectedBranch] = useState<BranchName>('สาขา 1');
  const [currentUser, setCurrentUser] = useState<string>('คุณมานะ');

  // Branch security portal login flow
  const [showBranchLoginSelect, setShowBranchLoginSelect] = useState<boolean>(false);
  const [branchPasscode, setBranchPasscode] = useState<string>('');
  const [branchPassError, setBranchPassError] = useState<string>('');
  const [tentativeBranch, setTentativeBranch] = useState<BranchName>('สาขา 1');

  // Auto-submit branch passcode verification when PIN length is 4
  useEffect(() => {
    if (branchPasscode.length === 4) {
      const matchingPINs: Record<BranchName, string> = {
        'สาขา 1': '1111',
        'สาขา 2': '2222',
        'สาขา 3': '3333'
      };

      if (branchPasscode === matchingPINs[tentativeBranch]) {
        setSelectedBranch(tentativeBranch);
        setCurrentRole('Branch');
        setShowBranchLoginSelect(false);
        setBranchPasscode('');
        setBranchPassError('');
        playNotificationSound('success');
      } else {
        setBranchPassError('รหัสผ่านไม่ถูกต้อง! โปรดลองใหม่อีกครั้ง');
        setBranchPasscode('');
        playNotificationSound('alert');
      }
    }
  }, [branchPasscode, tentativeBranch]);

  // Handle logout or exit to home
  const handleGoHome = () => {
    setCurrentRole(null);
    setShowBranchLoginSelect(false);
    setBranchPasscode('');
    setBranchPassError('');
    playNotificationSound('alert');
  };

  // Core system databases, initialized from localStorage or initialSeedData
  const [products, setProducts] = useState<Product[]>(() => {
    const saved = localStorage.getItem('mph_products');
    return saved ? JSON.parse(saved) : initialProducts;
  });

  const [orders, setOrders] = useState<OrderRequest[]>(() => {
    const saved = localStorage.getItem('mph_orders');
    return saved ? JSON.parse(saved) : initialRequests;
  });

  const [restocks, setRestocks] = useState<RestockLog[]>(() => {
    const saved = localStorage.getItem('mph_restocks');
    return saved ? JSON.parse(saved) : initialRestockLogs;
  });

  const [logs, setLogs] = useState<OperationLog[]>(() => {
    const saved = localStorage.getItem('mph_logs');
    return saved ? JSON.parse(saved) : initialOperationLogs;
  });

  // State for loading Firebase database synchronization status
  const [dbReady, setDbReady] = useState<boolean>(false);
  const [dbError, setDbError] = useState<string | null>(null);

  // Initial seeding and confirmation of Firestore connection
  useEffect(() => {
    async function initializeAndSeedFirebase() {
      try {
        const prodColRef = collection(db, 'products');
        const querySnapshot = await getDocs(prodColRef).catch(err => {
          handleFirestoreError(err, OperationType.GET, 'products');
        });

        if (querySnapshot.empty) {
          console.log('Firebase Firestore is empty. Initializing and seeding bootstrap records...');
          const batch = writeBatch(db);

          initialProducts.forEach(item => {
            batch.set(doc(db, 'products', item.id), sanitizeForFirestore(item));
          });
          initialRequests.forEach(order => {
            batch.set(doc(db, 'orders', order.id), sanitizeForFirestore(order));
          });
          initialRestockLogs.forEach(restock => {
            batch.set(doc(db, 'restocks', restock.id), sanitizeForFirestore(restock));
          });
          initialOperationLogs.forEach(log => {
            batch.set(doc(db, 'logs', log.id), sanitizeForFirestore(log));
          });

          await batch.commit().catch(err => {
            handleFirestoreError(err, OperationType.WRITE, 'batch-seeding');
          });
          console.log('Initial Firebase seeding complete!');
        }
        setDbReady(true);
      } catch (err) {
        console.error('Failed to initialize or seed Firebase:', err);
        setDbError('เชื่อมต่อฐานข้อมูลระบบล้มเหลว ล็อกอินเข้าใช้งานโหมดออฟไลน์ (Offline Mode)');
        setDbReady(true); // Fallback gracefully to local states & localStorage
      }
    }

    initializeAndSeedFirebase();
  }, []);

  // Set up real-time listener for products
  useEffect(() => {
    if (!dbReady) return;
    try {
      const unsubscribe = onSnapshot(collection(db, 'products'), (snapshot) => {
        const list: Product[] = [];
        snapshot.forEach(docSnap => {
          list.push(docSnap.data() as Product);
        });
        list.sort((a, b) => a.id.localeCompare(b.id));
        setProducts(list);
      }, (err) => {
        handleFirestoreError(err, OperationType.GET, 'products');
      });
      return () => unsubscribe();
    } catch (err) {
      console.warn('Unable to subscribe to Products collection:', err);
    }
  }, [dbReady]);

  // Set up real-time listener for orders
  useEffect(() => {
    if (!dbReady) return;
    try {
      const unsubscribe = onSnapshot(collection(db, 'orders'), (snapshot) => {
        const list: OrderRequest[] = [];
        snapshot.forEach(docSnap => {
          list.push(docSnap.data() as OrderRequest);
        });
        list.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
        setOrders(list);
      }, (err) => {
        handleFirestoreError(err, OperationType.GET, 'orders');
      });
      return () => unsubscribe();
    } catch (err) {
      console.warn('Unable to subscribe to Orders collection:', err);
    }
  }, [dbReady]);

  // Set up real-time listener for restocks
  useEffect(() => {
    if (!dbReady) return;
    try {
      const unsubscribe = onSnapshot(collection(db, 'restocks'), (snapshot) => {
        const list: RestockLog[] = [];
        snapshot.forEach(docSnap => {
          list.push(docSnap.data() as RestockLog);
        });
        list.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
        setRestocks(list);
      }, (err) => {
        handleFirestoreError(err, OperationType.GET, 'restocks');
      });
      return () => unsubscribe();
    } catch (err) {
      console.warn('Unable to subscribe to Restocks collection:', err);
    }
  }, [dbReady]);

  // Set up real-time listener for operation logs
  useEffect(() => {
    if (!dbReady) return;
    try {
      const unsubscribe = onSnapshot(collection(db, 'logs'), (snapshot) => {
        const list: OperationLog[] = [];
        snapshot.forEach(docSnap => {
          list.push(docSnap.data() as OperationLog);
        });
        list.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
        setLogs(list);
      }, (err) => {
        handleFirestoreError(err, OperationType.GET, 'logs');
      });
      return () => unsubscribe();
    } catch (err) {
      console.warn('Unable to subscribe to Logs collection:', err);
    }
  }, [dbReady]);

  // Local/Web Push Alert notifications
  const [activePush, setActivePush] = useState<{ id: string; title: string; desc: string; type: 'order' | 'low_stock' | 'restock' } | null>(null);
  
  // Unread badge count
  const [unreadNotifications, setUnreadNotifications] = useState<number>(3);

  // Sync state database changes to localStorage
  useEffect(() => {
    localStorage.setItem('mph_products', JSON.stringify(products));
  }, [products]);

  useEffect(() => {
    localStorage.setItem('mph_orders', JSON.stringify(orders));
  }, [orders]);

  useEffect(() => {
    localStorage.setItem('mph_restocks', JSON.stringify(restocks));
  }, [restocks]);

  useEffect(() => {
    localStorage.setItem('mph_logs', JSON.stringify(logs));
  }, [logs]);

  useEffect(() => {
    localStorage.setItem('mph_theme_mode', themeMode);
    
    // Legacy support for other parts expecting mph_dark_mode
    let isDark = false;
    if (themeMode === 'dark') {
      isDark = true;
    } else if (themeMode === 'light') {
      isDark = false;
    } else if (themeMode === 'system') {
      isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    localStorage.setItem('mph_dark_mode', String(isDark));

    const applyTheme = () => {
      let activeDark = false;
      if (themeMode === 'dark') {
        activeDark = true;
      } else if (themeMode === 'light') {
        activeDark = false;
      } else if (themeMode === 'system') {
        activeDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      }
      
      if (activeDark) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    };

    applyTheme();

    if (themeMode === 'system') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const listener = (e: MediaQueryListEvent) => {
        if (e.matches) {
          document.documentElement.classList.add('dark');
        } else {
          document.documentElement.classList.remove('dark');
        }
      };
      mediaQuery.addEventListener('change', listener);
      return () => mediaQuery.removeEventListener('change', listener);
    }
  }, [themeMode]);

  // Periodic automatic low-stock checker to show dynamic toast alerts!
  useEffect(() => {
    const checkLowStockTrigger = () => {
      const lowList = products.filter(p => p.quantity <= p.minStock);
      if (lowList.length > 0) {
        // Trigger alert only randomly or on state updates to maintain pristine UX
        console.log('Stock warnings discovered:', lowList.length);
      }
    };
    checkLowStockTrigger();
  }, [products]);

  // Create an automatic sequential REQ ID e.g., REQ-20260615-0001
  const generateOrderRequestId = () => {
    const localDateStr = new Date().toISOString().split('T')[0].replace(/-/g, ''); // YYYYMMDD
    
    // Count existing requests of today to calculate increment index
    const dateQueryStr = `REQ-${localDateStr}`;
    const todaysOrders = orders.filter(o => o.id.startsWith(dateQueryStr));
    const nextSeqIndex = todaysOrders.length + 1;
    
    // Format index with padding
    const seqStr = String(nextSeqIndex).padStart(4, '0');
    return `REQ-${localDateStr}-${seqStr}`;
  };

  // 1. ADD ORDER REQUEST (Triggered when Branch Store clicks Submit Order)
  const handleAddOrderRequest = async (items: RequestItem[], remarks?: string, requesterName?: string) => {
    const requestId = generateOrderRequestId();
    const todayStr = new Date().toISOString().split('T')[0];

    const newRequest: OrderRequest = {
      id: requestId,
      branchName: selectedBranch,
      date: todayStr,
      items: items,
      status: 'รออนุมัติ',
      timestamp: new Date().toISOString()
    };
    if (remarks) {
      newRequest.remarks = remarks;
    }
    if (requesterName) {
      newRequest.requesterName = requesterName;
    }

    // Append log
    const newAuditLog: OperationLog = {
      id: `LOG-${Date.now()}`,
      operator: selectedBranch,
      action: 'ปรับเปลี่ยนสถานะ',
      details: `ส่งคำขอเบิกสินค้าใหม่ หมายเลขคำขอ ${requestId} ${requesterName ? `โดย ${requesterName} ` : ''}(จำนวน ${items.reduce((sum, i) => sum + i.quantity, 0)} ชิ้น)`,
      timestamp: new Date().toISOString()
    };

    try {
      await setDoc(doc(db, 'orders', requestId), sanitizeForFirestore(newRequest));
      await setDoc(doc(db, 'logs', newAuditLog.id), sanitizeForFirestore(newAuditLog));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `orders/${requestId}`);
    }

    // TRIGGER HIGH FIDELITY AUTO PUSH NOTIFICATION ALERT!
    playNotificationSound('ding');
    setUnreadNotifications(prev => prev + 1);
    setActivePush({
      id: requestId,
      title: 'มีคำขอเบิกสินค้าใหม่เข้ามา!',
      desc: `จาก ${selectedBranch} หมายเลขคำขอเบิก ${requestId}`,
      type: 'order'
    });
  };

  // 2. DISPATCH RESTOCK ALERT (Triggered when branch clicks "แจ้งคลังให้เติมของ")
  const handleSendRestockAlert = async (product: Product, branch: string) => {
    playNotificationSound('alert');
    setActivePush({
      id: `WARN-${Date.now()}`,
      title: '🚨 การแจ้งเติมสต๊อกเร่งด่วน!',
      desc: `${branch} ต้องการให้เติมสต๊อก ${product.name} (${product.model}) เนื่องจากหมดคลัง`,
      type: 'low_stock'
    });

    const newAuditLog: OperationLog = {
      id: `LOG-${Date.now()}`,
      operator: branch,
      action: 'แจ้งปัญหา',
      details: `ส่งสัญญาณแจ้งสต๊อกขาดแคลนด่วน สำหรับสินค้า ${product.name} (${product.model}) เพื่อขอเติมของ`,
      timestamp: new Date().toISOString()
    };

    try {
      await setDoc(doc(db, 'logs', newAuditLog.id), sanitizeForFirestore(newAuditLog));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `logs/${newAuditLog.id}`);
    }
  };

  // 3. EDIT PRODUCTS (Add, Edit, Delete, Restock)
  const handleAddProduct = async (newProductDetails: Omit<Product, 'id'>) => {
    const nextPId = `P${String(products.length + 1).padStart(3, '0')}`;
    const newProduct: Product = {
      id: nextPId,
      ...newProductDetails
    };

    const newAuditLog: OperationLog = {
      id: `LOG-${Date.now()}`,
      operator: currentUser,
      action: 'เพิ่มสินค้า',
      details: `เพิ่มรายการสินค้าใหม่ในคลัง: ${newProduct.name} (${newProduct.model}) หมวดหมู่: ${newProduct.category}`,
      timestamp: new Date().toISOString()
    };

    try {
      await setDoc(doc(db, 'products', nextPId), sanitizeForFirestore(newProduct));
      await setDoc(doc(db, 'logs', newAuditLog.id), sanitizeForFirestore(newAuditLog));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `products/${nextPId}`);
    }
    playNotificationSound('success');
  };

  const handleEditProduct = async (pId: string, updated: Partial<Product>) => {
    const targetProduct = products.find(p => p.id === pId);
    if (!targetProduct) return;

    const newAuditLog: OperationLog = {
      id: `LOG-${Date.now()}`,
      operator: currentUser,
      action: 'แก้ไขสินค้า',
      details: `แก้ไขคำอธิบายรายระเอียดสินค้า ${targetProduct?.name || pId}`,
      timestamp: new Date().toISOString()
    };

    try {
      await updateDoc(doc(db, 'products', pId), sanitizeForFirestore(updated));
      await setDoc(doc(db, 'logs', newAuditLog.id), sanitizeForFirestore(newAuditLog));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `products/${pId}`);
    }
  };

  const handleDeleteProduct = async (pId: string) => {
    const targetProduct = products.find(p => p.id === pId);
    if (!targetProduct) return;

    const newAuditLog: OperationLog = {
      id: `LOG-${Date.now()}`,
      operator: currentUser,
      action: 'ลบสินค้า',
      details: `นำสินค้าออกจากบัญชีคลังสต๊อก: ${targetProduct?.name || pId}`,
      timestamp: new Date().toISOString()
    };

    try {
      await deleteDoc(doc(db, 'products', pId));
      await setDoc(doc(db, 'logs', newAuditLog.id), sanitizeForFirestore(newAuditLog));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${pId}`);
    }
  };

  // 4. RESTOCK PRODUCT (Increases quantity, logs records)
  const handleRestockProduct = async (pId: string, amount: number, operatorName: string, notes: string) => {
    const targetProduct = products.find(p => p.id === pId);
    if (!targetProduct) return;

    // Create restock entry
    const newRestock: RestockLog = {
      id: `RE-${Date.now()}`,
      productId: pId,
      productName: targetProduct.name,
      productModel: targetProduct.model,
      amount: amount,
      date: new Date().toISOString().split('T')[0],
      operator: operatorName,
      timestamp: new Date().toISOString()
    };
    if (notes) {
      newRestock.remarks = notes;
    }

    // Create audit log
    const newAuditLog: OperationLog = {
      id: `LOG-${Date.now()}`,
      operator: operatorName,
      action: 'เติมสต๊อก',
      details: `เติมสต๊อก ${targetProduct.name} จำนวน +${amount} ชิ้น ระดับคงเหลือใหม่: ${targetProduct.quantity + amount} ชิ้น`,
      timestamp: new Date().toISOString()
    };

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'products', pId), { quantity: targetProduct.quantity + amount });
      batch.set(doc(db, 'restocks', newRestock.id), sanitizeForFirestore(newRestock));
      batch.set(doc(db, 'logs', newAuditLog.id), sanitizeForFirestore(newAuditLog));
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `restock/${pId}`);
    }
    playNotificationSound('success');
  };

  // 5. UPDATE REQUEST STATUS FROM WAREHOUSE (Contains smart stock deductions!)
  const handleUpdateOrderStatus = async (orderId: string, status: RequestStatus, replyRemarks?: string) => {
    const targetOrder = orders.find(o => o.id === orderId);
    if (!targetOrder) return;
    const oldStatus = targetOrder.status;

    // Capture logs
    const newAuditLog: OperationLog = {
      id: `LOG-${Date.now()}`,
      operator: currentUser,
      action: 'เปลี่ยนสถานะคำขอ',
      details: `ปรับและยืนยันสถานะคำขอ ${orderId} จาก "${oldStatus}" เป็น "${status}"`,
      timestamp: new Date().toISOString()
    };

    try {
      const batch = writeBatch(db);

      // 1. Update order status
      batch.update(doc(db, 'orders', orderId), sanitizeForFirestore({
        status: status,
        ...(replyRemarks !== undefined ? { replyRemarks } : {})
      }));

      // SMART DEDUCTION MECHANISM:
      // If transitioning from initial 'รออนุมัติ' -> Approved status ('กำลังจัดสินค้า' or 'จัดส่งแล้ว'),
      // we deduct ordered quantities from the central products inventory!
      if (oldStatus === 'รออนุมัติ' && (status === 'กำลังจัดสินค้า' || status === 'จัดส่งแล้ว')) {
        targetOrder.items.forEach(item => {
          const p = products.find(prod => prod.id === item.productId);
          if (p) {
            // Ensure stock never falls below 0
            const finalQty = Math.max(0, p.quantity - item.quantity);
            batch.update(doc(db, 'products', p.id), { quantity: finalQty });

            // If the stock level hits critical 0 or low, send warehouse push reminder!
            if (finalQty <= p.minStock) {
              setTimeout(() => {
                playNotificationSound('alert');
                setActivePush({
                  id: `LOW-${p.id}-${Date.now()}`,
                  title: finalQty === 0 ? '🔴 วัตถุดิบหมดคลังสต๊อก!' : '🟠 ระดับสต๊อกใกล้วิกฤต!',
                  desc: `สินค้า ${p.name} (${p.model}) ล่าสุดมียอดต่ำเกณฑ์ กรุณารีบวางแผนเติมของเข้าในคลัง`,
                  type: 'low_stock'
                });
              }, 800);
            }
          }
        });
      }

      // IF CANCELING:
      // If order gets cancelled 'ยกเลิก' AFTER it was already approved/prepared (stock was deducted),
      // we return the quantities back into stock!
      if ((oldStatus === 'กำลังจัดสินค้า' || oldStatus === 'จัดส่งแล้ว') && status === 'ยกเลิก') {
        targetOrder.items.forEach(item => {
          const p = products.find(prod => prod.id === item.productId);
          if (p) {
            batch.update(doc(db, 'products', p.id), { quantity: p.quantity + item.quantity });
          }
        });
      }

      // Append logs to the write batch
      batch.set(doc(db, 'logs', newAuditLog.id), sanitizeForFirestore(newAuditLog));

      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `orders/${orderId}`);
    }
  };

  // Convert status to Complete once branch marks as received
  const handleConfirmReceipt = async (orderId: string) => {
    const newAuditLog: OperationLog = {
      id: `LOG-${Date.now()}`,
      operator: selectedBranch,
      action: 'เปลี่ยนสถานะคำขอ',
      details: `สาขายืนยัน ได้รับมอบพัสดุเป็นระเบียบเรียบร้อยแล้ว: ${orderId}`,
      timestamp: new Date().toISOString()
    };

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'orders', orderId), { status: 'รับสินค้าแล้ว' });
      batch.set(doc(db, 'logs', newAuditLog.id), sanitizeForFirestore(newAuditLog));
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `orders/${orderId}`);
    }
    playNotificationSound('success');
  };

  // 6. EXCEL BULK INGESTION
  const handleImportProducts = async (importedList: Omit<Product, 'id'>[]) => {
    const newAuditLog: OperationLog = {
      id: `LOG-${Date.now()}`,
      operator: currentUser,
      action: 'แอดเหมา Excel',
      details: `นำเข้าพัสดุและอัปสต๊อกผ่านไฟล์ Excel รวมทั้งหมด ${importedList.length} รายการสำเร็จ`,
      timestamp: new Date().toISOString()
    };

    try {
      const batch = writeBatch(db);
      const current = [...products];

      importedList.forEach(item => {
        // Try to look up existing by name + model to update stocks instead of raw duplicates!
        const matchIdx = current.findIndex(p => p.name.toLowerCase() === item.name.toLowerCase() && p.model.toLowerCase() === item.model.toLowerCase());
        if (matchIdx !== -1) {
          const existingProduct = current[matchIdx];
          const newQty = existingProduct.quantity + item.quantity;
          batch.update(doc(db, 'products', existingProduct.id), { quantity: newQty });
          current[matchIdx].quantity = newQty; // update local pointer for subsequent loops
        } else {
          const nextPId = `P${String(current.length + 1).padStart(3, '0')}`;
          const newProduct: Product = {
            id: nextPId,
            ...item
          };
          batch.set(doc(db, 'products', nextPId), sanitizeForFirestore(newProduct));
          current.push(newProduct);
        }
      });

      batch.set(doc(db, 'logs', newAuditLog.id), sanitizeForFirestore(newAuditLog));
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'excel-import');
    }
    playNotificationSound('success');
  };

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 transition-colors duration-200 pb-16 font-sans">
      
      {/* GLOBAL PUSH NOTIFICATION ALERT TOAST */}
      {activePush && (
        <div className="fixed top-4 right-4 z-50 max-w-sm w-full bg-white dark:bg-zinc-900 border border-red-500/30 rounded-2xl shadow-2xl p-4 flex items-start space-x-3.5 animate-slide-in">
          <div className="p-2 bg-red-100 dark:bg-red-950/40 text-red-600 rounded-xl shrink-0">
            {activePush.type === 'low_stock' ? <AlertTriangle className="w-5 h-5 animate-pulse" /> : <Bell className="w-5 h-5" />}
          </div>
          <div className="flex-1 min-w-0 text-xs">
            <h4 className="font-extrabold text-zinc-900 dark:text-white uppercase flex items-center justify-between">
              <span>{activePush.title}</span>
              <button 
                onClick={() => setActivePush(null)}
                className="text-zinc-400 hover:text-red-500 text-sm"
              >
                ✕
              </button>
            </h4>
            <p className="text-zinc-500 dark:text-zinc-300 mt-1 leading-relaxed whitespace-pre-wrap">{activePush.desc}</p>
            
            <div className="flex items-center space-x-2 mt-3 pt-2 border-t border-zinc-100 dark:border-zinc-850">
              <button
                id="push-alert-dismiss"
                onClick={() => setActivePush(null)}
                className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white font-black rounded-lg transition-all"
              >
                รับทราบ
              </button>
              {activePush.type === 'order' && (
                <button
                  id="push-alert-view-orders"
                  onClick={() => {
                    setCurrentRole('Warehouse'); 
                    setActivePush(null);
                  }}
                  className="px-2.5 py-1 text-zinc-500 hover:text-red-655 font-bold hover:underline"
                >
                  เปิดดูคลังคำสั่ง
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ACTIVE SCROLL NAVIGATION HEADER */}
      {currentRole !== null && (
        <Header
          currentRole={currentRole}
          selectedBranch={selectedBranch}
          themeMode={themeMode}
          onOpenThemeSettings={() => {
            setIsThemeModalOpen(true);
            playNotificationSound('ding');
          }}
          onRoleChange={(role) => setCurrentRole(role)}
          onBranchChange={(branch) => setSelectedBranch(branch)}
          onGoHome={handleGoHome}
          pendingRequestCount={orders.filter(o => o.status === 'รออนุมัติ').length}
        />
      )}

      {/* RENDER LAYOUT CONTENT PATHS */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        
        {/* ============================================================================== */}
        {/* ============================== COVER WELCOME SCREEN ============================== */}
        {/* ============================================================================== */}
        {currentRole === null && !showBranchLoginSelect && (
          <div className="max-w-4xl mx-auto py-12 px-4 text-center space-y-12" id="cover-welcome-gate">
            
            {/* Elegant Header Logo */}
            <div className="space-y-4">
              <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-gradient-to-br from-red-600 to-red-800 text-white shadow-xl shadow-red-500/20 transform hover:scale-105 transition-transform">
                <Smartphone className="w-10 h-10" />
              </div>
              
              <div className="space-y-2">
                <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-zinc-950 dark:text-white uppercase italic leading-none select-none">
                  M PHONE <span className="text-red-600">SHOP</span>
                </h1>
                <p className="text-xs sm:text-sm font-bold text-zinc-400 dark:text-zinc-555 tracking-widest uppercase font-mono">
                  ระบบสั่งสินค้าและบริหารคลังกลาง — LUXURY PORTAL
                </p>
              </div>

              <div className="w-20 h-1 bg-red-600 mx-auto rounded-full"></div>
            </div>

            {/* PERSONA SELECTION MATRIX */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6" id="welcome-persona-grid">
              
              {/* Option A: Branch customer */}
              <div 
                id="portal-select-branch"
                onClick={() => {
                  setTentativeBranch('สาขา 1');
                  setBranchPasscode('');
                  setBranchPassError('');
                  setShowBranchLoginSelect(true);
                  playNotificationSound('ding');
                }}
                className="group relative bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-red-650 dark:hover:border-red-600 p-6 rounded-2xl shadow-sm hover:shadow-xl transition-all cursor-pointer text-left flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="w-12 h-12 rounded-xl bg-red-100 dark:bg-red-950/50 text-red-600 flex items-center justify-center transition-transform group-hover:scale-110">
                    <Smartphone className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-zinc-900 dark:text-white group-hover:text-red-600 transition-colors">
                      เข้าสู่ระบบสาขา (ลูกค้า)
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 leading-relaxed">
                      สั่งเบิกสินค้าโทรศัพท์ แท็บเล็ต ซิมการ์ด และติดตามสถานะความคืบหน้าการส่งสินค้าได้ทันที
                    </p>
                  </div>
                </div>

                <div className="flex items-center text-xs font-bold text-red-600 mt-6 pt-4 border-t border-zinc-100 dark:border-zinc-800">
                  <span>เข้าสู่หน้าร้านสาขา 1-3</span>
                  <ArrowRight className="w-4 h-4 ml-1 transform group-hover:translate-x-1.5 transition-transform" />
                </div>
              </div>

              {/* Option B: Warehouse Staff */}
              <div 
                id="portal-select-warehouse"
                onClick={() => {
                  setCurrentRole('Warehouse');
                }}
                className="group relative bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-950 dark:hover:border-white p-6 rounded-2xl shadow-sm hover:shadow-xl transition-all cursor-pointer text-left flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="w-12 h-12 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 flex items-center justify-center transition-transform group-hover:scale-110">
                    <Warehouse className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-zinc-900 dark:text-white group-hover:text-zinc-700 dark:group-hover:text-zinc-300 transition-colors">
                      เข้าสู่ระบบคลังกลาง
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 leading-relaxed">
                      ตรวจสอบสิทธิผู้ดูแลคลัง บรรจุพัสดุ พิมพ์ใบประเมรก อนุมัติคำขอยอดจัดส่ง และเติมระดับสต๊อก
                    </p>
                  </div>
                </div>

                <div className="flex items-center text-xs font-bold text-zinc-900 dark:text-white mt-6 pt-4 border-t border-zinc-100 dark:border-zinc-800">
                  <span>ผู้จัดการคลังสินค้ากลาง</span>
                  <ArrowRight className="w-4 h-4 ml-1 transform group-hover:translate-x-1.5 transition-transform" />
                </div>
              </div>

              {/* Option C: Executive Management */}
              <div 
                id="portal-select-executive"
                onClick={() => {
                  setCurrentRole('Executive');
                }}
                className="group relative bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-red-600 p-6 rounded-2xl shadow-sm hover:shadow-xl transition-all cursor-pointer text-left flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="w-12 h-12 rounded-xl bg-red-100/60 dark:bg-red-950/40 text-red-655 flex items-center justify-center transition-transform group-hover:scale-110">
                    <BarChart3 className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-zinc-900 dark:text-white group-hover:text-red-650 transition-colors">
                      ระบบผู้บริหารสูงสุด (Executive)
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 leading-relaxed">
                      แดชบอร์ดสรุปวิเคราะห์รายสัปดาห์ ความต้องการอุปกรณ์ และป้อนคำสั่งพิมพ์รายงานระดับประเทศ
                    </p>
                  </div>
                </div>

                <div className="flex items-center text-xs font-bold text-red-600 mt-6 pt-4 border-t border-zinc-100 dark:border-zinc-800">
                  <span>เปิดเครื่องมือฝ่ายบริหาร</span>
                  <ArrowRight className="w-4 h-4 ml-1 transform group-hover:translate-x-1.5 transition-transform" />
                </div>
              </div>

            </div>

            {/* Theme Settings Selector Panel quick launcher */}
            <div className="flex flex-col sm:flex-row items-center justify-between p-4 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-lg mx-auto gap-3 text-left">
              <div className="space-y-0.5">
                <span className="text-[10px] font-black uppercase text-red-650 tracking-widest font-mono">Theme Preferences</span>
                <p className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300">
                  สไตล์การแสดงผล: <span className="text-zinc-900 dark:text-white font-black">{themeMode === 'light' ? '🔆 โหมดสว่าง' : themeMode === 'dark' ? '🌙 โหมดมืด' : '🖥️ ตามสมาร์ทโฟน/ระบบ'}</span>
                </p>
                <p className="text-[9px] text-zinc-500">ปรับความเข้มของแสง สีสัน และไอคอนเพื่อให้สบายตา</p>
              </div>
              <button
                type="button"
                id="btn-open-settings-welcome"
                onClick={() => {
                  setIsThemeModalOpen(true);
                  playNotificationSound('ding');
                }}
                className="px-4 py-2 bg-white dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 text-xs font-black rounded-xl transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
              >
                <Palette className="w-3.5 h-3.5 text-red-600" />
                <span>เปลี่ยนธีมระบบ</span>
              </button>
            </div>

            {/* Quick user manual info block */}
            <p className="text-[11px] text-zinc-400 font-mono tracking-wide uppercase">
              * ระบบจำลองระบบเชื่อมโยงข้อมูล Excel และ API อัตโนมัติในตัว รองรับแสงถนอมสายตาอย่างสมบูรณ์
            </p>

          </div>
        )}

        {/* ============================================================================== */}
        {/* ============================== BRANCH SELECT & PASSKEY SCREEN ================== */}
        {/* ============================================================================== */}
        {currentRole === null && showBranchLoginSelect && (
          <div className="max-w-md mx-auto py-12 px-4 space-y-8 animate-fade-in text-center" id="branch-security-selection-gate">
            
            {/* Elegant Header */}
            <div className="text-center space-y-3">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-red-600 text-white shadow-lg animate-pulse">
                <Smartphone className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-black text-zinc-950 dark:text-white uppercase leading-tight">
                ยืนยันอัตลักษณ์สาขาหน้าร้าน
              </h2>
              <p className="text-xs text-zinc-550 dark:text-zinc-400 leading-relaxed max-w-sm mx-auto">
                โปรดเลือกสาขาของท่านและป้อนรหัสผ่าน เพื่อจำกัดข้อมูลสิทธิ์การทำรายการอย่างปลอดภัย
              </p>
            </div>

            {/* Selection Buttons for Branch 1, 2, 3 */}
            <div className="grid grid-cols-3 gap-3">
              {(['สาขา 1', 'สาขา 2', 'สาขา 3'] as BranchName[]).map((branch) => {
                const isActive = tentativeBranch === branch;
                return (
                  <button
                    key={branch}
                    type="button"
                    onClick={() => {
                      setTentativeBranch(branch);
                      setBranchPasscode('');
                      setBranchPassError('');
                      playNotificationSound('ding');
                    }}
                    className={`p-3 rounded-xl border font-black text-xs transition-all cursor-pointer ${
                      isActive
                        ? 'bg-red-600 border-red-600 text-white shadow-md shadow-red-500/10'
                        : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700'
                    }`}
                  >
                    M Phone<br />{branch}
                  </button>
                );
              })}
            </div>

            {/* PIN Indicator dots */}
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 rounded-3xl space-y-6 shadow-sm">
              <span className="text-[10px] font-black text-center text-zinc-400 dark:text-zinc-500 tracking-widest uppercase block font-mono">
                กรุณากรอกรหัสผ่าน 4 หลัก ของ {tentativeBranch}
              </span>

              {/* Passcode preview dots */}
              <div className="flex justify-center space-x-4">
                {[0, 1, 2, 3].map((idx) => {
                  const hasVal = branchPasscode.length > idx;
                  return (
                    <div
                      key={idx}
                      className={`w-4 h-4 rounded-full border-2 transition-all ${
                        hasVal
                          ? 'bg-red-600 border-red-600 scale-110'
                          : 'border-zinc-300 dark:border-zinc-700 bg-transparent'
                      }`}
                    ></div>
                  );
                })}
              </div>

              {branchPassError && (
                <div className="p-2.5 bg-red-100 dark:bg-red-950/40 text-red-605 dark:text-red-400 border border-red-200 dark:border-red-950 rounded-xl text-[11px] text-center font-bold">
                  ⚠️ {branchPassError}
                </div>
              )}

              {/* Custom Digital Keypad */}
              <div className="grid grid-cols-3 gap-3 max-w-[240px] mx-auto">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      if (branchPasscode.length < 4) {
                        setBranchPasscode(prev => prev + key);
                        setBranchPassError('');
                        playNotificationSound('ding');
                      }
                    }}
                    className="w-12 h-12 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white hover:bg-zinc-200 dark:hover:bg-zinc-700 text-sm font-black flex items-center justify-center transition-all mx-auto shrink-0 select-none cursor-pointer"
                  >
                    {key}
                  </button>
                ))}
                
                {/* Clear Button */}
                <button
                  type="button"
                  onClick={() => {
                    setBranchPasscode('');
                    setBranchPassError('');
                    playNotificationSound('alert');
                  }}
                  className="w-12 h-12 rounded-full bg-zinc-200/50 dark:bg-zinc-850 text-zinc-500 hover:text-red-500 text-[11px] font-black flex items-center justify-center transition-all mx-auto shrink-0 select-none cursor-pointer"
                >
                  ล้าง
                </button>

                {/* Button 0 */}
                <button
                  type="button"
                  onClick={() => {
                    if (branchPasscode.length < 4) {
                      setBranchPasscode(prev => prev + '0');
                      setBranchPassError('');
                      playNotificationSound('ding');
                    }
                  }}
                  className="w-12 h-12 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white hover:bg-zinc-200 dark:hover:bg-zinc-700 text-sm font-black flex items-center justify-center transition-all mx-auto shrink-0 select-none cursor-pointer"
                >
                  0
                </button>

                {/* Backspace Button */}
                <button
                  type="button"
                  onClick={() => {
                    if (branchPasscode.length > 0) {
                      setBranchPasscode(prev => prev.slice(0, -1));
                      setBranchPassError('');
                      playNotificationSound('ding');
                    }
                  }}
                  className="w-12 h-12 rounded-full bg-zinc-200/50 dark:bg-zinc-850 text-zinc-500 hover:text-red-500 text-[11px] font-black flex items-center justify-center transition-all mx-auto shrink-0 select-none cursor-pointer"
                >
                  ลบ
                </button>
              </div>

              {/* Secure instructions helper */}
              <div className="text-center pt-2 text-[10px] text-zinc-400 dark:text-zinc-550 font-medium">
                🔑 PIN ทดสอบ: <strong className="text-red-500">1111</strong> (สาขา 1), <strong className="text-red-500">2222</strong> (สาขา 2), <strong className="text-red-500">3333</strong> (สาขา 3)
              </div>
            </div>

            {/* Back to main portal options */}
            <div className="flex gap-3 max-w-sm mx-auto">
              <button
                type="button"
                onClick={() => {
                  setShowBranchLoginSelect(false);
                  setBranchPasscode('');
                  setBranchPassError('');
                  playNotificationSound('alert');
                }}
                className="flex-1 py-3 bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 text-xs font-bold rounded-xl hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-all border border-zinc-200 dark:border-zinc-800"
              >
                ⬅️ ย้อนกลับ
              </button>
            </div>

          </div>
        )}

        {/* ============================================================================== */}
        {/* ============================== BRANCH CUSTOMER USER PORTAL ============================== */}
        {/* ============================================================================== */}
        {currentRole === 'Branch' && (
          <BranchPortal
            branchName={selectedBranch}
            products={products}
            orders={orders}
            onAddOrderRequest={handleAddOrderRequest}
            onConfirmReceipt={handleConfirmReceipt}
            onSendRestockAlert={handleSendRestockAlert}
          />
        )}

        {/* ============================================================================== */}
        {/* ============================== WAREHOUSE MANAGEMENT PORTAL ============================== */}
        {/* ============================================================================== */}
        {(currentRole === 'Warehouse' || currentRole === 'Admin') && (
          <WarehousePortal
            products={products}
            orders={orders}
            logs={logs}
            restocks={restocks}
            onAddProduct={handleAddProduct}
            onEditProduct={handleEditProduct}
            onDeleteProduct={handleDeleteProduct}
            onRestockProduct={handleRestockProduct}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onImportProducts={handleImportProducts}
            currentUser={currentRole === 'Admin' ? 'Admin' : currentUser}
          />
        )}

        {/* ============================================================================== */}
        {/* ============================== EXECUTIVE ANALYTICS PORTAL ============================== */}
        {/* ============================================================================== */}
        {currentRole === 'Executive' && (
          <ExecutiveDashboard
            products={products}
            orders={orders}
          />
        )}

      </main>

      {/* ============================================================================== */}
      {/* ====================== THEME SETTINGS OVERLAY MODAL ========================== */}
      {/* ============================================================================== */}
      {isThemeModalOpen && (
        <div 
          id="theme-settings-modal-backdrop"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/80 backdrop-blur-md"
          onClick={() => setIsThemeModalOpen(false)}
        >
          <div 
            id="theme-settings-modal"
            className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-6 shadow-2xl max-w-md w-full text-zinc-900 dark:text-white"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex justify-between items-center border-b border-zinc-100 dark:border-zinc-800 pb-4 mb-5">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-red-100 dark:bg-red-950 text-red-655 rounded-xl">
                  <Palette className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black tracking-tight font-sans">ตั้งค่าธีมและแสดงผล</h3>
                  <p className="text-[10px] text-zinc-500 font-medium font-sans">เลือกโทนแสงและอินเตอร์เฟสของคุณ</p>
                </div>
              </div>
              <button 
                type="button"
                id="btn-close-theme-modal"
                onClick={() => {
                  setIsThemeModalOpen(false);
                  playNotificationSound('alert');
                }}
                className="p-1.5 rounded-xl text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Simulated Live Preview Card */}
            <div className="mb-6 p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-955 border border-zinc-200 dark:border-zinc-850 flex flex-col justify-between h-28 relative overflow-hidden transition-all duration-300">
              {/* Dynamic decorative backdrop accents */}
              <div className="absolute -top-10 -right-10 w-24 h-24 rounded-full bg-red-500/10 blur-xl"></div>
              
              <div className="flex justify-between items-start z-10">
                <span className="text-[9px] font-black uppercase text-zinc-400 dark:text-zinc-500 tracking-widest font-mono">Live Theme Preview</span>
                <span className="text-[11px] font-bold text-zinc-700 dark:text-zinc-200 px-2 py-0.5 bg-zinc-200/50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg">
                  {themeMode === 'light' ? 'Light Theme Active' : themeMode === 'dark' ? 'Dark Theme Active' : 'System Theme Auto'}
                </span>
              </div>

              <div className="flex items-center space-x-3 z-10">
                <div className="p-1.5 rounded-lg bg-red-655 text-white">
                  <Smartphone className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-black uppercase tracking-tight text-zinc-900 dark:text-white">M PHONE SHOP</h4>
                  <p className="text-[9px] text-zinc-500 dark:text-zinc-400 -mt-0.5">ระบบจัดการพัสดุและคลังกลางไร้รอยต่อ</p>
                </div>
              </div>

              {/* Theme visual representations block inside the preview card */}
              <div className="mt-2 flex gap-1 z-10">
                <div className="h-1.5 w-8 rounded-full bg-red-600"></div>
                <div className="h-1.5 w-4 rounded-full bg-zinc-300 dark:bg-zinc-700"></div>
                <div className="h-1.5 w-12 rounded-full bg-zinc-400 dark:bg-zinc-500"></div>
              </div>
            </div>

            {/* Theme Matrix Choice */}
            <div className="space-y-3" id="theme-choices-grid">
              
              {/* Choice A: Light mode */}
              <button
                type="button"
                id="theme-choice-light"
                onClick={() => {
                  setThemeMode('light');
                  playNotificationSound('success');
                }}
                className={`w-full flex items-center justify-between p-3.5 rounded-2xl border text-left transition-all duration-200 cursor-pointer ${
                  themeMode === 'light'
                    ? 'bg-red-50/50 dark:bg-red-955/20 border-red-500 ring-2 ring-red-500/20'
                    : 'bg-zinc-50 dark:bg-zinc-900/40 hover:bg-zinc-100 dark:hover:bg-zinc-900/80 border-zinc-200 dark:border-zinc-800'
                }`}
              >
                <div className="flex items-center space-x-4">
                  <div className={`p-2.5 rounded-xl border ${
                    themeMode === 'light' 
                      ? 'bg-amber-50 dark:bg-amber-955 border-amber-300 dark:border-amber-900 text-amber-500' 
                      : 'bg-white dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-400'
                  }`}>
                    <Sun className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-zinc-800 dark:text-white font-sans">โหมดสว่าง (Light Mode)</h4>
                    <p className="text-[10px] text-zinc-500 dark:text-zinc-400 font-sans mt-0.5">สีสันสะอาดตา อ่านข้อมูลได้อย่างชัดเจนกลางแจ้ง</p>
                  </div>
                </div>
                {themeMode === 'light' ? (
                  <div className="w-5 h-5 rounded-full bg-red-655 flex items-center justify-center text-white shrink-0">
                    <Check className="w-3.5 h-3.5" />
                  </div>
                ) : (
                  <div className="w-5 h-5 rounded-full border border-zinc-300 dark:border-zinc-700 shrink-0"></div>
                )}
              </button>

              {/* Choice B: Dark mode */}
              <button
                type="button"
                id="theme-choice-dark"
                onClick={() => {
                  setThemeMode('dark');
                  playNotificationSound('success');
                }}
                className={`w-full flex items-center justify-between p-3.5 rounded-2xl border text-left transition-all duration-200 cursor-pointer ${
                  themeMode === 'dark'
                    ? 'bg-red-50/50 dark:bg-red-955/20 border-red-500 ring-2 ring-red-500/20'
                    : 'bg-zinc-50 dark:bg-zinc-900/40 hover:bg-zinc-100 dark:hover:bg-zinc-900/80 border-zinc-200 dark:border-zinc-800'
                }`}
              >
                <div className="flex items-center space-x-4">
                  <div className={`p-2.5 rounded-xl border ${
                    themeMode === 'dark' 
                      ? 'bg-purple-100/55 dark:bg-purple-950 border-purple-300 dark:border-purple-900 text-purple-400' 
                      : 'bg-white dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-400'
                  }`}>
                    <Moon className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-zinc-800 dark:text-white font-sans">โหมดมืด (Dark Mode)</h4>
                    <p className="text-[10px] text-zinc-500 dark:text-zinc-400 font-sans mt-0.5">สีสันคมเข้ม ถนอมสายตาสำหรับการใช้งานกลางคืน/ในร่ม</p>
                  </div>
                </div>
                {themeMode === 'dark' ? (
                  <div className="w-5 h-5 rounded-full bg-red-655 flex items-center justify-center text-white shrink-0">
                    <Check className="w-3.5 h-3.5" />
                  </div>
                ) : (
                  <div className="w-5 h-5 rounded-full border border-zinc-300 dark:border-zinc-705 shrink-0"></div>
                )}
              </button>

              {/* Choice C: System default */}
              <button
                type="button"
                id="theme-choice-system"
                onClick={() => {
                  setThemeMode('system');
                  playNotificationSound('success');
                }}
                className={`w-full flex items-center justify-between p-3.5 rounded-2xl border text-left transition-all duration-200 cursor-pointer ${
                  themeMode === 'system'
                    ? 'bg-red-50/50 dark:bg-red-955/20 border-red-500 ring-2 ring-red-500/20'
                    : 'bg-zinc-50 dark:bg-zinc-900/40 hover:bg-zinc-100 dark:hover:bg-zinc-900/80 border-zinc-200 dark:border-zinc-800'
                }`}
              >
                <div className="flex items-center space-x-4">
                  <div className={`p-2.5 rounded-xl border ${
                    themeMode === 'system' 
                      ? 'bg-blue-50 dark:bg-blue-955 border-blue-300 dark:border-blue-900 text-blue-400' 
                      : 'bg-white dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-400'
                  }`}>
                    <Monitor className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-zinc-800 dark:text-white font-sans font-medium">โหมดตามระบบ (System Theme)</h4>
                    <p className="text-[10px] text-zinc-550 dark:text-zinc-400 font-sans mt-0.5">เปลี่ยนสถานะสว่าง/มืดตามลักษณะการตั้งค่าอุปกรณ์ของคุณ</p>
                  </div>
                </div>
                {themeMode === 'system' ? (
                  <div className="w-5 h-5 rounded-full bg-red-655 flex items-center justify-center text-white shrink-0">
                    <Check className="w-3.5 h-3.5" />
                  </div>
                ) : (
                  <div className="w-5 h-5 rounded-full border border-zinc-300 dark:border-zinc-700 shrink-0"></div>
                )}
              </button>

            </div>

            {/* Save Close Button */}
            <div className="mt-8">
              <button
                type="button"
                id="btn-confirm-save-theme"
                onClick={() => {
                  setIsThemeModalOpen(false);
                  playNotificationSound('success');
                }}
                className="w-full py-3 bg-red-600 hover:bg-red-700 active:bg-red-800 font-black text-xs uppercase tracking-wider text-white rounded-2xl transition-all shadow-md shadow-red-500/10 hover:shadow-lg hover:shadow-red-500/20 cursor-pointer font-sans"
              >
                บันทึกการตั้งค่า
              </button>
            </div>
            
          </div>
        </div>
      )}

    </div>
  );
}
