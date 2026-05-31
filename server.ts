/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import { Bill, BillItem, VirtualDirectory, VirtualFile, UserCredits, UserTransaction, UserProfile } from './src/types';

const app = express();
const PORT = 3000;

// Maximum request body size for handled image uploads
app.use(express.json({ limit: '15mb' }));

const DATA_DIR = path.join(process.cwd(), 'data');
const ORG_DIR = path.join(DATA_DIR, 'organized');
const IMAGES_DIR = path.join(DATA_DIR, 'images');
const DB_FILE = path.join(DATA_DIR, 'database.json');
const COST_FILE = path.join(DATA_DIR, 'ai_cost_logs.json');
const SUPPLIERS_FILE = path.join(DATA_DIR, 'suppliers.json');
const CREDITS_FILE = path.join(DATA_DIR, 'user_credits.json');
const PROFILES_FILE = path.join(DATA_DIR, 'user_profiles.json');

// Get the full credits database map
function getCreditsMap(): Record<string, UserCredits> {
  if (!fs.existsSync(CREDITS_FILE)) {
    return {};
  }
  try {
    return JSON.parse(fs.readFileSync(CREDITS_FILE, 'utf8'));
  } catch (err) {
    console.error("Error reading credits file:", err);
    return {};
  }
}

// Save the full credits database map
function saveCreditsMap(map: Record<string, UserCredits>) {
  try {
    fs.writeFileSync(CREDITS_FILE, JSON.stringify(map, null, 2), 'utf8');
  } catch (err) {
    console.error("Error writing credits file:", err);
  }
}

// Get the full profiles database map
function getProfilesMap(): Record<string, UserProfile> {
  if (!fs.existsSync(PROFILES_FILE)) {
    return {};
  }
  try {
    return JSON.parse(fs.readFileSync(PROFILES_FILE, 'utf8'));
  } catch (err) {
    console.error("Error reading profiles file:", err);
    return {};
  }
}

// Save the full profiles database map
function saveProfilesMap(map: Record<string, UserProfile>) {
  try {
    fs.writeFileSync(PROFILES_FILE, JSON.stringify(map, null, 2), 'utf8');
  } catch (err) {
    console.error("Error writing profiles file:", err);
  }
}

// Retrieve or create credits balance and transactions list for a user (gives 50 credits on join)
function getUserCredits(userId: string): UserCredits {
  const map = getCreditsMap();
  if (!map[userId]) {
    map[userId] = {
      userId,
      balance: 50.0, // give 50 credits for free to all newly joined users
      transactions: [
        {
          id: `tx_join_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          type: 'free_joining',
          amount: 50.0,
          description: 'Standard Joining Bonus (Free)',
          timestamp: new Date().toISOString()
        }
      ]
    };
    saveCreditsMap(map);
  }
  return map[userId];
}

// Modify user credits with a new transaction
function updateUserCredits(
  userId: string, 
  balanceChange: number, 
  type: 'recharge' | 'ai_deduction', 
  description: string
): UserCredits {
  const map = getCreditsMap();
  const user = getUserCredits(userId); // will automatically create with 50 credits if missing
  user.balance = Number((user.balance + balanceChange).toFixed(6));
  user.transactions.push({
    id: `tx_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    type,
    amount: balanceChange,
    description,
    timestamp: new Date().toISOString()
  });
  map[userId] = user;
  saveCreditsMap(map);
  return user;
}

// Initialize folder structure
function initDirectories() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(ORG_DIR)) fs.mkdirSync(ORG_DIR, { recursive: true });
  if (!fs.existsSync(IMAGES_DIR)) fs.mkdirSync(IMAGES_DIR, { recursive: true });
  
  if (!fs.existsSync(DB_FILE)) {
    // Seed with high-quality sample data demonstrating name variations, item matching, and price fluctuations
    const sampleBills: Bill[] = [
      {
        id: 'bill_sample_1',
        merchant: 'Whole Foods Market',
        date: '2026-05-10',
        totalAmount: 1720.82,
        currency: '₹',
        tax: 152.00,
        description: 'Premium organic whole milk, berries and dark ground coffee beans.',
        scannedAt: new Date(Date.now() - 16 * 24 * 3600 * 1000).toISOString(),
        fingerprint: 'wholefoods_2026-05-10_1720.82',
        items: [
          { name: 'Organic Whole Milk', quantity: 1, rate: 450.00, discount: 0, totalPrice: 450.00 },
          { name: 'Arabica Ground Coffee', quantity: 1, rate: 890.00, discount: 0, totalPrice: 890.00 },
          { name: 'Fresh Organic Strawberries', quantity: 1, rate: 228.82, discount: 0, totalPrice: 228.82 },
          { name: 'Avocado (Large)', quantity: 3, rate: 50.00, discount: 0, totalPrice: 150.00 }
        ]
      },
      {
        id: 'bill_sample_2',
        merchant: 'Target Store',
        date: '2026-05-15',
        totalAmount: 2450.00,
        currency: '₹',
        tax: 220.00,
        description: 'Monthly pantry restocking and basic cleaning amenities.',
        scannedAt: new Date(Date.now() - 11 * 24 * 3600 * 1000).toISOString(),
        fingerprint: 'target_2026-05-15_2450.00',
        items: [
          { name: 'Organic Whole Milk', quantity: 2, rate: 430.00, discount: 0, totalPrice: 860.00 },
          { name: 'Arabica Ground Coffee', quantity: 1, rate: 840.00, discount: 0, totalPrice: 840.00 },
          { name: 'Paper Towels 6-Pack', quantity: 1, rate: 530.00, discount: 0, totalPrice: 530.00 }
        ]
      },
      {
        id: 'bill_sample_3',
        merchant: 'Whole Foods Market',
        date: '2026-05-20',
        totalAmount: 2145.00,
        currency: '₹',
        tax: 185.00,
        description: 'Refill of organic greens, strawberry punnets, and coffee blend.',
        scannedAt: new Date(Date.now() - 6 * 24 * 3600 * 1000).toISOString(),
        fingerprint: 'wholefoods_2026-05-20_2145.00',
        items: [
          { name: 'Organic Whole Milk', quantity: 1, rate: 490.00, discount: 0, totalPrice: 490.00 },
          { name: 'Arabica Ground Coffee', quantity: 1, rate: 940.00, discount: 0, totalPrice: 940.00 },
          { name: 'Fresh Organic Strawberries', quantity: 2, rate: 260.05, discount: 0, totalPrice: 520.10 },
          { name: 'Organic Baby Spinach', quantity: 1, rate: 194.90, discount: 0, totalPrice: 194.90 }
        ]
      },
      {
        id: 'bill_sample_4',
        merchant: 'Trader Joe\'s',
        date: '2026-05-25',
        totalAmount: 649.00,
        currency: '₹',
        tax: 49.00,
        description: 'Midweek essential groceries check.',
        scannedAt: new Date(Date.now() - 1 * 24 * 3600 * 1000).toISOString(),
        fingerprint: 'traderjoes_2026-05-25_649.00',
        items: [
          { name: 'Organic Whole Milk', quantity: 1, rate: 420.00, discount: 0, totalPrice: 420.00 },
          { name: 'Fresh Organic Strawberries', quantity: 1, rate: 180.00, discount: 0, totalPrice: 180.00 }
        ]
      }
    ];
    fs.writeFileSync(DB_FILE, JSON.stringify(sampleBills, null, 2), 'utf8');
    
    // Create actual folder structures and write files for the seeded data
    sampleBills.forEach(bill => {
      saveBillToFilesystem(bill);
    });
  }

  // Seed AI Cost logs if not present to match the initial database setup
  if (!fs.existsSync(COST_FILE)) {
    const seedLogs = [
      {
        id: "log_seed_1",
        timestamp: new Date(Date.now() - 16 * 24 * 3600 * 1000).toISOString(),
        model: "gemini-3.5-flash",
        promptTokens: 1890,
        candidatesTokens: 640,
        totalTokens: 2530,
        costUSD: 0.00033375,
        costINR: 0.027868,
        status: "success",
        action: "Digitization of Whole Foods Market receipt"
      },
      {
        id: "log_seed_2",
        timestamp: new Date(Date.now() - 11 * 24 * 3600 * 1000).toISOString(),
        model: "gemini-3.5-flash",
        promptTokens: 1740,
        candidatesTokens: 510,
        totalTokens: 2250,
        costUSD: 0.00028350,
        costINR: 0.023672,
        status: "success",
        action: "Digitization of Target Store receipt"
      },
      {
        id: "log_seed_3",
        timestamp: new Date(Date.now() - 6 * 24 * 3600 * 1000).toISOString(),
        model: "gemini-3.5-flash",
        promptTokens: 1950,
        candidatesTokens: 680,
        totalTokens: 2630,
        costUSD: 0.00035025,
        costINR: 0.029246,
        status: "success",
        action: "Digitization of Whole Foods Market receipt"
      },
      {
        id: "log_seed_4",
        timestamp: new Date(Date.now() - 1 * 24 * 3600 * 1000).toISOString(),
        model: "gemini-3.5-flash",
        promptTokens: 1510,
        candidatesTokens: 420,
        totalTokens: 1930,
        costUSD: 0.00023925,
        costINR: 0.019977,
        status: "success",
        action: "Digitization of Trader Joe's receipt"
      },
      {
        id: "log_seed_5",
        timestamp: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
        model: "gemini-3.5-flash",
        promptTokens: 1650,
        candidatesTokens: 0,
        totalTokens: 1650,
        costUSD: 0.00012375,
        costINR: 0.010333,
        status: "failure",
        errorMessage: "503 High demand spike: Service temporarily unavailable",
        action: "OCR Document Analyze Retry"
      }
    ];
    fs.writeFileSync(COST_FILE, JSON.stringify(seedLogs, null, 2), 'utf8');
  }
}

