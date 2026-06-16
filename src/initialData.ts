/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Product, OrderRequest, OperationLog, RestockLog } from './types';

export const initialProducts: Product[] = [
  {
    id: 'P001',
    image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=400&auto=format&fit=crop&q=80',
    name: 'iPhone 15 Pro Max',
    model: '256GB - Titanium Gray',
    category: 'โทรศัพท์',
    quantity: 15,
    minStock: 5
  },
  {
    id: 'P002',
    image: 'https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?w=400&auto=format&fit=crop&q=80',
    name: 'Galaxy S24 Ultra',
    model: '512GB - Titanium Yellow',
    category: 'โทรศัพท์',
    quantity: 2, // Low stock <= minStock
    minStock: 4
  },
  {
    id: 'P003',
    image: 'https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?w=400&auto=format&fit=crop&q=80',
    name: 'iPad Air M2',
    model: 'Wi-Fi 128GB - Space Gray',
    category: 'แท็บเล็ต',
    quantity: 8,
    minStock: 3
  },
  {
    id: 'P004',
    image: 'https://images.unsplash.com/photo-1611532736597-de2d4265fba3?w=400&auto=format&fit=crop&q=80',
    name: 'Anker PowerPort III',
    model: '65W USB-C PD Charger 3-Port',
    category: 'หัวชาร์จ',
    quantity: 0, // Out of stock
    minStock: 5
  },
  {
    id: 'P005',
    image: 'https://images.unsplash.com/photo-1622445262465-2481c4574875?w=400&auto=format&fit=crop&q=80',
    name: 'Baseus USB-C to USB-C Cable',
    model: '100W Fast Charge 2m',
    category: 'สายชาร์จ',
    quantity: 35,
    minStock: 10
  },
  {
    id: 'P006',
    image: 'https://images.unsplash.com/photo-1608156639585-b3a032ef9689?w=400&auto=format&fit=crop&q=80',
    name: 'Power Bank Eloop E29',
    model: '30000mAh Power Delivery',
    category: 'Power Bank',
    quantity: 4, // Low stock <= minStock
    minStock: 5
  },
  {
    id: 'P007',
    image: 'https://images.unsplash.com/photo-1598331668826-20cecc596b86?w=400&auto=format&fit=crop&q=80',
    name: 'Silicone Case iPhone 15',
    model: 'Midnight Black',
    category: 'Case โทรศัพท์',
    quantity: 18,
    minStock: 8
  },
  {
    id: 'P008',
    image: 'https://images.unsplash.com/photo-1562408590-e32931084e23?w=400&auto=format&fit=crop&q=80',
    name: 'AIS Giga 5G SIM',
    model: 'ซิมเติมเงิน เน็ตเร็ว 15Mbps Unlimit',
    category: 'ซิมการ์ด',
    quantity: 50,
    minStock: 15
  },
  {
    id: 'P009',
    image: 'https://images.unsplash.com/photo-1588508065123-287b28e013da?w=400&auto=format&fit=crop&q=80',
    name: 'SanDisk Ultra microSDXC',
    model: '128GB Class 10 120MB/s',
    category: 'Memory Card',
    quantity: 25,
    minStock: 8
  },
  {
    id: 'P010',
    image: 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=400&auto=format&fit=crop&q=80',
    name: 'ฟิล์มกระจก Focus 3D Full Frame',
    model: 'สำหรับ iPhone 15 Pro',
    category: 'ฟิล์มกระจก',
    quantity: 3, // Low stock
    minStock: 10
  },
  {
    id: 'P011',
    image: 'https://images.unsplash.com/photo-1586495777744-4413f21062fa?w=400&auto=format&fit=crop&q=80',
    name: 'Gift Bag VIP',
    model: 'ถุงผ้าสกรีนลาย M Phone Shop ชนิดพรีเมียม',
    category: 'ของแถม',
    quantity: 120,
    minStock: 20
  }
];

