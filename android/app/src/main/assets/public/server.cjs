var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// server.ts
var server_exports = {};
module.exports = __toCommonJS(server_exports);
var import_express = __toESM(require("express"), 1);
var import_path = __toESM(require("path"), 1);
var import_fs = __toESM(require("fs"), 1);
var import_vite = require("vite");
var import_genai = require("@google/genai");
var app = (0, import_express.default)();
var PORT = 3e3;
app.use(import_express.default.json({ limit: "15mb" }));
var DATA_DIR = import_path.default.join(process.cwd(), "data");
var ORG_DIR = import_path.default.join(DATA_DIR, "organized");
var IMAGES_DIR = import_path.default.join(DATA_DIR, "images");
var DB_FILE = import_path.default.join(DATA_DIR, "database.json");
var COST_FILE = import_path.default.join(DATA_DIR, "ai_cost_logs.json");
var SUPPLIERS_FILE = import_path.default.join(DATA_DIR, "suppliers.json");
var CREDITS_FILE = import_path.default.join(DATA_DIR, "user_credits.json");
var PROFILES_FILE = import_path.default.join(DATA_DIR, "user_profiles.json");
function getCreditsMap() {
  if (!import_fs.default.existsSync(CREDITS_FILE)) {
    return {};
  }
  try {
    return JSON.parse(import_fs.default.readFileSync(CREDITS_FILE, "utf8"));
  } catch (err) {
    console.error("Error reading credits file:", err);
    return {};
  }
}
function saveCreditsMap(map) {
  try {
    import_fs.default.writeFileSync(CREDITS_FILE, JSON.stringify(map, null, 2), "utf8");
  } catch (err) {
    console.error("Error writing credits file:", err);
  }
}
function getProfilesMap() {
  if (!import_fs.default.existsSync(PROFILES_FILE)) {
    return {};
  }
  try {
    return JSON.parse(import_fs.default.readFileSync(PROFILES_FILE, "utf8"));
  } catch (err) {
    console.error("Error reading profiles file:", err);
    return {};
  }
}
function saveProfilesMap(map) {
  try {
    import_fs.default.writeFileSync(PROFILES_FILE, JSON.stringify(map, null, 2), "utf8");
  } catch (err) {
    console.error("Error writing profiles file:", err);
  }
}
function getUserCredits(userId) {
  const map = getCreditsMap();
  if (!map[userId]) {
    map[userId] = {
      userId,
      balance: 50,
      // give 50 credits for free to all newly joined users
      transactions: [
        {
          id: `tx_join_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          type: "free_joining",
          amount: 50,
          description: "Standard Joining Bonus (Free)",
          timestamp: (/* @__PURE__ */ new Date()).toISOString()
        }
      ]
    };
    saveCreditsMap(map);
  }
  return map[userId];
}
function updateUserCredits(userId, balanceChange, type, description) {
  const map = getCreditsMap();
  const user = getUserCredits(userId);
  user.balance = Number((user.balance + balanceChange).toFixed(6));
  user.transactions.push({
    id: `tx_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    type,
    amount: balanceChange,
    description,
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  });
  map[userId] = user;
  saveCreditsMap(map);
  return user;
}
function initDirectories() {
  if (!import_fs.default.existsSync(DATA_DIR)) import_fs.default.mkdirSync(DATA_DIR, { recursive: true });
  if (!import_fs.default.existsSync(ORG_DIR)) import_fs.default.mkdirSync(ORG_DIR, { recursive: true });
  if (!import_fs.default.existsSync(IMAGES_DIR)) import_fs.default.mkdirSync(IMAGES_DIR, { recursive: true });
  if (!import_fs.default.existsSync(DB_FILE)) {
    const sampleBills = [
      {
        id: "bill_sample_1",
        merchant: "Whole Foods Market",
        date: "2026-05-10",
        totalAmount: 1720.82,
        currency: "\u20B9",
        tax: 152,
        description: "Premium organic whole milk, berries and dark ground coffee beans.",
        scannedAt: new Date(Date.now() - 16 * 24 * 3600 * 1e3).toISOString(),
        fingerprint: "wholefoods_2026-05-10_1720.82",
        items: [
          { name: "Organic Whole Milk", quantity: 1, rate: 450, discount: 0, totalPrice: 450 },
          { name: "Arabica Ground Coffee", quantity: 1, rate: 890, discount: 0, totalPrice: 890 },
          { name: "Fresh Organic Strawberries", quantity: 1, rate: 228.82, discount: 0, totalPrice: 228.82 },
          { name: "Avocado (Large)", quantity: 3, rate: 50, discount: 0, totalPrice: 150 }
        ]
      },
      {
        id: "bill_sample_2",
        merchant: "Target Store",
        date: "2026-05-15",
        totalAmount: 2450,
        currency: "\u20B9",
        tax: 220,
        description: "Monthly pantry restocking and basic cleaning amenities.",
        scannedAt: new Date(Date.now() - 11 * 24 * 3600 * 1e3).toISOString(),
        fingerprint: "target_2026-05-15_2450.00",
        items: [
          { name: "Organic Whole Milk", quantity: 2, rate: 430, discount: 0, totalPrice: 860 },
          { name: "Arabica Ground Coffee", quantity: 1, rate: 840, discount: 0, totalPrice: 840 },
          { name: "Paper Towels 6-Pack", quantity: 1, rate: 530, discount: 0, totalPrice: 530 }
        ]
      },
      {
        id: "bill_sample_3",
        merchant: "Whole Foods Market",
        date: "2026-05-20",
        totalAmount: 2145,
        currency: "\u20B9",
        tax: 185,
        description: "Refill of organic greens, strawberry punnets, and coffee blend.",
        scannedAt: new Date(Date.now() - 6 * 24 * 3600 * 1e3).toISOString(),
        fingerprint: "wholefoods_2026-05-20_2145.00",
        items: [
          { name: "Organic Whole Milk", quantity: 1, rate: 490, discount: 0, totalPrice: 490 },
          { name: "Arabica Ground Coffee", quantity: 1, rate: 940, discount: 0, totalPrice: 940 },
          { name: "Fresh Organic Strawberries", quantity: 2, rate: 260.05, discount: 0, totalPrice: 520.1 },
          { name: "Organic Baby Spinach", quantity: 1, rate: 194.9, discount: 0, totalPrice: 194.9 }
        ]
      },
      {
        id: "bill_sample_4",
        merchant: "Trader Joe's",
        date: "2026-05-25",
        totalAmount: 649,
        currency: "\u20B9",
        tax: 49,
        description: "Midweek essential groceries check.",
        scannedAt: new Date(Date.now() - 1 * 24 * 3600 * 1e3).toISOString(),
        fingerprint: "traderjoes_2026-05-25_649.00",
        items: [
          { name: "Organic Whole Milk", quantity: 1, rate: 420, discount: 0, totalPrice: 420 },
          { name: "Fresh Organic Strawberries", quantity: 1, rate: 180, discount: 0, totalPrice: 180 }
        ]
      }
    ];
    import_fs.default.writeFileSync(DB_FILE, JSON.stringify(sampleBills, null, 2), "utf8");
    sampleBills.forEach((bill) => {
      saveBillToFilesystem(bill);
    });
  }
  if (!import_fs.default.existsSync(COST_FILE)) {
    const seedLogs = [
      {
        id: "log_seed_1",
        timestamp: new Date(Date.now() - 16 * 24 * 3600 * 1e3).toISOString(),
        model: "gemini-3.5-flash",
        promptTokens: 1890,
        candidatesTokens: 640,
        totalTokens: 2530,
        costUSD: 33375e-8,
        costINR: 0.027868,
        status: "success",
        action: "Digitization of Whole Foods Market receipt"
      },
      {
        id: "log_seed_2",
        timestamp: new Date(Date.now() - 11 * 24 * 3600 * 1e3).toISOString(),
        model: "gemini-3.5-flash",
        promptTokens: 1740,
        candidatesTokens: 510,
        totalTokens: 2250,
        costUSD: 2835e-7,
        costINR: 0.023672,
        status: "success",
        action: "Digitization of Target Store receipt"
      },
      {
        id: "log_seed_3",
        timestamp: new Date(Date.now() - 6 * 24 * 3600 * 1e3).toISOString(),
        model: "gemini-3.5-flash",
        promptTokens: 1950,
        candidatesTokens: 680,
        totalTokens: 2630,
        costUSD: 35025e-8,
        costINR: 0.029246,
        status: "success",
        action: "Digitization of Whole Foods Market receipt"
      },
      {
        id: "log_seed_4",
        timestamp: new Date(Date.now() - 1 * 24 * 3600 * 1e3).toISOString(),
        model: "gemini-3.5-flash",
        promptTokens: 1510,
        candidatesTokens: 420,
        totalTokens: 1930,
        costUSD: 23925e-8,
        costINR: 0.019977,
        status: "success",
        action: "Digitization of Trader Joe's receipt"
      },
      {
        id: "log_seed_5",
        timestamp: new Date(Date.now() - 2 * 3600 * 1e3).toISOString(),
        model: "gemini-3.5-flash",
        promptTokens: 1650,
        candidatesTokens: 0,
        totalTokens: 1650,
        costUSD: 12375e-8,
        costINR: 0.010333,
        status: "failure",
        errorMessage: "503 High demand spike: Service temporarily unavailable",
        action: "OCR Document Analyze Retry"
      }
    ];
    import_fs.default.writeFileSync(COST_FILE, JSON.stringify(seedLogs, null, 2), "utf8");
  }
}
function getRequestUser(req) {
  const cookieHeader = req.headers.cookie || "";
  const match = cookieHeader.match(/(?:^|; )user_email=([^;]*)/);
  if (match) {
    const email = decodeURIComponent(match[1]).trim().toLowerCase();
    if (email) return email;
  }
  const headerEmail = req.headers["x-user-email"] || req.headers["x-user-id"];
  if (headerEmail && typeof headerEmail === "string") {
    const email = headerEmail.trim().toLowerCase();
    if (email) return email;
  }
  const queryUserId = req.query.userId || req.body?.userId;
  if (queryUserId && typeof queryUserId === "string") {
    const email = queryUserId.trim().toLowerCase();
    if (email) return email;
  }
  const queryEmail = req.query.email || req.body?.email;
  if (queryEmail && typeof queryEmail === "string") {
    const email = queryEmail.trim().toLowerCase();
    if (email) return email;
  }
  return "default_user";
}
var SHARES_FILE = import_path.default.join(DATA_DIR, "shares.json");
function getShares() {
  if (!import_fs.default.existsSync(SHARES_FILE)) {
    return [];
  }
  try {
    return JSON.parse(import_fs.default.readFileSync(SHARES_FILE, "utf8"));
  } catch (e) {
    return [];
  }
}
function saveShares(shares) {
  try {
    import_fs.default.writeFileSync(SHARES_FILE, JSON.stringify(shares, null, 2), "utf8");
  } catch (e) {
    console.error("Error writing shares file:", e);
  }
}
function verifyCabinetAccess(req, res, requireWrite = false) {
  const authUser = getRequestUser(req);
  let headerOwner = req.headers["x-cabinet-owner"] || req.query.cabinetOwner || req.body?.cabinetOwner;
  if (headerOwner) {
    headerOwner = headerOwner.trim().toLowerCase();
  }
  if (!headerOwner || headerOwner === authUser) {
    return authUser;
  }
  const shares = getShares();
  const share = shares.find(
    (s) => s.ownerEmail.trim().toLowerCase() === headerOwner && s.sharedWithEmail.trim().toLowerCase() === authUser
  );
  if (!share) {
    res.status(403).json({ error: "Access Denied: This digital cabinet has not been shared with you." });
    return null;
  }
  if (requireWrite && share.power !== "full") {
    res.status(403).json({ error: "Access Denied: You only have viewing power for this digital cabinet. Editing is restricted." });
    return null;
  }
  return headerOwner;
}
function getUserDBPath(userId) {
  if (!userId || userId === "default_user") {
    return DB_FILE;
  }
  const safeName = userId.replace(/[^a-zA-Z0-9_\-\.]/g, "_");
  return import_path.default.join(DATA_DIR, `database_${safeName}.json`);
}
function getUserSuppliersPath(userId) {
  if (!userId || userId === "default_user") {
    return SUPPLIERS_FILE;
  }
  const safeName = userId.replace(/[^a-zA-Z0-9_\-\.]/g, "_");
  return import_path.default.join(DATA_DIR, `suppliers_${safeName}.json`);
}
function getUserOrgDir(userId) {
  if (!userId || userId === "default_user") {
    return ORG_DIR;
  }
  const safeName = userId.replace(/[^a-zA-Z0-9_\-\.]/g, "_");
  return import_path.default.join(DATA_DIR, "organized", safeName);
}
function saveBillToFilesystem(bill, userId) {
  try {
    const merchantStr = String(bill.merchant || "Unspecified Supplier").trim();
    const sanitizedMerchant = merchantStr.replace(/[^a-zA-Z0-9_\-\s]/g, "").trim() || "Unspecified Supplier";
    const dateStr = String(bill.date || "").trim();
    const sanitizedDate = dateStr.replace(/[^0-9\-]/g, "").trim() || "unknown-date";
    const userOrgDir = getUserOrgDir(userId || "default_user");
    const merchantDir = import_path.default.join(userOrgDir, sanitizedMerchant);
    const dateDir = import_path.default.join(merchantDir, sanitizedDate);
    if (!import_fs.default.existsSync(userOrgDir)) import_fs.default.mkdirSync(userOrgDir, { recursive: true });
    if (!import_fs.default.existsSync(merchantDir)) import_fs.default.mkdirSync(merchantDir, { recursive: true });
    if (!import_fs.default.existsSync(dateDir)) import_fs.default.mkdirSync(dateDir, { recursive: true });
    const billFile = import_path.default.join(dateDir, `${bill.id}.json`);
    import_fs.default.writeFileSync(billFile, JSON.stringify(bill, null, 2), "utf8");
  } catch (err) {
    console.error("Robust error handling in saveBillToFilesystem:", err);
  }
}
function deleteBillFromFilesystem(bill, userId) {
  try {
    const merchantStr = String(bill.merchant || "Unspecified Supplier").trim();
    const sanitizedMerchant = merchantStr.replace(/[^a-zA-Z0-9_\-\s]/g, "").trim() || "Unspecified Supplier";
    const dateStr = String(bill.date || "").trim();
    const sanitizedDate = dateStr.replace(/[^0-9\-]/g, "").trim() || "unknown-date";
    const userOrgDir = getUserOrgDir(userId || "default_user");
    const billFile = import_path.default.join(userOrgDir, sanitizedMerchant, sanitizedDate, `${bill.id}.json`);
    if (import_fs.default.existsSync(billFile)) {
      import_fs.default.unlinkSync(billFile);
    }
    const dateDir = import_path.default.join(userOrgDir, sanitizedMerchant, sanitizedDate);
    if (import_fs.default.existsSync(dateDir) && import_fs.default.readdirSync(dateDir).length === 0) {
      import_fs.default.rmdirSync(dateDir);
    }
    const merchantDir = import_path.default.join(userOrgDir, sanitizedMerchant);
    if (import_fs.default.existsSync(merchantDir) && import_fs.default.readdirSync(merchantDir).length === 0) {
      import_fs.default.rmdirSync(merchantDir);
    }
  } catch (err) {
    console.error("Robust error handling in deleteBillFromFilesystem:", err);
  }
}
initDirectories();
var aiClient = null;
function getAI() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY environment variable is missing. Configure it in Settings > Secrets to enable smart uploads.");
  }
  if (!aiClient) {
    aiClient = new import_genai.GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build"
        }
      }
    });
  }
  return aiClient;
}
function logAICall(model, status, promptTokens, candidatesTokens, errorMessage, action) {
  try {
    const logs = import_fs.default.existsSync(COST_FILE) ? JSON.parse(import_fs.default.readFileSync(COST_FILE, "utf8")) : [];
    const promptRate = 0.075 / 1e6;
    const candidateRate = 0.3 / 1e6;
    const costUSD = promptTokens * promptRate + candidatesTokens * candidateRate;
    const costINR = costUSD * 83.5;
    const newLog = {
      id: `ai_log_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      model: model || "gemini-3.5-flash",
      promptTokens: Number(promptTokens || 0),
      candidatesTokens: Number(candidatesTokens || 0),
      totalTokens: Math.max(0, Number(promptTokens || 0) + Number(candidatesTokens || 0)),
      costUSD: Number(Number(costUSD || 0).toFixed(8)),
      costINR: Number(Number(costINR || 0).toFixed(6)),
      status,
      errorMessage: errorMessage || null,
      action: action || "Digitization Scan Query"
    };
    logs.push(newLog);
    import_fs.default.writeFileSync(COST_FILE, JSON.stringify(logs, null, 2), "utf8");
    console.log(`[Telemetry] Recorded AI call for key ${model}. Mode: ${status}. Cost: $${costUSD.toFixed(6)} (INR ${costINR.toFixed(4)})`);
  } catch (err) {
    console.error("Failed to append AI call telemetry log item:", err);
  }
}
async function generateContentWithRetry(ai, params, maxAttempts = 4) {
  let attempt = 1;
  let delay = 1500;
  while (attempt <= maxAttempts) {
    try {
      console.log(`[Gemini API] Requesting content with model ${params.model} (attempt ${attempt}/${maxAttempts})...`);
      const response = await ai.models.generateContent(params);
      if (response) {
        response._modelUsed = params.model;
      }
      return response;
    } catch (error) {
      const errorMsg = error?.message || String(error);
      const isTransient = errorMsg.includes("503") || errorMsg.includes("UNAVAILABLE") || errorMsg.includes("high demand") || errorMsg.includes("500") || errorMsg.includes("429") || errorMsg.includes("RESOURCE_EXHAUSTED");
      console.error(`[Gemini API] Attempt ${attempt} failed: ${errorMsg}`);
      if (attempt === maxAttempts) {
        if (params.model === "gemini-3.5-flash" && isTransient) {
          console.warn(`[Gemini API] Primary model 'gemini-3.5-flash' ran into demand limits. Trying one last fallback attempt with 'gemini-3.1-flash-lite'...`);
          try {
            const fallbackResponse = await ai.models.generateContent({
              ...params,
              model: "gemini-3.1-flash-lite"
            });
            if (fallbackResponse) {
              fallbackResponse._modelUsed = "gemini-3.1-flash-lite";
            }
            return fallbackResponse;
          } catch (fallbackError) {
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
      await new Promise((resolve) => setTimeout(resolve, delay));
      delay *= 2;
      attempt++;
    }
  }
}
function readDB(userId) {
  const file = getUserDBPath(userId || "default_user");
  let bills = [];
  try {
    if (import_fs.default.existsSync(file)) {
      const raw = import_fs.default.readFileSync(file, "utf8");
      bills = JSON.parse(raw);
    }
  } catch (e) {
    console.error(`Error reading database file at ${file}`, e);
  }
  if (bills.length === 0 && userId && userId !== "default_user" && file !== DB_FILE) {
    console.log(`Initializing user database for ${userId} with no default supplier data/bills.`);
    try {
      import_fs.default.writeFileSync(file, JSON.stringify([], null, 2), "utf8");
      bills = [];
    } catch (saveErr) {
      console.error(`Failed to initialize database file for user ${userId}`, saveErr);
    }
  }
  return bills;
}
function writeDB(data, userId) {
  const file = getUserDBPath(userId || "default_user");
  import_fs.default.writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
}
function readSuppliers(userId) {
  const file = getUserSuppliersPath(userId || "default_user");
  try {
    if (import_fs.default.existsSync(file)) {
      const raw = import_fs.default.readFileSync(file, "utf8");
      return JSON.parse(raw);
    }
  } catch (e) {
    console.error(`Error reading suppliers file at ${file}`, e);
  }
  if (userId && userId !== "default_user" && file !== SUPPLIERS_FILE) {
    try {
      import_fs.default.writeFileSync(file, JSON.stringify([], null, 2), "utf8");
      return [];
    } catch (err) {
      console.error(`Error seeding empty suppliers file for ${userId}`, err);
    }
  }
  const bills = readDB(userId);
  const merchants = [...new Set(bills.map((b) => b.merchant).filter(Boolean))].sort();
  try {
    import_fs.default.writeFileSync(file, JSON.stringify(merchants, null, 2), "utf8");
  } catch (err) {
    console.error("Error writing initial suppliers file", err);
  }
  return merchants;
}
function writeSuppliers(data, userId) {
  const file = getUserSuppliersPath(userId || "default_user");
  try {
    const sorted = [...new Set(data)].sort();
    import_fs.default.writeFileSync(file, JSON.stringify(sorted, null, 2), "utf8");
  } catch (err) {
    console.error(`Error writing suppliers file at ${file}`, err);
  }
}
function getUserManualPricesPath(userId) {
  if (!userId || userId === "default_user") {
    return import_path.default.join(DATA_DIR, "manual_prices_default.json");
  }
  const safeName = userId.replace(/[^a-zA-Z0-9_\-\.]/g, "_");
  return import_path.default.join(DATA_DIR, `manual_prices_${safeName}.json`);
}
function readManualPrices(userId) {
  const file = getUserManualPricesPath(userId || "default_user");
  try {
    if (import_fs.default.existsSync(file)) {
      const raw = import_fs.default.readFileSync(file, "utf8");
      return JSON.parse(raw);
    }
  } catch (e) {
    console.error(`Error reading manual prices file at ${file}`, e);
  }
  return [];
}
function writeManualPrices(data, userId) {
  const file = getUserManualPricesPath(userId || "default_user");
  try {
    if (!import_fs.default.existsSync(DATA_DIR)) {
      import_fs.default.mkdirSync(DATA_DIR, { recursive: true });
    }
    import_fs.default.writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
  } catch (e) {
    console.error(`Error writing manual prices at ${file}:`, e);
  }
}
function generateFingerprint(merchant, date, total) {
  const cleanMerchant = merchant.toLowerCase().replace(/[^a-z0-9]/g, "");
  return `${cleanMerchant}_${date}_${parseFloat(total.toString()).toFixed(2)}`;
}
app.get("/api/shares/my-shares", (req, res) => {
  try {
    const authUser = getRequestUser(req);
    if (authUser === "default_user") {
      return res.json([]);
    }
    const shares = getShares();
    const myShares = shares.filter((s) => s.ownerEmail === authUser);
    res.json(myShares);
  } catch (err) {
    res.status(500).json({ error: err.message || "Error fetching shares" });
  }
});
app.get("/api/shares/shared-with-me", (req, res) => {
  try {
    const authUser = getRequestUser(req);
    if (authUser === "default_user") {
      return res.json([]);
    }
    const shares = getShares();
    const sharedWithMe = shares.filter((s) => s.sharedWithEmail === authUser);
    res.json(sharedWithMe);
  } catch (err) {
    res.status(500).json({ error: err.message || "Error fetching shared cabinets" });
  }
});
app.post("/api/shares/add", (req, res) => {
  try {
    const authUser = getRequestUser(req);
    if (authUser === "default_user") {
      return res.status(403).json({ error: "Please log in first before sharing." });
    }
    const { sharedWithEmail, power } = req.body;
    if (!sharedWithEmail || !sharedWithEmail.trim()) {
      return res.status(400).json({ error: "Missing sharedWithEmail parameter" });
    }
    if (!power || !["view", "full"].includes(power)) {
      return res.status(400).json({ error: 'Power must be either "view" or "full"' });
    }
    const cleanSharedEmail = sharedWithEmail.trim().toLowerCase();
    if (cleanSharedEmail === authUser) {
      return res.status(400).json({ error: "You do not need to share a cabinet with yourself!" });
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
    res.json({ success: true, shares: shares.filter((s) => s.ownerEmail === authUser) });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to add share permission" });
  }
});
app.post("/api/shares/remove", (req, res) => {
  try {
    const authUser = getRequestUser(req);
    if (authUser === "default_user") {
      return res.status(403).json({ error: "Please log in first" });
    }
    const { sharedWithEmail } = req.body;
    if (!sharedWithEmail || !sharedWithEmail.trim()) {
      return res.status(400).json({ error: "Missing sharedWithEmail parameter" });
    }
    const cleanSharedEmail = sharedWithEmail.trim().toLowerCase();
    let shares = getShares();
    shares = shares.filter((s) => !(s.ownerEmail === authUser && s.sharedWithEmail === cleanSharedEmail));
    saveShares(shares);
    res.json({ success: true, shares: shares.filter((s) => s.ownerEmail === authUser) });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to remove share permission" });
  }
});
app.get("/api/bills", (req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  const userId = verifyCabinetAccess(req, res, false);
  if (!userId) return;
  const bills = readDB(userId);
  res.json(bills);
});
app.get("/api/credits", (req, res) => {
  try {
    const authUser = getRequestUser(req);
    const requestedUserId = req.query.userId;
    if (!requestedUserId) {
      return res.status(400).json({ error: "Missing userId parameter" });
    }
    if (authUser === "default_user" || authUser !== requestedUserId.trim().toLowerCase()) {
      return res.status(403).json({ error: "Access Denied: You can only query your own credits." });
    }
    const user = getUserCredits(requestedUserId.trim().toLowerCase());
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to retrieve user credits" });
  }
});
app.post("/api/credits/recharge", (req, res) => {
  try {
    const { userId, amount } = req.body;
    if (!userId) {
      return res.status(400).json({ error: "Missing userId in request body" });
    }
    const authUser = getRequestUser(req);
    if (authUser === "default_user" || authUser !== userId.trim().toLowerCase()) {
      return res.status(403).json({ error: "Access Denied: You can only recharge your own credits." });
    }
    const parsedAmount = Number(amount);
    if (![50, 100, 200, 400].includes(parsedAmount)) {
      return res.status(400).json({ error: "Invalid recharge amount. Allowed amounts: 50, 100, 200, 400" });
    }
    const updatedUser = updateUserCredits(userId.trim().toLowerCase(), parsedAmount, "recharge", `Recharged Rs. ${parsedAmount}`);
    res.json({ success: true, user: updatedUser });
  } catch (err) {
    res.status(500).json({ error: err.message || "Recharge failed" });
  }
});
app.post("/api/user/login", (req, res) => {
  try {
    const { email, isGoogle } = req.body;
    if (!email || !email.trim()) {
      return res.status(400).json({ error: "Email parameter is required." });
    }
    const cleanEmail = email.trim().toLowerCase();
    const profiles = getProfilesMap();
    let profile = profiles[cleanEmail];
    const isAdmin = cleanEmail === "ranjan.bihar.india@gmail.com";
    if (!profile) {
      profile = {
        email: cleanEmail,
        shopName: isGoogle ? "My Shop" : "",
        address: isGoogle ? "Google Authenticated" : "",
        whatsappNumber: isGoogle ? "Not Provided" : "",
        isFirstTime: isGoogle ? false : true
      };
      profiles[cleanEmail] = profile;
      saveProfilesMap(profiles);
    } else {
      if (profile.shopName && profile.shopName.trim() !== "") {
        profile.isFirstTime = false;
      } else if (isGoogle) {
        profile.shopName = "My Shop";
        profile.address = "Google Authenticated";
        profile.whatsappNumber = "Not Provided";
        profile.isFirstTime = false;
        profiles[cleanEmail] = profile;
        saveProfilesMap(profiles);
      }
    }
    const credits = getUserCredits(cleanEmail);
    res.json({
      success: true,
      profile,
      credits,
      isAdmin
    });
  } catch (err) {
    res.status(500).json({ error: err.message || "Login failed" });
  }
});
app.post("/api/user/profile", (req, res) => {
  try {
    const { email, shopName, address, whatsappNumber } = req.body;
    if (!email) {
      return res.status(400).json({ error: "Email parameter is required." });
    }
    const cleanEmail = email.trim().toLowerCase();
    const profiles = getProfilesMap();
    let profile = profiles[cleanEmail];
    if (!profile) {
      profile = {
        email: cleanEmail,
        shopName: "",
        address: "",
        whatsappNumber: "",
        isFirstTime: true
      };
    }
    profile.shopName = (shopName || "").trim();
    profile.address = (address || "").trim();
    profile.whatsappNumber = (whatsappNumber || "").trim();
    profile.isFirstTime = false;
    profiles[cleanEmail] = profile;
    saveProfilesMap(profiles);
    res.json({
      success: true,
      profile
    });
  } catch (err) {
    res.status(500).json({ error: err.message || "Updating profile failed" });
  }
});
app.get("/api/ai-cost", (req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  try {
    const userEmail = getRequestUser(req);
    if (userEmail.trim().toLowerCase() !== "ranjan.bihar.india@gmail.com") {
      return res.status(403).json({ error: "Access Denied: The power to use AI Telemetry is with the Admin (ranjan.bihar.india@gmail.com) only." });
    }
    const logs = import_fs.default.existsSync(COST_FILE) ? JSON.parse(import_fs.default.readFileSync(COST_FILE, "utf8")) : [];
    let totalCalls = logs.length;
    let successCalls = 0;
    let failureCalls = 0;
    let totalPromptTokens = 0;
    let totalCandidatesTokens = 0;
    let totalTokens = 0;
    let totalCostUSD = 0;
    let totalCostINR = 0;
    const modelCounts = {};
    const modelCosts = {};
    logs.forEach((log) => {
      if (log.status === "success") {
        successCalls++;
      } else {
        failureCalls++;
      }
      totalPromptTokens += log.promptTokens || 0;
      totalCandidatesTokens += log.candidatesTokens || 0;
      totalTokens += log.totalTokens || 0;
      totalCostUSD += log.costUSD || 0;
      totalCostINR += log.costINR || 0;
      const m = log.model || "unknown";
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
      logs: logs.slice().reverse()
      // Newest first
    });
  } catch (err) {
    console.error("Telemetry summary generation error:", err);
    res.status(500).json({ error: "Failed to retrieve AI cost telemetry" });
  }
});
app.post("/api/ai-cost/reset", (req, res) => {
  try {
    const userEmail = getRequestUser(req);
    if (userEmail.trim().toLowerCase() !== "ranjan.bihar.india@gmail.com") {
      return res.status(403).json({ error: "Access Denied: The power to reset AI Telemetry resides with the Admin (ranjan.bihar.india@gmail.com) only." });
    }
    import_fs.default.writeFileSync(COST_FILE, JSON.stringify([], null, 2), "utf8");
    res.json({ success: true, message: "Telemetry logs cleared successfully" });
  } catch (err) {
    res.status(500).json({ error: "Failed to reset telemetry logs" });
  }
});
app.get("/api/bills/image/:id", (req, res) => {
  const bId = req.params.id;
  if (/[^a-zA-Z0-9_\-]/.test(bId)) {
    return res.status(400).json({ error: "Invalid bill ID format" });
  }
  const authUser = getRequestUser(req);
  const targetOwner = verifyCabinetAccess(req, res, false);
  if (!targetOwner) return;
  const userBills = readDB(targetOwner);
  const ownsBill = authUser === "ranjan.bihar.india@gmail.com" || targetOwner === authUser || userBills.some((b) => b.id === bId);
  if (!ownsBill) {
    return res.status(403).json({ error: "Access Denied: You do not have permission to view this image." });
  }
  const imagePathJpg = import_path.default.join(IMAGES_DIR, `${bId}.jpg`);
  const imagePathPng = import_path.default.join(IMAGES_DIR, `${bId}.png`);
  if (import_fs.default.existsSync(imagePathJpg)) {
    res.setHeader("Content-Type", "image/jpeg");
    return import_fs.default.createReadStream(imagePathJpg).pipe(res);
  } else if (import_fs.default.existsSync(imagePathPng)) {
    res.setHeader("Content-Type", "image/png");
    return import_fs.default.createReadStream(imagePathPng).pipe(res);
  } else {
    return res.status(404).json({ error: "Bill image not found" });
  }
});
app.post("/api/bills/analyze", async (req, res) => {
  try {
    const { image, mimeType, forceSave, userId: reqUserId } = req.body;
    if (!image || !mimeType) {
      return res.status(400).json({ error: "Missing image or mimeType in request body" });
    }
    const authUser = getRequestUser(req);
    const userId = verifyCabinetAccess(req, res, true);
    if (!userId) return;
    const userCredits = getUserCredits(userId);
    if (userCredits.balance <= 0) {
      return res.status(402).json({
        error: `Insufficient AI credits! Your balance is: ${userCredits.balance.toFixed(2)} credits. Please recharge under the AI Credits tab to continue.`
      });
    }
    let ai;
    try {
      ai = getAI();
    } catch (e) {
      return res.status(403).json({ error: e.message });
    }
    let rawBase64 = image;
    if (image.includes("base64,")) {
      rawBase64 = image.split("base64,")[1];
    }
    const imagePart = {
      inlineData: {
        mimeType,
        data: rawBase64
      }
    };
    const textPart = {
      text: `Analyze this receipt image meticulously and extract its billing details.
Return a structured JSON with:
1. merchant (string): Clean name of the store or merchant, e.g. "Whole Foods Market", "Walmart", "Starbucks".
2. date (string): Raw date parsed formatted exactly as YYYY-MM-DD. Use today's date ${(/* @__PURE__ */ new Date()).toISOString().split("T")[0]} only if absolutely no date is present.
3. totalAmount (number): Total grand sum paid on the receipt.
4. currency (string): Currency symbol found, e.g., "\u20B9", "$", "\u20AC", "\xA3". Default to "\u20B9" if scanned in India or currency symbol is unclear.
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
      model: "gemini-3.5-flash",
      contents: { parts: [imagePart, textPart] },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: import_genai.Type.OBJECT,
          properties: {
            merchant: { type: import_genai.Type.STRING, description: "Store name, e.g., Walmart" },
            date: { type: import_genai.Type.STRING, description: "Purchase date in YYYY-MM-DD" },
            totalAmount: { type: import_genai.Type.NUMBER, description: "Total price of the receipt" },
            currency: { type: import_genai.Type.STRING, description: "Currency symbol" },
            tax: { type: import_genai.Type.NUMBER, description: "Tax amount" },
            invoiceNumber: { type: import_genai.Type.STRING, description: "Optional invoice number or receipt ID or billing reference" },
            description: { type: import_genai.Type.STRING, description: "Elegant overall summary notes describing what was bought" },
            items: {
              type: import_genai.Type.ARRAY,
              items: {
                type: import_genai.Type.OBJECT,
                properties: {
                  name: { type: import_genai.Type.STRING, description: "Clean human-readable product or item name" },
                  quantity: { type: import_genai.Type.NUMBER, description: "Quantity bought" },
                  rate: { type: import_genai.Type.NUMBER, description: "Unit cost per item" },
                  discount: { type: import_genai.Type.NUMBER, description: "Discount applied to this item row, default to 0" },
                  totalPrice: { type: import_genai.Type.NUMBER, description: "Total line-item cost" }
                },
                required: ["name", "quantity", "rate", "discount", "totalPrice"]
              }
            }
          },
          required: ["merchant", "date", "totalAmount", "description", "items"]
        }
      }
    });
    const tokenText = response.text || "{}";
    const parsedData = JSON.parse(tokenText.trim());
    const modelUsed = response._modelUsed || "gemini-3.5-flash";
    const promptTokens = response.usageMetadata?.promptTokenCount || Math.round(rawBase64.length / 1e3) + 300;
    const candidatesTokens = response.usageMetadata?.candidatesTokenCount || Math.round(tokenText.length / 4);
    logAICall(
      modelUsed,
      "success",
      promptTokens,
      candidatesTokens,
      void 0,
      `Scan Receipt: ${parsedData.merchant || "Unknown Store"}`
    );
    const promptRate = 0.075 / 1e6;
    const candidateRate = 0.3 / 1e6;
    const costUSD = promptTokens * promptRate + candidatesTokens * candidateRate;
    const costINR = costUSD * 83.5;
    const sellingPriceCredits = Number((costINR * 2).toFixed(6));
    const updatedCredits = updateUserCredits(
      userId,
      -sellingPriceCredits,
      "ai_deduction",
      `Scan Receipt: ${parsedData.merchant || "Unknown Store"} (API Cost: \u20B9${costINR.toFixed(5)})`
    );
    let receiptDate = parsedData.date;
    if (!receiptDate || !/^\d{4}-\d{2}-\d{2}$/.test(receiptDate)) {
      receiptDate = (/* @__PURE__ */ new Date()).toISOString().split("T")[0];
    }
    const fingerprint = generateFingerprint(parsedData.merchant, receiptDate, parsedData.totalAmount);
    const existingBills = readDB(userId);
    const isDuplicate = existingBills.some((b) => b.fingerprint === fingerprint);
    const newBill = {
      id: `bill_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      merchant: parsedData.merchant || "Unknown Merchant",
      date: receiptDate,
      totalAmount: Number(parsedData.totalAmount || 0),
      currency: parsedData.currency || "\u20B9",
      tax: Number(parsedData.tax || 0),
      description: parsedData.description || "",
      items: (parsedData.items || []).map((itm) => {
        const qty = Math.max(1, Number(itm.quantity || 1));
        const rt = Number(itm.rate || 0);
        const disc = Math.max(0, Number(itm.discount || 0));
        return {
          name: String(itm.name).trim(),
          quantity: qty,
          rate: rt,
          discount: disc,
          totalPrice: Number(itm.totalPrice || qty * rt - disc)
        };
      }),
      scannedAt: (/* @__PURE__ */ new Date()).toISOString(),
      fingerprint,
      isDuplicate
    };
    if (isDuplicate && !forceSave) {
      return res.json({
        success: true,
        isDuplicate: true,
        bill: newBill,
        credits: updatedCredits,
        message: `Duplicate detected! A bill from ${newBill.merchant} on ${newBill.date} for ${newBill.currency}${newBill.totalAmount.toFixed(2)} is already on record.`
      });
    }
    const isPng = mimeType.toLowerCase().includes("png");
    const imageExt = isPng ? "png" : "jpg";
    const filePath = import_path.default.join(IMAGES_DIR, `${newBill.id}.${imageExt}`);
    const buffer = Buffer.from(rawBase64, "base64");
    import_fs.default.writeFileSync(filePath, buffer);
    newBill.imagePath = `/api/bills/image/${newBill.id}`;
    newBill.isDuplicate = isDuplicate;
    existingBills.push(newBill);
    writeDB(existingBills, userId);
    saveBillToFilesystem(newBill, userId);
    res.json({
      success: true,
      isDuplicate: false,
      bill: newBill,
      credits: updatedCredits
    });
  } catch (error) {
    console.error("Analysis Error in Gemini Request API:", error);
    logAICall(
      "gemini-3.5-flash",
      "failure",
      0,
      0,
      error?.message || String(error),
      "Scan Receipt OCR"
    );
    res.status(500).json({ error: error.message || "An error occurred during bill OCR processing" });
  }
});
app.post("/api/bills/save", (req, res) => {
  const customBill = req.body;
  if (!customBill.id || !customBill.merchant || !customBill.date) {
    return res.status(400).json({ error: "Incomplete bill details" });
  }
  const userId = verifyCabinetAccess(req, res, true);
  if (!userId) return;
  const existingBills = readDB(userId);
  const index = existingBills.findIndex((b) => b.id === customBill.id);
  customBill.description = String(customBill.description || "").trim();
  customBill.invoiceNumber = customBill.invoiceNumber ? String(customBill.invoiceNumber).trim() : "";
  customBill.totalAmount = Number(customBill.totalAmount || 0);
  customBill.tax = Number(customBill.tax || 0);
  customBill.items = (customBill.items || []).map((itm) => ({
    name: String(itm.name).trim(),
    quantity: Number(itm.quantity || 1),
    rate: Number(itm.rate || 0),
    discount: Number(itm.discount || 0),
    totalPrice: Number(itm.totalPrice || itm.quantity * itm.rate - (itm.discount || 0))
  }));
  customBill.fingerprint = generateFingerprint(customBill.merchant, customBill.date, customBill.totalAmount);
  const now = (/* @__PURE__ */ new Date()).toISOString();
  if (index >= 0) {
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
  try {
    const suppliers = readSuppliers(userId);
    const cleanMerchant = customBill.merchant.trim();
    if (cleanMerchant && !suppliers.some((s) => s.toLowerCase() === cleanMerchant.toLowerCase())) {
      suppliers.push(cleanMerchant);
      writeSuppliers(suppliers, userId);
    }
  } catch (err) {
    console.error("Failed to automatically register supplier upon bill save:", err);
  }
  res.json({ success: true, bill: customBill });
});
app.post("/api/sync/restore", (req, res) => {
  try {
    const { bills, suppliers, aiCostLogs, images, deletedBillIds, deletedSuppliers, manualPrices } = req.body;
    let billsRestored = 0;
    let suppliersRestored = 0;
    let logsRestored = 0;
    let manualPricesRestored = 0;
    const userId = verifyCabinetAccess(req, res, true);
    if (!userId) return;
    if (Array.isArray(deletedBillIds) && deletedBillIds.length > 0) {
      const existingBills = readDB(userId);
      let dbUpdated = false;
      deletedBillIds.forEach((id) => {
        const index = existingBills.findIndex((b) => b.id === id);
        if (index >= 0) {
          const targetBill = existingBills[index];
          deleteBillFromFilesystem(targetBill, userId);
          existingBills.splice(index, 1);
          dbUpdated = true;
          const jpgPath = import_path.default.join(IMAGES_DIR, `${id}.jpg`);
          const pngPath = import_path.default.join(IMAGES_DIR, `${id}.png`);
          if (import_fs.default.existsSync(jpgPath)) {
            try {
              import_fs.default.unlinkSync(jpgPath);
            } catch {
            }
          }
          if (import_fs.default.existsSync(pngPath)) {
            try {
              import_fs.default.unlinkSync(pngPath);
            } catch {
            }
          }
        }
      });
      if (dbUpdated) {
        writeDB(existingBills, userId);
      }
    }
    if (Array.isArray(deletedSuppliers) && deletedSuppliers.length > 0) {
      let existingSuppliers = readSuppliers(userId);
      let supUpdated = false;
      deletedSuppliers.forEach((supName) => {
        const norm = supName.trim().toLowerCase();
        const beforeLen = existingSuppliers.length;
        existingSuppliers = existingSuppliers.filter((s) => s.toLowerCase() !== norm);
        if (existingSuppliers.length < beforeLen) {
          supUpdated = true;
        }
      });
      if (supUpdated) {
        writeSuppliers(existingSuppliers, userId);
        const existingBills = readDB(userId);
        let billsUpdatedCount = 0;
        existingBills.forEach((bill) => {
          if (bill.merchant && deletedSuppliers.some((ds) => ds.toLowerCase() === String(bill.merchant).trim().toLowerCase())) {
            deleteBillFromFilesystem(bill, userId);
            bill.merchant = "Unspecified Supplier";
            bill.fingerprint = generateFingerprint(bill.merchant, bill.date, bill.totalAmount);
            bill.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
            saveBillToFilesystem(bill, userId);
            billsUpdatedCount++;
          }
        });
        if (billsUpdatedCount > 0) {
          writeDB(existingBills, userId);
        }
      }
    }
    if (Array.isArray(bills) && bills.length > 0) {
      const existingBills = readDB(userId);
      let billsUpdated = false;
      bills.forEach((bill) => {
        if (bill && bill.id) {
          const index = existingBills.findIndex((b) => b.id === bill.id);
          bill.description = String(bill.description || "").trim();
          bill.totalAmount = Number(bill.totalAmount || 0);
          bill.tax = Number(bill.tax || 0);
          bill.items = (bill.items || []).map((itm) => ({
            name: String(itm.name).trim(),
            quantity: Number(itm.quantity || 1),
            rate: Number(itm.rate || 0),
            discount: Number(itm.discount || 0),
            totalPrice: Number(itm.totalPrice || itm.quantity * itm.rate - (itm.discount || 0))
          }));
          if (index === -1) {
            existingBills.push(bill);
            saveBillToFilesystem(bill, userId);
            billsRestored++;
            billsUpdated = true;
          } else {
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
    if (images && typeof images === "object") {
      Object.keys(images).forEach((bId) => {
        const base64Str = images[bId];
        if (base64Str && typeof base64Str === "string" && bId && !/[^a-zA-Z0-9_\-]/.test(bId)) {
          let rawBase64 = base64Str;
          let isPng = false;
          if (base64Str.includes("base64,")) {
            isPng = base64Str.includes("image/png");
            rawBase64 = base64Str.split("base64,")[1];
          }
          const imageExt = isPng ? "png" : "jpg";
          const filePath = import_path.default.join(IMAGES_DIR, `${bId}.${imageExt}`);
          try {
            const buffer = Buffer.from(rawBase64, "base64");
            import_fs.default.writeFileSync(filePath, buffer);
            console.log(`[Sync Restore] Recreated physical image file for bill ${bId}`);
          } catch (imgErr) {
            console.error(`[Sync Restore] Failed to write bill image to disk:`, imgErr);
          }
        }
      });
    }
    if (Array.isArray(suppliers) && suppliers.length > 0) {
      const existingSuppliers = readSuppliers(userId);
      const existingSet = new Set(existingSuppliers.map((s) => s.toLowerCase()));
      suppliers.forEach((sup) => {
        if (sup && sup.trim() && !existingSet.has(sup.trim().toLowerCase())) {
          existingSuppliers.push(sup.trim());
          suppliersRestored++;
        }
      });
      if (suppliersRestored > 0) {
        writeSuppliers(existingSuppliers, userId);
      }
    }
    if (Array.isArray(aiCostLogs) && aiCostLogs.length > 0) {
      const existingLogs = import_fs.default.existsSync(COST_FILE) ? JSON.parse(import_fs.default.readFileSync(COST_FILE, "utf8")) : [];
      const existingLogIds = new Set(existingLogs.map((l) => l.id));
      aiCostLogs.forEach((log) => {
        if (log && log.id && !existingLogIds.has(log.id)) {
          existingLogs.push(log);
          logsRestored++;
        }
      });
      if (logsRestored > 0) {
        import_fs.default.writeFileSync(COST_FILE, JSON.stringify(existingLogs, null, 2), "utf8");
      }
    }
    if (Array.isArray(manualPrices) && manualPrices.length > 0) {
      const existingManualPrices = readManualPrices(userId);
      const existingMap = new Map(existingManualPrices.map((item) => [item.id, item]));
      let manualUpdated = false;
      manualPrices.forEach((incoming) => {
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
              const idx = existingManualPrices.findIndex((item) => item.id === incoming.id);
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
  } catch (err) {
    console.error("Backup restoration error:", err);
    res.status(500).json({ error: err.message || "Restoration failed" });
  }
});
app.delete("/api/bills/:id", (req, res) => {
  const bId = req.params.id;
  const userId = verifyCabinetAccess(req, res, true);
  if (!userId) return;
  const existingBills = readDB(userId);
  const billIndex = existingBills.findIndex((b) => b.id === bId);
  if (billIndex === -1) {
    return res.status(404).json({ error: "Bill not found" });
  }
  const targetBill = existingBills[billIndex];
  const jpgPath = import_path.default.join(IMAGES_DIR, `${bId}.jpg`);
  const pngPath = import_path.default.join(IMAGES_DIR, `${bId}.png`);
  if (import_fs.default.existsSync(jpgPath)) import_fs.default.unlinkSync(jpgPath);
  if (import_fs.default.existsSync(pngPath)) import_fs.default.unlinkSync(pngPath);
  deleteBillFromFilesystem(targetBill, userId);
  existingBills.splice(billIndex, 1);
  writeDB(existingBills, userId);
  res.json({ success: true });
});
app.get("/api/manual-prices", (req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  try {
    const userId = verifyCabinetAccess(req, res, false);
    if (!userId) return;
    const manualPrices = readManualPrices(userId);
    res.json(manualPrices);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
app.post("/api/manual-prices", (req, res) => {
  try {
    const userId = verifyCabinetAccess(req, res, true);
    if (!userId) return;
    const { prices } = req.body;
    if (!prices || !Array.isArray(prices)) {
      return res.status(400).json({ error: "prices array is required in body" });
    }
    writeManualPrices(prices, userId);
    res.json({ success: true, prices: readManualPrices(userId) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
app.get("/api/suppliers", (req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  try {
    const userId = verifyCabinetAccess(req, res, false);
    if (!userId) return;
    const suppliers = readSuppliers(userId);
    res.json(suppliers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
app.post("/api/suppliers", (req, res) => {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: "Supplier name cannot be empty" });
    }
    const userId = verifyCabinetAccess(req, res, true);
    if (!userId) return;
    const suppliers = readSuppliers(userId);
    const exists = suppliers.some((s) => s.toLowerCase() === name.trim().toLowerCase());
    if (!exists) {
      suppliers.push(name.trim());
      writeSuppliers(suppliers, userId);
    }
    res.json({ success: true, suppliers: readSuppliers(userId) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
app.post("/api/suppliers/rename", (req, res) => {
  try {
    const { oldName, newName } = req.body;
    if (!oldName || !newName || !oldName.trim() || !newName.trim()) {
      return res.status(400).json({ error: "Both oldName and newName are required" });
    }
    const userId = verifyCabinetAccess(req, res, true);
    if (!userId) return;
    let suppliers = readSuppliers(userId);
    suppliers = suppliers.filter((s) => s.toLowerCase() !== oldName.trim().toLowerCase());
    if (!suppliers.some((s) => s.toLowerCase() === newName.trim().toLowerCase())) {
      suppliers.push(newName.trim());
    }
    writeSuppliers(suppliers, userId);
    const bills = readDB(userId);
    let updatedCount = 0;
    bills.forEach((bill) => {
      if (bill.merchant && typeof bill.merchant === "string" && bill.merchant.toLowerCase() === oldName.trim().toLowerCase()) {
        deleteBillFromFilesystem(bill, userId);
        bill.merchant = newName.trim();
        bill.fingerprint = generateFingerprint(bill.merchant, bill.date, bill.totalAmount);
        bill.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        saveBillToFilesystem(bill, userId);
        updatedCount++;
      }
    });
    if (updatedCount > 0) {
      writeDB(bills, userId);
    }
    res.json({ success: true, updatedCount, suppliers: readSuppliers(userId) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
app.post("/api/suppliers/delete", (req, res) => {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: "Supplier name is required" });
    }
    const userId = verifyCabinetAccess(req, res, true);
    if (!userId) return;
    let suppliers = readSuppliers(userId);
    suppliers = suppliers.filter((s) => s.toLowerCase() !== name.trim().toLowerCase());
    writeSuppliers(suppliers, userId);
    const bills = readDB(userId);
    let updatedCount = 0;
    bills.forEach((bill) => {
      if (bill.merchant && typeof bill.merchant === "string" && bill.merchant.toLowerCase() === name.trim().toLowerCase()) {
        deleteBillFromFilesystem(bill, userId);
        bill.merchant = "Unspecified Supplier";
        bill.fingerprint = generateFingerprint(bill.merchant, bill.date, bill.totalAmount);
        bill.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        saveBillToFilesystem(bill, userId);
        updatedCount++;
      }
    });
    if (updatedCount > 0) {
      writeDB(bills, userId);
    }
    res.json({ success: true, updatedCount, suppliers: readSuppliers(userId) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
app.get("/api/folders", (req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  try {
    const virtualTree = {
      name: "organized",
      path: "",
      type: "folder",
      children: []
    };
    const userId = verifyCabinetAccess(req, res, false);
    if (!userId) return;
    const dbData = readDB(userId);
    const merchants = [...new Set(dbData.map((b) => b.merchant))].sort();
    merchants.forEach((mName) => {
      const sanitizedMerchant = mName.replace(/[^a-zA-Z0-9_\-\s]/g, "").trim();
      const merchantBills = dbData.filter((b) => b.merchant === mName);
      const merchantNode = {
        name: mName,
        // Use standard gorgeous human name
        path: sanitizedMerchant,
        type: "folder",
        children: []
      };
      const dates = [...new Set(merchantBills.map((b) => b.date))].sort();
      dates.forEach((dVal) => {
        const sanitizedDate = dVal.replace(/[^0-9\-]/g, "").trim();
        const dateBills = merchantBills.filter((b) => b.date === dVal);
        const dateNode = {
          name: dVal,
          path: `${sanitizedMerchant}/${sanitizedDate}`,
          type: "folder",
          children: []
        };
        dateBills.forEach((bill) => {
          const fileNode = {
            name: `Bill - ${bill.currency}${bill.totalAmount.toFixed(2)} (${bill.id.substring(5, 9)})`,
            path: `${sanitizedMerchant}/${sanitizedDate}/${bill.id}.json`,
            type: "file",
            billId: bill.id
          };
          dateNode.children.push(fileNode);
        });
        merchantNode.children.push(dateNode);
      });
      virtualTree.children.push(merchantNode);
    });
    res.json(virtualTree);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
app.get("/api/items/trend", (req, res) => {
  const userId = verifyCabinetAccess(req, res, false);
  if (!userId) return;
  const dbData = readDB(userId);
  const databaseItemsMap = /* @__PURE__ */ new Map();
  dbData.forEach((bill) => {
    bill.items.forEach((itm) => {
      const normalizedStr = itm.name.trim();
      let foundKey = Array.from(databaseItemsMap.keys()).find((key) => {
        return key.toLowerCase() === normalizedStr.toLowerCase();
      });
      if (!foundKey) {
        foundKey = normalizedStr;
      }
      const qty = Math.max(1, Number(itm.quantity || 1));
      const rt = Number(itm.rate || 0);
      const disc = Number(itm.discount || 0);
      const effRt = Number((rt - disc / qty).toFixed(2));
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
  const itemsTrendList = Array.from(databaseItemsMap.entries()).map(([name, history]) => {
    const sortedHistory = history.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const prices = sortedHistory.map((h) => h.effectiveRate).filter((p) => !isNaN(p) && p > 0);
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
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await (0, import_vite.createServer)({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = import_path.default.join(process.cwd(), "dist");
    app.use(import_express.default.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(import_path.default.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server is booted perfectly on Port http://localhost:${PORT}`);
  });
}
startServer().catch((e) => {
  console.error("Failed to start Express backend:", e);
});
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
//# sourceMappingURL=server.cjs.map