// Dynamic user retriever extracting email / ID from Cookies, Headers, or Query / Body arguments
function getRequestUser(req: express.Request): string {
  // Check Cookie
  const cookieHeader = req.headers.cookie || '';
  const match = cookieHeader.match(/(?:^|; )user_email=([^;]*)/);
  if (match) {
    const email = decodeURIComponent(match[1]).trim().toLowerCase();
    if (email) return email;
  }
  // Check header
  const headerEmail = req.headers['x-user-email'] || req.headers['x-user-id'];
  if (headerEmail && typeof headerEmail === 'string') {
    const email = headerEmail.trim().toLowerCase();
    if (email) return email;
  }
  // Check query/body
  const queryUserId = req.query.userId || req.body?.userId;
  if (queryUserId && typeof queryUserId === 'string') {
    const email = queryUserId.trim().toLowerCase();
    if (email) return email;
  }
  const queryEmail = req.query.email || req.body?.email;
  if (queryEmail && typeof queryEmail === 'string') {
    const email = queryEmail.trim().toLowerCase();
    if (email) return email;
  }
  return 'default_user';
}

const SHARES_FILE = path.join(DATA_DIR, 'shares.json');

export interface ShareEntry {
  ownerEmail: string;
  sharedWithEmail: string;
  power: 'view' | 'full';
}

function getShares(): ShareEntry[] {
  if (!fs.existsSync(SHARES_FILE)) {
    return [];
  }
  try {
    return JSON.parse(fs.readFileSync(SHARES_FILE, 'utf8'));
  } catch (e) {
    return [];
  }
}

function saveShares(shares: ShareEntry[]) {
  try {
    fs.writeFileSync(SHARES_FILE, JSON.stringify(shares, null, 2), 'utf8');
  } catch (e) {
    console.error("Error writing shares file:", e);
  }
}

function verifyCabinetAccess(req: express.Request, res: express.Response, requireWrite: boolean = false): string | null {
  const authUser = getRequestUser(req);
  
  let headerOwner = req.headers['x-cabinet-owner'] as string || req.query.cabinetOwner as string || req.body?.cabinetOwner as string;
  if (headerOwner) {
    headerOwner = headerOwner.trim().toLowerCase();
  }

  // If no owner is specified or owner is the authenticated user, proceed isolated
  if (!headerOwner || headerOwner === authUser) {
    return authUser;
  }

  // Otherwise, guest wants to work on headerOwner's cabinet.
  // Validate that headerOwner has shared access with authUser
  const shares = getShares();
  const share = shares.find(s => 
    s.ownerEmail.trim().toLowerCase() === headerOwner && 
    s.sharedWithEmail.trim().toLowerCase() === authUser
  );

  if (!share) {
    res.status(403).json({ error: 'Access Denied: This digital cabinet has not been shared with you.' });
    return null;
  }

  if (requireWrite && share.power !== 'full') {
    res.status(403).json({ error: 'Access Denied: You only have viewing power for this digital cabinet. Editing is restricted.' });
    return null;
  }

  return headerOwner;
}

function getUserDBPath(userId: string): string {
  if (!userId || userId === 'default_user') {
    return DB_FILE;
  }
  const safeName = userId.replace(/[^a-zA-Z0-9_\-\.]/g, '_');
  return path.join(DATA_DIR, `database_${safeName}.json`);
}

function getUserSuppliersPath(userId: string): string {
  if (!userId || userId === 'default_user') {
    return SUPPLIERS_FILE;
  }
  const safeName = userId.replace(/[^a-zA-Z0-9_\-\.]/g, '_');
  return path.join(DATA_DIR, `suppliers_${safeName}.json`);
}

function getUserOrgDir(userId: string): string {
  if (!userId || userId === 'default_user') {
    return ORG_DIR;
  }
  const safeName = userId.replace(/[^a-zA-Z0-9_\-\.]/g, '_');
  return path.join(DATA_DIR, 'organized', safeName);
}

// Function to safely save/write a bill to physical folders on disk e.g. data/organized/MerchantName/Date/bill_id.json
function saveBillToFilesystem(bill: Bill, userId?: string) {
  try {
    // Sanitize merchant name and date for physical directories
    const merchantStr = String(bill.merchant || 'Unspecified Supplier').trim();
    const sanitizedMerchant = merchantStr.replace(/[^a-zA-Z0-9_\-\s]/g, '').trim() || 'Unspecified Supplier';
    const dateStr = String(bill.date || '').trim();
    const sanitizedDate = dateStr.replace(/[^0-9\-]/g, '').trim() || 'unknown-date';
    
    const userOrgDir = getUserOrgDir(userId || 'default_user');
    const merchantDir = path.join(userOrgDir, sanitizedMerchant);
    const dateDir = path.join(merchantDir, sanitizedDate);
    
    if (!fs.existsSync(userOrgDir)) fs.mkdirSync(userOrgDir, { recursive: true });
    if (!fs.existsSync(merchantDir)) fs.mkdirSync(merchantDir, { recursive: true });
    if (!fs.existsSync(dateDir)) fs.mkdirSync(dateDir, { recursive: true });
    
    const billFile = path.join(dateDir, `${bill.id}.json`);
    fs.writeFileSync(billFile, JSON.stringify(bill, null, 2), 'utf8');
  } catch (err) {
    console.error("Robust error handling in saveBillToFilesystem:", err);
  }
}

// Function to delete from nested physical folders
function deleteBillFromFilesystem(bill: Bill, userId?: string) {
  try {
    const merchantStr = String(bill.merchant || 'Unspecified Supplier').trim();
    const sanitizedMerchant = merchantStr.replace(/[^a-zA-Z0-9_\-\s]/g, '').trim() || 'Unspecified Supplier';
    const dateStr = String(bill.date || '').trim();
    const sanitizedDate = dateStr.replace(/[^0-9\-]/g, '').trim() || 'unknown-date';
    const userOrgDir = getUserOrgDir(userId || 'default_user');
    const billFile = path.join(userOrgDir, sanitizedMerchant, sanitizedDate, `${bill.id}.json`);
    
    if (fs.existsSync(billFile)) {
      fs.unlinkSync(billFile);
    }
    
    // Clean up empty directories
    const dateDir = path.join(userOrgDir, sanitizedMerchant, sanitizedDate);
    if (fs.existsSync(dateDir) && fs.readdirSync(dateDir).length === 0) {
      fs.rmdirSync(dateDir);
    }
    const merchantDir = path.join(userOrgDir, sanitizedMerchant);
    if (fs.existsSync(merchantDir) && fs.readdirSync(merchantDir).length === 0) {
      fs.rmdirSync(merchantDir);
    }
  } catch (err) {
    console.error("Robust error handling in deleteBillFromFilesystem:", err);
  }
}

