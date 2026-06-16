/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as XLSX from 'xlsx';
import { Product, Category } from '../types';

/**
 * Intelligent Column Mapping list for Thai and English headers
 */
export interface ColumnMappingResult {
  mappedRows: Partial<Product>[];
  headers: string[];
  suggestedMapping: Record<keyof Omit<Product, 'id'>, string>;
}

export function parseExcelFile(
  fileData: ArrayBuffer,
  customMapping?: Record<keyof Omit<Product, 'id'>, string>
): Promise<ColumnMappingResult> {
  return new Promise((resolve, reject) => {
    try {
      const workbook = XLSX.read(fileData, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      
      // Parse to list of lists (raw grid values)
      const rawGrid: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
      
      if (rawGrid.length === 0) {
        reject(new Error('ไฟล์ว่างเปล่าและไม่มีส่วนหัวหรือแถวข้อมูล'));
        return;
      }

      // First row usually headers
      const headers = rawGrid[0].map(h => String(h || '').trim());
      const dataRows = rawGrid.slice(1);

      // Intelligent mapping heuristics
      const nameKeywords = ['ชื่อสินค้า', 'ชื่อ', 'product name', 'name', 'item'];
      const modelKeywords = ['รุ่น', 'รุ่นสินค้า', 'model', 'specification'];
      const categoryKeywords = ['หมวดหมู่', 'หมวด', 'category', 'type', 'group'];
      const qtyKeywords = ['จำนวนคงเหลือ', 'จำนวน', 'สต๊อก', 'quantity', 'stock', 'qty', 'count'];
      const minStockKeywords = ['สต๊อกขั้นต่ำ', 'ขั้นต่ำ', 'minimum stock', 'min stock', 'min', 'low limit'];
      const imageKeywords = ['รูปภาพ', 'รูป', 'url', 'image', 'picture', 'photo'];

      const findBestHeaderMatch = (keywords: string[]): string => {
        for (const word of keywords) {
          const match = headers.find(h => h.toLowerCase().includes(word.toLowerCase()));
          if (match) return match;
        }
        return '';
      };

      const finalMapping: Record<keyof Omit<Product, 'id'>, string> = customMapping || {
        name: findBestHeaderMatch(nameKeywords) || headers[0] || 'name',
        model: findBestHeaderMatch(modelKeywords) || headers[1] || 'model',
        category: findBestHeaderMatch(categoryKeywords) || headers[2] || 'category',
        quantity: findBestHeaderMatch(qtyKeywords) || headers[3] || 'quantity',
        minStock: findBestHeaderMatch(minStockKeywords) || headers[4] || 'minStock',
        image: findBestHeaderMatch(imageKeywords) || headers[5] || 'image',
      };

      const mappedRows: Partial<Product>[] = [];

      // Convert rows to typed objects
      dataRows.forEach((row) => {
        const item: Partial<Product> = {};
        
        // Find indexes
        const nameIdx = headers.indexOf(finalMapping.name);
        const modelIdx = headers.indexOf(finalMapping.model);
        const categoryIdx = headers.indexOf(finalMapping.category);
        const qtyIdx = headers.indexOf(finalMapping.quantity);
        const minStockIdx = headers.indexOf(finalMapping.minStock);
        const imageIdx = headers.indexOf(finalMapping.image);

        if (nameIdx !== -1) item.name = String(row[nameIdx] || '').trim();
        if (modelIdx !== -1) item.model = String(row[modelIdx] || '').trim();
        
        if (categoryIdx !== -1) {
          const rawCat = String(row[categoryIdx] || '').trim();
          // Fallback to โทรศัพท์ if invalid
          item.category = parseCategory(rawCat);
        } else {
          item.category = 'อุปกรณ์เสริม';
        }

        if (qtyIdx !== -1) {
          const val = Number(row[qtyIdx]);
          item.quantity = isNaN(val) ? 0 : val;
        } else {
          item.quantity = 0;
        }

        if (minStockIdx !== -1) {
          const val = Number(row[minStockIdx]);
          item.minStock = isNaN(val) ? 5 : val;
        } else {
          item.minStock = 5;
        }

        if (imageIdx !== -1) {
          item.image = String(row[imageIdx] || '').trim();
        } else {
          item.image = 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=400&auto=format&fit=crop&q=80';
        }

        if (item.name) {
          mappedRows.push(item);
        }
      });

      resolve({
        mappedRows,
        headers,
        suggestedMapping: finalMapping
      });
    } catch (error) {
      reject(error);
    }
  });
}

function parseCategory(raw: string): Category {
  const catMatches: Record<string, Category> = {
    'โทรศัพท์': 'โทรศัพท์', 'phone': 'โทรศัพท์', 'mobile': 'โทรศัพท์',
    'แท็บเล็ต': 'แท็บเล็ต', 'tablet': 'แท็บเล็ต', 'ipad': 'แท็บเล็ต',
    'อุปกรณ์เสริม': 'อุปกรณ์เสริม', 'accessory': 'อุปกรณ์เสริม', 'accessories': 'อุปกรณ์เสริม',
    'สายชาร์จ': 'สายชาร์จ', 'cable': 'สายชาร์จ', 'charger cable': 'สายชาร์จ',
    'หัวชาร์จ': 'หัวชาร์จ', 'adapter': 'หัวชาร์จ', 'charger head': 'หัวชาร์จ',
    'ซิมการ์ด': 'ซิมการ์ด', 'sim': 'ซิมการ์ด', 'sim card': 'ซิมการ์ด',
    'ซิมรายเดือน': 'ซิมรายเดือน', 'monthly sim': 'ซิมรายเดือน', 'sim postpaid': 'ซิมรายเดือน',
    'power bank': 'Power Bank', 'eloop': 'Power Bank', 'แบตสำรอง': 'Power Bank',
    'ฟิล์มกระจก': 'ฟิล์มกระจก', 'glass film': 'ฟิล์มกระจก',
    'ฟิล์มไฮโดรเจล': 'ฟิล์มไฮโดรเจล', 'hydrogel film': 'ฟิล์มไฮโดรเจล',
    'memory card': 'Memory Card', 'sd': 'Memory Card', 'micro sd': 'Memory Card',
    'case โทรศัพท์': 'Case โทรศัพท์', 'case': 'Case โทรศัพท์', 'เคส': 'Case โทรศัพท์',
    'ของแถม': 'ของแถม', 'gift': 'ของแถม', 'premium': 'ของแถม'
  };

  const norm = raw.toLowerCase().trim();
  for (const [key, val] of Object.entries(catMatches)) {
    if (norm.includes(key)) {
      return val;
    }
  }

  return 'อุปกรณ์เสริม';
}

/**
 * Triggers native brown downloader for generated Excel files
 */
export function exportToExcel(
  data: any[],
  fileName: string,
  headersArray?: string[][]
) {
  try {
    const worksheet = XLSX.utils.json_to_sheet(data);
    
    if (headersArray) {
      XLSX.utils.sheet_add_aoa(worksheet, headersArray, { origin: 'A1' });
    }

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Data');
    
    // Generate buffer and trigger browser download
    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const dataBlob = new Blob([excelBuffer], { type: 'application/octet-stream' });
    
    const url = window.URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${fileName}.xlsx`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch (error) {
    console.error('Error exporting excel:', error);
  }
}
