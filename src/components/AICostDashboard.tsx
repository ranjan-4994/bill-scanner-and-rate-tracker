/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { apiFetch } from '../utils/api';
import { 
  Coins, 
  Layers, 
  TrendingUp, 
  HelpCircle, 
  Activity, 
  Database,
  RefreshCw, 
  Trash2, 
  Lock, 
  AlertOctagon, 
  CheckCircle2, 
  Info,
  Layers2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface AICallLog {
  id: string;
  timestamp: string;
  model: string;
  promptTokens: number;
  candidatesTokens: number;
  totalTokens: number;
  costUSD: number;
  costINR: number;
  status: 'success' | 'failure';
  errorMessage?: string;
  action: string;
}

interface AICostSummary {
  totalCalls: number;
  successCalls: number;
  failureCalls: number;
  totalPromptTokens: number;
  totalCandidatesTokens: number;
  totalTokens: number;
  totalCostUSD: number;
  totalCostINR: number;
  avgCostUSD: number;
  avgCostINR: number;
  modelCounts: { [key: string]: number };
  modelCosts: { [key: string]: number };
}

interface AICostDashboardProps {
  email: string;
}

export default function AICostDashboard({ email }: AICostDashboardProps) {
  const [data, setData] = useState<{ summary: AICostSummary; logs: AICallLog[] } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<'all' | 'success' | 'failure'>('all');
  const [selectedLogId, setSelectedLogId] = useState<string | null>(null);
  const [showConfirmReset, setShowConfirmReset] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  const fetchCostData = async () => {
    setIsLoading(true);
    try {
      const response = await apiFetch(`/api/ai-cost?email=${encodeURIComponent(email)}`, {
        headers: {
          'x-user-email': email
        }
      });
      if (response.ok) {
        const json = await response.json();
        setData(json);
        if (json && json.logs) {
          localStorage.setItem('digital_cabinet_ai_cost_logs', JSON.stringify(json.logs));
        }
      }
    } catch (err) {
      console.error('Failed to retrieve AI cost data', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCostData();
  }, [email]);

  const handleReset = async () => {
    try {
      const response = await apiFetch('/api/ai-cost/reset', { 
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-email': email
        },
        body: JSON.stringify({ email })
      });
      if (response.ok) {
        setResetMessage('All AI cost telemetry logs cleared successfully!');
        localStorage.setItem('digital_cabinet_ai_cost_logs', JSON.stringify([]));
        fetchCostData();
        setShowConfirmReset(false);
        setTimeout(() => setResetMessage(null), 4000);
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (isLoading && !data) {
    return (
      <div className="p-12 text-center text-stone-500 flex flex-col items-center justify-center min-h-[300px]">
        <RefreshCw className="w-8 h-8 animate-spin text-stone-400 mb-3" />
        <h3 className="font-bold text-stone-800 text-sm">Synchronizing Cost Logs...</h3>
        <p className="text-xs text-stone-400 mt-1">Reading token metadata and pricing tables.</p>
      </div>
    );
  }

  const summary = data?.summary || {
    totalCalls: 0,
    successCalls: 0,
    failureCalls: 0,
    totalPromptTokens: 0,
    totalCandidatesTokens: 0,
    totalTokens: 0,
    totalCostUSD: 0,
    totalCostINR: 0,
    avgCostUSD: 0,
    avgCostINR: 0,
    modelCounts: {},
    modelCosts: {}
  };

  const rawLogs = data?.logs || [];
  
  // Filtered Logs list
  const filteredLogs = rawLogs.filter(log => {
    if (activeFilter === 'success') return log.status === 'success';
    if (activeFilter === 'failure') return log.status === 'failure';
    return true;
  });

  const successRate = summary.totalCalls > 0 
    ? (summary.successCalls / summary.totalCalls) * 100 
    : 100;

  // Render high-fidelity custom SVG line trend chart for costs
  const renderSVGCostTrend = () => {
    // Collect chronological sequence (oldest to newest) values
    const chronoLogs = [...rawLogs].reverse();
    if (chronoLogs.length === 0) {
      return (
        <div className="h-full flex items-center justify-center text-stone-400 text-xs italic">
          No data entries to render trend graph.
        </div>
      );
    }

    let runningCost = 0;
    const points = chronoLogs.map((log, index) => {
      runningCost += (log.costINR || 0);
      return {
        x: index,
        y: runningCost,
        label: log.action.split(':')[1]?.trim() || log.action
      };
    });

    const width = 500;
    const height = 140;
    const padding = 20;

    const maxX = Math.max(1, points.length - 1);
    const maxY = Math.max(0.0001, runningCost);

    const svgPoints = points.map(p => {
      const rx = padding + (p.x / maxX) * (width - padding * 2);
      const ry = height - padding - (p.y / maxY) * (height - padding * 2);
      return { rx, ry, ...p };
    });

    // Construct path string
    let pathD = '';
    svgPoints.forEach((p, idx) => {
      if (idx === 0) {
        pathD = `M ${p.rx} ${p.ry}`;
      } else {
        pathD += ` L ${p.rx} ${p.ry}`;
      }
    });

    // Path area backdrop
    let backdropD = '';
    if (svgPoints.length > 0) {
      const first = svgPoints[0];
      const last = svgPoints[svgPoints.length - 1];
      backdropD = `M ${first.rx} ${height - padding} L ${first.rx} ${first.ry} ` + 
                  pathD.substring(2) + 
                  ` L ${last.rx} ${height - padding} Z`;
    }

    return (
      <div className="w-full h-full relative group">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full">
          {/* Grids */}
          <line x1={padding} y1={padding} x2={width - padding} y2={padding} stroke="#f5f5f4" strokeWidth="1" />
          <line x1={padding} y1={height / 2} x2={width - padding} y2={height / 2} stroke="#f5f5f4" strokeWidth="1" />
          <line x1={padding} y1={height - padding} x2={width - padding} y2={height - padding} stroke="#e7e5e4" strokeWidth="1.5" />
          
          {/* Backdrop solid area */}
          {backdropD && (
            <path d={backdropD} fill="url(#gridGradient)" opacity="0.1" />
          )}

          {/* Gradients */}
          <defs>
            <linearGradient id="gridGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#78716c" />
              <stop offset="100%" stopColor="#f5f5f4" />
            </linearGradient>
          </defs>

          {/* Core Curve Line */}
          {pathD && (
            <path d={pathD} fill="none" stroke="#292524" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          )}

          {/* Accent circles */}
          {svgPoints.map((p, idx) => (
            <g key={idx} className="cursor-pointer group/node">
              <circle 
                cx={p.rx} 
                cy={p.ry} 
                r={idx === svgPoints.length - 1 ? "5.5" : "3.5"} 
                fill={p.y > 0 ? "#1c1917" : "#ef4444"} 
                stroke="#ffffff" 
                strokeWidth="1.5" 
              />
              <title>{`${p.label}\nAccumulated: ₹${p.y.toFixed(5)} ($${(p.y/83.5).toFixed(6)})`}</title>
            </g>
          ))}
        </svg>
      </div>
    );
  };

  return (
    <div className="space-y-8 animate-fade-in duration-300">
      
      {/* Title Header with interactive actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-stone-200/60 pb-5">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-stone-900 flex items-center gap-2">
            <Coins className="w-5.5 h-5.5 text-stone-800" />
            AI Cost &amp; Token Telemetry Tracker
          </h2>
          <p className="text-xs text-stone-400 font-medium mt-0.5">
            Real-time developer cost summaries, active API token distributions, and pricing audits
          </p>
        </div>
        
        <div className="flex items-center gap-2">
          <button
            onClick={fetchCostData}
            disabled={isLoading}
            className="p-2 text-stone-500 hover:text-stone-950 hover:bg-stone-100 border border-stone-200 bg-white rounded-lg transition text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            title="Reload metrics"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Sync Logs
          </button>
          
          <button
            onClick={() => setShowConfirmReset(true)}
            className="p-2 text-rose-600 hover:text-white hover:bg-rose-600 border border-rose-200 hover:border-rose-600 bg-rose-50 rounded-lg transition text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            title="Flush telemetry storage"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Reset Data Log
          </button>
        </div>
      </div>

      {/* Clear Log Confirmation Overlay Dialog */}
      <AnimatePresence>
        {showConfirmReset && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-stone-900/40 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="bg-white rounded-2xl border border-stone-200 p-6 max-w-md w-full shadow-xl space-y-4"
            >
              <div className="flex items-start gap-3 text-stone-900">
                <AlertOctagon className="w-6 h-6 text-rose-600 shrink-0" />
                <div>
                  <h3 className="font-extrabold text-sm text-stone-950">Confirm AI Telemetry Reset?</h3>
                  <p className="text-xs text-stone-500 leading-relaxed mt-1">
                    This will empty all AI developer cost logs, input/output audits, and error reports forever. This does physical disk cleanup on your dashboard, but will NOT affect your digital folders or scanned documents index.
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  onClick={() => setShowConfirmReset(false)}
                  className="px-3.5 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  onClick={handleReset}
                  className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg transition"
                >
                  Confirm Reset
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Simple dynamic notification banner inside component */}
      {resetMessage && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-sm">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{resetMessage}</span>
        </div>
      )}

      {/* METRIC CORE CARDS GRID */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Total Expense Card */}
        <div className="bg-white border border-stone-200 rounded-2xl p-4.5 shadow-sm relative overflow-hidden group hover:shadow-md transition">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">Accumulated Expense</span>
            <div className="p-1.5 bg-stone-50 rounded-lg text-stone-600 group-hover:bg-stone-100 transition">
              <Coins className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2.5">
            <span className="text-2xl font-black text-stone-950 font-mono tracking-tight">
              ₹{summary.totalCostINR.toFixed(4)}
            </span>
            <div className="text-[11px] text-stone-500 font-semibold font-mono mt-0.5">
              ${summary.totalCostUSD.toFixed(6)} USD
            </div>
          </div>
          <span className="absolute bottom-0 left-0 w-full h-1 bg-stone-900"></span>
        </div>

        {/* Token Usage Counter Card */}
        <div className="bg-white border border-stone-200 rounded-2xl p-4.5 shadow-sm relative overflow-hidden group hover:shadow-md transition">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">Tokens Processed</span>
            <div className="p-1.5 bg-stone-50 rounded-lg text-stone-600 group-hover:bg-stone-100 transition">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2.5">
            <span className="text-2xl font-black text-stone-950 font-mono tracking-tight">
              {summary.totalTokens.toLocaleString()}
            </span>
            <div className="text-[11px] text-stone-500 font-semibold font-mono mt-0.5 flex items-center gap-1">
              <span>{summary.totalPromptTokens.toLocaleString()} in</span>
              <span className="text-stone-300">&bull;</span>
              <span>{summary.totalCandidatesTokens.toLocaleString()} out</span>
            </div>
          </div>
          <span className="absolute bottom-0 left-0 w-full h-1 bg-stone-500"></span>
        </div>

        {/* Total Successful Calls Card */}
        <div className="bg-white border border-stone-200 rounded-2xl p-4.5 shadow-sm relative overflow-hidden group hover:shadow-md transition">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">Success Rate</span>
            <div className="p-1.5 bg-emerald-50 text-emerald-700 rounded-lg">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2.5">
            <span className="text-2xl font-black text-emerald-850 font-mono tracking-tight">
              {successRate.toFixed(1)}%
            </span>
            <div className="text-[11px] text-stone-500 font-semibold font-mono mt-0.5">
              {summary.successCalls} ok / {summary.failureCalls} failed runs
            </div>
          </div>
          <span className="absolute bottom-0 left-0 w-full h-1 bg-emerald-500"></span>
        </div>

        {/* Average unit query expense card */}
        <div className="bg-white border border-stone-200 rounded-2xl p-4.5 shadow-sm relative overflow-hidden group hover:shadow-md transition">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">Avg Cost / Receipt</span>
            <div className="p-1.5 bg-stone-50 rounded-lg text-stone-600">
              <Database className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2.5">
            <span className="text-2xl font-black text-stone-950 font-mono tracking-tight">
              ₹{summary.avgCostINR.toFixed(5)}
            </span>
            <div className="text-[11px] text-stone-500 font-semibold font-mono mt-0.5">
              ${summary.avgCostUSD.toFixed(6)} USD
            </div>
          </div>
          <span className="absolute bottom-0 left-0 w-full h-1 bg-stone-400"></span>
        </div>

      </div>

      {/* TWO-COLUMN GRAPHICS & METADATA BLOCK */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Cost Accrual Area Chart Container */}
        <div className="lg:col-span-2 bg-white border border-stone-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold text-stone-800 uppercase tracking-wider flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-stone-700 animate-pulse" />
                Cumulative Expense Curve (INR)
              </h3>
              <span className="text-[10px] bg-stone-100 text-stone-600 px-2 py-0.5 rounded-full font-bold">
                {rawLogs.length} Scans mapped chronological
              </span>
            </div>
            <p className="text-[11px] text-stone-400 font-medium leading-relaxed">
              Step diagram tracking absolute server billing accrual across snapshot scanner cycles. Hover nodes to read merchant and total items parsed info.
            </p>
          </div>
          
          <div className="h-36 my-4">
            {renderSVGCostTrend()}
          </div>
          
          <div className="text-[10px] text-stone-400 font-medium border-t border-stone-100 pt-3 flex items-center justify-between">
            <span>Earliest Telemetry Seed</span>
            <span>Real-time Production Feed</span>
          </div>
        </div>

        {/* Models comparison and Token Split Card */}
        <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-bold text-stone-800 uppercase tracking-wider flex items-center gap-1.5 mb-2">
              <Layers2 className="w-3.5 h-3.5 text-stone-700" />
              Resource Token Allocations
            </h3>
            <p className="text-[11px] text-stone-400 font-medium leading-relaxed">
              Model parameters pricing ratios. Gemini-3.5-flash is configured with $0.075/1M input &amp; $0.30/1M output tokens.
            </p>
          </div>

          <div className="my-5 space-y-4">
            {/* Input vs Output prompt tokens split */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span className="text-stone-500">Inputs (OCR Image + Prompts)</span>
                <span className="text-stone-900 font-mono">
                  {summary.totalTokens > 0 ? ((summary.totalPromptTokens / summary.totalTokens)*100).toFixed(0) : 50}%
                </span>
              </div>
              
              {/* Splitted progress bar */}
              <div className="h-2 rounded-full bg-stone-100 overflow-hidden flex">
                <div 
                  className="bg-stone-900 h-full" 
                  style={{ width: `${summary.totalTokens > 0 ? (summary.totalPromptTokens / summary.totalTokens) * 100 : 50}%` }}
                ></div>
                <div 
                  className="bg-stone-400 h-full" 
                  style={{ width: `${summary.totalTokens > 0 ? (summary.totalCandidatesTokens / summary.totalTokens) * 100 : 50}%` }}
                ></div>
              </div>
              
              <div className="flex items-center justify-between text-[10px] font-mono text-stone-400">
                <span>{summary.totalPromptTokens.toLocaleString()} words input</span>
                <span>{summary.totalCandidatesTokens.toLocaleString()} words output</span>
              </div>
            </div>

            {/* Model stats counts */}
            <div className="border-t border-stone-100 pt-3 space-y-2">
              <div className="text-[11px] font-bold text-stone-600 mb-1">Active AI Models Employed:</div>
              {Object.keys(summary.modelCounts).length > 0 ? (
                Object.entries(summary.modelCounts).map(([mod, count]) => {
                  const numCount = Number(count || 0);
                  return (
                    <div key={mod} className="flex items-center justify-between text-[11px] font-semibold">
                      <span className="font-mono text-stone-700 bg-stone-50 px-1.5 py-0.5 rounded border border-stone-200/80 text-[10px]">{mod}</span>
                      <span className="text-stone-600 font-mono">{numCount} API call{numCount > 1 ? 's' : ''}</span>
                    </div>
                  );
                })
              ) : (
                <div className="text-[10px] text-stone-400 italic">No models registered yet</div>
              )}
            </div>
          </div>

          {/* Pricing warning guidance card */}
          <div className="p-3 bg-stone-50 rounded-xl border border-stone-200/60 flex items-start gap-2">
            <Info className="w-3.5 h-3.5 text-stone-400 mt-0.5 shrink-0" />
            <span className="text-[10px] leading-relaxed text-stone-500 font-medium">
              We lazily route requests to <strong>gemini-3.1-flash-lite</strong> in case the main 3.5-flash endpoint encounters temporary high-demand rate limit blocks. Both models' absolute token counts are logged accurately.
            </span>
          </div>

        </div>

      </div>

      {/* FILTERABLE LIST OF TELEMETRY CALL LOGS */}
      <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-sm">
        
        {/* Table Filter Menu Row */}
        <div className="px-5 py-4 border-b border-stone-200/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-stone-50/50">
          <div>
            <h3 className="text-xs font-bold text-stone-800 uppercase tracking-wider">
              Detailed Auditing Log Register
            </h3>
            <p className="text-[11px] text-stone-400 font-medium mt-0.5">
              Inspection journal for every raw OCR scan or processing attempt
            </p>
          </div>

          <div className="flex items-center gap-1.5 bg-stone-100 p-0.5 rounded-lg border border-stone-200">
            {(['all', 'success', 'failure'] as const).map(f => (
              <button
                key={f}
                onClick={() => { setActiveFilter(f); setSelectedLogId(null); }}
                className={`px-3 py-1 rounded text-[10px] font-bold uppercase tracking-tight transition cursor-pointer ${
                  activeFilter === f
                    ? 'bg-stone-900 text-white shadow-sm'
                    : 'text-stone-500 hover:text-stone-850'
                }`}
              >
                {f === 'all' ? 'All runs' : f === 'success' ? 'Succeeded' : 'Failed'}
              </button>
            ))}
          </div>
        </div>

        {/* LOG REGISTER TABLE */}
        {filteredLogs.length > 0 ? (
          <div className="overflow-x-auto divide-y divide-stone-100">
            <table className="w-full text-left text-xs border-collapse divide-y divide-stone-100">
              <thead className="bg-[#faf9f6] text-[10px] font-bold text-stone-400 uppercase tracking-wider font-mono">
                <tr>
                  <th className="px-5 py-3.5">Timestamp</th>
                  <th className="px-5 py-3.5">API Task Description</th>
                  <th className="px-5 py-3.5">Model</th>
                  <th className="px-5 py-3.5 text-right">Tokens In / Out</th>
                  <th className="px-5 py-3.5 text-right">Estimate Cost</th>
                  <th className="px-5 py-3.5 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 font-medium text-stone-600">
                {filteredLogs.map(log => {
                  const isSucceeded = log.status === 'success';
                  const logDate = new Date(log.timestamp);
                  const isSelected = selectedLogId === log.id;
                  
                  return (
                    <React.Fragment key={log.id}>
                      <tr 
                        onClick={() => setSelectedLogId(isSelected ? null : log.id)}
                        className={`hover:bg-stone-50/50 transition cursor-pointer ${
                          isSelected ? 'bg-stone-50' : ''
                        }`}
                      >
                        {/* Date Timestamp */}
                        <td className="px-5 py-4 font-mono text-[11px] text-stone-500 whitespace-nowrap">
                          {logDate.toLocaleDateString('en-US', { month: 'short', day: '2-digit' })}, {logDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}
                        </td>
                        
                        {/* API Task details */}
                        <td className="px-5 py-4">
                          <span className="text-stone-900 font-bold block">{log.action || 'Unknown snapshot query'}</span>
                          {log.errorMessage && (
                            <span className="text-[10px] text-rose-600 font-mono truncate max-w-sm block mt-0.5">
                              {log.errorMessage}
                            </span>
                          )}
                        </td>
                        
                        {/* Model */}
                        <td className="px-5 py-4">
                          <span className={`text-[10px] px-2 py-0.5 border rounded-md font-mono font-bold whitespace-nowrap ${
                            log.model.includes('lite')
                              ? 'bg-amber-50 border-amber-200 text-amber-700'
                              : 'bg-stone-100 border-stone-200 text-stone-800'
                          }`}>
                            {log.model}
                          </span>
                        </td>
                        
                        {/* Tokens count */}
                        <td className="px-5 py-4 text-right font-mono text-[11px] text-stone-500 whitespace-nowrap">
                          {isSucceeded ? (
                            <span>
                              {log.promptTokens.toLocaleString()} <span className="text-stone-300">/</span> {log.candidatesTokens.toLocaleString()}
                            </span>
                          ) : (
                            <span className="text-stone-300">-</span>
                          )}
                        </td>
                        
                        {/* Est Cost */}
                        <td className="px-5 py-4 text-right whitespace-nowrap font-mono text-[11px]">
                          {isSucceeded && (log.costINR > 0) ? (
                            <div>
                              <span className="text-stone-900 font-black">₹{log.costINR.toFixed(4)}</span>
                              <span className="text-[10px] text-stone-400 block font-normal">${log.costUSD.toFixed(6)}</span>
                            </div>
                          ) : (
                            <span className="text-stone-400 font-normal">-</span>
                          )}
                        </td>
                        
                        {/* Success Status Indicator badge */}
                        <td className="px-5 py-4 text-center">
                          <div className="inline-flex items-center justify-center">
                            {isSucceeded ? (
                              <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full">
                                Succeeded
                              </span>
                            ) : (
                              <span className="bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full" title={log.errorMessage}>
                                Failed
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                      
                      {/* Expanded rows revealing rich telemetry detail for the log key */}
                      <AnimatePresence>
                        {isSelected && (
                          <tr>
                            <td colSpan={6} className="bg-stone-50/60 px-5 py-4 transition">
                              <motion.div 
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                className="overflow-hidden space-y-3.5 text-xs text-stone-600 leading-relaxed"
                              >
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                  {/* Left Panel */}
                                  <div className="space-y-1.5 font-medium">
                                    <div className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">Internal Reference Keys</div>
                                    <div className="text-[11px] font-mono select-all bg-white p-2 border border-stone-150 rounded-lg">
                                      ID: {log.id}<br />
                                      Timestamp: {log.timestamp}
                                    </div>
                                    
                                    <div className="grid grid-cols-3 gap-2 pt-1 font-mono text-[11px]">
                                      <div className="bg-white p-1.5 border border-stone-150 rounded-lg text-center">
                                        <span className="text-[10px] text-stone-400 block font-sans">Prompt</span>
                                        <span className="font-bold text-stone-800">{log.promptTokens.toLocaleString()}</span>
                                      </div>
                                      <div className="bg-white p-1.5 border border-stone-150 rounded-lg text-center">
                                        <span className="text-[10px] text-stone-400 block font-sans">Output</span>
                                        <span className="font-bold text-stone-800">{log.candidatesTokens.toLocaleString()}</span>
                                      </div>
                                      <div className="bg-white p-1.5 border border-stone-150 rounded-lg text-center">
                                        <span className="text-[10px] text-stone-400 block font-sans">Total</span>
                                        <span className="font-bold text-stone-800">{log.totalTokens.toLocaleString()}</span>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Right Panel */}
                                  <div className="space-y-1.5">
                                    <div className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">Pricing Logic &amp; Auditing</div>
                                    <div className="bg-white p-2 border border-stone-150 rounded-lg space-y-1">
                                      <div className="flex justify-between text-[11px]">
                                        <span className="text-stone-400">Model Coefficients:</span>
                                        <span className="font-bold text-stone-700">Gemini Flash Price Model</span>
                                      </div>
                                      <div className="flex justify-between text-[11px]">
                                        <span className="text-stone-400">Incoming Tokens cost:</span>
                                        <span className="font-bold text-stone-700 font-mono">${(log.promptTokens * 0.000000075).toFixed(8)}</span>
                                      </div>
                                      <div className="flex justify-between text-[11px]">
                                        <span className="text-stone-400">Outgoing Tokens cost:</span>
                                        <span className="font-bold text-stone-700 font-mono">${(log.candidatesTokens * 0.0000003).toFixed(8)}</span>
                                      </div>
                                      <div className="flex justify-between text-[11px] border-t border-stone-100 pt-1 mt-1 font-semibold text-stone-900">
                                        <span>Total Unit USD Cost:</span>
                                        <span className="font-mono">${log.costUSD.toFixed(8)}</span>
                                      </div>
                                    </div>
                                    
                                    {!isSucceeded && log.errorMessage && (
                                      <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-[11px] font-mono leading-relaxed mt-1">
                                        <span className="font-bold block text-rose-800 text-[10px] uppercase font-sans mb-0.5">Diagnostic Report:</span>
                                        {log.errorMessage}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </motion.div>
                            </td>
                          </tr>
                        )}
                      </AnimatePresence>
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center text-stone-400 flex flex-col items-center justify-center">
            <Layers className="w-10 h-10 text-stone-200 mb-2" />
            <h4 className="font-bold text-sm text-stone-700">No telemetry logs found for current filters</h4>
            <p className="text-xs text-stone-400 max-w-xs mx-auto mt-0.5">
              Sync logs or select snapshots to process AI receipts so pricing graphs populate.
            </p>
          </div>
        )}
      </div>

    </div>
  );
}