initDirectories();

// Get the Gemini Client lazily inside functions
let aiClient: GoogleGenAI | null = null;
function getAI() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY environment variable is missing. Configure it in Settings > Secrets to enable smart uploads.");
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

// Telemetry helper to log cost and token usage for AI functions
function logAICall(
  model: string,
  status: 'success' | 'failure',
  promptTokens: number,
  candidatesTokens: number,
  errorMessage?: string,
  action?: string
) {
  try {
    const logs: any[] = fs.existsSync(COST_FILE) 
      ? JSON.parse(fs.readFileSync(COST_FILE, 'utf8')) 
      : [];
      
    // Pricing calculation
    // rate for gemini-3.5-flash & gemini-3.1-flash-lite:
    // Prompt (Input): $0.075 per 1,000,000 tokens ($0.000000075 / token)
    // Candidate (Output): $0.30 per 1,000,000 tokens ($0.0000003 / token)
    const promptRate = 0.075 / 1000000;
    const candidateRate = 0.30 / 1000000;
    
    const costUSD = (promptTokens * promptRate) + (candidatesTokens * candidateRate);
    const costINR = costUSD * 83.5; // Steady USD to INR exchange rate calculation
    
    const newLog = {
      id: `ai_log_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      timestamp: new Date().toISOString(),
      model: model || 'gemini-3.5-flash',
      promptTokens: Number(promptTokens || 0),
      candidatesTokens: Number(candidatesTokens || 0),
      totalTokens: Math.max(0, Number(promptTokens || 0) + Number(candidatesTokens || 0)),
      costUSD: Number(Number(costUSD || 0).toFixed(8)),
      costINR: Number(Number(costINR || 0).toFixed(6)),
      status,
      errorMessage: errorMessage || null,
      action: action || 'Digitization Scan Query'
    };
    
    logs.push(newLog);
    fs.writeFileSync(COST_FILE, JSON.stringify(logs, null, 2), 'utf8');
    console.log(`[Telemetry] Recorded AI call for key ${model}. Mode: ${status}. Cost: $${costUSD.toFixed(6)} (INR ${costINR.toFixed(4)})`);
  } catch (err) {
    console.error("Failed to append AI call telemetry log item:", err);
  }
}

// Resilient wrapper for Gemini content generation with retry and model fallback capabilities
async function generateContentWithRetry(ai: any, params: any, maxAttempts = 4): Promise<any> {
  let attempt = 1;
  let delay = 1500; // ms
  
  while (attempt <= maxAttempts) {
    try {
      console.log(`[Gemini API] Requesting content with model ${params.model} (attempt ${attempt}/${maxAttempts})...`);
      const response = await ai.models.generateContent(params);
      if (response) {
        response._modelUsed = params.model;
      }
      return response;
    } catch (error: any) {
      const errorMsg = error?.message || String(error);
      const isTransient = errorMsg.includes('503') || 
                          errorMsg.includes('UNAVAILABLE') || 
                          errorMsg.includes('high demand') || 
                          errorMsg.includes('500') ||
                          errorMsg.includes('429') ||
                          errorMsg.includes('RESOURCE_EXHAUSTED');
      
      console.error(`[Gemini API] Attempt ${attempt} failed: ${errorMsg}`);
      
      if (attempt === maxAttempts) {
        // Fallback model check on transient error
        if (params.model === 'gemini-3.5-flash' && isTransient) {
          console.warn(`[Gemini API] Primary model 'gemini-3.5-flash' ran into demand limits. Trying one last fallback attempt with 'gemini-3.1-flash-lite'...`);
          try {
            const fallbackResponse = await ai.models.generateContent({
              ...params,
              model: 'gemini-3.1-flash-lite'
            });
            if (fallbackResponse) {
              fallbackResponse._modelUsed = 'gemini-3.1-flash-lite';
            }
            return fallbackResponse;
          } catch (fallbackError: any) {
            console.error(`[Gemini API] Fallback model 'gemini-3.1-flash-lite' also failed: ${fallbackError?.message || String(fallbackError)}`);
            throw fallbackError;
          }
        }
        throw error;
      }
      
      if (!isTransient) {
        throw error;
      }
      
      console.log(`[Gemini API] Retrying in ${delay}ms due to transient error...`);
      await new Promise(resolve => setTimeout(resolve, delay));
      delay *= 2; // exponential backoff
      attempt++;
    }
  }
}

// Read database file
function readDB(userId?: string): Bill[] {
  const file = getUserDBPath(userId || 'default_user');
  let bills: Bill[] = [];
  try {
    if (fs.existsSync(file)) {
      const raw = fs.readFileSync(file, 'utf8');
      bills = JSON.parse(raw);
    }
  } catch (e) {
    console.error(`Error reading database file at ${file}`, e);
  }

  // Seeding/initializing brand new user for the first time with an empty array (no supplier data or default bills loaded)
  if (bills.length === 0 && userId && userId !== 'default_user' && file !== DB_FILE) {
    console.log(`Initializing user database for ${userId} with no default supplier data/bills.`);
    try {
      fs.writeFileSync(file, JSON.stringify([], null, 2), 'utf8');
      bills = [];
    } catch (saveErr) {
      console.error(`Failed to initialize database file for user ${userId}`, saveErr);
    }
  }

  return bills;
}

// Write database file
function writeDB(data: Bill[], userId?: string) {
  const file = getUserDBPath(userId || 'default_user');
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
}

// Read or initialize suppliers file
function readSuppliers(userId?: string): string[] {
  const file = getUserSuppliersPath(userId || 'default_user');
  try {
    if (fs.existsSync(file)) {
      const raw = fs.readFileSync(file, 'utf8');
      return JSON.parse(raw);
    }
  } catch (e) {
    console.error(`Error reading suppliers file at ${file}`, e);
  }

  // Initialize supplier directory under user space if absent - start with no previous supplier data for first-time users
  if (userId && userId !== 'default_user' && file !== SUPPLIERS_FILE) {
    try {
      fs.writeFileSync(file, JSON.stringify([], null, 2), 'utf8');
      return [];
    } catch (err) {
      console.error(`Error seeding empty suppliers file for ${userId}`, err);
    }
  }

  const bills = readDB(userId);
  const merchants = [...new Set(bills.map(b => b.merchant).filter(Boolean))].sort();
  try {
    fs.writeFileSync(file, JSON.stringify(merchants, null, 2), 'utf8');
  } catch (err) {
    console.error("Error writing initial suppliers file", err);
  }
  return merchants;
}

function writeSuppliers(data: string[], userId?: string) {
  const file = getUserSuppliersPath(userId || 'default_user');
  try {
    const sorted = [...new Set(data)].sort();
    fs.writeFileSync(file, JSON.stringify(sorted, null, 2), 'utf8');
  } catch (err) {
    console.error(`Error writing suppliers file at ${file}`, err);
  }
}

function getUserManualPricesPath(userId: string): string {
  if (!userId || userId === 'default_user') {
    return path.join(DATA_DIR, 'manual_prices_default.json');
  }
  const safeName = userId.replace(/[^a-zA-Z0-9_\-\.]/g, '_');
  return path.join(DATA_DIR, `manual_prices_${safeName}.json`);
}

function readManualPrices(userId?: string): any[] {
  const file = getUserManualPricesPath(userId || 'default_user');
  try {
    if (fs.existsSync(file)) {
      const raw = fs.readFileSync(file, 'utf8');
      return JSON.parse(raw);
    }
  } catch (e) {
    console.error(`Error reading manual prices file at ${file}`, e);
  }
  return [];
}

function writeManualPrices(data: any[], userId?: string) {
  const file = getUserManualPricesPath(userId || 'default_user');
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
  } catch (e) {
    console.error(`Error writing manual prices at ${file}:`, e);
  }
}

// Create a helper mapping for duplicate checking
function generateFingerprint(merchant: string, date: string, total: number): string {
  const cleanMerchant = merchant.toLowerCase().replace(/[^a-z0-9]/g, '');
  return `${cleanMerchant}_${date}_${parseFloat(total.toString()).toFixed(2)}`;
}

// API endpoints to manage sharing permissions
// GET my share list (whom I have shared with)
app.get('/api/shares/my-shares', (req, res) => {
  try {
    const authUser = getRequestUser(req);
    if (authUser === 'default_user') {
      return res.json([]);
    }
    const shares = getShares();
    const myShares = shares.filter(s => s.ownerEmail === authUser);
    res.json(myShares);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Error fetching shares' });
  }
});

// GET list of cabinets shared with me (whose cabinets can I access)
app.get('/api/shares/shared-with-me', (req, res) => {
  try {
    const authUser = getRequestUser(req);
    if (authUser === 'default_user') {
      return res.json([]);
    }
    const shares = getShares();
    const sharedWithMe = shares.filter(s => s.sharedWithEmail === authUser);
    res.json(sharedWithMe);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Error fetching shared cabinets' });
  }
});

// POST to add/update a share permission
app.post('/api/shares/add', (req, res) => {
  try {
    const authUser = getRequestUser(req);
    if (authUser === 'default_user') {
      return res.status(403).json({ error: 'Please log in first before sharing.' });
    }
    const { sharedWithEmail, power } = req.body;
    if (!sharedWithEmail || !sharedWithEmail.trim()) {
      return res.status(400).json({ error: 'Missing sharedWithEmail parameter' });
    }
    if (!power || !['view', 'full'].includes(power)) {
      return res.status(400).json({ error: 'Power must be either "view" or "full"' });
    }

    const cleanSharedEmail = sharedWithEmail.trim().toLowerCase();
    
    // Check if sharing with oneself
    if (cleanSharedEmail === authUser) {
      return res.status(400).json({ error: 'You do not need to share a cabinet with yourself!' });
    }

    const shares = getShares();
    let updated = false;
    for (const s of shares) {
      if (s.ownerEmail === authUser && s.sharedWithEmail === cleanSharedEmail) {
        s.power = power;
        updated = true;
        break;
      }
    }
    if (!updated) {
      shares.push({
        ownerEmail: authUser,
        sharedWithEmail: cleanSharedEmail,
        power
      });
    }

    saveShares(shares);
    res.json({ success: true, shares: shares.filter(s => s.ownerEmail === authUser) });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to add share permission' });
  }
});

// POST to remove shared access
app.post('/api/shares/remove', (req, res) => {
  try {
    const authUser = getRequestUser(req);
    if (authUser === 'default_user') {
      return res.status(403).json({ error: 'Please log in first' });
    }
    const { sharedWithEmail } = req.body;
    if (!sharedWithEmail || !sharedWithEmail.trim()) {
      return res.status(400).json({ error: 'Missing sharedWithEmail parameter' });
    }

    const cleanSharedEmail = sharedWithEmail.trim().toLowerCase();
    let shares = getShares();
    shares = shares.filter(s => !(s.ownerEmail === authUser && s.sharedWithEmail === cleanSharedEmail));
    saveShares(shares);
    res.json({ success: true, shares: shares.filter(s => s.ownerEmail === authUser) });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to remove share permission' });
  }
});

// API endpoint to return all logged bills
app.get('/api/bills', (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  const userId = verifyCabinetAccess(req, res, false);
  if (!userId) return;
  const bills = readDB(userId);
  res.json(bills);
});

// API endpoint to retrieve or create user credits
app.get('/api/credits', (req, res) => {
  try {
    const authUser = getRequestUser(req);
    const requestedUserId = req.query.userId as string;
    if (!requestedUserId) {
      return res.status(400).json({ error: 'Missing userId parameter' });
    }
    // Enforce isolation: users can only check their own credits
    if (authUser === 'default_user' || authUser !== requestedUserId.trim().toLowerCase()) {
      return res.status(403).json({ error: 'Access Denied: You can only query your own credits.' });
    }
    const user = getUserCredits(requestedUserId.trim().toLowerCase());
    res.json(user);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to retrieve user credits' });
  }
});

// API endpoint to recharge user credits with standard amounts: 50, 100, 200, 400 INR
app.post('/api/credits/recharge', (req, res) => {
  try {
    const { userId, amount } = req.body;
    if (!userId) {
      return res.status(400).json({ error: 'Missing userId in request body' });
    }
    const authUser = getRequestUser(req);
    // Enforce isolation: users can only recharge their own credits
    if (authUser === 'default_user' || authUser !== userId.trim().toLowerCase()) {
      return res.status(403).json({ error: 'Access Denied: You can only recharge your own credits.' });
    }
    const parsedAmount = Number(amount);
    if (![50, 100, 200, 400].includes(parsedAmount)) {
      return res.status(400).json({ error: 'Invalid recharge amount. Allowed amounts: 50, 100, 200, 400' });
    }
    const updatedUser = updateUserCredits(userId.trim().toLowerCase(), parsedAmount, 'recharge', `Recharged Rs. ${parsedAmount}`);
    res.json({ success: true, user: updatedUser });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Recharge failed' });
  }
});

// API login endpoint (creates profile on first login with isFirstTime = true)
app.post('/api/user/login', (req, res) => {
  try {
    const { email, isGoogle } = req.body;
    if (!email || !email.trim()) {
      return res.status(400).json({ error: 'Email parameter is required.' });
    }
    const cleanEmail = email.trim().toLowerCase();
    
    const profiles = getProfilesMap();
    let profile = profiles[cleanEmail];
    
    // Check if it's the default admin
    const isAdmin = cleanEmail === 'ranjan.bihar.india@gmail.com';
    
    if (!profile) {
      profile = {
        email: cleanEmail,
        shopName: isGoogle ? 'My Shop' : '',
        address: isGoogle ? 'Google Authenticated' : '',
        whatsappNumber: isGoogle ? 'Not Provided' : '',
        isFirstTime: isGoogle ? false : true
      };
      profiles[cleanEmail] = profile;
      saveProfilesMap(profiles);
    } else {
      // If profile already exists and has details, ensure isFirstTime is set to false
      if (profile.shopName && profile.shopName.trim() !== '') {
        profile.isFirstTime = false;
      } else if (isGoogle) {
        // Auto-fill for existing empty profiles on Google Login
        profile.shopName = 'My Shop';
        profile.address = 'Google Authenticated';
        profile.whatsappNumber = 'Not Provided';
        profile.isFirstTime = false;
        profiles[cleanEmail] = profile;
        saveProfilesMap(profiles);
      }
    }
    
    // Ensure credits exist (creates 50 free credits on joining)
    const credits = getUserCredits(cleanEmail);
    
    res.json({
      success: true,
      profile,
      credits,
      isAdmin
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Login failed' });
  }
});

// Update profile details
app.post('/api/user/profile', (req, res) => {
  try {
    const { email, shopName, address, whatsappNumber } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'Email parameter is required.' });
    }
    const cleanEmail = email.trim().toLowerCase();
    const profiles = getProfilesMap();
    let profile = profiles[cleanEmail];
    
    if (!profile) {
      profile = {
        email: cleanEmail,
        shopName: '',
        address: '',
        whatsappNumber: '',
        isFirstTime: true
      };
    }
    
    profile.shopName = (shopName || '').trim();
    profile.address = (address || '').trim();
    profile.whatsappNumber = (whatsappNumber || '').trim();
    profile.isFirstTime = false; // no longer first time
    
    profiles[cleanEmail] = profile;
    saveProfilesMap(profiles);
    
    res.json({
      success: true,
      profile
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Updating profile failed' });
  }
});

// API endpoint to retrieve AI cost and token telemetry summaries
app.get('/api/ai-cost', (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  try {
    const userEmail = getRequestUser(req);
    if (userEmail.trim().toLowerCase() !== 'ranjan.bihar.india@gmail.com') {
      return res.status(403).json({ error: 'Access Denied: The power to use AI Telemetry is with the Admin (ranjan.bihar.india@gmail.com) only.' });
    }

    const logs: any[] = fs.existsSync(COST_FILE) 
      ? JSON.parse(fs.readFileSync(COST_FILE, 'utf8')) 
      : [];
      
    // Calculate telemetry summaries
    let totalCalls = logs.length;
    let successCalls = 0;
    let failureCalls = 0;
    let totalPromptTokens = 0;
    let totalCandidatesTokens = 0;
    let totalTokens = 0;
    let totalCostUSD = 0;
    let totalCostINR = 0;
    
    const modelCounts: { [key: string]: number } = {};
    const modelCosts: { [key: string]: number } = {};
    
    logs.forEach(log => {
      if (log.status === 'success') {
        successCalls++;
      } else {
        failureCalls++;
      }
      totalPromptTokens += (log.promptTokens || 0);
      totalCandidatesTokens += (log.candidatesTokens || 0);
      totalTokens += (log.totalTokens || 0);
      totalCostUSD += (log.costUSD || 0);
      totalCostINR += (log.costINR || 0);
      
      const m = log.model || 'unknown';
      modelCounts[m] = (modelCounts[m] || 0) + 1;
      modelCosts[m] = (modelCosts[m] || 0) + (log.costUSD || 0);
    });
    
    res.json({
      summary: {
        totalCalls,
        successCalls,
        failureCalls,
        totalPromptTokens,
        totalCandidatesTokens,
        totalTokens,
        totalCostUSD: Number(totalCostUSD.toFixed(10)),
        totalCostINR: Number(totalCostINR.toFixed(8)),
        avgCostUSD: totalCalls > 0 ? Number((totalCostUSD / totalCalls).toFixed(10)) : 0,
        avgCostINR: totalCalls > 0 ? Number((totalCostINR / totalCalls).toFixed(8)) : 0,
        modelCounts,
        modelCosts
      },
      logs: logs.slice().reverse() // Newest first
    });
  } catch (err: any) {
    console.error("Telemetry summary generation error:", err);
    res.status(500).json({ error: 'Failed to retrieve AI cost telemetry' });
  }
});

// API endpoint to flush telemetry logs
app.post('/api/ai-cost/reset', (req, res) => {
  try {
    const userEmail = getRequestUser(req);
    if (userEmail.trim().toLowerCase() !== 'ranjan.bihar.india@gmail.com') {
      return res.status(403).json({ error: 'Access Denied: The power to reset AI Telemetry resides with the Admin (ranjan.bihar.india@gmail.com) only.' });
    }

    fs.writeFileSync(COST_FILE, JSON.stringify([], null, 2), 'utf8');
    res.json({ success: true, message: 'Telemetry logs cleared successfully' });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to reset telemetry logs' });
  }
});

// Serve scanned bill images
app.get('/api/bills/image/:id', (req, res) => {
  const bId = req.params.id;
  // Safety check on filename
  if (/[^a-zA-Z0-9_\-]/.test(bId)) {
    return res.status(400).json({ error: 'Invalid bill ID format' });
  }
  
  // Enforce isolation - ensure the requesting user owns or has access to this cabinet's bill ID
  const authUser = getRequestUser(req);
  const targetOwner = verifyCabinetAccess(req, res, false);
  if (!targetOwner) return; // Response already handled if forbidden

  const userBills = readDB(targetOwner);
  const ownsBill = (authUser === 'ranjan.bihar.india@gmail.com') || (targetOwner === authUser) || userBills.some(b => b.id === bId);
  if (!ownsBill) {
    return res.status(403).json({ error: 'Access Denied: You do not have permission to view this image.' });
  }

  const imagePathJpg = path.join(IMAGES_DIR, `${bId}.jpg`);
  const imagePathPng = path.join(IMAGES_DIR, `${bId}.png`);
  
  if (fs.existsSync(imagePathJpg)) {
    res.setHeader('Content-Type', 'image/jpeg');
    return fs.createReadStream(imagePathJpg).pipe(res);
  } else if (fs.existsSync(imagePathPng)) {
    res.setHeader('Content-Type', 'image/png');
    return fs.createReadStream(imagePathPng).pipe(res);
  } else {
    return res.status(404).json({ error: 'Bill image not found' });
  }
});

// API route to scan and parse a receipt/bill using Gemini
app.post('/api/bills/analyze', async (req, res) => {
  try {
    const { image, mimeType, forceSave, userId: reqUserId } = req.body;
    
    if (!image || !mimeType) {
      return res.status(400).json({ error: 'Missing image or mimeType in request body' });
    }

    const authUser = getRequestUser(req);
    // Enforce shared cabinet isolation: scanning/writing to cabinet requires "full power"
    const userId = verifyCabinetAccess(req, res, true);
    if (!userId) return; // Response handled by helper
    
    const userCredits = getUserCredits(userId);
    if (userCredits.balance <= 0) {
      return res.status(402).json({ 
        error: `Insufficient AI credits! Your balance is: ${userCredits.balance.toFixed(2)} credits. Please recharge under the AI Credits tab to continue.` 
      });
    }
    
    // Lazily spin up the Gemini client
    let ai;
    try {
      ai = getAI();
    } catch (e: any) {
      return res.status(403).json({ error: e.message });
    }
    
    // Clean up base64 prefix if present
    let rawBase64 = image;
    if (image.includes('base64,')) {
      rawBase64 = image.split('base64,')[1];
    }
    
    const imagePart = {
      inlineData: {
        mimeType: mimeType,
        data: rawBase64,
      }
    };
    
    const textPart = {
      text: `Analyze this receipt image meticulously and extract its billing details.
Return a structured JSON with:
1. merchant (string): Clean name of the store or merchant, e.g. "Whole Foods Market", "Walmart", "Starbucks".
2. date (string): Raw date parsed formatted exactly as YYYY-MM-DD. Use today's date ${new Date().toISOString().split('T')[0]} only if absolutely no date is present.
3. totalAmount (number): Total grand sum paid on the receipt.
4. currency (string): Currency symbol found, e.g., "₹", "$", "€", "£". Default to "₹" if scanned in India or currency symbol is unclear.
5. tax (number): Total tax amount or 0 if not found.
6. invoiceNumber (string): Optional invoice number, bill number, reference number, or receipt ID if clearly visible, otherwise empty.
7. description (string): A precise, meaningful, and elegant summary description of the bill (e.g. "Purchase of organic whole milk, coffee, strawberries and avocado at Whole Foods Market"). This field MUST NOT be empty.
8. items (array of objects): Extract every item on the receipt.
   - For EACH item, you MUST extract:
     * name (string): The clean, human-readable name of the product (e.g., convert abbreviations or complex SKU words like 'ORG WHL MLK 1G' to 'Organic Whole Milk 1 Gallon'). This is the item's name and MUST NOT be empty or omitted.
     * quantity (number): Quantity of items purchased. Default to 1.
     * rate (number): Individual unit price of the item. Important: this must be the rate per 1 unit.
     * discount (number): Discount amount applied directly onto this line-item. DEFAULT to 0 if no discount is present or found.
     * totalPrice (number): Total row price, matching (quantity * rate - discount).
     
Ensure both 'description' and 'name' are fully populated and extracted properly from the scanned receipt image. Do not use generic placeholders. Avoid including metadata/disclaimers or invalid JSON formatting outside of the structure.`
    };
    
    const response = await generateContentWithRetry(ai, {
      model: 'gemini-3.5-flash',
      contents: { parts: [imagePart, textPart] },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            merchant: { type: Type.STRING, description: 'Store name, e.g., Walmart' },
            date: { type: Type.STRING, description: 'Purchase date in YYYY-MM-DD' },
            totalAmount: { type: Type.NUMBER, description: 'Total price of the receipt' },
            currency: { type: Type.STRING, description: 'Currency symbol' },
            tax: { type: Type.NUMBER, description: 'Tax amount' },
            invoiceNumber: { type: Type.STRING, description: 'Optional invoice number or receipt ID or billing reference' },
            description: { type: Type.STRING, description: 'Elegant overall summary notes describing what was bought' },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING, description: 'Clean human-readable product or item name' },
                  quantity: { type: Type.NUMBER, description: 'Quantity bought' },
                  rate: { type: Type.NUMBER, description: 'Unit cost per item' },
                  discount: { type: Type.NUMBER, description: 'Discount applied to this item row, default to 0' },
                  totalPrice: { type: Type.NUMBER, description: 'Total line-item cost' }
                },
                required: ['name', 'quantity', 'rate', 'discount', 'totalPrice']
              }
            }
          },
          required: ['merchant', 'date', 'totalAmount', 'description', 'items']
        }
      }
    });
    
    const tokenText = response.text || "{}";
    const parsedData = JSON.parse(tokenText.trim());
    
    // Log telemetry metrics for successful API invocation
    const modelUsed = response._modelUsed || 'gemini-3.5-flash';
    const promptTokens = response.usageMetadata?.promptTokenCount || Math.round(rawBase64.length / 1000) + 300;
    const candidatesTokens = response.usageMetadata?.candidatesTokenCount || Math.round(tokenText.length / 4);
    logAICall(
      modelUsed,
      'success',
      promptTokens,
      candidatesTokens,
      undefined,
      `Scan Receipt: ${parsedData.merchant || 'Unknown Store'}`
    );

    // Calculate real-time token pricing in INR
    const promptRate = 0.075 / 1000000;
    const candidateRate = 0.30 / 1000000;
    const costUSD = (promptTokens * promptRate) + (candidatesTokens * candidateRate);
    const costINR = costUSD * 83.5;
    
    // Double the cost price to determine the credit selling price
    const sellingPriceCredits = Number((costINR * 2).toFixed(6));
    
    // Deduct selling price from user credits
    const updatedCredits = updateUserCredits(
      userId,
      -sellingPriceCredits,
      'ai_deduction',
      `Scan Receipt: ${parsedData.merchant || 'Unknown Store'} (API Cost: ₹${costINR.toFixed(5)})`
    );
    
    // Normalize date format if weird
    let receiptDate = parsedData.date;
    if (!receiptDate || !/^\d{4}-\d{2}-\d{2}$/.test(receiptDate)) {
      receiptDate = new Date().toISOString().split('T')[0];
    }
    
    // Create uniqueness fingerprint check
    const fingerprint = generateFingerprint(parsedData.merchant, receiptDate, parsedData.totalAmount);
    const existingBills = readDB(userId);
    const isDuplicate = existingBills.some(b => b.fingerprint === fingerprint);
    
    const newBill: Bill = {
      id: `bill_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      merchant: parsedData.merchant || 'Unknown Merchant',
      date: receiptDate,
      totalAmount: Number(parsedData.totalAmount || 0),
      currency: parsedData.currency || '₹',
      tax: Number(parsedData.tax || 0),
      description: parsedData.description || '',
      items: (parsedData.items || []).map((itm: any) => {
        const qty = Math.max(1, Number(itm.quantity || 1));
        const rt = Number(itm.rate || 0);
        const disc = Math.max(0, Number(itm.discount || 0));
        return {
          name: String(itm.name).trim(),
          quantity: qty,
          rate: rt,
          discount: disc,
          totalPrice: Number(itm.totalPrice || (qty * rt - disc))
        };
      }),
      scannedAt: new Date().toISOString(),
      fingerprint,
      isDuplicate
    };
    
    // If flagged as duplicate and forceSave is not enabled, warn the user
    if (isDuplicate && !forceSave) {
      return res.json({
        success: true,
        isDuplicate: true,
        bill: newBill,
        credits: updatedCredits,
        message: `Duplicate detected! A bill from ${newBill.merchant} on ${newBill.date} for ${newBill.currency}${newBill.totalAmount.toFixed(2)} is already on record.`
      });
    }
    
    // Save physical image to server directory
    const isPng = mimeType.toLowerCase().includes('png');
    const imageExt = isPng ? 'png' : 'jpg';
    const filePath = path.join(IMAGES_DIR, `${newBill.id}.${imageExt}`);
    const buffer = Buffer.from(rawBase64, 'base64');
    fs.writeFileSync(filePath, buffer);
    
    newBill.imagePath = `/api/bills/image/${newBill.id}`;
    newBill.isDuplicate = isDuplicate; // mark state
    
    // Append to file database index
    existingBills.push(newBill);
    writeDB(existingBills, userId);
    
    // Organize physically in Merchant/Date folders on the server's filesystem
    saveBillToFilesystem(newBill, userId);
    
    res.json({
      success: true,
      isDuplicate: false,
      bill: newBill,
      credits: updatedCredits
    });
    
  } catch (error: any) {
    console.error("Analysis Error in Gemini Request API:", error);
    // Log failure telemetry
    logAICall(
      'gemini-3.5-flash',
      'failure',
      0,
      0,
      error?.message || String(error),
      'Scan Receipt OCR'
    );
    res.status(500).json({ error: error.message || 'An error occurred during bill OCR processing' });
  }
});

