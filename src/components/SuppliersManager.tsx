/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { apiFetch } from '../utils/api';
import { Store, Plus, Edit2, Trash2, Check, X, AlertCircle, ShoppingBag, Landmark } from 'lucide-react';
import { Bill } from '../types';
import { getLocalItem, setLocalItem } from '../utils/storage';

interface SuppliersManagerProps {
  onRefreshBills: () => void;
}

export default function SuppliersManager({ onRefreshBills }: SuppliersManagerProps) {
  const isAdmin = localStorage.getItem('digital_cabinet_is_admin') === 'true';
  const [suppliers, setSuppliers] = useState<string[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [newSupplierName, setNewSupplierName] = useState('');
  const [editingName, setEditingName] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const [deletingSupplierName, setDeletingSupplierName] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const respSuppliers = await apiFetch('/api/suppliers');
      const respBills = await apiFetch('/api/bills');
      if (respSuppliers.ok && respBills.ok) {
        const suppliersData = await respSuppliers.json();
        const billsData = await respBills.json();
        setSuppliers(suppliersData);
        setBills(billsData);
        setLocalItem('digital_cabinet_suppliers', suppliersData);
        setLocalItem('digital_cabinet_bills', billsData);
      }
    } catch (err) {
      console.error("Error fetching suppliers info", err);
      setErrorMsg("Failed to synchronize suppliers directory.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const getSimilarSuppliers = (value: string, ignoreName?: string) => {
    const trimmed = value.trim().toLowerCase();
    if (!trimmed || trimmed.length < 2) return [];

    const getLevenshteinDistance = (a: string, b: string): number => {
      const matrix = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
      for (let i = 0; i <= a.length; i++) matrix[i][0] = i;
      for (let j = 0; j <= b.length; j++) matrix[0][j] = j;
      for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
          if (a[i - 1] === b[j - 1]) {
            matrix[i][j] = matrix[i - 1][j - 1];
          } else {
            matrix[i][j] = Math.min(
              matrix[i - 1][j] + 1,
              matrix[i][j - 1] + 1,
              matrix[i - 1][j - 1] + 1
            );
          }
        }
      }
      return matrix[a.length][b.length];
    };

    return suppliers.filter(sup => {
      const sName = sup.trim().toLowerCase();
      if (ignoreName && sName === ignoreName.trim().toLowerCase()) return false;
      if (sName === trimmed) return false;

      // Substring match
      if (trimmed.length > 3 && sName.length > 3) {
        if (sName.includes(trimmed) || trimmed.includes(sName)) return true;
      }

      // Levenshtein distance match
      const dist = getLevenshteinDistance(trimmed, sName);
      const minLength = Math.min(trimmed.length, sName.length);
      if (minLength <= 4) return dist <= 1;
      if (minLength <= 8) return dist <= 2;
      return dist <= 3;
    });
  };

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSupplierName.trim()) return;

    setErrorMsg(null);
    setSuccessMsg(null);
    setIsLoading(true);

    try {
      const res = await apiFetch('/api/suppliers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newSupplierName.trim() })
      });
      if (res.ok) {
        const data = await res.json();
        setSuppliers(data.suppliers);
        setNewSupplierName('');
        setSuccessMsg(`Supplier "${newSupplierName.trim()}" successfully registered!`);
      } else {
        const err = await res.json();
        setErrorMsg(err.error || "Failed to save supplier.");
      }
    } catch (e) {
      setErrorMsg("Failed to reach server.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleRenameSupplier = async (oldName: string) => {
    if (!editingValue.trim() || editingValue.trim() === oldName) {
      setEditingName(null);
      return;
    }

    setErrorMsg(null);
    setSuccessMsg(null);
    setIsLoading(true);

    try {
      const res = await apiFetch('/api/suppliers/rename', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oldName, newName: editingValue.trim() })
      });

      if (res.ok) {
        const data = await res.json();
        setSuppliers(data.suppliers);
        setEditingName(null);
        setSuccessMsg(`Successfully renamed "${oldName}" to "${editingValue.trim()}". Re-organized ${data.updatedCount} digital bills on disk.`);
        onRefreshBills();
        // Refresh local stats
        fetchData();
      } else {
        const err = await res.json();
        setErrorMsg(err.error || "Failed to rename supplier.");
      }
    } catch (err) {
      setErrorMsg("Failed to execute rename pipeline on server.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteSupplier = async (name: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsLoading(true);

    try {
      const res = await apiFetch('/api/suppliers/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name })
      });

      if (res.ok) {
        const data = await res.json();
        setSuppliers(data.suppliers);

        const deletedSuppliers = getLocalItem('digital_cabinet_deleted_suppliers', []);
        if (!deletedSuppliers.includes(name.trim().toLowerCase())) {
          deletedSuppliers.push(name.trim().toLowerCase());
          setLocalItem('digital_cabinet_deleted_suppliers', deletedSuppliers);
        }

        const cachedSuppliers = getLocalItem('digital_cabinet_suppliers', []);
        const updatedCache = cachedSuppliers.filter((s: string) => s.toLowerCase() !== name.trim().toLowerCase());
        setLocalItem('digital_cabinet_suppliers', updatedCache);

        setSuccessMsg(`Supplier deleted. Reassigned ${data.updatedCount} bills safely to "Unspecified Supplier".`);
        onRefreshBills();
        fetchData();
      } else {
        const err = await res.json();
        setErrorMsg(err.error || "Failed to delete supplier.");
      }
    } catch (err) {
      setErrorMsg("Failed to execute delete pipeline on server.");
    } finally {
      setIsLoading(false);
      setDeletingSupplierName(null);
    }
  };

  // Helper stats computer
  const getStatsForSupplier = (name: string) => {
    const supplierBills = bills.filter(b => b.merchant.toLowerCase() === name.toLowerCase());
    const count = supplierBills.length;
    const totalSpent = supplierBills.reduce((sum, b) => sum + b.totalAmount, 0);
    const currency = supplierBills[0]?.currency || '₹';
    return { count, totalSpent, currency };
  };

  return (
    <div className="w-full bg-stone-50 min-h-screen p-6 rounded-3xl border border-stone-200/60 shadow-sm">
      
      {/* Tab UI Title Head */}
      <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-stone-200/80 pb-5 mb-6">
        <div>
          <h2 className="text-xl font-bold text-stone-900 tracking-tight flex items-center gap-2">
            <Store className="w-5 h-5 text-stone-700" />
            Supplier Directory Manager
          </h2>
          <p className="text-xs text-stone-500 mt-1">
            Register, edit, or remove authorized supplier names. Modifies physical files and indexing folders dynamically.
          </p>
        </div>
        
        {/* Quick overall numbers */}
        <div className="flex items-center gap-4 mt-4 md:mt-0">
          <div className="bg-white border border-stone-200/80 rounded-xl px-4 py-2 shadow-xs flex items-center gap-2.5">
            <ShoppingBag className="w-4 h-4 text-stone-400" />
            <div>
              <div className="text-[10px] uppercase font-bold text-stone-400 tracking-wider">Suppliers Count</div>
              <div className="text-sm font-mono font-black text-stone-800">{suppliers.length}</div>
            </div>
          </div>
          <div className="bg-white border border-stone-200/80 rounded-xl px-4 py-2 shadow-xs flex items-center gap-2.5">
            <Landmark className="w-4 h-4 text-stone-400" />
            <div>
              <div className="text-[10px] uppercase font-bold text-stone-400 tracking-wider">Unspecified Bills</div>
              <div className="text-sm font-mono font-black text-stone-800">
                {bills.filter(b => b.merchant === 'Unspecified Supplier').length}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Notifications banners */}
      {errorMsg && (
        <div className="mb-4 bg-red-50 border border-red-200 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-red-700 font-semibold max-w-4xl shadow-sm">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="mb-4 bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-emerald-800 font-semibold max-w-4xl shadow-sm animate-fade-in">
          <Check className="w-4 h-4 mt-0.5 shrink-0 bg-emerald-100 rounded-full p-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Adding Section Card */}
      <div className="bg-white border border-stone-200 rounded-2xl p-5 mb-6 max-w-4xl shadow-xs animate-fade-in">
        <h3 className="text-xs font-bold text-stone-400 uppercase tracking-widest mb-3 flex items-center gap-1.5">
          <Plus className="w-3.5 h-3.5" /> Register New Supplier / Vendor
        </h3>
        <form onSubmit={handleAddSupplier} className="flex gap-2 max-w-xl">
          <input
            type="text"
            value={newSupplierName}
            onChange={(e) => setNewSupplierName(e.target.value)}
            disabled={isLoading}
            placeholder="Enter supplier name (e.g. Costco Wholesale, Amazon Labs)"
            className="flex-1 text-sm font-semibold px-4 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:bg-white focus:border-stone-500 text-stone-900 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={isLoading || !newSupplierName.trim()}
            className="px-4 py-2 bg-stone-900 text-white rounded-xl hover:bg-stone-800 disabled:bg-stone-100 disabled:text-stone-400 text-xs font-bold font-sans flex items-center gap-1.5 transition shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Supplier
          </button>
        </form>

        {(() => {
          const similar = getSimilarSuppliers(newSupplierName);
          if (similar.length === 0) return null;
          return (
            <div className="mt-3 text-xs text-amber-700 bg-amber-50 border border-amber-200 p-3 rounded-xl flex items-start gap-2 max-w-xl animate-fade-in shadow-xs">
              <AlertCircle className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
              <div>
                <span className="font-bold text-amber-800">Warning:</span> A similar supplier already exists: <strong className="underline decoration-amber-400 font-mono">{similar.join(', ')}</strong>. Adding this may create duplicates inside your digital cabinet index.
              </div>
            </div>
          );
        })()}
      </div>

      {/* Suppliers Directory List grid */}
      <div className="bg-white border border-stone-200 rounded-2xl p-5 max-w-4xl shadow-xs">
        <h3 className="text-xs font-bold text-stone-400 uppercase tracking-widest mb-4">
          All Registered Suppliers
        </h3>
        
        {suppliers.length === 0 ? (
          <div className="text-center py-12 border border-dashed border-stone-200 rounded-xl text-stone-400 bg-stone-50/50">
            <Store className="w-8 h-8 mx-auto text-stone-300 mb-2 animate-pulse" />
            <p className="text-xs font-semibold text-stone-500">No suppliers registered.</p>
            <p className="text-[10px] text-stone-400 mt-0.5">Parsed store names from bills will automatically populate here.</p>
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {suppliers.map((name) => {
              const { count, totalSpent, currency } = getStatsForSupplier(name);
              const isEditingThis = editingName === name;

              return (
                <div key={name} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  {/* Left part: Name with inline edit */}
                  <div className="flex-1 flex items-center gap-3">
                    <Store className="w-4 h-4 text-stone-400 mt-1 shrink-0" />
                    {isEditingThis ? (
                      <div className="flex flex-col gap-1.5 w-full max-w-md animate-fade-in">
                        <div className="flex items-center gap-1.5 w-full">
                          <input
                            type="text"
                            value={editingValue}
                            onChange={(e) => setEditingValue(e.target.value)}
                            className="flex-1 text-sm font-semibold px-3 py-1 bg-stone-50 border border-stone-300 rounded-lg focus:outline-none focus:bg-white focus:border-stone-500 text-stone-900 font-mono"
                            autoFocus
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleRenameSupplier(name);
                              if (e.key === 'Escape') setEditingName(null);
                            }}
                          />
                          <button
                            onClick={() => handleRenameSupplier(name)}
                            className="p-1 px-2 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 rounded-lg transition shrink-0"
                            title="Apply changes"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setEditingName(null)}
                            className="p-1 px-2 bg-stone-100 text-stone-500 hover:bg-stone-200 rounded-lg transition shrink-0"
                            title="Cancel"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        {(() => {
                          const similar = getSimilarSuppliers(editingValue, name);
                          if (similar.length === 0) return null;
                          return (
                            <div className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-lg flex items-start gap-1.5 animate-fade-in shadow-xs">
                              <AlertCircle className="w-3.5 h-3.5 text-amber-500 mt-0.5 shrink-0" />
                              <div>
                                <span className="font-bold">Warning:</span> Similar supplier(s) exist: <strong className="underline decoration-amber-400">{similar.join(', ')}</strong>.
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    ) : (
                      <div>
                        <div className="text-sm font-bold text-stone-850">{name}</div>
                        {/* Summary metadata stats */}
                        <div className="flex items-center gap-2.5 mt-1 font-mono text-[10px] text-stone-450">
                          <span className="bg-stone-100 px-1.5 py-0.5 rounded text-stone-600 font-semibold">{count} bills</span>
                          <span>Cumulative Spend: <strong className="text-stone-700">{currency}{totalSpent.toFixed(2)}</strong></span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Actions buttons */}
                  {!isEditingThis && (
                    <div className="flex items-center gap-1.5 justify-end">
                      {deletingSupplierName === name ? (
                        <div className="flex items-center gap-2 bg-red-50 border border-red-200 p-1.5 rounded-lg animate-fade-in shadow-xs">
                          <span className="text-[10px] font-bold text-red-750 font-sans tracking-tight">
                            {count > 0 ? `Reassign ${count} bills to Unspecified?` : 'Delete vendor?'}
                          </span>
                          <button
                            onClick={() => handleDeleteSupplier(name)}
                            disabled={isLoading}
                            className="bg-red-600 hover:bg-red-700 text-white font-bold text-[9px] uppercase px-2 py-1 rounded transition flex items-center gap-0.5 cursor-pointer"
                          >
                            <Check className="w-3 h-3" /> Yes
                          </button>
                          <button
                            onClick={() => setDeletingSupplierName(null)}
                            disabled={isLoading}
                            className="bg-stone-200 hover:bg-stone-300 text-stone-700 font-bold text-[9px] uppercase px-2 py-1 rounded transition cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            onClick={() => {
                              setEditingName(name);
                              setEditingValue(name);
                              setDeletingSupplierName(null);
                            }}
                            className="px-2.5 py-1.5 bg-stone-50 text-stone-600 hover:bg-stone-100 rounded-lg text-xs font-semibold flex items-center gap-1 border border-stone-200 transition cursor-pointer"
                          >
                            <Edit2 className="w-3 h-3 text-stone-400" />
                            Rename
                          </button>
                          
                          <button
                            onClick={() => setDeletingSupplierName(name)}
                            className="px-2.5 py-1.5 bg-red-50 text-red-650 hover:bg-red-100 border border-red-100 rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
                            title="Delete supplier"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-red-450" />
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

    </div>
  );
}
