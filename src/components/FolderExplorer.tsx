/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { apiFetch } from '../utils/api';
import { Folder, FolderOpen, FileJson, ChevronRight, ChevronDown, RefreshCw, Layers, Calendar, UserRound } from 'lucide-react';
import { motion } from 'motion/react';
import { VirtualDirectory, VirtualFile } from '../types';

interface FolderExplorerProps {
  onSelectBill: (billId: string) => void;
  selectedBillId?: string;
  refreshTrigger: number;
}

export default function FolderExplorer({ onSelectBill, selectedBillId, refreshTrigger }: FolderExplorerProps) {
  const [tree, setTree] = useState<VirtualDirectory | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({
    'organized': true // Always expand root
  });

  const fetchFolders = async () => {
    setLoading(true);
    try {
      const response = await apiFetch(`/api/folders?t=${Date.now()}`);
      if (response.ok) {
        const data = await response.json();
        setTree(data);
      }
    } catch (e) {
      console.error("Failed to load folder directory layout", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFolders();
  }, [refreshTrigger]);

  const toggleNode = (path: string) => {
    setExpandedNodes(prev => ({
      ...prev,
      [path]: !prev[path]
    }));
  };

  // Render directory nodes recursively
  const renderNode = (node: any, level: number = 0) => {
    const isFolder = node.type === 'folder';
    const hasChildren = isFolder && node.children && node.children.length > 0;
    const isExpanded = expandedNodes[node.path || 'organized'] || false;
    const nodePath = node.path || 'organized';

    const paddingLeft = `${level * 16 + 8}px`;

    if (isFolder) {
      return (
        <div key={nodePath} className="w-full">
          <button
            onClick={() => toggleNode(nodePath)}
            className="w-full text-left py-1.5 px-2 hover:bg-stone-100 flex items-center justify-between text-stone-700 text-sm font-medium transition group rounded-lg"
            style={{ paddingLeft }}
          >
            <div className="flex items-center gap-2 truncate">
              {/* Expand controller indicator */}
              <span className="text-stone-400 group-hover:text-stone-600 transition">
                {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </span>
              
              {/* Folder Icon type */}
              <span className="text-stone-400 group-hover:text-stone-600">
                {isExpanded ? (
                  <FolderOpen className="w-4 h-4 text-amber-500 fill-amber-100" />
                ) : (
                  <Folder className="w-4 h-4 text-amber-500 fill-amber-100" />
                )}
              </span>
              
              <span className="truncate">{node.name}</span>
            </div>
            
            {node.children && (
              <span className="text-[10px] font-mono bg-stone-200/60 text-stone-500 px-1.5 py-0.5 rounded-full mr-1">
                {node.children.length}
              </span>
            )}
          </button>
          
          {isExpanded && node.children && (
            <div className="w-full">
              {node.children.map((child: any) => renderNode(child, level + 1))}
            </div>
          )}
        </div>
      );
    } else {
      // It is a JSON file representing a Digital Bill record!
      const isSelected = selectedBillId === node.billId;
      return (
        <button
          key={nodePath}
          onClick={() => onSelectBill(node.billId)}
          className={`w-full text-left py-1.5 px-2 flex items-center gap-2 text-xs font-semibold rounded-lg truncate transition my-0.5 ${
            isSelected
              ? 'bg-stone-900 text-white'
              : 'text-stone-600 hover:bg-stone-100'
          }`}
          style={{ paddingLeft: `${level * 16 + 24}px` }}
        >
          <FileJson className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-white' : 'text-stone-400'}`} />
          <span className="truncate">{node.name}</span>
        </button>
      );
    }
  };

  return (
    <div className="w-full bg-stone-50 border border-stone-200 rounded-2xl p-4 shadow-sm flex flex-col h-full min-h-[400px]">
      <div className="flex items-center justify-between pb-3 border-b border-stone-200 mb-4 shrink-0">
        <div>
          <h3 className="text-sm font-semibold text-stone-900 flex items-center gap-2">
            <Layers className="w-4 h-4 text-stone-500" />
            Supplier Wise Folders
          </h3>
          <p className="text-[11px] text-stone-500">Physical data folders structured on server storage</p>
        </div>
        <button
          onClick={fetchFolders}
          title="Sync directory"
          className="p-1 hover:bg-stone-200 text-stone-500 rounded-lg Transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      {loading && !tree ? (
        <div className="flex-1 flex items-center justify-center p-6 text-stone-400 text-xs">
          <RefreshCw className="w-4 h-4 animate-spin mr-2" /> Syncing folder tree...
        </div>
      ) : tree && tree.children && tree.children.length > 0 ? (
        <div className="flex-1 overflow-y-auto max-h-[350px] pr-1 space-y-1">
          {tree.children.map(merchantChild => renderNode(merchantChild, 0))}
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center border-2 border-dashed border-stone-200 rounded-xl bg-white">
          <Folder className="w-8 h-8 text-stone-300 mb-2" />
          <p className="text-xs text-stone-500 font-medium">No directories structured yet</p>
          <p className="text-[10px] text-stone-400 mt-1">Uploaded scanned copies automatically form structured Merchant &amp; Date paths</p>
        </div>
      )}

      {/* Directory Legend Structure Info */}
      <div className="mt-4 pt-3 border-t border-stone-200 text-[10px] text-stone-400 shrink-0 space-y-1 bg-stone-100/50 p-2 rounded-lg">
        <p className="font-semibold text-stone-600 mb-1">Interactive Structure Map:</p>
        <div className="flex items-center gap-1.5">
          <UserRound className="w-3 h-3 text-stone-400" />
          <span>Level 1: Merchant directories</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Calendar className="w-3 h-3 text-stone-400" />
          <span>Level 2: Chronological dates</span>
        </div>
        <div className="flex items-center gap-1.5">
          <FileJson className="w-3 h-3 text-stone-400" />
          <span>Level 3: Parse object (structured JSON record)</span>
        </div>
      </div>
    </div>
  );
}