// API route to manually force save or update an edited bill
app.post('/api/bills/save', (req, res) => {
  const customBill: Bill = req.body;
  if (!customBill.id || !customBill.merchant || !customBill.date) {
    return res.status(400).json({ error: 'Incomplete bill details' });
  }
  
  const userId = verifyCabinetAccess(req, res, true);
  if (!userId) return; // response handled by helper
  const existingBills = readDB(userId);
  const index = existingBills.findIndex(b => b.id === customBill.id);
  
  // Clean values
  customBill.description = String(customBill.description || '').trim();
  customBill.invoiceNumber = customBill.invoiceNumber ? String(customBill.invoiceNumber).trim() : '';
  customBill.totalAmount = Number(customBill.totalAmount || 0);
  customBill.tax = Number(customBill.tax || 0);
  customBill.items = (customBill.items || []).map((itm: any) => ({
    name: String(itm.name).trim(),
    quantity: Number(itm.quantity || 1),
    rate: Number(itm.rate || 0),
    discount: Number(itm.discount || 0),
    totalPrice: Number(itm.totalPrice || (itm.quantity * itm.rate - (itm.discount || 0)))
  }));
  customBill.fingerprint = generateFingerprint(customBill.merchant, customBill.date, customBill.totalAmount);
  
  const now = new Date().toISOString();
  if (index >= 0) {
    // Delete previous filesystem organized file if merchant or date changed
    const previousBill = existingBills[index];
    if (previousBill.merchant !== customBill.merchant || previousBill.date !== customBill.date) {
      deleteBillFromFilesystem(previousBill, userId);
    }
    customBill.scannedAt = previousBill.scannedAt || now;
    customBill.updatedAt = now;
    existingBills[index] = customBill;
  } else {
    customBill.scannedAt = customBill.scannedAt || now;
    customBill.updatedAt = now;
    existingBills.push(customBill);
  }
  
  writeDB(existingBills, userId);
  saveBillToFilesystem(customBill, userId);

  // Automatically register saved merchant to suppliers directory if not already present
  try {
    const suppliers = readSuppliers(userId);
    const cleanMerchant = customBill.merchant.trim();
    if (cleanMerchant && !suppliers.some(s => s.toLowerCase() === cleanMerchant.toLowerCase())) {
      suppliers.push(cleanMerchant);
      writeSuppliers(suppliers, userId);
    }
  } catch (err) {
    console.error("Failed to automatically register supplier upon bill save:", err);
  }

  res.json({ success: true, bill: customBill });
});

