/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  FolderLock, 
  TrendingUp, 
  Camera, 
  Layers, 
  FileText, 
  Inbox, 
  AlertCircle,
  CheckCircle,
  HelpCircle,
  Files,
  ArrowRight,
  Coins,
  Store,
  Plus,
  ChevronDown,
  ChevronUp,
  Share2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Bill, UserCredits } from './types';
import ScanUpload from './components/ScanUpload';
import FolderExplorer from './components/FolderExplorer';
import DigitalBill from './components/DigitalBill';
import PriceTrendView from './components/PriceTrendView';
import CabinetPriceTrackerWidget from './components/CabinetPriceTrackerWidget';
import AICostDashboard from './components/AICostDashboard';
import SuppliersManager from './components/SuppliersManager';
import SubscriptionPanel from './components/SubscriptionPanel';
import CabinetSharing from './components/CabinetSharing';
import HelpManual from './components/HelpManual';
import { apiFetch } from './utils/api';
import { getImage, saveImage, deleteImage } from './utils/imageDb';
import { getLocalItem, setLocalItem, clearUserLocalStorage } from './utils/storage';
import { auth, googleProvider } from './firebase';
import { 
  signInWithPopup, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut,
  onAuthStateChanged
} from 'firebase/auth';

export default function App() {
  const [activeTab, setActiveTab] = useState<'cabinet' | 'trends' | 'upload' | 'cost' | 'suppliers' | 'credits' | 'manual_entry' | 'sharing' | 'help'>('cabinet');
  const [isSigningInGoogle, setIsSigningInGoogle] = useState(false);
  // Controls collapse/expanded states of the main navigation tabs as requested
  const [showAllNavigation, setShowAllNavigation] = useState(false);
  const [bills, setBills] = useState<Bill[]>([]);
  const [selectedBillId, setSelectedBillId] = useState<string | null>(null);
  
  // OCR Scan Drafts Management
  const [draftBill, setDraftBill] = useState<Bill | null>(null);
  const [isDuplicateDraft, setIsDuplicateDraft] = useState(false);
  const [draftRawImage, setDraftRawImage] = useState<string | null>(null);
  const [draftMimeType, setDraftMimeType] = useState<string | null>(null);
  
  // Shared cabinet capabilities
  const [selectedCabinetOwner, setSelectedCabinetOwner] = useState<string>(() => {
    return localStorage.getItem('selected_cabinet_owner') || '';
  });
  const [sharedCabinets, setSharedCabinets] = useState<{ownerEmail: string; power: 'view' | 'full'}[]>([]);

  // AI subscription credit states synced with server
  const [userEmail, setUserEmail] = useState<string>(() => {
    return localStorage.getItem('digital_cabinet_user_email') || '';
  });
  const [userProfile, setUserProfile] = useState<any | null>(() => {
    const cached = localStorage.getItem('digital_cabinet_user_profile');
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch (e) {
        return null;
      }
    }
    return null;
  });
  const [credits, setCredits] = useState<UserCredits | null>(null);
  
  // Counters to re-index directory structures
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [alertBanner, setAlertBanner] = useState<{ type: 'success' | 'info'; text: string } | null>(null);

  const [isSynced, setIsSynced] = useState(false);

  const [isAdmin, setIsAdmin] = useState<boolean>(() => {
    return localStorage.getItem('digital_cabinet_is_admin') === 'true';
  });
  const [adminError, setAdminError] = useState<string | null>(null);

  // Check if admin roles/accounts should be visible on the login screen (either has admin query param or is already stored as admin)
  const showQuickTestRoles = (() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('admin') === 'true' || params.get('isAdmin') === 'true' || params.get('role') === 'admin' || localStorage.getItem('digital_cabinet_is_admin') === 'true';
    } catch (e) {
      return false;
    }
  })();

  // Synchronize active user email to document.cookie 'user_email' for authenticated API isolation
  useEffect(() => {
    if (userEmail) {
      document.cookie = `user_email=${encodeURIComponent(userEmail)}; path=/; max-age=31536000`;
    } else {
      document.cookie = `user_email=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
    }
  }, [userEmail]);

  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authTab, setAuthTab] = useState<'google' | 'email'>('google');
  const [emailMode, setEmailMode] = useState<'login' | 'signup'>('login');

  // Sync Firebase authentication with React and NodeJS sessions
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      try {
        if (fbUser && fbUser.email) {
          const email = fbUser.email.toLowerCase().trim();
          if (email !== userEmail) {
            const isGoogle = fbUser.providerData?.some(p => p.providerId === 'google.com') || false;
            await handleUserLogin(email, isGoogle);
          }
        } else {
          // If no active Firebase user, ensure we are logged out locally too
          if (userEmail) {
            clearUserLocalStorage(userEmail);
            setUserEmail('');
            setUserProfile(null);
            setCredits(null);
            setIsAdmin(false);
            localStorage.removeItem('digital_cabinet_user_email');
            localStorage.removeItem('digital_cabinet_user_profile');
            localStorage.setItem('digital_cabinet_is_admin', 'false');
            setActiveTab('cabinet');
          }
        }
      } catch (err) {
        console.error("Firebase auth subscription error:", err);
      } finally {
        setIsAuthChecking(false);
      }
    });
    return () => unsubscribe();
  }, [userEmail]);

  const handleGoogleSignIn = async () => {
    if (isSigningInGoogle) return;
    setIsSigningInGoogle(true);
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user && result.user.email) {
        await handleUserLogin(result.user.email, true);
        showBanner('success', 'Successfully authenticated with Google!');
      }
    } catch (err: any) {
      console.error("Google sign in error:", err);
      if (err.code === 'auth/popup-closed-by-user') {
        setAuthError('Sign-in popup was closed before completing. Please try again.');
        showBanner('info', 'Sign-in popup closed.');
      } else if (err.code === 'auth/cancelled-popup-request') {
        setAuthError('Another login request was started. Please wait or click sign-in once.');
      } else {
        setAuthError(err.message || 'Google Sign-In failed.');
      }
    } finally {
      setIsSigningInGoogle(false);
    }
  };

  const handleEmailPasswordAuth = async (email: string, pass: string, isSignUp: boolean) => {
    setAuthError(null);
    if (!email || !pass) {
      setAuthError('Please enter both your email address and password.');
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    try {
      let fbUser;
      if (isSignUp) {
        const result = await createUserWithEmailAndPassword(auth, cleanEmail, pass);
        fbUser = result.user;
        showBanner('success', 'Account created successfully!');
      } else {
        const result = await signInWithEmailAndPassword(auth, cleanEmail, pass);
        fbUser = result.user;
        showBanner('success', 'Logged in successfully!');
      }

      if (fbUser && fbUser.email) {
        await handleUserLogin(fbUser.email);
      }
    } catch (err: any) {
      console.error("Email authentication failed:", err);
      let msg = err.message;
      if (err.code === 'auth/wrong-password') {
        msg = 'Incorrect password. Please try again.';
      } else if (err.code === 'auth/user-not-found') {
        msg = 'No account found with this email. Click "Create New Account" below to register.';
      } else if (err.code === 'auth/email-already-in-use') {
        msg = 'This email is already registered. Please login instead or choose another email.';
      } else if (err.code === 'auth/weak-password') {
        msg = 'The password must be at least 6 characters.';
      } else if (err.code === 'auth/invalid-credential') {
        msg = 'Invalid email or password. Please verify your credentials.';
      }
      setAuthError(msg);
    }
  };

  const handleUserLogin = async (emailToLogin: string, isGoogle: boolean = false) => {
    if (!emailToLogin || !emailToLogin.trim()) return;
    const cleanEmail = emailToLogin.trim().toLowerCase();
    try {
      const response = await apiFetch('/api/user/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, isGoogle })
      });
      if (response.ok) {
        const data = await response.json();
        setUserEmail(data.profile.email);
        setUserProfile(data.profile);
        setCredits(data.credits);
        setIsAdmin(data.isAdmin);
        localStorage.setItem('digital_cabinet_user_email', data.profile.email);
        localStorage.setItem('digital_cabinet_user_profile', JSON.stringify(data.profile));
        localStorage.setItem('digital_cabinet_is_admin', data.isAdmin ? 'true' : 'false');
        
        // If they had cost tab open but are not admin, fallback
        if (!data.isAdmin && activeTab === 'cost') {
          setActiveTab('cabinet');
        }
      }
    } catch (err) {
      console.error('Failed to log in:', err);
    }
  };

  const handleUpdateProfile = async (shopName: string, address: string, whatsappNumber: string) => {
    if (!userEmail) return;
    try {
      const response = await apiFetch('/api/user/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: userEmail,
          shopName,
          address,
          whatsappNumber
        })
      });
      if (response.ok) {
        const data = await response.json();
        setUserProfile(data.profile);
        localStorage.setItem('digital_cabinet_user_profile', JSON.stringify(data.profile));
        showBanner('success', 'Shop Profile initialized successfully!');
      }
    } catch (err) {
      console.error('Failed to update profile:', err);
    }
  };

  const handleLogOut = async () => {
    try {
      await signOut(auth);
    } catch (e) {
      console.error("Failed to sign out from Firebase Auth:", e);
    }
    clearUserLocalStorage(userEmail);
    setUserEmail('');
    setUserProfile(null);
    setCredits(null);
    setIsAdmin(false);
    setSelectedCabinetOwner('');
    setSharedCabinets([]);
    localStorage.removeItem('selected_cabinet_owner');
    localStorage.removeItem('digital_cabinet_user_email');
    localStorage.removeItem('digital_cabinet_user_profile');
    localStorage.setItem('digital_cabinet_is_admin', 'false');
    setActiveTab('cabinet');
  };

  const syncWithServer = async () => {
    if (!userEmail) return;

    // Check if we are viewing a shared cabinet
    const activeOwner = localStorage.getItem('selected_cabinet_owner') || '';
    const isGuestCabinet = activeOwner && activeOwner.trim().toLowerCase() !== userEmail.trim().toLowerCase();

    if (isGuestCabinet) {
      try {
        const [billsRes, suppliersRes] = await Promise.all([
          apiFetch(`/api/bills?cabinetOwner=${encodeURIComponent(activeOwner)}&t=${Date.now()}`),
          apiFetch(`/api/suppliers?cabinetOwner=${encodeURIComponent(activeOwner)}&t=${Date.now()}`)
        ]);
        if (billsRes.ok) {
          const guestBills = await billsRes.json();
          setBills(guestBills);
          if (guestBills.length > 0) {
            // Find if current selectedBillId exists in guest bills, else pick first one
            const exists = guestBills.some((b: Bill) => b.id === selectedBillId);
            if (!exists) {
              setSelectedBillId(guestBills[0].id);
            }
          } else {
            setSelectedBillId(null);
          }
        }
        return; // Full guest bypass
      } catch (e) {
        console.error("Error loading guest cabinet contents:", e);
        return;
      }
    }

    try {
      // 1. Fetch current ephemeral server states
      const [billsRes, suppliersRes, costRes] = await Promise.all([
        apiFetch(`/api/bills?t=${Date.now()}`),
        apiFetch(`/api/suppliers?t=${Date.now()}`),
        apiFetch(`/api/ai-cost?t=${Date.now()}`)
      ]);

      let serverBills: Bill[] = [];
      let serverSuppliers: string[] = [];
      let serverLogs: any[] = [];

      if (billsRes.ok) serverBills = await billsRes.json();
      if (suppliersRes.ok) serverSuppliers = await suppliersRes.json();
      if (costRes.ok) {
        const costData = await costRes.json();
        serverLogs = costData.logs || [];
      }

      // 2. Read local browser-persisted backup caches
      const localBills: Bill[] = getLocalItem('digital_cabinet_bills', [], userEmail);
      const deletedBillIds: string[] = getLocalItem('digital_cabinet_deleted_bill_ids', [], userEmail);
      const localSuppliers: string[] = getLocalItem('digital_cabinet_suppliers', [], userEmail);
      const deletedSuppliers: string[] = getLocalItem('digital_cabinet_deleted_suppliers', [], userEmail);
      const localCostLogs: any[] = getLocalItem('digital_cabinet_ai_cost_logs', [], userEmail);
      
      const localManualPrices: any[] = [];
      try {
        const stored = localStorage.getItem(`digital_cabinet_manual_prices_${userEmail || 'anonymous'}`);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            localManualPrices.push(...parsed);
          }
        }
      } catch (e) {}

      // 3. Compute missing nodes
      const serverBillIdSet = new Set(serverBills.map(b => b.id));
      const serverBillsMap = new Map(serverBills.map(b => [b.id, b]));
      
      const missingBills = localBills.filter(lb => {
        if (!lb || !lb.id || deletedBillIds.includes(lb.id)) return false;
        if (!serverBillIdSet.has(lb.id)) return true;
        
        // Check if local version is newer (edited locally but not updated on server)
        const serverB = serverBillsMap.get(lb.id);
        if (serverB) {
          const localTime = new Date(lb.updatedAt || lb.scannedAt || 0).getTime();
          const serverTime = new Date(serverB.updatedAt || serverB.scannedAt || 0).getTime();
          return localTime > serverTime;
        }
        return false;
      });

      const serverSuppliersSet = new Set(serverSuppliers.map(s => s.toLowerCase()));
      const missingSuppliers = localSuppliers.filter(ls => 
        ls && ls.trim() && !serverSuppliersSet.has(ls.trim().toLowerCase()) && !deletedSuppliers.includes(ls.trim().toLowerCase())
      );

      const serverLogIdSet = new Set(serverLogs.map(l => l.id));
      const missingLogs = localCostLogs.filter(ll =>
        ll && ll.id && !serverLogIdSet.has(ll.id)
      );

      // 4. Send missing items (including cached base64 images) to restore back onto the server
      if (missingBills.length > 0 || missingSuppliers.length > 0 || missingLogs.length > 0 || deletedBillIds.length > 0 || deletedSuppliers.length > 0 || localManualPrices.length > 0) {
        console.log(`[Backup Sync] Re-syncing differential items: Bills: ${missingBills.length}, Suppliers: ${missingSuppliers.length}, Logs: ${missingLogs.length}, Deleted Bills: ${deletedBillIds.length}, Deleted Suppliers: ${deletedSuppliers.length}, Manual Prices: ${localManualPrices.length}`);
        
        // Fetch corresponding base64 images from IndexedDB in parallel
        const imagesPayload: { [key: string]: string } = {};
        await Promise.all(
          missingBills.map(async (bill) => {
            if (bill && bill.id) {
              const cachedImg = await getImage(bill.id);
              if (cachedImg) {
                imagesPayload[bill.id] = cachedImg;
              }
            }
          })
        );

        const syncResponse = await apiFetch('/api/sync/restore', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            bills: missingBills,
            suppliers: missingSuppliers,
            aiCostLogs: missingLogs,
            images: imagesPayload,
            deletedBillIds,
            deletedSuppliers,
            manualPrices: localManualPrices
          })
        });

        if (syncResponse.ok) {
          // Re-fetch final unified server states
          const [fBills, fSups, fCost] = await Promise.all([
            apiFetch(`/api/bills?t=${Date.now()}`).then(r => r.ok ? r.json() : []),
            apiFetch(`/api/suppliers?t=${Date.now()}`).then(r => r.ok ? r.json() : []),
            apiFetch(`/api/ai-cost?t=${Date.now()}`).then(r => r.ok ? r.json() : null)
          ]);
          serverBills = fBills;
          serverSuppliers = fSups;
          serverLogs = fCost ? (fCost.logs || []) : [];
        }
      }

      // 5. Merge local non-deleted data dynamically with server data to guarantee resilience
      const mergedBillsMap = new Map<string, Bill>();
      localBills.forEach(b => {
        if (b && b.id && !deletedBillIds.includes(b.id)) {
          mergedBillsMap.set(b.id, b);
        }
      });
      serverBills.forEach(b => {
        if (b && b.id && !deletedBillIds.includes(b.id)) {
          const localB = mergedBillsMap.get(b.id);
          if (localB) {
            const localTime = new Date(localB.updatedAt || localB.scannedAt || 0).getTime();
            const serverTime = new Date(b.updatedAt || b.scannedAt || 0).getTime();
            if (serverTime >= localTime) {
              mergedBillsMap.set(b.id, b);
            }
          } else {
            mergedBillsMap.set(b.id, b);
          }
        }
      });
      const unifiedBills = Array.from(mergedBillsMap.values());
      setBills(unifiedBills);

      if (unifiedBills.length > 0 && !selectedBillId) {
        setSelectedBillId(unifiedBills[0].id);
      }

      const mergedSuppliersSet = new Set<string>();
      localSuppliers.forEach(s => {
        if (s && s.trim() && !deletedSuppliers.includes(s.trim().toLowerCase())) {
          mergedSuppliersSet.add(s.trim());
        }
      });
      serverSuppliers.forEach(s => {
        if (s && s.trim() && !deletedSuppliers.includes(s.trim().toLowerCase())) {
          mergedSuppliersSet.add(s.trim());
        }
      });
      const unifiedSuppliers = Array.from(mergedSuppliersSet);

      const mergedLogsMap = new Map<string, any>();
      localCostLogs.forEach(l => {
        if (l && l.id) mergedLogsMap.set(l.id, l);
      });
      serverLogs.forEach(l => {
        if (l && l.id) mergedLogsMap.set(l.id, l);
      });
      const unifiedLogs = Array.from(mergedLogsMap.values());

      // 6. Refresh backing storages with fresh merged/unified state
      setLocalItem('digital_cabinet_bills', unifiedBills, userEmail);
      setLocalItem('digital_cabinet_suppliers', unifiedSuppliers, userEmail);
      setLocalItem('digital_cabinet_ai_cost_logs', unifiedLogs, userEmail);

    } catch (err) {
      console.error("[Backup Sync] Failed to execute startup synchronization:", err);
    } finally {
      setIsSynced(true);
      fetchCredits();
    }
  };

  const fetchCredits = async () => {
    if (!userEmail) return;
    try {
      const res = await apiFetch(`/api/credits?userId=${encodeURIComponent(userEmail)}`);
      if (res.ok) {
        const data = await res.json();
        setCredits(data);
      }
    } catch (err) {
      console.error("Failed to fetch user subscription credits:", err);
    }
  };

  useEffect(() => {
    if (userEmail) {
      fetchCredits();
    }
  }, [userEmail]);

  // Periodically read cabinets shared with us to populate the selection options
  const fetchSharedCabinets = async () => {
    if (!userEmail) return;
    try {
      const res = await apiFetch('/api/shares/shared-with-me');
      if (res.ok) {
        const data = await res.json();
        setSharedCabinets(data);
      }
    } catch (e) {
      console.error("Error loading shared cabinets:", e);
    }
  };

  useEffect(() => {
    if (userEmail) {
      fetchSharedCabinets();
    } else {
      setSharedCabinets([]);
    }
  }, [userEmail, refreshTrigger]);


  useEffect(() => {
    syncWithServer();
  }, [refreshTrigger, userEmail, selectedCabinetOwner]);

  const triggerCatalogReset = () => {
    setRefreshTrigger(prev => prev + 1);
  };

  const showBanner = (type: 'success' | 'info', text: string) => {
    setAlertBanner({ type, text });
    setTimeout(() => setAlertBanner(null), 5000);
  };

  const handleScanSuccess = (analyzedBill: Bill, isDuplicate: boolean, updatedCredits?: UserCredits) => {
    setDraftBill(analyzedBill);
    setIsDuplicateDraft(isDuplicate);
    if (updatedCredits) {
      setCredits(updatedCredits);
    } else {
      fetchCredits();
    }
    // Auto-view the scan interface
    if (isDuplicate) {
      setActiveTab('upload');
    } else {
      // Prompt edit
      setActiveTab('upload');
      showBanner('success', 'Bill digitized successfully! Please inspect and approve details below.');
    }
  };

  const handleDraftSave = (finalBill: Bill) => {
    setDraftBill(null);
    setIsDuplicateDraft(false);
    setSelectedBillId(finalBill.id);
    setActiveTab('cabinet');
    
    // Optimistically update standard client-side state and persistence immediately
    const now = new Date().toISOString();
    const finalBillWithDates = {
      ...finalBill,
      scannedAt: finalBill.scannedAt || now,
      updatedAt: now
    };
    const updatedBills = [finalBillWithDates, ...bills.filter(b => b.id !== finalBillWithDates.id)];
    setBills(updatedBills);
    setLocalItem('digital_cabinet_bills', updatedBills, userEmail);

    triggerCatalogReset();
    showBanner('success', `Bill from ${finalBillWithDates.merchant} organized successfully in folders.`);
  };

  const handleDraftDiscard = () => {
    setDraftBill(null);
    setIsDuplicateDraft(false);
    showBanner('info', 'Document scan draft discarded.');
  };

  const handleForceSaveDuplicate = async () => {
    if (!draftBill) return;
    try {
      const now = new Date().toISOString();
      const body = {
        ...draftBill,
        id: `bill_${Date.now()}_duplicate`, // unique id
        isDuplicate: true,
        scannedAt: draftBill.scannedAt || now,
        updatedAt: now
      };

      // Ensure the cached image copies over to the duplicate's ID in IndexedDB
      const cachedImg = await getImage(draftBill.id);
      if (cachedImg) {
        await saveImage(body.id, cachedImg);
      }
      
      const response = await apiFetch('/api/bills/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (response.ok) {
        setDraftBill(null);
        setIsDuplicateDraft(false);
        setSelectedBillId(body.id);
        setActiveTab('cabinet');
        
        // Optimistically update standard client-side state and persistence immediately
        const updatedBills = [body, ...bills.filter(b => b.id !== body.id)];
        setBills(updatedBills);
        setLocalItem('digital_cabinet_bills', updatedBills, userEmail);

        triggerCatalogReset();
        showBanner('success', `Duplicate bill registered anyway & synced. Saved in Merchant folders.`);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleBillDeleted = (bId: string) => {
    // 1. Add deleted ID to deleted list so it is never synchronized / restored
    const deletedBillIds: string[] = getLocalItem('digital_cabinet_deleted_bill_ids', [], userEmail);
    if (!deletedBillIds.includes(bId)) {
      deletedBillIds.push(bId);
      setLocalItem('digital_cabinet_deleted_bill_ids', deletedBillIds, userEmail);
    }

    // 2. Remove from cached local bills backup
    const localBills: Bill[] = getLocalItem('digital_cabinet_bills', [], userEmail);
    const updatedLocalBills = localBills.filter(b => b.id !== bId);
    setLocalItem('digital_cabinet_bills', updatedLocalBills, userEmail);
    setBills(updatedLocalBills);

    // 3. Purge image from client-side IndexedDB to free space
    deleteImage(bId);

    apiFetch('/api/bills/' + bId, { method: 'DELETE' })
      .then(res => {
        if (res.ok) {
          setSelectedBillId(null);
          triggerCatalogReset();
          showBanner('info', 'Record removed and physical folders pruned.');
        }
      })
      .catch(err => {
        console.error("Failed to delete bill on server, local deletion was applied:", err);
        setSelectedBillId(null);
        triggerCatalogReset();
        showBanner('info', 'Record removed locally. Folder sync will complete on reconnect.');
      });
  };

  const selectedBillDetails = bills.find(b => b.id === selectedBillId);

  if (isAuthChecking) {
    return (
      <div className="min-h-screen bg-[#faf9f6] flex items-center justify-center font-sans">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-8 h-8 border-2 border-stone-900 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-stone-500 text-xs font-semibold">Initializing Security Cabinet...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#faf9f6] text-stone-900 font-sans selection:bg-stone-200">
      
      {/* Visual Workspace Hero Bar */}
      <header className="sticky top-0 z-40 bg-[#faf9f6]/95 backdrop-blur border-b border-stone-200/60 pb-3">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 space-y-3">
          
          {/* Top Row: Brand & Profile info with Logout Button */}
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-stone-200/60">
            {/* Logo Brand Title */}
            <div className="flex items-center gap-3">
              <div className="p-2 bg-stone-900 border border-stone-800 text-white rounded-xl shadow-xs shrink-0">
                <FolderLock className="w-5 h-5" />
              </div>
              <div className="flex flex-col justify-center">
                <h1 className="text-base font-extrabold tracking-tight text-stone-950 leading-none">
                  Bill Scanner
                </h1>
                <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider leading-none mt-1">
                  Price Tracker
                </span>
              </div>
            </div>

            {/* Profile Info & Logout in same row */}
            {userEmail && (
              <div className="flex items-center gap-3 bg-stone-100/60 border border-stone-200/80 px-3 py-1.5 rounded-xl shrink-0">
                <div className="text-right">
                  <div className="text-[11px] font-extrabold text-stone-950 truncate max-w-[150px] sm:max-w-[200px]" title={userProfile?.shopName || 'Retailer'}>
                    {userProfile?.shopName || ' Bihar Retailer'}
                  </div>
                  <div className="text-[9.5px] text-stone-405 font-semibold truncate max-w-[150px] sm:max-w-[200px]" title={userEmail}>
                    {userEmail}
                  </div>
                </div>
                <button
                  onClick={handleLogOut}
                  className="px-2.5 py-1.5 bg-stone-900 hover:bg-stone-800 text-white rounded-lg text-[10px] font-bold cursor-pointer transition leading-none shrink-0"
                >
                  Log Out
                </button>
              </div>
            )}
          </div>

          {/* Sub Row: Interactive Navigation and Cabinet Choice dropdown */}
          {userEmail && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-0.5">
              {!userProfile?.isFirstTime && (
                <nav className="flex flex-wrap items-center gap-1 bg-stone-100 p-1 rounded-xl border border-stone-200/80 font-sans">
                  {(() => {
                    const activeShare = sharedCabinets.find(s => s.ownerEmail === selectedCabinetOwner);
                    const isViewOnly = selectedCabinetOwner && activeShare?.power === 'view';

                    const tabsConfig = [
                      { id: 'cabinet', label: 'Supplier Wise Folder', icon: <Files className="w-3.5 h-3.5" /> },
                      { id: 'trends', label: 'Search Items', icon: <TrendingUp className="w-3.5 h-3.5" /> },
                      ...(!isViewOnly ? [{ id: 'suppliers', label: 'Manage Suppliers', icon: <Store className="w-3.5 h-3.5" /> }] : []),
                      ...(isAdmin ? [{ id: 'cost', label: 'AI Telemetry', icon: <Coins className="w-3.5 h-3.5 text-amber-500 animate-pulse" /> }] : []),
                      { id: 'credits', label: `AI Credits ${credits !== null ? `(${credits.balance.toFixed(1)})` : ''}`, icon: <Coins className="w-3.5 h-3.5 text-amber-500 animate-pulse" /> },
                      ...(!isViewOnly ? [{ id: 'upload', label: 'Upload Bill', icon: <Camera className="w-3.5 h-3.5" /> }] : []),
                      ...(!isViewOnly ? [{ id: 'manual_entry', label: 'Manual Bill Entry', icon: <Plus className="w-3.5 h-3.5" /> }] : []),
                      { id: 'sharing', label: 'Cabinet Sharing', icon: <Share2 className="w-3.5 h-3.5 text-blue-600" /> },
                      { id: 'help', label: 'Help / मदद', icon: <HelpCircle className="w-3.5 h-3.5 text-emerald-600" /> }
                    ];

                    const visibleTabs = showAllNavigation 
                      ? tabsConfig 
                      : tabsConfig.filter(t => t.id === activeTab || (t.id === 'upload' && draftBill));

                    return (
                      <>
                        {visibleTabs.map(tab => {
                          const isSelected = activeTab === tab.id || (tab.id === 'upload' && draftBill);
                          return (
                            <button
                              key={tab.id}
                              onClick={() => {
                                setActiveTab(tab.id as any);
                                if (tab.id !== 'upload') {
                                  setDraftBill(null);
                                }
                                setShowAllNavigation(false);
                              }}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition duration-250 cursor-pointer ${
                                isSelected
                                  ? 'bg-stone-900 text-white shadow'
                                  : 'text-stone-500 hover:text-stone-800 hover:bg-stone-200/50'
                              }`}
                            >
                              {tab.icon}
                              {tab.label}
                            </button>
                          );
                        })}

                        <button
                          onClick={() => setShowAllNavigation(!showAllNavigation)}
                          className="px-2.5 py-1.5 text-stone-500 hover:text-stone-850 bg-stone-200/40 hover:bg-stone-200/80 rounded-lg text-[10px] font-bold flex items-center gap-1 transition duration-200 cursor-pointer"
                          title={showAllNavigation ? "Hide other menus" : "Show all navigation menus"}
                        >
                          {showAllNavigation ? (
                            <>
                              <ChevronUp className="w-3.5 h-3.5" />
                              Hide Menus
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-3.5 h-3.5" />
                              Show Menus
                            </>
                          )}
                        </button>
                      </>
                    );
                  })()}
                </nav>
              )}

              {/* CABINET SWITCHER SELECTOR */}
              {(sharedCabinets.length > 0 || selectedCabinetOwner) && (
                <div className="flex items-center gap-1.5 p-1 bg-stone-100 border border-stone-200 rounded-xl font-sans shrink-0">
                  <span className="text-[9px] uppercase font-bold text-stone-400 pl-1.5 shrink-0">Cabinet:</span>
                  <select
                    value={selectedCabinetOwner}
                    onChange={(e) => {
                      const owner = e.target.value;
                      setSelectedCabinetOwner(owner);
                      if (owner) {
                        localStorage.setItem('selected_cabinet_owner', owner);
                      } else {
                        localStorage.removeItem('selected_cabinet_owner');
                      }
                      triggerCatalogReset();
                    }}
                    className="bg-white border border-stone-200 text-stone-800 font-sans text-[11px] font-bold py-1 px-2 rounded-lg focus:outline-none cursor-pointer max-w-[160px] truncate"
                  >
                    <option value="">My Private Cabinet</option>
                    {sharedCabinets.map(cabinet => (
                      <option key={cabinet.ownerEmail} value={cabinet.ownerEmail}>
                        {cabinet.ownerEmail} ({cabinet.power === 'full' ? 'Full' : 'View'})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}
          
        </div>
      </header>

      {/* Guest cabinet warning disclaimer banner */}
      {selectedCabinetOwner && selectedCabinetOwner.trim().toLowerCase() !== userEmail.trim().toLowerCase() && (
        <div className="bg-amber-50 border-b border-amber-200 py-2.5 px-4 text-center text-xs font-semibold text-amber-900 flex items-center justify-center gap-2 animate-fade-in shadow-xs">
          <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
          <span>Switched to Guest index. Active Cabinet is owned by <strong className="font-bold font-mono">{selectedCabinetOwner}</strong>.</span>
          <button 
            onClick={() => {
              setSelectedCabinetOwner('');
              localStorage.removeItem('selected_cabinet_owner');
              triggerCatalogReset();
            }}
            className="ml-3 px-2 py-0.5 bg-white border border-amber-300 rounded font-bold text-[10px] hover:bg-amber-100 transition duration-150 cursor-pointer shadow-2xs"
          >
            Switch to My Cabinet
          </button>
        </div>
      )}

      {/* Main Content Pane */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Flash Notifications Alert Banner */}
        <AnimatePresence>
          {alertBanner && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className={`mb-6 p-4 rounded-xl border flex items-center gap-2 text-sm font-semibold shadow-sm ${
                alertBanner.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200/80 text-emerald-800'
                  : 'bg-stone-100 border-stone-200 text-stone-700'
              }`}
            >
              {alertBanner.type === 'success' ? (
                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-stone-500 shrink-0" />
              )}
              <span>{alertBanner.text}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {!userEmail ? (
          <div className="py-8 animate-fade-in animate-duration-300">
            <div className="max-w-md mx-auto bg-white border border-stone-200/80 p-8 rounded-3xl shadow-xl flex flex-col space-y-6 relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-stone-900 via-stone-700 to-stone-400"></div>
              
              <div className="text-center space-y-2">
                <div className="w-12 h-12 bg-stone-100 rounded-2xl flex items-center justify-center mx-auto mb-2 border border-stone-200">
                  <Store className="w-6 h-6 text-stone-800" />
                </div>
                
                <h2 className="text-xl font-bold tracking-tight text-stone-900">Sign in to Cabinet</h2>
                <p className="text-xs text-stone-500 leading-relaxed max-w-xs mx-auto">
                  Digitize supplier invoices, analyze unit cost rates and manage digital folders securely.
                </p>
              </div>

              {/* Login Mode Tabs */}
              <div className="flex bg-stone-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => { setAuthTab('google'); setAuthError(null); }}
                  className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${
                    authTab === 'google' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500 hover:text-stone-900'
                  }`}
                >
                  Google Account
                </button>
                <button
                  type="button"
                  onClick={() => { setAuthTab('email'); setAuthError(null); }}
                  className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${
                    authTab === 'email' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500 hover:text-stone-900'
                  }`}
                >
                  Email &amp; Password
                </button>
              </div>

              {authError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-xl flex items-start gap-2 animate-shake">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              )}

              {authTab === 'google' ? (
                <div className="space-y-4 py-2">
                  <button
                    onClick={handleGoogleSignIn}
                    disabled={isSigningInGoogle}
                    type="button"
                    className="w-full py-3 bg-white hover:bg-stone-50 border border-stone-200 hover:border-stone-400 disabled:opacity-60 disabled:hover:bg-white disabled:hover:border-stone-200 disabled:cursor-not-allowed text-stone-800 rounded-xl text-xs font-bold shadow-xs transition-all flex items-center justify-center gap-3 cursor-pointer group"
                  >
                    {isSigningInGoogle ? (
                      <div className="w-4 h-4 border-2 border-stone-800 border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <svg className="w-4 h-4 group-hover:scale-110 transition-transform" viewBox="0 0 24 24">
                        <path
                          fill="#ea4335"
                          d="M12.24 10.285V14.4h6.887c-.648 2.41-2.519 4.114-5.136 4.114A5.516 5.516 0 018.5 13a5.516 5.516 0 015.491-5.514c1.237 0 2.4.453 3.314 1.257l3.055-3.055A9.917 9.917 0 0013.991 3C8.473 3 4 7.473 4 12.991c0 5.519 4.473 9.991 9.991 9.991 5.757 0 10.017-4.045 10.017-10.198 0-.616-.055-1.143-.164-1.5H12.24z"
                        />
                      </svg>
                    )}
                    {isSigningInGoogle ? 'Opening Google Sign-In...' : 'Continue with Google'}
                  </button>
                  <p className="text-[10px] text-stone-400 text-center leading-relaxed">
                    Uses official Firebase Authentication service safely.
                  </p>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const fd = new FormData(e.currentTarget);
                    const email = (fd.get('email') as string || '').trim();
                    const pass = (fd.get('password') as string || '').trim();
                    handleEmailPasswordAuth(email, pass, emailMode === 'signup');
                  }}
                  className="space-y-4"
                >
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider font-bold text-stone-400 mb-1.5">
                      Email address
                    </label>
                    <input
                      required
                      type="email"
                      name="email"
                      placeholder="e.g. yourname@gmail.com"
                      className="w-full text-sm py-2.5 px-3.5 border border-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-900 rounded-xl bg-stone-50/30 text-stone-900 shadow-xs transition"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase tracking-wider font-bold text-stone-400 mb-1.5">
                      Password
                    </label>
                    <input
                      required
                      type="password"
                      name="password"
                      placeholder="••••••••"
                      className="w-full text-sm py-2.5 px-3.5 border border-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-900 rounded-xl bg-stone-50/30 text-stone-900 shadow-xs transition"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-stone-950 hover:bg-stone-900 text-white rounded-xl text-xs font-bold shadow transition cursor-pointer"
                  >
                    {emailMode === 'login' ? 'Sign In' : 'Create Account / Register'}
                  </button>

                  <div className="text-center pt-1.5">
                    <button
                      type="button"
                      onClick={() => { setEmailMode(emailMode === 'login' ? 'signup' : 'login'); setAuthError(null); }}
                      className="text-stone-500 hover:text-stone-900 text-[10.5px] font-semibold underline cursor-pointer"
                    >
                      {emailMode === 'login' ? "Don't have an account? Register" : 'Already have an account? Sign In'}
                    </button>
                  </div>
                </form>
              )}

              {showQuickTestRoles && (
                <div className="border-t border-stone-100 pt-4 text-center animate-fade-in">
                  <p className="text-[10px] uppercase font-bold text-stone-400 tracking-wider mb-2">
                    Quick Test Roles
                  </p>
                  <div className="flex flex-col gap-2">
                    <button
                      onClick={() => handleUserLogin('ranjan.bihar.india@gmail.com')}
                      className="px-4 py-2 border border-stone-200/80 hover:bg-stone-50 bg-white hover:border-stone-400 rounded-xl text-left text-xs transition flex items-center justify-between shadow-xs cursor-pointer group"
                    >
                      <div>
                        <span className="font-bold text-stone-900 block group-hover:text-amber-600 font-sans">ranjan.bihar.india@gmail.com</span>
                        <span className="text-[10px] text-stone-400">Default System Administrator</span>
                      </div>
                      <div className="px-2 py-0.5 bg-stone-100 text-stone-600 rounded text-[9px] font-bold">Admin</div>
                    </button>
                    
                    <button
                      onClick={() => handleUserLogin('test.shopowner@gmail.com')}
                      className="px-4 py-2 border border-stone-200/80 hover:bg-stone-50 bg-white hover:border-stone-400 rounded-xl text-left text-xs transition flex items-center justify-between shadow-xs cursor-pointer group"
                     >
                      <div>
                        <span className="font-bold text-stone-900 block font-sans">test.shopowner@gmail.com</span>
                        <span className="text-[10px] text-stone-400 font-medium text-left">First Time User Setup Demo</span>
                      </div>
                      <div className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-[9px] font-bold shrink-0">50 Free Cr</div>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (userProfile?.isFirstTime && (!userProfile?.shopName || !userProfile?.shopName.trim())) ? (
          <div className="py-8 animate-fade-in">
            <div className="max-w-md mx-auto bg-white border border-stone-200/80 p-8 rounded-3xl shadow-xl flex flex-col space-y-6 relative overflow-hidden font-sans">
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-emerald-500 to-teal-500"></div>
              
              <div className="text-center space-y-1.5">
                <div className="px-2.5 py-1 bg-emerald-55 border border-emerald-200/60 rounded-full text-[10px] font-bold text-emerald-700 w-max mx-auto mb-1 animate-pulse">
                  ✨ 50 Free AI Credits Awaiting Activation
                </div>
                <h2 className="text-lg font-bold text-stone-955 flex items-center justify-center gap-1.5 tracking-tight">
                  <Store className="w-4.5 h-4.5 text-stone-850" />
                  Initialize Shop Credentials
                </h2>
                <p className="text-xs text-stone-500 leading-relaxed max-w-xs mx-auto font-sans">
                  Please configure your shop credentials to complete register and unlock your cabinet directories.
                </p>
              </div>

              <form onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                const shopName = fd.get('shopName') as string || '';
                const address = fd.get('address') as string || '';
                const whatsappNumber = fd.get('whatsappNumber') as string || '';
                
                if (!shopName.trim() || !address.trim() || !whatsappNumber.trim()) {
                  alert('Please fill all credentials correctly.');
                  return;
                }
                handleUpdateProfile(shopName, address, whatsappNumber);
              }} className="space-y-4 text-left">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-stone-400 tracking-wider mb-1">
                    Gmail ID (Google Account)
                  </label>
                  <input
                    type="text"
                    disabled
                    value={userEmail}
                    className="w-full text-xs py-2 px-3 border border-stone-205 bg-stone-100 rounded-xl text-stone-500 outline-none select-none cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-stone-400 tracking-wider mb-1">
                    Shop Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    required
                    type="text"
                    name="shopName"
                    placeholder="e.g. Bihar General Store"
                    className="w-full text-sm py-2.5 px-3.5 border border-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-900 rounded-xl bg-stone-50/20 text-stone-900 shadow-sm transition"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-stone-400 tracking-wider mb-1">
                    Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    required
                    type="text"
                    name="address"
                    placeholder="e.g. Boring Road, Patna, Bihar, India"
                    className="w-full text-sm py-2.5 px-3.5 border border-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-900 rounded-xl bg-stone-50/20 text-stone-900 shadow-sm transition"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-stone-400 tracking-wider mb-1">
                    WhatsApp Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    required
                    type="text"
                    name="whatsappNumber"
                    placeholder="e.g. +91 94310 12345"
                    className="w-full text-sm py-2.5 px-3.5 border border-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-900 rounded-xl bg-stone-50/20 text-stone-900 shadow-sm transition"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold leading-none shadow transition cursor-pointer mt-1"
                >
                  Activate Account &amp; Log In
                </button>
              </form>
            </div>
          </div>
        ) : (
          <>

        {/* ACTIVE OCR DRAFT REVIEW OVERLAY BLOCK */}
        {draftBill && (
          <div className="mb-10 space-y-6">
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-amber-900">
                    📋 Reviewing AI Digitization Draft
                  </h3>
                  <p className="text-xs text-amber-700 font-medium">
                    This bill and folders are NOT saved to the directory tree yet. Please inspect item unit rates below, adjust names or values if needed, and press Save.
                  </p>
                </div>
              </div>
              <button
                onClick={handleDraftDiscard}
                className="px-3.5 py-1.5 bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-800 rounded-lg text-xs font-bold transition whitespace-nowrap"
              >
                Discard Draft Copy
              </button>
            </div>

            {/* If Duplicate check flagged uniqueness mismatch warning */}
            {isDuplicateDraft && (
              <div className="p-5 bg-orange-50 border border-orange-200 rounded-2xl space-y-3">
                <div className="flex items-start gap-2 text-orange-800">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-sm">Duplicate Bill Verified Mismatch Alert</h4>
                    <p className="text-xs mt-0.5">
                      Uniqueness Matcher verified that a bill corresponding to <strong>{draftBill.merchant}</strong> on <strong>{draftBill.date}</strong> with sum of <strong>{draftBill.currency}{draftBill.totalAmount.toFixed(2)}</strong> is already registered in structured folders.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 bg-white p-3 border border-orange-100 rounded-xl max-w-lg">
                  <span className="text-[10px] font-mono text-orange-600 font-bold bg-orange-100 px-1.5 py-0.5 rounded uppercase">Cabinet Status</span>
                  <p className="text-xs text-stone-600 font-medium leading-relaxed">
                    Duplicate tracking prevents uploading the identical receipt multiple times. Are you uploading a separate transaction?
                  </p>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={handleForceSaveDuplicate}
                    className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold rounded-lg transition"
                  >
                    Save as Separate Copy Anyway
                  </button>
                  <button
                    onClick={handleDraftDiscard}
                    className="px-3 py-2 bg-transparent text-stone-500 hover:text-stone-800 hover:bg-stone-100 text-xs font-semibold rounded-lg transition"
                  >
                    Cancel &amp; Discard
                  </button>
                </div>
              </div>
            )}

            <DigitalBill 
              bill={draftBill} 
              onSave={handleDraftSave} 
              onDelete={handleDraftDiscard} 
              isDraft={true} 
            />
          </div>
        )}

        {/* DEFAULT TAB VIEW NAVIGATION */}
        {!draftBill && (
          <div className="space-y-6">
                       {/* CABINET DIRECTORY TAB */}
            {activeTab === 'cabinet' && (
              <div className="space-y-6 animate-fade-in">

                <div className="w-full grid grid-cols-1 md:grid-cols-3 gap-8">
                
                {/* File tree explorer col */}
                <div className="md:col-span-1 h-full">
                  <FolderExplorer 
                    onSelectBill={setSelectedBillId} 
                    selectedBillId={selectedBillId || undefined} 
                    refreshTrigger={refreshTrigger} 
                  />
                </div>

                {/* Digitized receipt document details panel */}
                <div className="md:col-span-2">
                  {selectedBillDetails ? (
                    <DigitalBill 
                      bill={selectedBillDetails} 
                      isReadOnly={!!(selectedCabinetOwner && sharedCabinets.find(s => s.ownerEmail === selectedCabinetOwner)?.power === 'view')}
                      onSave={(updatedBill) => {
                        // Immediately update state and persistence to ensure no stale data flashes
                        const updatedBills = bills.map(b => b.id === updatedBill.id ? updatedBill : b);
                        setBills(updatedBills);
                        setLocalItem('digital_cabinet_bills', updatedBills, userEmail);
                        
                        triggerCatalogReset();
                        showBanner('success', 'Changes saved successfully to folders directory JSON format.');
                      }} 
                      onDelete={handleBillDeleted} 
                    />
                  ) : (
                    <div className="border border-stone-200 border-dashed rounded-3xl p-12 bg-white flex flex-col items-center justify-center text-center text-stone-400 min-h-[400px]">
                      <Inbox className="w-12 h-12 text-stone-300 mb-3" />
                      <h3 className="font-bold text-stone-800 text-sm">Folder Document View</h3>
                      <p className="text-xs text-stone-400 mt-1 max-w-sm mx-auto">
                        Your folders are empty, or no file was clicked. Select a bill node inside the organized tree navigation on the left to read its transcribed contents.
                      </p>
                      
                      {bills.length === 0 && (
                        <button
                          onClick={() => setActiveTab('upload')}
                          className="mt-6 px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 transition shadow"
                        >
                          Upload Receipt Now
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

              </div>
            </div>
          )}

            {/* PRODUCT MANUAL PRICING & LIVE LOOKUP TAB */}
            {activeTab === 'manual_entry' && (
              <div className="space-y-6 animate-fade-in max-w-5xl mx-auto">
                <CabinetPriceTrackerWidget 
                  userEmail={userEmail} 
                  bills={bills} 
                  onManualEntriesChanged={triggerCatalogReset} 
                  selectedCabinetOwner={selectedCabinetOwner}
                  isReadOnly={!!(selectedCabinetOwner && sharedCabinets.find(s => s.ownerEmail === selectedCabinetOwner)?.power === 'view')}
                />
              </div>
            )}
            {/* AI TELEMETRY COST & TOKEN TRACKER TAB */}
            {activeTab === 'cost' && isAdmin && (
              <div className="space-y-6">
                <AICostDashboard email={userEmail} />
              </div>
            )}

            {/* SUPPLIERS DIRECTORY CRUD MANAGEMENT TAB */}
            {activeTab === 'suppliers' && (
              <SuppliersManager onRefreshBills={triggerCatalogReset} />
            )}

            {/* CABINET SHARING MANAGER TAB */}
            {activeTab === 'sharing' && (
              <CabinetSharing 
                userEmail={userEmail} 
                activeCabinetOwner={selectedCabinetOwner} 
                onSwitchCabinet={(owner) => {
                  setSelectedCabinetOwner(owner);
                  if (owner) {
                    localStorage.setItem('selected_cabinet_owner', owner);
                  } else {
                    localStorage.removeItem('selected_cabinet_owner');
                  }
                  triggerCatalogReset();
                }}
              />
            )}

            {/* UNIT RATES TREND ANALYSIS TAB */}
            {activeTab === 'trends' && (
              <PriceTrendView 
                refreshTrigger={refreshTrigger} 
                userEmail={userEmail} 
                bills={bills} 
                selectedCabinetOwner={selectedCabinetOwner}
                isReadOnly={!!(selectedCabinetOwner && sharedCabinets.find(s => s.ownerEmail === selectedCabinetOwner)?.power === 'view')}
              />
            )}

            {/* AI CREDITS AND SUBSCRIPTION PLAN TAB */}
            {activeTab === 'credits' && (
              <div className="max-w-4xl mx-auto">
                <SubscriptionPanel 
                  credits={credits}
                  onRechargeComplete={(updated) => setCredits(updated)}
                  userId={userEmail}
                  refreshCredits={fetchCredits}
                />
              </div>
            )}

            {/* SCAN IMAGE UPLOADER CAPTURE TAB */}
            {activeTab === 'upload' && (
              <div className="max-w-2xl mx-auto space-y-6">
                <ScanUpload 
                  onScanSuccess={handleScanSuccess} 
                  userId={userEmail}
                  credits={credits} 
                />
                
                {/* Informative micro-card for standard guidance */}
                <div className="p-4 bg-stone-100 border border-stone-200 rounded-2xl flex items-start gap-2.5">
                  <HelpCircle className="w-5 h-5 text-stone-400 shrink-0 mt-0.5" />
                  <div className="text-xs text-stone-500 leading-relaxed font-sans">
                    <p className="font-bold text-stone-700 mb-0.5">Quick scanning guidelines:</p>
                    Ensure your receipt snapshot images are straight, have acceptable room lighting, and clearly display product rows alongside their prices. Gemini AI handles custom handwritten, checkout kiosk thermal registers, or digital PDF invoice slips alike.
                  </div>
                </div>
              </div>
            )}

            {/* APP BILINGUAL MANUAL / HELP TAB */}
            {activeTab === 'help' && (
              <HelpManual />
            )}

          </div>
        )}

          </>
        )}

      </main>
      
      {/* Footer credits bar */}
      <footer className="mt-16 border-t border-stone-200/60 bg-stone-50 text-stone-400 text-[10px] text-center py-6 font-mono tracking-tight shrink-0">
        BILL ORGANIZER SYSTEM v1.0.0 &bull; LOCAL DATABASE ENTIRELY OFF-LINE PERSISTED
      </footer>

    </div>
  );
}