export const initialRequests: OrderRequest[] = [
  {
    id: 'REQ-20260613-0001',
    branchName: 'สาขา 1',
    date: '2026-06-13',
    items: [
      {
        productId: 'P001',
        name: 'iPhone 15 Pro Max',
        model: '256GB - Titanium Gray',
        category: 'โทรศัพท์',
        quantity: 2,
        remarks: 'ขอสีขาว 1 เครื่อง สีเทา 1 เครื่อง'
      },
      {
        productId: 'P005',
        name: 'Baseus USB-C to USB-C Cable',
        model: '100W Fast Charge 2m',
        category: 'สายชาร์จ',
        quantity: 5
      }
    ],
    status: 'รับสินค้าแล้ว',
    remarks: 'ขอเบิกด่วนเนื่องจากลูกค้าหน้าร้านรออยู่',
    replyRemarks: 'จัดส่งด้วย Kerry Express เลขพัสดุ KER1948293 จัดส่งแล้วเรียบร้อย',
    timestamp: '2026-06-13T10:15:30Z'
  },
  {
    id: 'REQ-20260614-0001',
    branchName: 'สาขา 2',
    date: '2026-06-14',
    items: [
      {
        productId: 'P003',
        name: 'iPad Air M2',
        model: 'Wi-Fi 128GB - Space Gray',
        category: 'แท็บเล็ต',
        quantity: 1
      },
      {
        productId: 'P007',
        name: 'Silicone Case iPhone 15',
        model: 'Midnight Black',
        category: 'Case โทรศัพท์',
        quantity: 3,
        remarks: 'ขอแพ็กเกจสกรีนโลโก้รุ่นใหม่'
      }
    ],
    status: 'จัดส่งแล้ว',
    remarks: 'ต้องการนำไปจัดบูธแสดงสินค้าในห้างสรรพสินค้า',
    replyRemarks: 'จัดเสร็จแล้ว ส่งรถขนส่งรอบเย็น หมายเลขทะเบียน ฮ-4929 กรุงเทพฯ',
    timestamp: '2026-06-14T14:45:00Z'
  },
  {
    id: 'REQ-20260615-0001',
    branchName: 'สาขา 3',
    date: '2026-06-15',
    items: [
      {
        productId: 'P002',
        name: 'Galaxy S24 Ultra',
        model: '512GB - Titanium Yellow',
        category: 'โทรศัพท์',
        quantity: 1,
        remarks: 'ลูกค้าสั่งจองไว้'
      }
    ],
    status: 'กำลังจัดสินค้า',
    remarks: 'ลูกค้ามัดจำมาแล้ว ต้องการล็อตที่ผลิตล่าสุด',
    replyRemarks: 'เจ้าหน้าที่กำลังคัดเลือกสต๊อกจากล็อตใหม่ให้ครับ',
    timestamp: '2026-06-15T09:20:00Z'
  },
  {
    id: 'REQ-20260615-0002',
    branchName: 'สาขา 1',
    date: '2026-06-15',
    items: [
      {
        productId: 'P006',
        name: 'Power Bank Eloop E29',
        model: '30000mAh Power Delivery',
        category: 'Power Bank',
        quantity: 2
      }
    ],
    status: 'รออนุมัติ',
    remarks: 'ลูกค้าขอแลกซื้อพร้อมเครื่องใหม่',
    timestamp: '2026-06-15T11:05:00Z'
  }
];

export const initialRestockLogs: RestockLog[] = [
  {
    id: 'RE-001',
    productId: 'P001',
    productName: 'iPhone 15 Pro Max',
    productModel: '256GB - Titanium Gray',
    amount: 10,
    date: '2026-06-12',
    operator: 'คุณมานะ (คลังกลาง)',
    remarks: 'รับสินค้าล็อตนำเข้าประจำสัปดาห์',
    timestamp: '2026-06-12T08:30:00Z'
  },
  {
    id: 'RE-002',
    productId: 'P008',
    productName: 'AIS Giga 5G SIM',
    productModel: 'ซิมเติมเงิน เน็ตเร็ว 15Mbps Unlimit',
    amount: 50,
    date: '2026-06-14',
    operator: 'คุณวิชัย (คลังกลาง)',
    remarks: 'รับสินค้าสนับสนุนจากแบรนด์หลัก',
    timestamp: '2026-06-14T11:20:00Z'
  }
];

export const initialOperationLogs: OperationLog[] = [
  {
    id: 'LOG-001',
    operator: 'Admin',
    action: 'เพิ่มสินค้า',
    details: 'เพิ่มรายการสินค้า iPhone 15 Pro Max เข้าระบบคลังกลาง',
    timestamp: '2026-06-12T08:00:00Z'
  },
  {
    id: 'LOG-002',
    operator: 'คุณมานะ',
    action: 'เติมสต๊อก',
    details: 'เติมสต๊อก iPhone 15 Pro Max จำนวน 10 เครื่อง เข้าสต๊อกส่วนกลาง',
    timestamp: '2026-06-12T08:30:00Z'
  },
  {
    id: 'LOG-003',
    operator: 'คุณวิชัย',
    action: 'เปลี่ยนสถานะคำขอ',
    details: 'อนุมัติและปรับสถานะ REQ-20260613-0001 (สาขา 1) เป็น รับสินค้าแล้ว',
    timestamp: '2026-06-13T11:00:00Z'
  }
];