// API route to restore missing data from browser localStorage back to the ephemeral server
app.post('/api/sync/restore', (req, res) => {
  try {
    const { bills, suppliers, aiCostLogs, images, deletedBillIds, deletedSuppliers, manualPrices } = req.body;
    let billsRestored = 0;
    let suppliersRestored = 0;
    let logsRestored = 0;
    let manualPricesRestored = 0;

    const userId = verifyCabinetAccess(req, res, true);
    if (!userId) return; // Response handled by helper

    // 1a. Clear any bills deleted on client
    if (Array.isArray(deletedBillIds) && deletedBillIds.length > 0) {
      const existingBills = readDB(userId);
      let dbUpdated = false;
      deletedBillIds.forEach((id: string) => {
        const index = existingBills.findIndex(b => b.id === id);
        if (index >= 0) {
          const targetBill = existingBills[index];
          deleteBillFromFilesystem(targetBill, userId);
          existingBills.splice(index, 1);
          dbUpdated = true;
          
          // Clean images folder files
          const jpgPath = path.join(IMAGES_DIR, `${id}.jpg`);
          const pngPath = path.join(IMAGES_DIR, `${id}.png`);
          if (fs.existsSync(jpgPath)) {
            try { fs.unlinkSync(jpgPath); } catch {}
          }
          if (fs.existsSync(pngPath)) {
            try { fs.unlinkSync(pngPath); } catch {}
          }
        }
      });
      if (dbUpdated) {
        writeDB(existingBills, userId);
      }
    }

    // 1b. Clear any suppliers deleted on client
    if (Array.isArray(deletedSuppliers) && deletedSuppliers.length > 0) {
      let existingSuppliers = readSuppliers(userId);
      let supUpdated = false;
      deletedSuppliers.forEach((supName: string) => {
        const norm = supName.trim().toLowerCase();
        const beforeLen = existingSuppliers.length;
        existingSuppliers = existingSuppliers.filter(s => s.toLowerCase() !== norm);
        if (existingSuppliers.length < beforeLen) {
          supUpdated = true;
        }
      });
      if (supUpdated) {
        writeSuppliers(existingSuppliers, userId);
        
        // Convert any bills with deleted merchants to Unspecified Supplier on server
        const existingBills = readDB(userId);
        let billsUpdatedCount = 0;
        existingBills.forEach((bill) => {
          if (bill.merchant && deletedSuppliers.some(ds => ds.toLowerCase() === String(bill.merchant).trim().toLowerCase())) {
            deleteBillFromFilesystem(bill, userId);
            bill.merchant = 'Unspecified Supplier';
            bill.fingerprint = generateFingerprint(bill.merchant, bill.date, bill.totalAmount);
            bill.updatedAt = new Date().toISOString();
            saveBillToFilesystem(bill, userId);
            billsUpdatedCount++;
          }
        });
        if (billsUpdatedCount > 0) {
          writeDB(existingBills, userId);
        }
      }
    }

    // 1c. Sync bills (adding newer or missing)
    if (Array.isArray(bills) && bills.length > 0) {
      const existingBills = readDB(userId);
      let billsUpdated = false;

      bills.forEach((bill: Bill) => {
        if (bill && bill.id) {
          const index = existingBills.findIndex(b => b.id === bill.id);
          
          // Prep clean inputs
          bill.description = String(bill.description || '').trim();
          bill.totalAmount = Number(bill.totalAmount || 0);
          bill.tax = Number(bill.tax || 0);
          bill.items = (bill.items || []).map((itm: any) => ({
            name: String(itm.name).trim(),
            quantity: Number(itm.quantity || 1),
            rate: Number(itm.rate || 0),
            discount: Number(itm.discount || 0),
            totalPrice: Number(itm.totalPrice || (itm.quantity * itm.rate - (itm.discount || 0)))
          }));

          if (index === -1) {
            // Truly missing
            existingBills.push(bill);
            saveBillToFilesystem(bill, userId);
            billsRestored++;
            billsUpdated = true;
          } else {
            // Existing bill: check if incoming is newer
            const existingB = existingBills[index];
            const incomingTime = new Date(bill.updatedAt || bill.scannedAt || 0).getTime();
            const existingTime = new Date(existingB.updatedAt || existingB.scannedAt || 0).getTime();
            
            if (incomingTime > existingTime) {
              if (existingB.merchant !== bill.merchant || existingB.date !== bill.date) {
                deleteBillFromFilesystem(existingB, userId);
              }
              existingBills[index] = bill;
              saveBillToFilesystem(bill, userId);
              billsRestored++;
              billsUpdated = true;
            }
          }
        }
      });

      if (billsUpdated) {
        writeDB(existingBills, userId);
      }
    }

    // 2. Sync physical images back onto the ephemeral filesystem
    if (images && typeof images === 'object') {
      Object.keys(images).forEach((bId) => {
        const base64Str = images[bId];
        if (base64Str && typeof base64Str === 'string' && bId && !/[^a-zA-Z0-9_\-]/.test(bId)) {
          let rawBase64 = base64Str;
          let isPng = false;
          if (base64Str.includes('base64,')) {
            isPng = base64Str.includes('image/png');
            rawBase64 = base64Str.split('base64,')[1];
          }
          const imageExt = isPng ? 'png' : 'jpg';
          const filePath = path.join(IMAGES_DIR, `${bId}.${imageExt}`);
          try {
            const buffer = Buffer.from(rawBase64, 'base64');
            fs.writeFileSync(filePath, buffer);
            console.log(`[Sync Restore] Recreated physical image file for bill ${bId}`);
          } catch (imgErr) {
            console.error(`[Sync Restore] Failed to write bill image to disk:`, imgErr);
          }
        }
      });
    }

    // 3. Sync suppliers
    if (Array.isArray(suppliers) && suppliers.length > 0) {
      const existingSuppliers = readSuppliers(userId);
      const existingSet = new Set(existingSuppliers.map(s => s.toLowerCase()));

      suppliers.forEach((sup: string) => {
        if (sup && sup.trim() && !existingSet.has(sup.trim().toLowerCase())) {
          existingSuppliers.push(sup.trim());
          suppliersRestored++;
        }
      });

      if (suppliersRestored > 0) {
        writeSuppliers(existingSuppliers, userId);
      }
    }

    // 4. Sync cost logs
    if (Array.isArray(aiCostLogs) && aiCostLogs.length > 0) {
      const existingLogs: any[] = fs.existsSync(COST_FILE) 
        ? JSON.parse(fs.readFileSync(COST_FILE, 'utf8')) 
        : [];
      const existingLogIds = new Set(existingLogs.map(l => l.id));

      aiCostLogs.forEach((log: any) => {
        if (log && log.id && !existingLogIds.has(log.id)) {
          existingLogs.push(log);
          logsRestored++;
        }
      });

      if (logsRestored > 0) {
        fs.writeFileSync(COST_FILE, JSON.stringify(existingLogs, null, 2), 'utf8');
      }
    }

    // 5. Sync manual entries
    if (Array.isArray(manualPrices) && manualPrices.length > 0) {
      const existingManualPrices = readManualPrices(userId);
      const existingMap = new Map(existingManualPrices.map(item => [item.id, item]));
      let manualUpdated = false;

      manualPrices.forEach((incoming: any) => {
        if (incoming && incoming.id) {
          const existed = existingMap.get(incoming.id);
          if (!existed) {
            existingManualPrices.push(incoming);
            manualPricesRestored++;
            manualUpdated = true;
          } else {
            const incomingTime = new Date(incoming.savedAt || incoming.date || 0).getTime();
            const existingTime = new Date(existed.savedAt || existed.date || 0).getTime();
            if (incomingTime > existingTime) {
              const idx = existingManualPrices.findIndex(item => item.id === incoming.id);
              if (idx !== -1) {
                existingManualPrices[idx] = incoming;
                manualPricesRestored++;
                manualUpdated = true;
              }
            }
          }
        }
      });

      if (manualUpdated) {
        writeManualPrices(existingManualPrices, userId);
      }
    }

    res.json({
      success: true,
      billsRestored,
      suppliersRestored,
      logsRestored,
      manualPricesRestored
    });
  } catch (err: any) {
    console.error("Backup restoration error:", err);
    res.status(500).json({ error: err.message || "Restoration failed" });
  }
});

