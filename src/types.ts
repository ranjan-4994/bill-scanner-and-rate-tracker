/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface BillItem {
  name: string;
  quantity: number;
  rate: number;
  discount: number;
  totalPrice: number;
}

export interface Bill {
  id: string; // Hash fingerprint or UUID
  merchant: string;
  date: string; // YYYY-MM-DD format
  totalAmount: number;
  currency: string;
  tax: number;
  invoiceNumber?: string; // Optional invoice number, receipt ID, or reference number
  description?: string; // Overall description/notes of the bill
  items: BillItem[];
  scannedAt: string; // ISO String
  updatedAt?: string; // ISO String of last modification
  imagePath?: string; // Relative path/URL to saved receipt image
  fingerprint: string; // MD5/SHA representation of merchant+date+total to detect duplicates
  isDuplicate?: boolean;
}

export interface FolderItem {
  name: string;
  path: string;
  type: 'folder' | 'file';
  childrenCount?: number;
  billId?: string; // If type is file
}

export interface VirtualDirectory {
  name: string;
  path: string;
  type: 'folder';
  children: (VirtualDirectory | VirtualFile)[];
}

export interface VirtualFile {
  name: string;
  path: string;
  type: 'file';
  billId: string;
}

export interface ItemHistoryRecord {
  billId: string;
  merchant: string;
  date: string;
  quantity: number;
  rate: number;
  effectiveRate?: number;
  discount?: number;
  totalPrice: number;
}

export interface ItemTrend {
  itemName: string;
  history: ItemHistoryRecord[];
  minPrice: number;
  maxPrice: number;
  latestPrice: number;
}

export interface UserTransaction {
  id: string;
  type: 'free_joining' | 'recharge' | 'ai_deduction';
  amount: number;
  description: string;
  timestamp: string;
}

export interface UserCredits {
  userId: string;
  balance: number;
  transactions: UserTransaction[];
}

export interface UserProfile {
  email: string;
  shopName: string;
  address: string;
  whatsappNumber: string;
  isFirstTime: boolean;
}

