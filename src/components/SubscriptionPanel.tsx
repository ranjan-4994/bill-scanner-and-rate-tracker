/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { apiFetch } from '../utils/api';
import { 
  Coins, 
  CreditCard, 
  HelpCircle, 
  PlusCircle, 
  Clock, 
  CheckCircle, 
  ChevronRight, 
  ShieldCheck, 
  TrendingUp, 
  RefreshCw, 
  Sparkles, 
  Info,
  ArrowUpRight,
  ArrowDownLeft
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { UserCredits, UserTransaction } from '../types';

interface SubscriptionPanelProps {
  credits: UserCredits | null;
  onRechargeComplete: (updatedCredits: UserCredits) => void;
  userId: string;
  refreshCredits: () => Promise<void>;
}

export default function SubscriptionPanel({ 
  credits, 
  onRechargeComplete, 
  userId, 
  refreshCredits 
}: SubscriptionPanelProps) {
  const [rechargingAmount, setRechargingAmount] = useState<number | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Recharge Options
  const rechargePlans = [
    { amount: 50, creditsGiven: 50, description: 'Starter Pack', badge: 'Popular' },
    { amount: 100, creditsGiven: 100, description: 'Standard Value', badge: 'Best Choice' },
    { amount: 200, creditsGiven: 200, description: 'Developer Pack', badge: 'Value Bonus' },
    { amount: 400, creditsGiven: 400, description: 'Enterprise REST', badge: 'Pro Special' }
  ];

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refreshCredits();
    setIsRefreshing(false);
  };

  const initiateRecharge = async (amount: number) => {
    setRechargingAmount(amount);
    setIsProcessing(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    // Simulate standard credit card / UPI checkout window loading
    await new Promise((resolve) => setTimeout(resolve, 1500));

    try {
      const response = await apiFetch('/api/credits/recharge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, amount })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Gateway network error or transaction declined.');
      }

      const resData = await response.json();
      if (resData.success) {
        onRechargeComplete(resData.user);
        setSuccessMsg(`Payment Successful! Rs. ${amount} recharge completed. Received ${amount} AI Credits.`);
        setTimeout(() => setSuccessMsg(null), 5000);
      } else {
        throw new Error('Server registered transaction failure.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Payment simulation failed. Please try again.');
    } finally {
      setIsProcessing(false);
      setRechargingAmount(null);
    }
  };

  // Safe formatting helpers
  const currentBalance = credits ? credits.balance : 50.00;
  const rawTransactions = credits ? credits.transactions : [];
  
  // Newest first
  const sortedTransactions = [...rawTransactions].slice().reverse();

  return (
    <div className="space-y-8 animate-fade-in duration-300">
      
      {/* Tab Branding Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-stone-200/60 pb-5">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-stone-900 flex items-center gap-2">
            <Coins className="w-5.5 h-5.5 text-stone-800" />
            AI Subscription &amp; Credits Management
          </h2>
          <p className="text-xs text-stone-400 font-medium mt-0.5">
            Monitor credits ledger and recharge instantly to keep scanning documents
          </p>
        </div>
        
        <button
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="p-2 self-start sm:self-center text-stone-500 hover:text-stone-950 hover:bg-stone-100 border border-stone-200 bg-white rounded-lg transition text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          Refresh Balance
        </button>
      </div>

      {/* SUCCESS & ERROR MESSAGE BANNERS */}
      <AnimatePresence>
        {successMsg && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-sm font-semibold flex items-start gap-2.5 shadow-sm"
          >
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-stone-950 font-bold">Transaction Approved</p>
              <p className="text-xs text-stone-500 font-medium mt-0.5">{successMsg}</p>
            </div>
          </motion.div>
        )}

        {errorMsg && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-sm font-semibold flex items-start gap-2.5 shadow-sm"
          >
            <Info className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-rose-950 font-bold">Checkout Mismatch Error</p>
              <p className="text-xs text-stone-500 font-medium mt-0.5">{errorMsg}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CORE INFO & CREDITS STATUS CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* BIG BALANCE DISPLAY CARD */}
        <div className="bg-stone-900 text-stone-100 border border-stone-850 rounded-2xl p-6 relative overflow-hidden flex flex-col justify-between shadow-xl min-h-[190px]">
          <div className="absolute top-0 right-0 p-8 opacity-5">
            <Coins className="w-40 h-40" />
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-stone-400 uppercase tracking-widest flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
              Available Balance
            </span>
            <div className="bg-stone-800 text-amber-400 border border-stone-700/60 px-2.5 py-1 rounded-full text-[10px] font-black uppercase font-mono tracking-wider font-sans">
              1 Rupee = 1 Credit
            </div>
          </div>

          <div className="my-4">
            <h3 className="text-4xl font-black font-mono text-stone-100 flex items-baseline gap-1.5 leading-none">
              {currentBalance.toFixed(3)}
              <span className="text-xs font-bold font-sans text-stone-450 uppercase tracking-wider">AI Credits</span>
            </h3>
            <span className="text-[10px] text-stone-400 font-semibold block mt-1">
              Active Server Context: <code className="font-mono bg-stone-800 px-1.5 py-0.5 rounded text-stone-300">Default-Tier Sandbox</code>
            </span>
          </div>

          <div className="border-t border-stone-800 pt-3 flex items-center justify-between text-[11px] text-stone-400 font-medium font-mono">
            <span>Free Bonus Claimed:</span>
            <span className="text-amber-500 font-bold font-sans">50 Credits Joined ✓</span>
          </div>
        </div>

        {/* SECURE WALLET USAGE INSIGHTS */}
        <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div className="space-y-2">
            <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block">Wallet Utility</span>
            <h3 className="text-base font-extrabold text-stone-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-stone-805" />
              Secure Pay-As-You-Go Credits
            </h3>
            <p className="text-xs text-stone-500 leading-relaxed font-semibold">
              Your credits allow you to use the high-fidelity receipt scan engine and directory cataloging tools seamlessly. There are no monthly recurring fees or hidden platform upkeep dues — you are billed purely for valid completed documents.
            </p>
          </div>

          <div className="my-4 p-3 bg-stone-50 rounded-xl border border-stone-200/50 flex items-center gap-2.5">
            <CheckCircle className="w-4 h-4 text-stone-600 shrink-0" />
            <p className="text-[11px] text-stone-600 font-semibold leading-normal">
              Balances are stored securely in physical database volumes under your unique profile context and auto-refresh in real-time.
            </p>
          </div>

          <p className="text-[10px] text-stone-400 font-medium">
            *Unsuccessful file analyze or OCR parsing failures are auto-refunded and do not deduct any credits from your balance.
          </p>
        </div>

      </div>

      {/* RECHARGE SELECTOR SYSTEMS (RS 50, RS 100, RS 200, RS 400) */}
      <div className="space-y-4">
        <div>
          <h3 className="text-sm font-bold text-stone-950 uppercase tracking-wide flex items-center gap-1.5 animate-pulse">
            <CreditCard className="w-4 h-4 text-amber-600" />
            Buy Recharge Credits (Frozen)
          </h3>
          <p className="inline-flex mt-1.5 items-center gap-1.5 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5 text-xs text-amber-800 font-semibold shadow-xs">
            <Info className="w-4 h-4 text-amber-600 shrink-0" />
            Recharges are temporarily frozen during this application's active testing &amp; QA phase.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 opacity-75">
          {rechargePlans.map((plan) => {
            return (
              <div 
                key={plan.amount} 
                className="bg-stone-50 border border-stone-200 rounded-2xl p-5 shadow-xs relative overflow-hidden flex flex-col justify-between text-stone-500 transition cursor-not-allowed select-none"
              >
                {/* Small indicator badge */}
                <span className="absolute top-2 right-2 bg-stone-200 text-stone-500 text-[9px] font-black font-mono tracking-wider uppercase px-2 py-0.5 rounded-full">
                  Inactive
                </span>

                <div className="space-y-1 pb-4">
                  <span className="text-[10px] font-bold text-stone-400 tracking-wider block">{plan.description}</span>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="text-3xl font-black font-mono text-stone-400">₹{plan.amount}</span>
                  </div>
                  <p className="text-[11px] text-stone-400 font-bold leading-normal flex items-center gap-1.5 pt-1">
                    <Sparkles className="w-3.5 h-3.5 text-stone-300 shrink-0" />
                    Given: {plan.creditsGiven} AI Credits
                  </p>
                </div>

                <button
                  disabled={true}
                  className="w-full py-2.5 rounded-xl text-xs font-bold cursor-not-allowed bg-stone-200 text-stone-400 flex items-center justify-center gap-1.5 shadow-none border border-stone-300/40"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  Option Frozen
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* DETAILED TRANSACTION LOGS */}
      <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-sm">
        
        {/* Table Title Row */}
        <div className="px-5 py-4 border-b border-stone-200/60 bg-stone-50/50 flex items-center justify-between">
          <div>
            <h3 className="text-xs font-bold text-stone-850 uppercase tracking-wider">
              Account Transaction ledger
            </h3>
            <p className="text-[11px] text-stone-400 font-semibold mt-0.5">
              Review recharges, joining bonus records, and scan usage history
            </p>
          </div>
          
          <div className="text-[10px] font-bold text-stone-450 flex items-center gap-1">
            <Clock className="w-3 h-3 text-stone-400" />
            <span>Ref: {userId}</span>
          </div>
        </div>

        {/* LOG BOOK */}
        {sortedTransactions.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#faf9f6] text-[10px] font-bold text-stone-400 uppercase tracking-wider font-mono border-b border-stone-150">
                <tr>
                  <th className="px-5 py-3">Timestamp Date</th>
                  <th className="px-5 py-3">Description / Transaction ID</th>
                  <th className="px-5 py-3">Activity Type</th>
                  <th className="px-5 py-3 text-right">Credit Value (INR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 font-medium text-stone-600">
                {sortedTransactions.map((tx) => {
                  const txDate = new Date(tx.timestamp);
                  const isPositive = tx.amount > 0;
                  
                  return (
                    <tr key={tx.id} className="hover:bg-stone-50/40 transition">
                      {/* Timestamp */}
                      <td className="px-5 py-3.5 font-mono text-[11px] text-stone-450 whitespace-nowrap">
                        {txDate.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })},{' '}
                        {txDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}
                      </td>
                      
                      {/* Description */}
                      <td className="px-5 py-3.5">
                        <span className="font-bold text-stone-900 block">{tx.description}</span>
                        <span className="text-[10px] font-mono text-stone-400 select-all block mt-0.5">ID: {tx.id}</span>
                      </td>

                      {/* Type Badge */}
                      <td className="px-5 py-3.5">
                        {tx.type === 'free_joining' && (
                          <span className="bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full">
                            Free Bonus
                          </span>
                        )}
                        {tx.type === 'recharge' && (
                          <span className="bg-emerald-50 text-emerald-700 border border-emerald-250/60 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full">
                            Recharged Amount
                          </span>
                        )}
                        {tx.type === 'ai_deduction' && (
                          <span className="bg-stone-105 text-stone-650 border border-stone-200 text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full">
                            AI Scan Used
                          </span>
                        )}
                      </td>

                      {/* Amount */}
                      <td className={`px-5 py-3.5 text-right font-mono text-xs font-black whitespace-nowrap ${
                        isPositive ? 'text-emerald-700' : 'text-stone-900'
                      }`}>
                        {isPositive ? (
                          <span className="flex items-center justify-end gap-0.5">
                            <ArrowUpRight className="w-3.5 h-3.5 text-emerald-500 stroke-[3]" />
                            +{tx.amount.toFixed(2)}
                          </span>
                        ) : (
                          <span className="flex items-center justify-end gap-0.5 text-stone-550 font-normal">
                            <ArrowDownLeft className="w-3.5 h-3.5 text-stone-400" />
                            {tx.amount.toFixed(4)}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center text-stone-400">
            No transaction records found for your user context.
          </div>
        )}
      </div>

      {/* POPULAR FAQ CARD */}
      <div className="bg-[#faf9f6]/40 border border-stone-200 rounded-2xl p-5 shadow-inner">
        <h4 className="text-xs font-black text-stone-900 uppercase tracking-widest flex items-center gap-1.5 mb-3">
          <HelpCircle className="w-4 h-4 text-stone-605" />
          Subscription Frequently Asked Questions
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs leading-relaxed text-stone-600">
          <div className="space-y-1.5">
            <h5 className="font-bold text-stone-900 text-[11px]">How do I claim my 50 free credits?</h5>
            <p className="text-stone-500">
              There is no need to sign up or input credit card info. Upon first loading the application, you are automatically registered in the system's files and credited with 50.00 credits absolutely free!
            </p>
          </div>
          <div className="space-y-1.5">
            <h5 className="font-bold text-stone-900 text-[11px]">What do AI credits do?</h5>
            <p className="text-stone-500">
              AI credits are consumed as you scan physical receipt images and digitize them. Deductions occur in fractions of credits depends on resource usage, keeping your usage highly cost-efficient.
            </p>
          </div>
        </div>
      </div>

    </div>
  );
}