// Delete a bill endpoint
app.delete('/api/bills/:id', (req, res) => {
  const bId = req.params.id;
  const userId = verifyCabinetAccess(req, res, true);
  if (!userId) return; // Response handled by helper
  const existingBills = readDB(userId);
  
  const billIndex = existingBills.findIndex(b => b.id === bId);
  if (billIndex === -1) {
    return res.status(404).json({ error: 'Bill not found' });
  }
  
  const targetBill = existingBills[billIndex];
  
  // Clean image files
  const jpgPath = path.join(IMAGES_DIR, `${bId}.jpg`);
  const pngPath = path.join(IMAGES_DIR, `${bId}.png`);
  if (fs.existsSync(jpgPath)) fs.unlinkSync(jpgPath);
  if (fs.existsSync(pngPath)) fs.unlinkSync(pngPath);
  
  // Delete organized json on disk
  deleteBillFromFilesystem(targetBill, userId);
  
  // Delete from main database
  existingBills.splice(billIndex, 1);
  writeDB(existingBills, userId);
  
  res.json({ success: true });
});

// GET list of manual prices (supports shared cabinet viewing check)
app.get('/api/manual-prices', (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  try {
    const userId = verifyCabinetAccess(req, res, false);
    if (!userId) return; // response already closed by verifyCabinetAccess
    const manualPrices = readManualPrices(userId);
    res.json(manualPrices);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST to save manual prices list (supports shared cabinet full-access checks)
app.post('/api/manual-prices', (req, res) => {
  try {
    const userId = verifyCabinetAccess(req, res, true);
    if (!userId) return; // response already closed by verifyCabinetAccess
    const { prices } = req.body;
    if (!prices || !Array.isArray(prices)) {
      return res.status(400).json({ error: 'prices array is required in body' });
    }
    writeManualPrices(prices, userId);
    res.json({ success: true, prices: readManualPrices(userId) });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET list of all suppliers
app.get('/api/suppliers', (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  try {
    const userId = verifyCabinetAccess(req, res, false);
    if (!userId) return;
    const suppliers = readSuppliers(userId);
    res.json(suppliers);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST to add a new supplier
app.post('/api/suppliers', (req, res) => {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Supplier name cannot be empty' });
    }
    const userId = verifyCabinetAccess(req, res, true);
    if (!userId) return;
    const suppliers = readSuppliers(userId);
    const exists = suppliers.some(s => s.toLowerCase() === name.trim().toLowerCase());
    if (!exists) {
      suppliers.push(name.trim());
      writeSuppliers(suppliers, userId);
    }
    res.json({ success: true, suppliers: readSuppliers(userId) });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST to edit/rename a supplier
app.post('/api/suppliers/rename', (req, res) => {
  try {
    const { oldName, newName } = req.body;
    if (!oldName || !newName || !oldName.trim() || !newName.trim()) {
      return res.status(400).json({ error: 'Both oldName and newName are required' });
    }
    
    const userId = verifyCabinetAccess(req, res, true);
    if (!userId) return;
    // Rename inside suppliers.json
    let suppliers = readSuppliers(userId);
    suppliers = suppliers.filter(s => s.toLowerCase() !== oldName.trim().toLowerCase());
    if (!suppliers.some(s => s.toLowerCase() === newName.trim().toLowerCase())) {
      suppliers.push(newName.trim());
    }
    writeSuppliers(suppliers, userId);
    
    // Rename inside database.json, reformat folder structure on disk
    const bills = readDB(userId);
    let updatedCount = 0;
    
    bills.forEach((bill) => {
      if (bill.merchant && typeof bill.merchant === 'string' && bill.merchant.toLowerCase() === oldName.trim().toLowerCase()) {
        deleteBillFromFilesystem(bill, userId);
        
        bill.merchant = newName.trim();
        bill.fingerprint = generateFingerprint(bill.merchant, bill.date, bill.totalAmount);
        bill.updatedAt = new Date().toISOString();
        
        saveBillToFilesystem(bill, userId);
        updatedCount++;
      }
    });
    
    if (updatedCount > 0) {
      writeDB(bills, userId);
    }
    
    res.json({ success: true, updatedCount, suppliers: readSuppliers(userId) });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST to delete a supplier
app.post('/api/suppliers/delete', (req, res) => {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Supplier name is required' });
    }
    
    const userId = verifyCabinetAccess(req, res, true);
    if (!userId) return;
    // Remove from suppliers list
    let suppliers = readSuppliers(userId);
    suppliers = suppliers.filter(s => s.toLowerCase() !== name.trim().toLowerCase());
    writeSuppliers(suppliers, userId);
    
    // Convert associated bills' merchant to 'Unspecified Supplier'
    const bills = readDB(userId);
    let updatedCount = 0;
    
    bills.forEach((bill) => {
      if (bill.merchant && typeof bill.merchant === 'string' && bill.merchant.toLowerCase() === name.trim().toLowerCase()) {
        deleteBillFromFilesystem(bill, userId);
        
        bill.merchant = 'Unspecified Supplier';
        bill.fingerprint = generateFingerprint(bill.merchant, bill.date, bill.totalAmount);
        bill.updatedAt = new Date().toISOString();
        
        saveBillToFilesystem(bill, userId);
        updatedCount++;
      }
    });
    
    if (updatedCount > 0) {
      writeDB(bills, userId);
    }
    
    res.json({ success: true, updatedCount, suppliers: readSuppliers(userId) });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Endpoint to retrieve directory trees matching "folders sorted by merchant and date" physically
app.get('/api/folders', (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  try {
    const virtualTree: VirtualDirectory = {
      name: 'organized',
      path: '',
      type: 'folder',
      children: []
    };
    
    const userId = verifyCabinetAccess(req, res, false);
    if (!userId) return;
    const dbData = readDB(userId);
    
    // Group DB items by Merchant and then Date representing the folders
    const merchants = [...new Set(dbData.map(b => b.merchant))].sort();
    
    merchants.forEach(mName => {
      const sanitizedMerchant = mName.replace(/[^a-zA-Z0-9_\-\s]/g, '').trim();
      const merchantBills = dbData.filter(b => b.merchant === mName);
      
      const merchantNode: VirtualDirectory = {
        name: mName, // Use standard gorgeous human name
        path: sanitizedMerchant,
        type: 'folder',
        children: []
      };
      
      const dates = [...new Set(merchantBills.map(b => b.date))].sort();
      
      dates.forEach(dVal => {
        const sanitizedDate = dVal.replace(/[^0-9\-]/g, '').trim();
        const dateBills = merchantBills.filter(b => b.date === dVal);
        
        const dateNode: VirtualDirectory = {
          name: dVal,
          path: `${sanitizedMerchant}/${sanitizedDate}`,
          type: 'folder',
          children: []
        };
        
        dateBills.forEach(bill => {
          const fileNode: VirtualFile = {
            name: `Bill - ${bill.currency}${bill.totalAmount.toFixed(2)} (${bill.id.substring(5, 9)})`,
            path: `${sanitizedMerchant}/${sanitizedDate}/${bill.id}.json`,
            type: 'file',
            billId: bill.id
          };
          dateNode.children.push(fileNode);
        });
        
        merchantNode.children.push(dateNode);
      });
      
      virtualTree.children.push(merchantNode);
    });
    
    res.json(virtualTree);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Endpoint to aggregate items database history for pricing trend analysis
app.get('/api/items/trend', (req, res) => {
  const userId = verifyCabinetAccess(req, res, false);
  if (!userId) return;
  const dbData = readDB(userId);
  
  // Build lookup of items by clean name
  const databaseItemsMap: Map<string, {
    billId: string;
    merchant: string;
    date: string;
    quantity: number;
    rate: number;
    effectiveRate: number;
    discount: number;
    totalPrice: number;
  }[]> = new Map();
  
  dbData.forEach(bill => {
    bill.items.forEach(itm => {
      // Normalize item names slightly to group them easily, e.g. "Whole Milk 1G" vs "Whole Milk"
      // We do a clean group check
      const normalizedStr = itm.name.trim();
      
      let foundKey = Array.from(databaseItemsMap.keys()).find(key => {
        // Simple case insensitive exact match or very close match
        return key.toLowerCase() === normalizedStr.toLowerCase();
      });
      
      if (!foundKey) {
        foundKey = normalizedStr;
      }
      
      const qty = Math.max(1, Number(itm.quantity || 1));
      const rt = Number(itm.rate || 0);
      const disc = Number(itm.discount || 0);
      const effRt = Number((rt - (disc / qty)).toFixed(2));
      
      const historyList = databaseItemsMap.get(foundKey) || [];
      historyList.push({
        billId: bill.id,
        merchant: bill.merchant,
        date: bill.date,
        quantity: qty,
        rate: rt,
        effectiveRate: effRt,
        discount: disc,
        totalPrice: itm.totalPrice
      });
      databaseItemsMap.set(foundKey, historyList);
    });
  });
  
  // Prepare aggregated results
  const itemsTrendList = Array.from(databaseItemsMap.entries()).map(([name, history]) => {
    // Sort chronology: earliest purchases to latest
    const sortedHistory = history.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const prices = sortedHistory.map(h => h.effectiveRate).filter(p => !isNaN(p) && p > 0);
    
    return {
      itemName: name,
      history: sortedHistory,
      minPrice: prices.length > 0 ? Math.min(...prices) : 0,
      maxPrice: prices.length > 0 ? Math.max(...prices) : 0,
      latestPrice: sortedHistory.length > 0 ? sortedHistory[sortedHistory.length - 1].effectiveRate : 0
    };
  }).sort((a, b) => a.itemName.localeCompare(b.itemName));
  
  res.json(itemsTrendList);
});

// Vite middleware for development context / static bundler for production
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server is booted perfectly on Port http://localhost:${PORT}`);
  });
}

startServer().catch((e) => {
  console.error("Failed to start Express backend:", e);
});
