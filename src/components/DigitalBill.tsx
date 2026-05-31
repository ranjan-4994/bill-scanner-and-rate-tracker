/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { apiFetch } from '../utils/api';
import { Save, Trash2, Plus, Calendar, Store, CreditCard, Receipt, FileImage, ClipboardCheck, Edit3, FileText } from 'lucide-react';
import { Bill, BillItem } from '../types';

interface DigitalBillProps {
  bill: Bill;
  onSave: (updatedBill: Bill) => void;
  onDelete: (billId: string) => void;
  isDraft?: boolean;
  isReadOnly?: boolean;
}

export default function DigitalBill({ bill, onSave, onDelete, isDraft = false, isReadOnly = false }: DigitalBillProps) {
  const [merchant, setMerchant] = useState(bill.merchant || '');
  const [date, setDate] = useState(bill.date || '');
  const [invoiceNumber, setInvoiceNumber] = useState(bill.invoiceNumber || '');
  const [items, setItems] = useState<BillItem[]>(() => {
    return (bill.items || []).map(itm => ({
      ...itm,
      quantity: itm.quantity ?? 1,
      rate: itm.rate ?? 0,
      discount: itm.discount ?? 0,
      totalPrice: itm.totalPrice ?? ((itm.quantity ?? 1) * (itm.rate ?? 0) - (itm.discount ?? 0))
    }));
  });
  const [tax, setTax] = useState(bill.tax ?? 0);
  const [currency, setCurrency] = useState(bill.currency || '₹');
  const [description, setDescription] = useState(bill.description || '');
  const [showInvoiceImage, setShowInvoiceImage] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(isDraft);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  // Sync state if props change
  useEffect(() => {
    setMerchant(bill.merchant || '');
    setDate(bill.date || '');
    setInvoiceNumber(bill.invoiceNumber || '');
    setItems((bill.items || []).map(itm => ({
      ...itm,
      quantity: itm.quantity ?? 1,
      rate: itm.rate ?? 0,
      discount: itm.discount ?? 0,
      totalPrice: itm.totalPrice ?? ((itm.quantity ?? 1) * (itm.rate ?? 0) - (itm.discount ?? 0))
    })));
    setTax(bill.tax ?? 0);
    setCurrency(bill.currency || '₹');
    setDescription(bill.description || '');
    setIsEditing(isDraft);
    setIsConfirmingDelete(false);
  }, [bill, isDraft]);

  const [existingSellers, setExistingSellers] = useState<string[]>([]);
  const [frequentSellers, setFrequentSellers] = useState<string[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  useEffect(() => {
    const fetchSellers = async () => {
      try {
        // Fetch structured suppliers list
        const resSuppliers = await apiFetch('/api/suppliers');
        let registeredSuppliers: string[] = [];
        if (resSuppliers.ok) {
          registeredSuppliers = await resSuppliers.json();
        }

        // Fetch bills as frequency metadata
        const resBills = await apiFetch('/api/bills');
        if (resBills.ok) {
          const data: Bill[] = await resBills.json();
          const counts: { [key: string]: number } = {};
          
          // Seed counts using registered suppliers so they are guaranteed to show
          registeredSuppliers.forEach(s => {
            const trimmed = s.trim();
            if (trimmed) {
              counts[trimmed] = 0;
            }
          });

          // Add occurrence frequencies from parsed bills
          data.forEach(b => {
            if (b.merchant) {
              const trimmed = b.merchant.trim();
              if (trimmed) {
                counts[trimmed] = (counts[trimmed] || 0) + 1;
              }
            }
          });

          // Sort by frequency (highest first) and alphabetically
          const sorted = Object.keys(counts).sort((a, b) => {
            const countDiff = counts[b] - counts[a];
            if (countDiff !== 0) return countDiff;
            return a.localeCompare(b);
          });

          setExistingSellers(sorted);
          setFrequentSellers(sorted.slice(0, 5));
        } else {
          setExistingSellers(registeredSuppliers);
          setFrequentSellers(registeredSuppliers.slice(0, 5));
        }
      } catch (err) {
        console.error("Failed to fetch merchant and supplier list", err);
      }
    };
    fetchSellers();
  }, [isEditing]);

  const handleItemChange = (index: number, field: keyof BillItem, value: any) => {
    const nextArr = [...items];
    const itm = { ...nextArr[index] };
    
    if (field === 'name') {
      itm.name = String(value);
    } else if (field === 'quantity') {
      itm.quantity = Math.max(1, Number(value));
      itm.totalPrice = Number((itm.quantity * itm.rate - (itm.discount || 0)).toFixed(2));
    } else if (field === 'rate') {
      itm.rate = Math.max(0, Number(value));
      itm.totalPrice = Number((itm.quantity * itm.rate - (itm.discount || 0)).toFixed(2));
    } else if (field === 'discount') {
      itm.discount = Math.max(0, Number(value));
      itm.totalPrice = Number((itm.quantity * itm.rate - itm.discount).toFixed(2));
    }
    
    nextArr[index] = itm;
    setItems(nextArr);
  };

  const handleAddItem = () => {
    setItems([...items, { name: 'New Item', quantity: 1, rate: 0, discount: 0, totalPrice: 0 }]);
  };

  const handleRemoveItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const getGrossSubtotal = () => {
    return items.reduce((sum, item) => sum + (item.quantity * item.rate), 0);
  };

  const getTotalDiscountCount = () => {
    return items.reduce((sum, item) => sum + (item.discount || 0), 0);
  };

  const getSubtotal = () => {
    return items.reduce((sum, item) => sum + item.totalPrice, 0);
  };

  const calculateTotal = () => {
    return Number((getSubtotal() + Number(tax || 0)).toFixed(2));
  };

  const handleSaveChanges = async () => {
    setIsSaving(true);
    try {
      const updatedBill: Bill = {
        ...bill,
        merchant,
        date,
        items,
        tax: Number(tax),
        currency,
        invoiceNumber,
        description,
        totalAmount: calculateTotal(),
        isDuplicate: false, // Reset duplicate overlay on manual approval
        updatedAt: new Date().toISOString()
      };
      
      const response = await apiFetch('/api/bills/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedBill)
      });
      
      if (response.ok) {
        onSave(updatedBill);
        setIsEditing(false);
      } else {
        alert('Failed to sync updated bill to server.');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="w-full bg-white border border-stone-200 rounded-3xl overflow-hidden shadow-sm flex flex-col md:flex-row divide-y md:divide-y-0 md:divide-x divide-stone-100">
      
      {/* Receipt Core Render Columns */}
      <div className="flex-1 p-6 relative flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between pb-4 border-b border-dashed border-stone-200 mb-6">
            <span className={`px-2.5 py-1 text-[11px] font-mono rounded-lg flex items-center gap-1.5 ${
              isDraft 
                ? 'bg-amber-100 text-amber-800 border border-amber-200' 
                : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
            }`}>
              <Receipt className="w-3.5 h-3.5" />
              {isDraft ? 'DRAFT ACQUISITION' : 'CONFIRMED DIGITAL COPY'}
            </span>
            
            {!isReadOnly ? (
              <div className="flex items-center gap-2">
                {!isEditing ? (
                  <button
                    onClick={() => setIsEditing(true)}
                    className="px-3 py-1.5 bg-stone-100 text-stone-700 hover:bg-stone-200 rounded-lg text-xs font-semibold flex items-center gap-1 transition"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit Records
                  </button>
                ) : (
                  <button
                    onClick={handleSaveChanges}
                    disabled={isSaving}
                    className="px-3 py-1.5 bg-stone-900 text-white hover:bg-stone-800 disabled:bg-stone-300 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition shadow"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {isSaving ? 'Saving...' : 'Save & Organize'}
                  </button>
                )}
                
                {!isDraft && (
                  isConfirmingDelete ? (
                    <div className="flex items-center gap-1.5 bg-red-55/70 border border-red-200 p-1.5 rounded-lg text-xs leading-none animate-fade-in shadow-xs">
                      <span className="font-bold text-red-700 mr-1 text-[11px]">Delete bill?</span>
                      <button
                        onClick={() => onDelete(bill.id)}
                        className="px-2 py-1 bg-red-600 text-white rounded font-bold text-[10px] uppercase transition hover:bg-red-700 cursor-pointer shadow-sm"
                      >
                        Yes
                      </button>
                      <button
                        onClick={() => setIsConfirmingDelete(false)}
                        className="px-2 py-1 bg-stone-200 text-stone-750 rounded font-bold text-[10px] uppercase transition hover:bg-stone-300 cursor-pointer"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setIsConfirmingDelete(true)}
                      className="p-1.5 bg-red-50 text-red-650 hover:bg-red-100 rounded-lg transition cursor-pointer"
                      title="Remove record"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )
                )}
              </div>
            ) : (
              <span className="text-stone-400 text-xs font-medium italic">Read-Only</span>
            )}
          </div>

          {/* Form details section */}
          <div className="space-y-4 mb-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Merchant input with Select / Add / Modify combo capabilities */}
              <div className="space-y-1 relative sm:col-span-1">
                <label className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider flex items-center gap-1">
                  <Store className="w-3 h-3" /> Supplier / Seller Name
                </label>
                {isEditing ? (
                  <div className="relative">
                    <input
                      type="text"
                      value={merchant || ''}
                      onChange={(e) => {
                        setMerchant(e.target.value);
                        setDropdownOpen(true);
                      }}
                      onFocus={() => setDropdownOpen(true)}
                      onBlur={() => {
                        // Small timeout to allow click events on the dropdown to register
                        setTimeout(() => setDropdownOpen(false), 200);
                      }}
                      className="w-full text-stone-900 text-sm font-semibold py-1.5 px-3 bg-stone-50 border border-stone-200 rounded-lg focus:outline-stone-500 focus:bg-white transition"
                      placeholder="Select or enter supplier / seller name..."
                    />
                    
                    {dropdownOpen && (
                      <div className="absolute z-50 w-full mt-1 bg-white border border-stone-200 rounded-xl shadow-lg max-h-48 overflow-y-auto divide-y divide-stone-100">
                        {existingSellers.filter(s => s.toLowerCase().includes(merchant.toLowerCase())).length > 0 ? (
                          existingSellers
                            .filter(s => s.toLowerCase().includes(merchant.toLowerCase()))
                            .map((seller) => (
                              <button
                                key={seller}
                                type="button"
                                onMouseDown={() => {
                                  setMerchant(seller);
                                  setDropdownOpen(false);
                                }}
                                className="w-full text-left px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 hover:text-stone-900 transition flex items-center justify-between"
                              >
                                <span>{seller}</span>
                                <span className="text-[9px] bg-stone-100 text-stone-500 px-1.5 py-0.5 rounded font-mono font-medium">Select Supplier</span>
                              </button>
                            ))
                        ) : (
                          <div className="px-3 py-2 text-[11px] text-stone-400 italic">
                            No matching supplier in directory. Enter to register "{merchant}".
                          </div>
                        )}
                      </div>
                    )}

                    {/* Quick selection pills for frequent sellers */}
                    {frequentSellers.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <span className="text-[9px] font-bold text-stone-400 uppercase tracking-tight">Suppliers Directory:</span>
                        {frequentSellers.map((seller) => (
                          <button
                            key={seller}
                            type="button"
                            onClick={() => {
                              setMerchant(seller);
                              setDropdownOpen(false);
                            }}
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border transition ${
                              merchant.toLowerCase() === seller.toLowerCase()
                                ? 'bg-stone-900 border-stone-900 text-white'
                                : 'bg-white hover:bg-stone-50 text-stone-600 border-stone-200'
                            }`}
                          >
                            {seller}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-stone-950 font-bold text-lg">{merchant || "Unspecified Supplier"}</div>
                )}
              </div>

              {/* Date Input */}
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider flex items-center gap-1">
                  <Calendar className="w-3 h-3" /> Billing Date (Folders structure)
                </label>
                {isEditing ? (
                  <input
                    type="date"
                    value={date || ''}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full text-stone-900 text-sm font-semibold py-1.5 px-3 bg-stone-50 border border-stone-200 rounded-lg focus:outline-stone-500 transition"
                  />
                ) : (
                  <div className="text-stone-800 font-semibold text-sm bg-stone-100/60 px-2.5 py-1.5 rounded-lg border border-stone-200 inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-stone-500" />
                    {date}
                  </div>
                )}
              </div>

              {/* Invoice Number Input */}
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider flex items-center gap-1">
                  <Receipt className="w-3 h-3" /> Invoice Number / Bill ID
                </label>
                {isEditing ? (
                  <input
                    type="text"
                    value={invoiceNumber || ''}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    className="w-full text-stone-900 text-sm font-semibold py-1.5 px-3 bg-stone-50 border border-stone-200 rounded-lg focus:outline-stone-500 transition"
                    placeholder="e.g. INV-2024-001"
                  />
                ) : (
                  <div className="text-stone-800 font-semibold text-sm bg-stone-100/60 px-2.5 py-1.5 rounded-lg border border-stone-200 inline-flex items-center gap-1.5">
                    <Receipt className="w-3.5 h-3.5 text-stone-500" />
                    {invoiceNumber || "N/A (No Invoice #)"}
                  </div>
                )}
              </div>
            </div>

            {/* Bill Description Note */}
            <div className="space-y-1 block pt-1">
              <label className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider flex items-center gap-1">
                <FileText className="w-3.5 h-3.5" /> General Bill Summary / Description
              </label>
              {isEditing ? (
                <input
                  type="text"
                  value={description || ''}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full text-stone-900 text-xs font-semibold py-2 px-3 bg-stone-50 border border-stone-200 rounded-lg focus:outline-stone-500 transition"
                  placeholder="e.g. Groceries and dairy items or office stationary supplies"
                />
              ) : (
                <div className="text-stone-700 text-xs font-medium italic bg-stone-50 p-2.5 rounded-lg border border-stone-100">
                  {description || "No general description parsed or specified."}
                </div>
              )}
            </div>
          </div>

          {/* Table List of Bill Items */}
          <div className="mt-6">
            <h4 className="text-[11px] font-bold text-stone-400 uppercase tracking-widest mb-3 flex items-center gap-1.5">
              <ClipboardCheck className="w-3.5 h-3.5" /> Itemized Line Costs
            </h4>
            
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-stone-100 text-[10px] font-bold text-stone-400 text-left uppercase tracking-wider">
                    <th className="pb-2 font-semibold">Item Name</th>
                    <th className="pb-2 font-semibold text-right w-14">Qty</th>
                    <th className="pb-2 font-semibold text-right w-20">Rate</th>
                    <th className="pb-2 font-semibold text-right w-20">Discount</th>
                    <th className="pb-2 font-semibold text-right w-24">Line Total</th>
                    {isEditing && <th className="pb-2 w-8"></th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-50">
                  {items.map((item, index) => (
                    <tr key={index} className="text-xs group hover:bg-stone-50/50 transition duration-150">
                      <td className="py-2.5 pr-2 font-medium text-stone-800">
                        {isEditing ? (
                          <input
                            type="text"
                            value={item.name || ''}
                            onChange={(e) => handleItemChange(index, 'name', e.target.value)}
                            className="w-full text-xs font-bold py-2 px-3.5 border border-stone-300 rounded-lg bg-white text-stone-950 focus:outline-none focus:ring-2 focus:ring-stone-900 focus:border-stone-900 shadow-sm focus:scale-[1.01] focus:min-w-[280px] sm:focus:min-w-[400px] md:focus:min-w-[550px] focus:z-10 focus:relative focus:shadow-xl transition-all duration-200 placeholder:text-stone-400"
                            placeholder="Item name (required)"
                          />
                        ) : (
                          <span className={item.name ? 'text-stone-800 font-semibold' : 'text-stone-400 italic'}>
                            {item.name || "Unnamed parsed item"}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 text-right font-semibold text-stone-500 font-mono w-14">
                        {isEditing ? (
                          <input
                            type="number"
                            min="1"
                            value={item.quantity ?? ''}
                            onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                            className="w-full text-xs font-bold py-1.5 text-center border border-stone-300 rounded-md bg-white max-w-[44px] ml-auto font-mono text-stone-950 focus:outline-none focus:ring-2 focus:ring-stone-900 focus:border-stone-900 shadow-sm"
                          />
                        ) : (
                          <span>{item.quantity}</span>
                        )}
                      </td>
                      <td className="py-2.5 text-right font-semibold text-stone-500 font-mono w-20">
                        {isEditing ? (
                          <div className="flex items-center gap-0.5 bg-white border border-stone-300 rounded-md px-1.5 justify-end max-w-[64px] ml-auto shadow-sm focus-within:ring-2 focus-within:ring-stone-900 focus-within:border-stone-900">
                            <span className="text-[10px] text-stone-500 font-bold">{currency}</span>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={item.rate ?? ''}
                              onChange={(e) => handleItemChange(index, 'rate', e.target.value)}
                              className="w-full text-xs font-bold py-1 text-right bg-transparent border-0 focus:ring-0 outline-none p-0 max-w-[42px] font-mono text-stone-950"
                            />
                          </div>
                        ) : (
                          <span>{currency}{item.rate.toFixed(2)}</span>
                        )}
                      </td>
                      <td className="py-2.5 text-right font-semibold text-stone-500 font-mono w-20">
                        {isEditing ? (
                          <div className="flex items-center gap-0.5 bg-white border border-stone-300 rounded-md px-1.5 justify-end max-w-[64px] ml-auto shadow-sm focus-within:ring-2 focus-within:ring-stone-900 focus-within:border-stone-900">
                            <span className="text-[10px] text-stone-500 font-bold">{currency}</span>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={item.discount ?? ''}
                              onChange={(e) => handleItemChange(index, 'discount', e.target.value)}
                              className="w-full text-xs font-bold py-1 text-right bg-transparent border-0 focus:ring-0 outline-none p-0 max-w-[42px] font-mono text-stone-950"
                            />
                          </div>
                        ) : (
                          <span className={item.discount ? 'text-emerald-600 bg-emerald-50 px-1 py-0.5 rounded' : 'text-stone-400'}>
                            {currency}{(item.discount || 0).toFixed(2)}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 text-right font-bold text-stone-800 font-mono w-24">
                        {currency}{item.totalPrice.toFixed(2)}
                      </td>
                      {isEditing && (
                        <td className="py-2.5 text-center w-8">
                          <button
                            onClick={() => handleRemoveItem(index)}
                            className="p-1 text-stone-400 hover:text-red-500 rounded-md transition"
                            title="Remove line"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Add Item Trigger */}
            {isEditing && (
              <button
                onClick={handleAddItem}
                className="mt-3 w-full border border-dashed border-stone-200 text-stone-500 hover:text-stone-800 hover:bg-stone-50 hover:border-stone-400 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Item Row
              </button>
            )}
          </div>
        </div>

        {/* Pricing totals summary block */}
        <div className="mt-8 pt-4 border-t border-stone-100 flex flex-col gap-2 bg-stone-50/50 p-4 rounded-2xl border border-stone-100">
          <div className="flex items-center justify-between text-xs text-stone-500 font-semibold">
            <span>Gross Subtotal</span>
            <span className="font-mono text-stone-700">{currency}{getGrossSubtotal().toFixed(2)}</span>
          </div>

          {getTotalDiscountCount() > 0 && (
            <div className="flex items-center justify-between text-xs text-emerald-600 font-semibold">
              <span className="flex items-center gap-1 bg-emerald-50 px-1.5 py-0.5 rounded-md text-[10px]">Suppliers Discounts</span>
              <span className="font-mono">-{currency}{getTotalDiscountCount().toFixed(2)}</span>
            </div>
          )}

          <div className="flex items-center justify-between text-xs text-stone-500 font-semibold border-t border-stone-200/50 pt-1.5">
            <span>Net Subtotal</span>
            <span className="font-mono text-stone-800">{currency}{getSubtotal().toFixed(2)}</span>
          </div>
          
          <div className="flex items-center justify-between text-xs text-stone-500 font-semibold pb-2 border-b border-dashed border-stone-200/60">
            <span>GST / Taxes Surcharges</span>
            {isEditing ? (
              <div className="flex items-center gap-1 bg-white border border-stone-200 rounded-md px-1.5 max-w-[80px]">
                <span className="text-[10px] text-stone-400">{currency}</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={tax ?? 0}
                  onChange={(e) => setTax(Number(e.target.value))}
                  className="w-full text-xs font-semibold py-1 text-right bg-transparent border-0 outline-none max-w-[50px] font-mono text-stone-900"
                />
              </div>
            ) : (
              <span className="font-mono text-stone-700">{currency}{(tax || 0).toFixed(2)}</span>
            )}
          </div>

          <div className="flex items-center justify-between text-stone-900 pt-1.5 align-baseline">
            <span className="font-bold text-xs uppercase tracking-wider text-stone-500">GRAND TOTAL DUE</span>
            <div className="text-2xl font-mono font-black tracking-tight text-stone-950 flex items-center">
              <span className="text-sm font-semibold mr-0.5 self-center">{currency}</span>
              {calculateTotal().toFixed(2)}
            </div>
          </div>
        </div>
      </div>

      {/* Uploaded Snapshot Display Preview Sidebar */}
      {bill.imagePath && (
        <div className="w-full md:w-72 p-6 flex flex-col justify-start bg-stone-50">
          <button
            onClick={() => setShowInvoiceImage(!showInvoiceImage)}
            className="w-full mb-4 px-4 py-2.5 border border-stone-200 hover:bg-stone-100 bg-white text-stone-700 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition"
          >
            <FileImage className="w-4 h-4 text-stone-400" />
            {showInvoiceImage ? 'Hide Scanned Bill Image' : 'Show Scanned Bill Image'}
          </button>

          {showInvoiceImage ? (
            <div className="border border-stone-200 bg-white p-2.5 rounded-2xl shadow-inner max-h-[400px] overflow-hidden flex items-center justify-center">
              <img
                src={(() => {
                  const activeOwner = localStorage.getItem('selected_cabinet_owner') || '';
                  if (activeOwner && bill.imagePath) {
                    return `${bill.imagePath}${bill.imagePath.includes('?') ? '&' : '?'}cabinetOwner=${encodeURIComponent(activeOwner)}`;
                  }
                  return bill.imagePath;
                })()}
                alt="Source OCR Document copy"
                className="max-h-[380px] w-full object-contain rounded-lg"
                referrerPolicy="no-referrer"
              />
            </div>
          ) : (
            <div className="flex-1 border border-stone-200/60 border-dashed rounded-2xl flex flex-col items-center justify-center py-12 text-stone-400 bg-stone-100/40 text-center">
              <FileImage className="w-8 h-8 text-stone-300 mb-2 animate-pulse" />
              <p className="text-[11px] font-medium text-stone-500">Document Image Available</p>
              <p className="text-[9px] text-stone-400 mt-0.5 px-4 leading-relaxed">Toggle the viewer above to inspect the physical parsed receipt alongside.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
