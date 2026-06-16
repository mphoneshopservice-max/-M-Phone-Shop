/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type Category =
  | 'โทรศัพท์'
  | 'แท็บเล็ต'
  | 'อุปกรณ์เสริม'
  | 'สายชาร์จ'
  | 'หัวชาร์จ'
  | 'ซิมการ์ด'
  | 'ซิมรายเดือน'
  | 'Power Bank'
  | 'ฟิล์มกระจก'
  | 'ฟิล์มไฮโดรเจล'
  | 'Memory Card'
  | 'Case โทรศัพท์'
  | 'ของแถม';

export const CATEGORIES: Category[] = [
  'โทรศัพท์',
  'แท็บเล็ต',
  'อุปกรณ์เสริม',
  'สายชาร์จ',
  'หัวชาร์จ',
  'ซิมการ์ด',
  'ซิมรายเดือน',
  'Power Bank',
  'ฟิล์มกระจก',
  'ฟิล์มไฮโดรเจล',
  'Memory Card',
  'Case โทรศัพท์',
  'ของแถม'
];

export type UserRole = 'Admin' | 'Warehouse' | 'Branch' | 'Executive';

export type BranchName = 'สาขา 1' | 'สาขา 2' | 'สาขา 3';

export type RequestStatus = 'รออนุมัติ' | 'กำลังจัดสินค้า' | 'จัดส่งแล้ว' | 'รับสินค้าแล้ว' | 'ยกเลิก';

export interface Product {
  id: string;
  image: string;
  name: string;
  model: string;
  category: Category;
  quantity: number;
  minStock: number;
}

export interface RequestItem {
  productId: string;
  name: string;
  model: string;
  category: Category;
  quantity: number;
  remarks?: string;
}

export interface OrderRequest {
  id: string; // REQ-YYYYMMDD-XXXX
  branchName: BranchName;
  date: string;
  items: RequestItem[];
  status: RequestStatus;
  remarks?: string; // Branch general notes
  replyRemarks?: string; // Central warehouse explanation
  timestamp: string;
  requesterName?: string; // Name of the person who initiated this request
}

export interface RestockLog {
  id: string;
  productId: string;
  productName: string;
  productModel: string;
  amount: number;
  date: string;
  operator: string;
  remarks?: string;
  timestamp: string;
}

export interface OperationLog {
  id: string;
  operator: string;
  action: string; // e.g. 'เพิ่มสินค้า', 'แก้ไขสินค้า', 'ลบสินค้า', 'เติมสต๊อก', 'เปลี่ยนสถานะคำขอ'
  details: string;
  timestamp: string;
}

export interface SystemNotification {
  id: string;
  type: 'low_stock' | 'out_of_stock' | 'new_order';
  title: string;
  message: string;
  read: boolean;
  timestamp: string;
  targetId?: string; // e.g. productId or requestId
}

export type ThemeMode = 'dark' | 'light' | 'system';

export function getProductUnit(category: Category): string {
  switch (category) {
    case 'โทรศัพท์':
    case 'แท็บเล็ต':
      return 'เครื่อง';
    case 'สายชาร์จ':
      return 'เส้น';
    case 'หัวชาร์จ':
    case 'Power Bank':
    case 'Memory Card':
    case 'Case โทรศัพท์':
      return 'อัน';
    case 'ซิมการ์ด':
    case 'ซิมรายเดือน':
      return 'ซิม';
    case 'ฟิล์มกระจก':
    case 'ฟิล์มไฮโดรเจล':
      return 'แผ่น';
    case 'อุปกรณ์เสริม':
    case 'ของแถม':
    default:
      return 'ชิ้น';
  }
}
