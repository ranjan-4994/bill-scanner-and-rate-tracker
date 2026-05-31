import React, { useState, useEffect } from 'react';
import { apiFetch } from '../utils/api';
import { 
  Share2, 
  Plus, 
  Trash2, 
  Eye, 
  Shield, 
  CheckCircle, 
  AlertCircle, 
  Loader2, 
  Inbox,
  UserCheck,
  Building,
  RefreshCw
} from 'lucide-react';

interface ShareEntry {
  ownerEmail: string;
  sharedWithEmail: string;
  power: 'view' | 'full';
}

interface CabinetSharingProps {
  userEmail: string;
  activeCabinetOwner: string;
  onSwitchCabinet: (ownerEmail: string) => void;
}

export default function CabinetSharing({ userEmail, activeCabinetOwner, onSwitchCabinet }: CabinetSharingProps) {
  const [outboundShares, setOutboundShares] = useState<ShareEntry[]>([]);
  const [inboundShares, setInboundShares] = useState<ShareEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  
  // Create share form state
  const [newEmail, setNewEmail] = useState('');
  const [newPower, setNewPower] = useState<'view' | 'full'>('view');
  
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchData = async () => {
    if (!userEmail) return;
    setIsLoading(true);
    try {
      const [outboundRes, inboundRes] = await Promise.all([
        apiFetch('/api/shares/my-shares'),
        apiFetch('/api/shares/shared-with-me')
      ]);
      
      if (outboundRes.ok) {
        const outboundData = await outboundRes.json();
        setOutboundShares(outboundData);
      }
      if (inboundRes.ok) {
        const inboundData = await inboundRes.json();
        setInboundShares(inboundData);
      }
    } catch (err) {
      console.error('Error fetching sharing info:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [userEmail]);

  const handleAddShare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim()) return;
    setStatusMessage(null);
    setIsLoading(true);

    try {
      const res = await apiFetch('/api/shares/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sharedWithEmail: newEmail.trim(),
          power: newPower
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to share cabinet');
      }

      setOutboundShares(data.shares || []);
      setNewEmail('');
      setStatusMessage({ type: 'success', text: `Success! Shared cabinet access perfectly with ${newEmail.trim()}` });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Operation failed' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleRemoveShare = async (sharedWith: string) => {
    setStatusMessage(null);
    setIsLoading(true);
    try {
      const res = await apiFetch('/api/shares/remove', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sharedWithEmail: sharedWith })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to revoke access');
      }

      setOutboundShares(data.shares || []);
      setStatusMessage({ type: 'success', text: `Revoked cabinet access for ${sharedWith} successfully.` });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Verification error' });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in text-stone-900">
      {/* Title block */}
      <div className="pb-5 border-b border-stone-200">
        <h2 className="text-2xl font-bold font-sans tracking-tight text-stone-900 flex items-center gap-2">
          <Share2 className="w-6 h-6 text-stone-600" />
          Cabinet Sharing Permissions
        </h2>
        <p className="text-sm text-stone-500 mt-1.5 leading-relaxed">
          Allow other users with specific Gmail credentials to access your Digital Cabinet index. You can give them <strong className="text-stone-700">Viewing Power</strong> (Read-Only) or <strong className="text-stone-700">Full Power</strong> (Read/Write / Edit).
        </p>
      </div>

      {statusMessage && (
        <div className={`p-4 rounded-xl border flex items-start gap-2.5 max-w-2xl animate-fade-in shadow-xs ${
          statusMessage.type === 'success' 
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800' 
            : 'bg-rose-50 border-rose-200 text-rose-800'
        }`}>
          {statusMessage.type === 'success' ? (
            <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
          )}
          <span className="text-sm font-medium leading-relaxed">{statusMessage.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left column: Add share permission */}
        <div className="lg:col-span-5 bg-white border border-stone-200 p-6 rounded-2xl shadow-sm space-y-6">
          <div>
            <h3 className="text-lg font-bold text-stone-900 flex items-center gap-2">
              <Plus className="w-4 h-4 text-stone-500" />
              Add Shared Gmail Account
            </h3>
            <p className="text-xs text-stone-400 mt-0.5">Authorize access to your digital documents cabinet</p>
          </div>

          <form onSubmit={handleAddShare} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-stone-500 uppercase tracking-wider block">
                Gmail Address
              </label>
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="colleague@gmail.com"
                className="w-full text-sm font-mono px-3.5 py-2.5 bg-stone-50 border border-stone-300 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-stone-500/10 focus:border-stone-500 text-stone-900 transition"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-stone-500 uppercase tracking-wider block">
                Access Power Level
              </label>
              <div className="grid grid-cols-2 gap-3.5">
                <button
                  type="button"
                  onClick={() => setNewPower('view')}
                  className={`p-3 border rounded-xl flex flex-col items-center justify-center text-center transition cursor-pointer ${
                    newPower === 'view'
                      ? 'border-stone-900 bg-stone-950 text-white shadow-xs'
                      : 'border-stone-200 hover:bg-stone-50 text-stone-600 bg-white'
                  }`}
                >
                  <Eye className="w-4 h-4 mb-1" />
                  <span className="text-xs font-bold">Viewing Power</span>
                  <span className={`text-[9px] mt-0.5 ${newPower === 'view' ? 'text-stone-300' : 'text-stone-400'}`}>Read-Only Access</span>
                </button>

                <button
                  type="button"
                  onClick={() => setNewPower('full')}
                  className={`p-3 border rounded-xl flex flex-col items-center justify-center text-center transition cursor-pointer ${
                    newPower === 'full'
                      ? 'border-stone-900 bg-stone-950 text-white shadow-xs'
                      : 'border-stone-200 hover:bg-stone-50 text-stone-600 bg-white'
                  }`}
                >
                  <Shield className="w-4 h-4 mb-1" />
                  <span className="text-xs font-bold">Full Power</span>
                  <span className={`text-[9px] mt-0.5 ${newPower === 'full' ? 'text-stone-300' : 'text-stone-400'}`}>Edit, Delete &amp; Upload</span>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || !newEmail}
              className="w-full py-2.5 bg-stone-900 hover:bg-stone-850 disabled:bg-stone-200 disabled:text-stone-400 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-sm"
            >
              {isLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Share2 className="w-3.5 h-3.5" />
              )}
              Share Cabinet Access
            </button>
          </form>
        </div>

        {/* Right column: Manage current outbound shares */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-stone-200 rounded-2xl shadow-sm p-6">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-stone-100">
              <div>
                <h3 className="text-lg font-bold text-stone-900 flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-stone-500" />
                  Active Shares You Permitted
                </h3>
                <p className="text-xs text-stone-400">Other users who can access your cabinet</p>
              </div>
              <button 
                onClick={fetchData} 
                className="p-1.5 text-stone-400 hover:text-stone-600 rounded-lg transition"
                title="Refresh lists"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>

            {outboundShares.length === 0 ? (
              <div className="py-8 flex flex-col items-center justify-center text-center text-stone-400 border-2 border-dashed border-stone-100 rounded-xl bg-stone-50/20">
                <Share2 className="w-8 h-8 text-stone-300 mb-2" />
                <p className="text-xs font-bold text-stone-500">No active outbound shares</p>
                <p className="text-[10px] text-stone-400 max-w-xs mt-0.5 px-4 leading-relaxed">Use the form on the left to securely share this index of suppliers and digitized bills with others.</p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
                {outboundShares.map((entry) => (
                  <div key={entry.sharedWithEmail} className="flex items-center justify-between p-3.5 border border-stone-150 rounded-xl hover:bg-stone-55 transition bg-stone-50/50">
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-bold text-stone-800 truncate" title={entry.sharedWithEmail}>
                        {entry.sharedWithEmail}
                      </p>
                      <div className="flex items-center gap-1.5 mt-1">
                        {entry.power === 'full' ? (
                          <span className="text-[9px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-150 px-1.5 py-0.5 rounded-md flex items-center gap-1">
                            <Shield className="w-2.5 h-2.5" />
                            Full Power Access
                          </span>
                        ) : (
                          <span className="text-[9px] font-bold text-amber-700 bg-amber-50 border border-amber-150 px-1.5 py-0.5 rounded-md flex items-center gap-1">
                            <Eye className="w-2.5 h-2.5" />
                            Viewing Power Only
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={() => handleRemoveShare(entry.sharedWithEmail)}
                      disabled={isLoading}
                      className="p-2 text-stone-450 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition cursor-pointer"
                      title="Revoke Permission"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Cabinets shared with me */}
          <div className="bg-white border border-stone-200 rounded-2xl shadow-sm p-6">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-stone-100">
              <div>
                <h3 className="text-lg font-bold text-stone-900 flex items-center gap-2">
                  <Inbox className="w-4 h-4 text-stone-500" />
                  Shared Cabinets Available to You
                </h3>
                <p className="text-xs text-stone-400">Cabinets owned by other users that you have permission to access</p>
              </div>
            </div>

            {inboundShares.length === 0 ? (
              <div className="py-8 flex flex-col items-center justify-center text-center text-stone-400 border-2 border-dashed border-stone-100 rounded-xl bg-stone-50/20">
                <Building className="w-8 h-8 text-stone-150 mb-2" />
                <p className="text-xs font-bold text-stone-500">No shared cabinets available</p>
                <p className="text-[10px] text-stone-400 max-w-xs mt-0.5 px-4 leading-relaxed">When another registered Gmail user shares their digital cabinet with you, it will appear here instantly.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 max-h-[300px] overflow-y-auto pr-1">
                {inboundShares.map((entry) => {
                  const isActive = activeCabinetOwner === entry.ownerEmail;
                  return (
                    <div 
                      key={entry.ownerEmail} 
                      className={`p-3.5 border rounded-xl flex flex-col justify-between gap-3.5 transition ${
                        isActive 
                          ? 'border-stone-900 bg-white shadow-sm ring-1 ring-stone-900' 
                          : 'border-stone-150 bg-stone-50 hover:bg-stone-100/60'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest block mb-1">Cabinet Owner</span>
                        <p className="font-mono text-xs font-bold text-stone-800 truncate" title={entry.ownerEmail}>
                          {entry.ownerEmail}
                        </p>
                        <div className="flex items-center gap-1.5 mt-1.5">
                          {entry.power === 'full' ? (
                            <span className="text-[9px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-150 px-1.5 py-0.5 rounded-md flex items-center gap-0.5">
                              <Shield className="w-2.5 h-2.5" />
                              Full Power (Edit)
                            </span>
                          ) : (
                            <span className="text-[9px] font-bold text-amber-700 bg-amber-50 border border-amber-150 px-1.5 py-0.5 rounded-md flex items-center gap-0.5">
                              <Eye className="w-2.5 h-2.5" />
                              Viewing (Read-Only)
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => {
                          if (isActive) {
                            onSwitchCabinet(''); // switch back to personal cabinet
                          } else {
                            onSwitchCabinet(entry.ownerEmail);
                          }
                        }}
                        className={`w-full py-1.5 rounded-lg text-[11px] font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                          isActive 
                            ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200' 
                            : 'bg-stone-900 hover:bg-stone-850 text-white'
                        }`}
                      >
                        {isActive ? 'Disconnect Cabinet' : 'Switch to Cabinet'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
