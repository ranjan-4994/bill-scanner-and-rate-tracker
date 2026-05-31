/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Utility to manage user-specific localStorage keys and accessors to avoid data cross-contamination.
 */

export function getUserStorageKey(baseKey: string, email?: string): string {
  let activeEmail = email || '';
  if (!activeEmail) {
    try {
      activeEmail = localStorage.getItem('digital_cabinet_user_email') || '';
    } catch {
      activeEmail = '';
    }
  }
  if (activeEmail) {
    const cleanEmail = activeEmail.trim().toLowerCase();
    return `${baseKey}_${cleanEmail}`;
  }
  return baseKey;
}

export function getLocalItem<T>(baseKey: string, fallback: T, email?: string): T {
  try {
    const key = getUserStorageKey(baseKey, email);
    const item = localStorage.getItem(key);
    if (item) {
      return JSON.parse(item) as T;
    }
  } catch (e) {
    console.error(`Failed to load key ${baseKey}`, e);
  }
  return fallback;
}

export function setLocalItem<T>(baseKey: string, value: T, email?: string): void {
  try {
    const key = getUserStorageKey(baseKey, email);
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.error(`Failed to save key ${baseKey}`, e);
  }
}

export function clearUserLocalStorage(email?: string): void {
  try {
    const activeEmail = email || localStorage.getItem('digital_cabinet_user_email') || '';
    if (activeEmail) {
      const cleanEmail = activeEmail.trim().toLowerCase();
      // Remove all user-specific cache keys for clean logout
      localStorage.removeItem(`digital_cabinet_bills_${cleanEmail}`);
      localStorage.removeItem(`digital_cabinet_deleted_bill_ids_${cleanEmail}`);
      localStorage.removeItem(`digital_cabinet_suppliers_${cleanEmail}`);
      localStorage.removeItem(`digital_cabinet_deleted_suppliers_${cleanEmail}`);
      localStorage.removeItem(`digital_cabinet_ai_cost_logs_${cleanEmail}`);
    }
  } catch (e) {
    console.error("Failed to run clean logout storage reset", e);
  }
}
