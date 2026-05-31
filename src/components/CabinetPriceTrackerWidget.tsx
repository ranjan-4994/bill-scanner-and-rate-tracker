/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Plus, 
  Tag, 
  Calendar, 
  Check, 
  Trash2, 
  Info, 
  FileText, 
  Sparkles, 
  Save, 
  X,
  TrendingUp
} from 'lucide-react';
import { Bill } from '../types';
import { apiFetch } from '../utils/api';

interface CabinetPriceTrackerWidgetProps {
  userEmail?: string;
  bills: Bill[];
  onManualEntriesChanged?: () => void;
  selectedCabinetOwner?: string;
  isReadOnly?: boolean;
}

interface ManualPriceEntry {
  id: string;
  itemName: string;
  rate: number;
  unit: string;
  date: string; // YYYY-MM-DD
  savedAt: string; // ISO string
}

export default function CabinetPriceTrackerWidget({ 
  userEmail, 
  bills = [],
  onManualEntriesChanged,
  selectedCabinetOwner,
  isReadOnly = false
}: CabinetPriceTrackerWidgetProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [hideManualMatches, setHideManualMatches] = useState(false);
  
  // Form elements state
  const [itemName, setItemName] = useState('');
  const [rate, setRate] = useState('');
  const [unit, setUnit] = useState('');
  const [date, setDate] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  // Helper for today's date
  const getTodayDateString = () => {
    const d = new Date();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${month}-${day}`;
  };

  // State for manual pricing entries
  const [manualEntries, setManualEntries] = useState<ManualPriceEntry[]>([]);

  const fetchManualPrices = async () => {
    setLoading(true);
    try {
      const response = await apiFetch('/api/manual-prices');
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data)) {
          setManualEntries(data);
          const activeOwner = selectedCabinetOwner || userEmail;
          localStorage.setItem(`digital_cabinet_manual_prices_${activeOwner || 'anonymous'}`, JSON.stringify(data));
        }
      } else {
        const activeOwner = selectedCabinetOwner || userEmail;
        const stored = localStorage.getItem(`digital_cabinet_manual_prices_${activeOwner || 'anonymous'}`);
        if (stored) {
          setManualEntries(JSON.parse(stored));
        }
      }
    } catch (err) {
      console.error("Failed to fetch manual prices:", err);
      const activeOwner = selectedCabinetOwner || userEmail;
      const stored = localStorage.getItem(`digital_cabinet_manual_prices_${activeOwner || 'anonymous'}`);
      if (stored) {
        setManualEntries(JSON.parse(stored));
      }
    } finally {
      setLoading(false);
    }
  };

  // Keep manual entries synchronized when userEmail, selectedCabinetOwner or visibility triggers change
  useEffect(() => {
    fetchManualPrices();
  }, [userEmail, selectedCabinetOwner]);

  const handleSavePrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly) {
      alert("Access Denied: Sharing cabinet is currently read-only.");
      return;
    }
    if (!itemName.trim()) {
      alert("Please enter an item name.");
      return;
    }
    const rateNum = parseFloat(rate);
    if (isNaN(rateNum) || rateNum <= 0) {
      alert("Please enter a valid rate price (greater than 0).");
      return;
    }
    if (!unit.trim()) {
      alert("Please specify a billing unit (e.g. piece, kg, kg box).");
      return;
    }
    if (!date) {
      alert("Please select a calendar date.");
      return;
    }

    const newRecord: ManualPriceEntry = {
      id: Math.random().toString(36).substring(2, 9),
      itemName: itemName.trim(),
      rate: rateNum,
      unit: unit.trim(),
      date: date,
      savedAt: new Date().toISOString()
    };

    const updated = [newRecord, ...manualEntries];
    setManualEntries(updated);
    const activeOwner = selectedCabinetOwner || userEmail;
    localStorage.setItem(`digital_cabinet_manual_prices_${activeOwner || 'anonymous'}`, JSON.stringify(updated));

    // Reset Form Input State
    setItemName('');
    setRate('');
    setUnit('');
    setDate(getTodayDateString());
    setSuccessMsg('Price saved successfully!');

    if (onManualEntriesChanged) {
      onManualEntriesChanged();
    }

    try {
      await apiFetch('/api/manual-prices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prices: updated })
      });
    } catch (err) {
      console.error("Failed to commit manual price to server:", err);
    }

    setTimeout(() => {
      setSuccessMsg('');
    }, 4000);
  };

  const handleDeleteEntry = async (id: string) => {
    if (isReadOnly) {
      alert("Access Denied: Sharing cabinet is currently read-only.");
      return;
    }
    const updated = manualEntries.filter(item => item.id !== id);
    setManualEntries(updated);
    const activeOwner = selectedCabinetOwner || userEmail;
    localStorage.setItem(`digital_cabinet_manual_prices_${activeOwner || 'anonymous'}`, JSON.stringify(updated));
    if (onManualEntriesChanged) {
      onManualEntriesChanged();
    }

    try {
      await apiFetch('/api/manual-prices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prices: updated })
      });
    } catch (err) {
      console.error("Failed to delete manual price from server:", err);
    }
  };

  // Filtering lists based on search query
  const lowercaseQuery = searchQuery.trim().toLowerCase();
  
  // 1) Matching Manual Entries
  const matchedManualList = lowercaseQuery
    ? manualEntries.filter(entry => entry.itemName.toLowerCase().includes(lowercaseQuery))
    : [];

  // 2) Matching Digital Invoice Bills Line Items
  const matchedDigitalList: {
    billId: string;
    merchant: string;
    date: string;
    itemName: string;
    rate: number;
    unit: string;
    quantity: number;
  }[] = [];

  if (lowercaseQuery && bills && Array.isArray(bills)) {
    bills.forEach(bill => {
      if (bill.items && Array.isArray(bill.items)) {
        bill.items.forEach(item => {
          const nameMatch = item.name && item.name.toLowerCase().includes(lowercaseQuery);
          if (nameMatch) {
            matchedDigitalList.push({
              billId: bill.id,
              merchant: bill.merchant || 'Supplier Store',
              date: bill.date || 'Unknown Date',
              itemName: item.name,
              rate: item.rate,
              unit: 'unit',
              quantity: item.quantity || 1
            });
          }
        });
      }
    });
  }

  // Quick action: search prefilled keyword
  const autofillSearch = (keyword: string) => {
    setSearchQuery(keyword);
    setShowAddForm(false);
  };

  return (
    <div className="bg-white border border-stone-200 rounded-3xl p-5 shadow-xs space-y-4 font-sans max-w-full overflow-hidden transition-all">
      {/* Widget Header Area */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-100">
        <div className="space-y-0.5">
          <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest block">Core Assistant Tool</span>
          <h3 className="text-sm font-extrabold text-stone-900 flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-stone-800" />
            Product Manual Pricing Tool &amp; Live Compare lookup
          </h3>
          <p className="text-[11px] text-stone-400 font-semibold">
            Instantly key-in standalone rates or search item values across manual indices and parsed receipt files.
          </p>
        </div>

        {!isReadOnly && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => {
                setShowAddForm(!showAddForm);
                if (!showAddForm) {
                  setDate(getTodayDateString());
                }
              }}
              className="px-3.5 py-2 bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 transition cursor-pointer select-none"
            >
              <Plus className="w-3.5 h-3.5" />
              {showAddForm ? 'Close Entry Form' : 'Add Manual Price'}
            </button>
          </div>
        )}
      </div>

      {/* Slide-and-fade manual price input form */}
      {showAddForm && (
        <form onSubmit={handleSavePrice} className="p-4 bg-stone-50 border border-stone-200/80 rounded-2xl space-y-4 animate-fade-in relative">
          <div className="flex items-center justify-between border-b border-stone-200 pb-2">
            <h4 className="text-xs font-bold uppercase tracking-widest text-stone-605 flex items-center gap-1">
              <Tag className="w-3.5 h-3.5 text-stone-650" />
              Store stand-alone item pricing values
            </h4>
            <button 
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-[10px] uppercase font-bold text-stone-400 hover:text-stone-700 font-sans"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            <div className="space-y-1">
              <label className="block text-[10px] font-black uppercase text-stone-500 tracking-wider">Item Name</label>
              <input 
                type="text"
                required
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="e.g. Ultra Cement, Brick Grade 1"
                className="w-full bg-white border border-stone-200 text-xs p-2.5 rounded-xl text-stone-900 font-semibold focus:outline-stone-500 hover:border-stone-300 transition"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-black uppercase text-stone-500 tracking-wider">Rate (₹ price)</label>
              <input 
                type="number"
                step="any"
                required
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                placeholder="e.g. 420.00"
                className="w-full bg-white border border-stone-200 text-xs p-2.5 rounded-xl text-stone-900 font-bold focus:outline-stone-500 hover:border-stone-300 transition font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-black uppercase text-stone-500 tracking-wider">Unit</label>
              <input 
                type="text"
                required
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="e.g. bag, metric ton, piece"
                className="w-full bg-white border border-stone-200 text-xs p-2.5 rounded-xl text-stone-900 font-semibold focus:outline-stone-500 hover:border-stone-300 transition"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-black uppercase text-stone-500 tracking-wider">Pricing Date</label>
              <input 
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-white border border-stone-200 text-xs p-2.5 rounded-xl text-stone-900 font-semibold focus:outline-stone-500 hover:border-stone-300 transition font-mono"
              />
            </div>
          </div>

          <div className="flex items-center justify-end border-t border-stone-200 pt-3">
            <button
              type="submit"
              className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs select-none"
            >
              <Save className="w-3.5 h-3.5" />
              Save Item Price
            </button>
          </div>
        </form>
      )}

      {/* Success Notification */}
      {successMsg && (
        <div className="p-2.5 bg-emerald-50 border border-emerald-250 rounded-xl text-xs font-bold text-emerald-800 flex items-center gap-1.5 animate-pulse">
          <Check className="w-4 h-4 shrink-0 text-emerald-600" />
          {successMsg}
        </div>
      )}

      {/* Live search query line box */}
      <div className="relative">
        <Search className="absolute left-3.5 top-3 w-4 h-4 text-stone-400" />
        {searchQuery && (
          <button 
            type="button"
            onClick={() => setSearchQuery('')}
            className="absolute right-3 top-3 text-stone-400 hover:text-stone-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
        <input 
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Type an item name here (e.g. Rice, Cement, Cable) relative to manual prices & scanned invoice bills..."
          className="w-full bg-[#faf9f6] border border-stone-200 hover:border-stone-300 transition pl-10 pr-9 py-3 text-xs font-bold text-stone-800 placeholder-stone-400 rounded-2xl focus:outline-stone-500 shadow-inner"
        />
      </div>

      {/* Search results split view panels */}
      {searchQuery.trim() !== '' && (
        <div className="p-4 bg-[#faf9f6] border border-stone-200 rounded-2xl grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in">
          
          {/* Section 1: Matches in Manual Entries */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 border-b border-stone-200 pb-1.5">
              <h4 className="text-[10px] font-black uppercase text-stone-500 tracking-wider flex items-center gap-1">
                <Tag className="w-3.5 h-3.5 text-stone-600" />
                Matching Manual Records ({matchedManualList.length})
              </h4>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setHideManualMatches(!hideManualMatches)}
                  className={`text-[8px] font-extrabold px-1.5 py-0.5 rounded border transition-all duration-150 cursor-pointer ${
                    hideManualMatches 
                      ? 'bg-[#1c1917] text-white border-[#1c1917] hover:bg-stone-800 shadow-xs' 
                      : 'bg-white text-stone-650 border-stone-200 hover:bg-stone-100'
                  }`}
                >
                  {hideManualMatches ? 'Show manual records' : 'Hide manual records'}
                </button>
              </div>
            </div>

            {!hideManualMatches ? (
              matchedManualList.length > 0 ? (
                <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                  {matchedManualList.map(entry => (
                    <div key={entry.id} className="p-3 bg-white border border-stone-200 rounded-xl relative group hover:border-stone-300 transition">
                      {!isReadOnly && (
                        <button
                          type="button"
                          onClick={() => handleDeleteEntry(entry.id)}
                          className="absolute top-2.5 right-2.5 text-stone-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition cursor-pointer"
                          title="Delete price entry"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      
                      <div className="text-xs font-bold text-stone-900 truncate pr-4">{entry.itemName}</div>
                      
                      <div className="flex items-baseline gap-1 mt-1.5 pb-0.5">
                        <span className="text-sm font-extrabold font-mono text-stone-950">₹{entry.rate.toFixed(2)}</span>
                        <span className="text-[10px] text-stone-400 font-semibold">per {entry.unit}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center text-stone-400 text-xs border border-dashed border-stone-200 rounded-xl">
                  No matching manual entries found.
                  <p className="text-[9px] text-stone-400 mt-1">Click "Add Manual Price" above to save one!</p>
                </div>
              )
            ) : (
              <div className="py-8 text-center text-xs font-semibold text-stone-400 bg-stone-50 border border-dashed border-stone-200 rounded-xl">
                Manual price indices matches are hidden.
              </div>
            )}
          </div>

          {/* Section 2: Matches in Digital Receipt Invoice Bills */}
          <div className="space-y-3">
            <h4 className="text-[10px] font-black uppercase text-stone-500 tracking-wider flex items-center justify-between border-b border-stone-200 pb-1.5">
              <span className="flex items-center gap-1">
                <FileText className="w-3.5 h-3.5 text-amber-600" />
                Found in Digital Bills ({matchedDigitalList.length})
              </span>
              <span className="text-[9px] font-mono font-bold text-[#b45309] bg-amber-50 rounded px-1">OCR Ledger Link</span>
            </h4>

            {matchedDigitalList.length > 0 ? (
              <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                {matchedDigitalList.map((item, idx) => (
                  <div key={idx} className="p-3 bg-white border border-stone-200 rounded-xl hover:border-amber-200 transition">
                    <div className="flex items-start justify-between gap-1.5">
                      <span className="text-xs font-bold text-stone-900 block truncate max-w-[140px]" title={item.itemName}>
                        {item.itemName}
                      </span>
                      <span className="text-[8px] bg-amber-100 text-amber-800 font-extrabold tracking-tight px-1 py-0.5 rounded uppercase shrink-0">
                        Scanned Invoice
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between mt-1 mb-1 pb-1">
                      <div className="flex items-baseline gap-1 mt-0.5">
                        <span className="font-mono text-sm font-black text-stone-950">₹{item.rate.toFixed(2)}</span>
                        <span className="text-[9.5px] text-stone-400 font-bold font-mono">per {item.unit || 'unit'}</span>
                      </div>
                      <span className="text-[9.5px] font-bold text-stone-500 truncate max-w-[110px]" title={item.merchant}>
                        {item.merchant}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-stone-400 text-xs border border-dashed border-stone-200 rounded-xl font-semibold">
                No matching line-items in any scanned bills.
                <p className="text-[9px] text-stone-400 font-medium mt-1">Transcribed invoice items are shown here as search targets.</p>
              </div>
            )}
          </div>

        </div>
      )}

      {/* Useful tip section when search query is empty */}
      {!searchQuery && manualEntries.length > 0 && (
        <div className="flex items-center gap-2 text-[10px] text-stone-400 font-semibold bg-stone-50 p-2.5 rounded-xl">
          <Info className="w-3.5 h-3.5 text-stone-400 shrink-0" />
          <span>Quick tips: You have indexed <b>{manualEntries.length}</b> manual prices. Just type any name in the search bar above to see digital compared with original parsed files side-by-side.</span>
        </div>
      )}
    </div>
  );
}
