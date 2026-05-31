/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { apiFetch } from '../utils/api';
import { 
  Search, 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  ArrowUpRight, 
  ArrowDownRight, 
  RefreshCw, 
  Layers, 
  ShoppingBag, 
  ShoppingCart, 
  PlusCircle, 
  Save, 
  Calendar, 
  FileText, 
  Tag, 
  Check, 
  Trash2, 
  Info, 
  Sparkles,
  Layers as LayersIcon
} from 'lucide-react';
import { ItemTrend, ItemHistoryRecord, Bill } from '../types';

interface PriceTrendViewProps {
  refreshTrigger: number;
  userEmail?: string;
  bills?: Bill[];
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

export default function PriceTrendView({ 
  refreshTrigger, 
  userEmail, 
  bills = [],
  selectedCabinetOwner,
  isReadOnly = false
}: PriceTrendViewProps) {
  const [trends, setTrends] = useState<ItemTrend[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItemName, setSelectedItemName] = useState<string | null>(null);
  const [hideNoInvoiceResults, setHideNoInvoiceResults] = useState(true);
  const [hideHistoricalLines, setHideHistoricalLines] = useState(true);
  const [hideManualMatches, setHideManualMatches] = useState(false);

  // Manual pricing form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [formItemName, setFormItemName] = useState('');
  const [formRate, setFormRate] = useState('');
  const [formUnit, setFormUnit] = useState('');
  const [formDate, setFormDate] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Helper for today's date
  const getTodayDateString = () => {
    const d = new Date();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${month}-${day}`;
  };

  // State for manual entries
  const [manualEntries, setManualEntries] = useState<ManualPriceEntry[]>([]);

  const fetchManualPrices = async () => {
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
      console.error("Failed to load trend manual prices from server:", err);
      const activeOwner = selectedCabinetOwner || userEmail;
      const stored = localStorage.getItem(`digital_cabinet_manual_prices_${activeOwner || 'anonymous'}`);
      if (stored) {
        setManualEntries(JSON.parse(stored));
      }
    }
  };

  // Keep manual entries synchronized when userEmail, selectedCabinetOwner or refreshTrigger changes
  useEffect(() => {
    fetchManualPrices();
  }, [userEmail, selectedCabinetOwner, refreshTrigger]);

  const fetchTrends = async () => {
    setLoading(true);
    try {
      const response = await apiFetch('/api/items/trend');
      if (response.ok) {
        const data = await response.json();
        setTrends(data);
        
        // Auto-select first item in database if nothing selected
        if (data.length > 0 && !selectedItemName) {
          setSelectedItemName(data[0].itemName);
        }
      }
    } catch (e) {
      console.error("Failed to query price trends", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrends();
  }, [refreshTrigger]);

  const handleSaveManualPrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly) {
      alert("Access Denied: Sharing cabinet is currently read-only.");
      return;
    }
    if (!formItemName.trim()) {
      alert("Please enter an item name!");
      return;
    }
    const rateNum = parseFloat(formRate);
    if (isNaN(rateNum) || rateNum <= 0) {
      alert("Please enter a valid rate greater than 0!");
      return;
    }
    if (!formUnit.trim()) {
      alert("Please enter a unit (e.g. piece, kg, box)!");
      return;
    }
    if (!formDate.trim()) {
      alert("Please select a valid date!");
      return;
    }

    const newEntry: ManualPriceEntry = {
      id: Math.random().toString(36).substring(2, 9),
      itemName: formItemName.trim(),
      rate: rateNum,
      unit: formUnit.trim(),
      date: formDate,
      savedAt: new Date().toISOString()
    };

    const updated = [...manualEntries, newEntry];
    setManualEntries(updated);
    const activeOwner = selectedCabinetOwner || userEmail;
    localStorage.setItem(`digital_cabinet_manual_prices_${activeOwner || 'anonymous'}`, JSON.stringify(updated));

    // Clear form
    setFormItemName('');
    setFormRate('');
    setFormUnit('');
    setFormDate(getTodayDateString());
    setSuccessMsg('Price record saved successfully!');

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
    }, 4500);
  };

  const handleDeleteManualEntry = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (isReadOnly) {
      alert("Access Denied: Sharing cabinet is currently read-only.");
      return;
    }
    const updated = manualEntries.filter(entry => entry.id !== id);
    setManualEntries(updated);
    const activeOwner = selectedCabinetOwner || userEmail;
    localStorage.setItem(`digital_cabinet_manual_prices_${activeOwner || 'anonymous'}`, JSON.stringify(updated));

    try {
      await apiFetch('/api/manual-prices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prices: updated })
      });
    } catch (err) {
      console.error("Failed to delete manual price on server:", err);
    }
  };

  // Filtering trend rows
  const filteredTrends = trends.filter(t => 
    t.itemName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const selectedTrend = trends.find(t => t.itemName === selectedItemName);

  // Compute live search matches from manual entries & digital bills
  const filteredManualMatches = searchQuery.trim() 
    ? manualEntries.filter(entry => entry.itemName.toLowerCase().includes(searchQuery.toLowerCase()))
    : [];

  const filteredBillMatches: {
    billId: string;
    merchant: string;
    date: string;
    itemName: string;
    rate: number;
    effectiveRate: number;
    discount: number;
    quantity: number;
    invoiceNumber?: string;
  }[] = [];

  if (searchQuery.trim() && bills && Array.isArray(bills)) {
    bills.forEach(bill => {
      if (bill.items && Array.isArray(bill.items)) {
        bill.items.forEach(itm => {
          if (itm.name && itm.name.toLowerCase().includes(searchQuery.toLowerCase())) {
            const r = itm.rate || 0;
            const d = itm.discount || 0;
            const q = itm.quantity || 1;
            const eff = Number((r - (d / q)).toFixed(2));
            filteredBillMatches.push({
              billId: bill.id,
              merchant: bill.merchant,
              date: bill.date,
              itemName: itm.name,
              rate: r,
              effectiveRate: eff,
              discount: d,
              quantity: q,
              invoiceNumber: bill.invoiceNumber
            });
          }
        });
      }
    });
  }

  const displayedBillMatches = hideNoInvoiceResults 
    ? filteredBillMatches.filter(item => item.invoiceNumber && item.invoiceNumber.trim() !== '')
    : filteredBillMatches;

  return (
    <div className="space-y-6">
      {/* CROSS-SOURCE PRICE COMPARATOR / SEARCH HIGHLIGHTS MATCHES DISPLAY */}
      {searchQuery.trim().length > 0 && (
        <div className="bg-white border border-stone-200 rounded-3xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-stone-100 pb-2.5">
            <div>
              <span className="text-[10px] font-black text-amber-600 uppercase tracking-widest block">Live Multi-Source Matcher</span>
              <h3 className="text-sm font-extrabold text-stone-950 flex items-center gap-1.5 mt-0.5">
                <Search className="w-4 h-4 text-stone-800" />
                Price Comparison Lookup for "{searchQuery}"
              </h3>
            </div>
            
            <button
              onClick={() => setSearchQuery('')}
              className="text-[10px] bg-stone-100 hover:bg-stone-200 text-stone-600 font-bold px-2.5 py-1 rounded-lg transition cursor-pointer"
            >
              Clear Live Finder
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* 1. Matches found in Manual Tracker record */}
            <div className="space-y-2.5 bg-stone-50/50 p-4 border border-stone-200 rounded-2xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-stone-150 pb-2">
                <h4 className="text-[10.5px] font-bold text-stone-500 uppercase tracking-wider flex items-center gap-1.5 text-stone-805">
                  <Tag className="w-3.5 h-3.5 text-stone-600" />
                  Custom Manual Entries
                </h4>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setHideManualMatches(!hideManualMatches)}
                    className={`text-[8.5px] font-extrabold px-1.5 py-0.5 rounded border transition-all duration-150 cursor-pointer ${
                      hideManualMatches 
                        ? 'bg-[#1c1917] text-white border-[#1c1917] hover:bg-stone-800' 
                        : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    {hideManualMatches ? 'Show Manual Match' : 'Hide Manual Match'}
                  </button>
                  <span className="bg-stone-200 text-stone-700 text-[10px] px-1.5 py-0.5 rounded-full font-black font-mono select-none">
                    {filteredManualMatches.length} Found
                  </span>
                </div>
              </div>

              {!hideManualMatches ? (
                filteredManualMatches.length > 0 ? (
                  <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                    {filteredManualMatches.map((entry) => (
                      <div key={entry.id} className="bg-white p-3 border border-stone-200 rounded-xl relative group hover:border-stone-300 transition">
                        {!isReadOnly && (
                          <button
                            onClick={(e) => handleDeleteManualEntry(entry.id, e)}
                            className="absolute top-2.5 right-2.5 text-stone-400 hover:text-red-500 transition opacity-0 group-hover:opacity-100 cursor-pointer"
                            title="Delete entry"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <div className="font-extrabold text-stone-900 text-xs">{entry.itemName}</div>
                        <div className="flex items-baseline gap-1.5 mt-1 pb-1">
                          <span className="font-mono text-xs font-black text-stone-950">₹{entry.rate.toFixed(2)}</span>
                          <span className="text-[10px] text-stone-405 font-bold">per {entry.unit}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-12 text-center text-stone-400 text-xs border border-stone-200 border-dashed rounded-xl bg-white/40">
                    <Tag className="w-6 h-6 text-stone-300 mx-auto mb-2" />
                    No manual entries found.
                    <br />
                    <span className="text-[10px] text-stone-450">Use the "Manual Bill Entry" tab to record manual prices.</span>
                  </div>
                )
              ) : (
                <div className="py-8 text-center text-xs font-semibold text-stone-400 bg-stone-50/50 border border-dashed border-stone-200 rounded-xl">
                  Custom manual matches are hidden.
                </div>
              )}
            </div>

            {/* 2. Matches found in Scanned Digital Receipt Bills */}
            <div className="space-y-2.5 bg-stone-50/50 p-4 border border-stone-200 rounded-2xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-stone-150 pb-2">
                <h4 className="text-[10.5px] font-bold text-stone-500 uppercase tracking-wider flex items-center gap-1.5 text-stone-805">
                  <FileText className="w-3.5 h-3.5 text-stone-600" />
                  Scanned Invoice Bills
                </h4>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setHideNoInvoiceResults(!hideNoInvoiceResults)}
                    className={`text-[8.5px] font-extrabold px-1.5 py-0.5 rounded border transition-all duration-150 cursor-pointer ${
                      hideNoInvoiceResults 
                        ? 'bg-amber-600 text-white border-amber-600 hover:bg-amber-700 shadow-xs' 
                        : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    {hideNoInvoiceResults ? 'Only with Invoice #' : 'Hide without Invoice #'}
                  </button>
                  <span className="bg-amber-100 text-amber-805 text-[10px] px-1.5 py-0.5 rounded-full font-black font-mono select-none">
                    {displayedBillMatches.length} Found
                  </span>
                </div>
              </div>

              {displayedBillMatches.length > 0 ? (
                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                  {displayedBillMatches.map((item, idx) => (
                    <div key={idx} className="bg-white p-3 border border-stone-200 rounded-xl hover:border-amber-200 transition">
                      <div className="flex items-start justify-between gap-1">
                        <span className="font-extrabold text-stone-900 text-xs block truncate max-w-[170px]">{item.itemName}</span>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span className="bg-amber-50 border border-amber-250 text-amber-800 text-[8px] font-semibold uppercase px-1 rounded">Original Bill</span>
                          {item.invoiceNumber ? (
                            <span className="text-[8.5px] text-stone-800 font-bold bg-stone-100 px-1 py-0.2 rounded border border-stone-200 font-mono">
                              # {item.invoiceNumber}
                            </span>
                          ) : (
                            <span className="text-[8px] text-stone-400 font-medium font-sans">
                              (No ID)
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-baseline justify-between mt-1 mb-1">
                        <div className="flex flex-col gap-0.5">
                          <div className="flex items-baseline gap-1 mt-0.5">
                            <span className="font-mono text-xs font-black text-stone-950">₹{item.effectiveRate.toFixed(2)}</span>
                          </div>
                          {item.discount > 0 && (
                            <div className="text-[9px] font-semibold text-emerald-700 leading-none">
                              Eff. (₹{item.rate.toFixed(2)} - ₹{(item.discount / item.quantity).toFixed(2)} disc.)
                            </div>
                          )}
                        </div>
                        <span className="text-[10px] font-bold text-stone-600 truncate max-w-[120px]">{item.merchant}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-12 text-center text-stone-400 text-xs border border-stone-200 border-dashed rounded-xl bg-white/40 font-semibold">
                  <FileText className="w-6 h-6 text-stone-300 mx-auto mb-2" />
                  No digital invoice scans match.
                  {hideNoInvoiceResults && <p className="text-[10px] text-amber-600 mt-1">Try toggling off 'Only with Invoice #' filtration.</p>}
                </div>
              )}
            </div>

          </div>
        </div>
      )}

      {/* Main Grid: Item sidebar selector & Details Plotter */}
      <div className="w-full grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Search Sidebar Column */}
        <div className="lg:col-span-1 bg-stone-50 border border-stone-200 rounded-2xl p-4 flex flex-col h-full min-h-[400px]">
          <div className="relative mb-4">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-stone-400" />
            <input
              type="text"
              placeholder="Search catalog items..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white border border-stone-200 hover:border-stone-300 text-sm py-2 pl-9 pr-3 rounded-xl focus:outline-stone-500 transition font-medium"
            />
          </div>

          <div className="flex-1 overflow-y-auto max-h-[350px] pr-1 space-y-1.5">
            {loading ? (
              <div className="h-full flex items-center justify-center p-6 text-stone-400 text-xs z-20">
                <RefreshCw className="w-4 h-4 animate-spin mr-2" /> Matching catalog records...
              </div>
            ) : filteredTrends.length > 0 ? (
              filteredTrends.map(item => {
                const select = selectedItemName === item.itemName;
                const hasTrendPrice = item.history.length >= 2;
                let direction: 'up' | 'down' | 'neutral' = 'neutral';
                let percentChange = 0;

                if (hasTrendPrice) {
                  const h = item.history;
                  const prev = h[h.length - 2].effectiveRate ?? h[h.length - 2].rate;
                  const latest = h[h.length - 1].effectiveRate ?? h[h.length - 1].rate;
                  if (latest > prev) {
                    direction = 'up';
                    percentChange = ((latest - prev) / prev) * 100;
                  } else if (latest < prev) {
                    direction = 'down';
                    percentChange = ((prev - latest) / prev) * 100;
                  }
                }

                return (
                  <button
                    key={item.itemName}
                    onClick={() => setSelectedItemName(item.itemName)}
                    className={`w-full text-left p-3 rounded-xl transition cursor-pointer flex items-center justify-between border ${
                      select
                        ? 'bg-stone-900 border-stone-900 text-white shadow-sm'
                        : 'bg-white hover:bg-stone-100 border-stone-200'
                    }`}
                  >
                    <span className="font-extrabold text-xs truncate max-w-[170px] text-left font-sans">{item.itemName}</span>
                    <span className="font-mono font-bold text-xs truncate shrink-0 ml-1">
                      ₹{item.latestPrice.toFixed(2)}
                    </span>
                  </button>
                );
              })
            ) : (
              <div className="h-full flex flex-col items-center justify-center py-12 text-center text-stone-400 text-xs">
                <ShoppingBag className="w-8 h-8 text-stone-300 mb-2" />
                <p className="font-semibold">No matches found</p>
                <p className="text-[10px] text-stone-400 mt-1 px-4">Try starting a manual price entry or scan another receipt.</p>
              </div>
            )}
          </div>
        </div>

        {/* Main Analysis Column */}
        <div className="lg:col-span-2">
          {selectedTrend && (!searchQuery.trim() || selectedTrend.itemName.toLowerCase().includes(searchQuery.toLowerCase())) ? (
            <div className="bg-white border border-stone-200 rounded-3xl p-6 shadow-sm space-y-6">
              
              {/* Header metrics */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-100">
                <div>
                  <h3 className="text-xl font-bold text-stone-950 truncate max-w-sm sm:max-w-md">{selectedTrend.itemName}</h3>
                </div>

                {/* Min/Max indices */}
                <div className="flex items-center gap-3">
                  <div className="px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-center">
                    <div className="text-[9px] font-bold text-stone-400 uppercase tracking-wider">Lowest Rate</div>
                    <div className="font-mono font-bold text-xs text-stone-900">₹{selectedTrend.minPrice.toFixed(2)}</div>
                  </div>
                  <div className="px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-center">
                    <div className="text-[9px] font-bold text-stone-400 uppercase tracking-wider">Highest Rate</div>
                    <div className="font-mono font-bold text-xs text-stone-900">₹{selectedTrend.maxPrice.toFixed(2)}</div>
                  </div>
                </div>
              </div>

              {/* Purchase list table across multiple dates */}
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                  <h4 className="text-xs font-bold text-stone-800 uppercase tracking-widest flex items-center gap-1.5">
                    <LayersIcon className="w-4 h-4 text-stone-400" />
                    Historical Digital Invoice Pricing Lines
                  </h4>
                  <button
                    onClick={() => setHideHistoricalLines(!hideHistoricalLines)}
                    className={`text-[9px] font-black px-2 py-1 rounded border transition-all duration-150 cursor-pointer ${
                      hideHistoricalLines 
                        ? 'bg-stone-900 text-white border-stone-900 hover:bg-stone-850 shadow-xs' 
                        : 'bg-white hover:bg-stone-50 text-stone-600 border-stone-200'
                    }`}
                  >
                    {hideHistoricalLines ? 'Show Pricing Lines' : 'Hide Pricing Lines'}
                  </button>
                </div>
                
                {!hideHistoricalLines ? (
                  <>
                    <div className="overflow-hidden border border-stone-200 rounded-xl">
                      <table className="w-full border-collapse">
                        <thead>
                          <tr className="bg-stone-50 border-b border-stone-200 text-[10px] font-extrabold text-stone-500 text-left uppercase tracking-wider">
                            <th className="py-2.5 px-3 font-bold">Purchase Date</th>
                            <th className="py-2.5 px-3 font-bold">Store/Merchant</th>
                            <th className="py-2.5 px-3 font-bold text-right">Qty</th>
                            <th className="py-2.5 px-3 font-bold text-right">Rate / Unit</th>
                            <th className="py-2.5 px-3 font-bold text-end">Line Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100 text-xs text-stone-800 font-semibold">
                          {selectedTrend.history.map((record, index) => {
                            const itemEffRate = record.effectiveRate ?? record.rate;
                            let rateCompareBadge = null;
                            if (index > 0) {
                              const prevEffRate = selectedTrend.history[index - 1].effectiveRate ?? selectedTrend.history[index - 1].rate;
                              if (itemEffRate > prevEffRate) {
                                rateCompareBadge = <span className="text-[9px] font-bold text-orange-600 bg-orange-50 px-1.5 py-0.5 rounded ml-1 inline-flex items-center">▲ +₹{(itemEffRate - prevEffRate).toFixed(2)}</span>;
                              } else if (itemEffRate < prevEffRate) {
                                rateCompareBadge = <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded ml-1 inline-flex items-center">▼ -₹{(prevEffRate - itemEffRate).toFixed(2)}</span>;
                              }
                            }
                            
                            const isAbsMin = itemEffRate === selectedTrend.minPrice && selectedTrend.history.length >= 2;
                            const diskPerItem = record.discount ? (record.discount / record.quantity) : 0;

                            return (
                              <tr key={index} className="hover:bg-stone-50/50 transition">
                                <td className="py-2.5 px-3 font-semibold text-stone-900 font-mono text-[11px]">
                                  {record.date}
                                </td>
                                <td className="py-2.5 px-3 text-stone-600 font-semibold">
                                  {record.merchant}
                                </td>
                                <td className="py-2.5 px-3 text-right font-bold text-stone-500 font-mono">
                                  {record.quantity}
                                </td>
                                <td className="py-2.5 px-3 text-right font-black text-stone-900 font-mono">
                                  <div className="flex flex-col items-end">
                                    <span className={isAbsMin ? "bg-emerald-100/70 border border-emerald-200 px-1.5 py-0.5 rounded text-emerald-850 text-[11px] inline-block font-black" : ""}>
                                      ₹{itemEffRate.toFixed(2)}
                                    </span>
                                    {diskPerItem > 0 && (
                                      <span className="text-[9px] text-stone-400 font-semibold mt-0.5">
                                        (₹{record.rate.toFixed(2)} - ₹{diskPerItem.toFixed(2)} disc.)
                                      </span>
                                    )}
                                    {rateCompareBadge}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono text-stone-400 font-semibold text-end">
                                  ₹{record.totalPrice.toFixed(2)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    <p className="text-[10px] text-stone-400 mt-2 font-medium">💡 Quick Tip: Identify where items are cataloged lowest. Rates highlighted in <span className="text-emerald-800 bg-emerald-100 px-1.5 rounded font-black font-semibold">green</span> represent the absolute lowest rate recorded brand-wide in your digital ledger.</p>
                  </>
                ) : (
                  <div className="py-8 text-center text-xs font-semibold text-stone-400 bg-stone-50 border border-dashed border-stone-200 rounded-xl">
                    Historical digital invoice pricing lines are hidden. Click "Show Pricing Lines" above to restore.
                  </div>
                )}
              </div>

            </div>
          ) : (
            <div className="bg-white border border-stone-200/80 border-dashed rounded-3xl p-12 text-center text-stone-400">
              <ShoppingCart className="w-12 h-12 text-stone-300 mx-auto mb-3" />
              <h3 className="font-semibold text-stone-800 text-sm">Select an item to track</h3>
              <p className="text-xs text-stone-400 mt-1 max-w-sm mx-auto">Click any item from the sidebar search menu on the left to begin compiling historical prices and unit rates.</p>
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
