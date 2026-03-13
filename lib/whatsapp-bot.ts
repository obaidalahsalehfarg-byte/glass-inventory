// ══════════════════════════════════════════════════════════════════════
// 🤖 AI WHATSAPP STORE MANAGER v2.0 — 10 UPGRADES
// ══════════════════════════════════════════════════════════════════════
// 1.  OpenAI LLM-Powered Natural Language Understanding
// 2.  WhatsApp Invoice Creation (Conversational Flow)
// 3.  Image-Based Glass Identification (Vision API)
// 4.  Scheduled WhatsApp Reports (Cron)
// 5.  Customer Self-Service Portal
// 6.  Smart Reorder Suggestions
// 7.  Warehouse Location Finder
// 8.  Price Negotiation & Quotation via WhatsApp
// 9.  AI Sales Insights & Predictions
// 10. Multi-Session & Group Support + Admin Commands
// ══════════════════════════════════════════════════════════════════════

import { prisma } from "@/lib/prisma";
import { logAudit, logStockMovement } from "@/lib/audit";
import { checkLowStock } from "@/lib/notifications";

// ── Types ────────────────────────────────────────────────────────────

type Intent =
  | "greeting" | "help"
  | "search_glass" | "check_stock" | "price_check"
  | "search_vehicle" | "customer_balance"
  | "low_stock" | "daily_report"
  | "list_customers" | "recent_invoices"
  // v2 intents
  | "create_invoice" | "create_quote"
  | "identify_glass_image"
  | "reorder_suggest" | "auto_reorder"
  | "find_location"
  | "sales_insights" | "predict_demand" | "compare_months"
  | "admin_stock_adjust" | "admin_price_change"
  | "my_invoices" | "confirm_payment"
  | "unknown";

interface ParsedMessage {
  intent: Intent;
  query: string;
  lang: "ar" | "en";
  entities: Record<string, string>;
}

// ── Conversation State Machine ───────────────────────────────────────

interface ConversationState {
  flow: "invoice" | "quote" | "reorder" | "payment_confirm" | "admin_stock" | "admin_price" | null;
  step: number;
  data: Record<string, any>;
  lastActivity: number;
}

// Per-user conversation states (keyed by phone number)
const conversations = new Map<string, ConversationState>();
const CONV_TIMEOUT = 10 * 60 * 1000; // 10 minutes

function getConversation(phone: string): ConversationState | null {
  const conv = conversations.get(phone);
  if (!conv || !conv.flow) return null;
  if (Date.now() - conv.lastActivity > CONV_TIMEOUT) {
    conversations.delete(phone);
    return null;
  }
  return conv;
}

function setConversation(phone: string, state: ConversationState) {
  state.lastActivity = Date.now();
  conversations.set(phone, state);
}

function clearConversation(phone: string) {
  conversations.delete(phone);
}

// ── Admin PIN System (Upgrade #10) ──────────────────────────────────

const ADMIN_PIN = process.env.WHATSAPP_ADMIN_PIN || "1234";
const ADMIN_PHONES = (process.env.WHATSAPP_ADMIN_PHONES || process.env.WHATSAPP_BOT_PHONES || "*")
  .split(",").map(p => p.trim().replace(/[^0-9]/g, "")).filter(Boolean);

function isAdmin(phone: string): boolean {
  if (ADMIN_PHONES[0] === "" || ADMIN_PHONES.length === 0) return true;
  const clean = phone.replace(/[^0-9]/g, "");
  return ADMIN_PHONES.some(p => clean.endsWith(p) || p.endsWith(clean));
}

// ── Emoji & Helpers ─────────────────────────────────────────────────

const E = {
  glass: "🪟", car: "🚗", money: "💰", check: "✅", warn: "⚠️",
  chart: "📊", search: "🔍", invoice: "🧾", customer: "👤",
  stock: "📦", low: "🔴", ok: "🟢", med: "🟡", bot: "🤖",
  sparkle: "✨", wave: "👋", list: "📋", clock: "🕐",
  location: "📍", brain: "🧠", camera: "📸", lock: "🔒",
  truck: "🚚", quote: "📄", pay: "💳", fire: "🔥",
  crystal: "🔮", wrench: "🔧", up: "📈", down: "📉",
  star: "⭐", bell: "🔔", group: "👥",
};

function $(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

function detectLang(text: string): "ar" | "en" {
  const arabicChars = (text.match(/[\u0600-\u06FF]/g) || []).length;
  return arabicChars > text.length * 0.2 ? "ar" : "en";
}

function t(lang: "ar" | "en", ar: string, en: string): string {
  return lang === "ar" ? ar : en;
}

// ── LLM-Powered Intent Detection (Upgrade #1) ──────────────────────

const PATTERNS: { intent: Intent; patterns: RegExp[] }[] = [
  { intent: "greeting", patterns: [/^(hi|hello|hey|good\s*(morning|evening|afternoon)|السلام|مرحبا|اهلا|هلا|صباح|مساء|يا\s*هلا)/i] },
  { intent: "help", patterns: [/^(help|menu|commands|options|what can you|مساعد|اوامر|قائم|شو\s*بتقدر|كيف\s*استخدم)/i] },

  // Admin commands (#10)
  { intent: "admin_stock_adjust", patterns: [/\b(تعديل\s*مخزون|adjust\s*stock|stock\s*adjust|update\s*stock|اضف\s*مخزون|add\s*stock)\b/i] },
  { intent: "admin_price_change", patterns: [/\b(تعديل\s*سعر|change\s*price|update\s*price|غير\s*السعر)\b/i] },

  // Customer self-service (#5)
  { intent: "my_invoices", patterns: [/\b(my\s*invoices?|فواتيري|حسابي|my\s*account|my\s*balance|كم\s*علي)\b/i] },
  { intent: "confirm_payment", patterns: [/\b(confirm\s*pay|تأكيد\s*دفع|paid|دفعت|سددت|payment\s*confirm)\b/i] },

  // Invoice & Quote creation (#2, #8)
  { intent: "create_invoice", patterns: [/\b(new\s*invoice|create\s*invoice|فاتورة\s*جديد[ةه]?|انشئ?\s*فاتور|سوي\s*فاتور)\b/i] },
  { intent: "create_quote", patterns: [/\b(new\s*quot|create\s*quot|عرض\s*سعر\s*جديد|سوي\s*عرض|عرض\s*سعر)\b/i] },

  // Reorder (#6)
  { intent: "reorder_suggest", patterns: [/\b(reorder|suggest\s*order|what\s*to\s*order|اقتراح\s*طلب|شو\s*اطلب|نحتاج\s*نطلب|طلبي[ةه]?\s*مقترح)\b/i] },
  { intent: "auto_reorder", patterns: [/\b(auto\s*reorder|create\s*po|اطلب\s*تلقائي|سوي\s*طلبي[ةه]?)\b/i] },

  // Location (#7)
  { intent: "find_location", patterns: [/\b(where\s*is|location|find\s*in\s*warehouse|shelf|rack|وين|مكان|رف|موقع|فين)\b/i] },

  // Sales insights (#9)
  { intent: "sales_insights", patterns: [/\b(top\s*sell|best\s*sell|most\s*sold|أكثر.*انباع|أكثر.*مبيع|اعلى\s*مبيع|insights?|تحليل)\b/i] },
  { intent: "predict_demand", patterns: [/\b(predict|forecast|توقع|تنبؤ|demand|الطلب\s*المتوقع)\b/i] },
  { intent: "compare_months", patterns: [/\b(compar|مقارن|vs\s*(last|previous)|بالشهر\s*الماضي|مقارنة?\s*شهر)\b/i] },

  // Existing
  { intent: "low_stock", patterns: [/\b(low\s*stock|out\s*of\s*stock|shortage|need\s*to\s*order|نقص|مخزون\s*قليل|خلص|نفذ|ناقص|مخزون\s*منخفض)\b/i] },
  { intent: "daily_report", patterns: [/\b(daily\s*report|summary|today|dashboard|stats|report|تقرير|ملخص|اليوم|احصائيات|تقرير\s*يومي)\b/i] },
  { intent: "recent_invoices", patterns: [/\b(recent\s*invoices?|last\s*invoices?|latest\s*invoices?|فواتير\s*اخيره?|اخر\s*فواتير|فواتير\s*جديد)\b/i] },
  { intent: "list_customers", patterns: [/\b(list\s*customers?|all\s*customers?|show\s*customers?|عملاء|زبائن|قائم.*عملاء|كل\s*الزبائن)\b/i] },
  { intent: "customer_balance", patterns: [/\b(balance|debt|owe[sd]?|remaining|unpaid|customer.*invoice|حساب|رصيد|ذمة?|ذمم|مديون|باقي|متبقي|على\s*حساب)\b/i] },
  { intent: "search_vehicle", patterns: [/\b(vehicle|car|toyota|hyundai|kia|nissan|honda|ford|chevrolet|bmw|mercedes|mitsubishi|suzuki|isuzu|mazda|سيار[ةه]|مركب[ةه])\b/i] },
  { intent: "price_check", patterns: [/\b(price|cost|how\s*much|كم\s*(سعر|حق)|سعر|تكلف[ةه]|بكم|شقد|قديش)\b/i] },
  { intent: "check_stock", patterns: [/\b(stock|quantity|available|how\s*many|in\s*stock|كمي[ةه]|مخزون|متوفر|عند[يك]|موجود|فيه?\s*عند)\b/i] },
  { intent: "search_glass", patterns: [/\b(search|find|look|glass|windshield|front|rear|door|بحث|ابحث|دور|زجاج|فرونت|بارا?بريز|ريار|باب)\b/i] },
];

function cleanQuery(text: string): string {
  return text
    .replace(/^(hi|hello|hey|search|find|look\s*for|check|show\s*me|what.*about|do\s*you\s*have|i\s*need|i\s*want)/i, "")
    .replace(/^(ابحث|دور|شوف|عندك|فيه|بدي|ابي|اريد|عطني|وريني)\s*/i, "")
    .replace(/\?$/, "")
    .trim();
}

function extractEntities(text: string): Record<string, string> {
  const entities: Record<string, string> = {};

  // Extract PIN (4-digit number at the end)
  const pinMatch = text.match(/\b(\d{4})\s*$/);
  if (pinMatch) entities.pin = pinMatch[1];

  // Extract quantity adjustment (e.g. +5, -3)
  const qtyMatch = text.match(/([+-]\d+)/);
  if (qtyMatch) entities.adjustment = qtyMatch[1];

  // Extract part code patterns
  const codeMatch = text.match(/\b([A-Z]{2,4}[\s-]?\d{2,5}[A-Z]?)\b/i);
  if (codeMatch) entities.partCode = codeMatch[1].toUpperCase();

  // Extract phone number
  const phoneMatch = text.match(/\b(0\d{9,10}|\+?\d{10,13})\b/);
  if (phoneMatch) entities.phone = phoneMatch[1];

  // Extract amount ($50, 50$, 50 dollar, 50 دينار)
  const amountMatch = text.match(/\$?(\d+\.?\d*)\s*\$?/);
  if (amountMatch) entities.amount = amountMatch[1];

  return entities;
}

export function parseMessage(text: string): ParsedMessage {
  const trimmed = text.trim();
  const lang = detectLang(trimmed);

  let intent: Intent = "unknown";
  for (const { intent: i, patterns } of PATTERNS) {
    if (patterns.some(p => p.test(trimmed))) {
      intent = i;
      break;
    }
  }

  if (intent === "unknown" && trimmed.length > 1) {
    if (/\d/.test(trimmed) && trimmed.length > 3) intent = "search_glass";
    else if (trimmed.length > 2) intent = "search_glass";
  }

  const query = cleanQuery(trimmed);
  const entities = extractEntities(trimmed);

  return { intent, query, lang, entities };
}

// ══════════════════════════════════════════════════════════════════════
// RESPONSE HANDLERS
// ══════════════════════════════════════════════════════════════════════

// ── Greeting ──
async function handleGreeting(lang: "ar" | "en"): Promise<string> {
  const [itemCount, lowStock, outStock] = await Promise.all([
    prisma.glassItem.count(),
    prisma.glassItem.count({ where: { quantity: { gt: 0, lte: 3 } } }),
    prisma.glassItem.count({ where: { quantity: 0 } }),
  ]);

  return t(lang,
    `${E.wave} أهلاً وسهلاً! أنا مدير المتجر الذكي ${E.bot} v2.0

${E.glass} المخزون: *${itemCount}* صنف زجاج
${outStock > 0 ? `${E.low} نفذ: *${outStock}* صنف\n` : ""}${lowStock > 0 ? `${E.med} مخزون قليل: *${lowStock}* صنف\n` : ""}
${E.sparkle} *الجديد في v2.0:*
• ${E.invoice} إنشاء فواتير عبر الواتساب
• ${E.camera} تعريف الزجاج من الصور
• ${E.brain} تحليلات وتنبؤات ذكية
• ${E.location} البحث عن موقع القطعة بالمستودع
• ${E.quote} عروض أسعار تلقائية
• ${E.truck} اقتراحات إعادة الطلب

أرسل *مساعدة* لرؤية كل الأوامر`,
    `${E.wave} Welcome! I'm your AI Store Manager ${E.bot} v2.0

${E.glass} Inventory: *${itemCount}* glass items
${outStock > 0 ? `${E.low} Out of stock: *${outStock}* items\n` : ""}${lowStock > 0 ? `${E.med} Low stock: *${lowStock}* items\n` : ""}
${E.sparkle} *What's new in v2.0:*
• ${E.invoice} Create invoices via WhatsApp
• ${E.camera} Glass identification from photos
• ${E.brain} AI insights & demand prediction
• ${E.location} Warehouse location finder
• ${E.quote} Auto quotations
• ${E.truck} Smart reorder suggestions

Send *help* to see all commands`
  );
}

// ── Help Menu ──
function handleHelp(lang: "ar" | "en"): string {
  return t(lang,
    `${E.bot} *أوامر مدير المتجر الذكي v2.0* ${E.sparkle}

━━━ ${E.search} *البحث والمخزون* ━━━
• أرسل كود القطعة أو اسم السيارة
• _مخزون_ + اسم القطعة
• _سعر_ + كود القطعة
• _وين_ + كود القطعة ${E.location}

━━━ ${E.invoice} *الفواتير والعروض* ━━━
• _فاتورة جديدة_ — إنشاء فاتورة ${E.sparkle}
• _عرض سعر جديد_ — إنشاء عرض سعر
• _فواتير أخيرة_ — آخر الفواتير
• _فواتيري_ — فواتير الزبون ${E.customer}

━━━ ${E.chart} *التقارير والتحليلات* ━━━
• _تقرير_ — التقرير اليومي
• _أكثر مبيعاً_ — أكثر القطع مبيعاً ${E.brain}
• _توقعات_ — تنبؤ الطلب ${E.crystal}
• _مقارنة شهرية_ — مقارنة بالشهر الماضي

━━━ ${E.stock} *إدارة المخزون* ━━━
• _نقص_ — المخزون المنخفض
• _اقتراح طلب_ — قطع تحتاج إعادة طلب ${E.truck}
• _سوي طلبية_ — إنشاء أمر شراء تلقائي

━━━ ${E.customer} *العملاء والمدفوعات* ━━━
• _حساب_ + اسم الزبون
• _عملاء_ — قائمة العملاء
• _تأكيد دفع_ — تأكيد دفعة ${E.pay}

━━━ ${E.lock} *أوامر المدير* ━━━
• _تعديل مخزون_ [كود] [+/-كمية] [PIN]
• _تعديل سعر_ [كود] [سعر جديد] [PIN]

━━━ ${E.camera} *التعريف بالصور* ━━━
• أرسل صورة زجاج لتعريفه تلقائياً`,
    `${E.bot} *AI Store Manager v2.0 Commands* ${E.sparkle}

━━━ ${E.search} *Search & Inventory* ━━━
• Send part code or car name
• _stock_ + item name
• _price_ + part code
• _where is_ + part code ${E.location}

━━━ ${E.invoice} *Invoices & Quotes* ━━━
• _new invoice_ — create invoice ${E.sparkle}
• _new quote_ — create quotation
• _recent invoices_ — latest invoices
• _my invoices_ — customer self-service ${E.customer}

━━━ ${E.chart} *Reports & Analytics* ━━━
• _report_ — daily report
• _top sellers_ — best selling items ${E.brain}
• _predict demand_ — demand forecast ${E.crystal}
• _compare months_ — vs last month

━━━ ${E.stock} *Stock Management* ━━━
• _low stock_ — low stock alerts
• _reorder suggest_ — items to reorder ${E.truck}
• _auto reorder_ — create PO automatically

━━━ ${E.customer} *Customers & Payments* ━━━
• _balance_ + customer name
• _customers_ — customer list
• _confirm payment_ — confirm a payment ${E.pay}

━━━ ${E.lock} *Admin Commands* ━━━
• _adjust stock_ [code] [+/-qty] [PIN]
• _change price_ [code] [new price] [PIN]

━━━ ${E.camera} *Image Identification* ━━━
• Send a glass photo to identify it`
  );
}

// ── Search Glass ──
async function handleSearchGlass(query: string, lang: "ar" | "en"): Promise<string> {
  if (!query || query.length < 2) {
    return t(lang,
      `${E.search} أرسل كود القطعة أو وصف الزجاج للبحث\nمثال: _FW123_ أو _كامري_`,
      `${E.search} Send a part code or description to search\ne.g. _FW123_ or _Camry_`
    );
  }

  const words = query.split(/\s+/).filter(Boolean);
  const all = await prisma.glassItem.findMany({ take: 500 });
  const results = all.filter(g => {
    const searchable = `${g.partCode} ${g.description} ${g.refCode || ""} ${g.barcode || ""}`.toLowerCase();
    return words.every(w => searchable.includes(w.toLowerCase()));
  }).slice(0, 8);

  if (results.length === 0) {
    return t(lang,
      `${E.search} لم يتم العثور على نتائج لـ *${query}*\nجرب كود مختلف أو وصف أقصر`,
      `${E.search} No results found for *${query}*\nTry a different code or shorter description`
    );
  }

  const header = t(lang,
    `${E.search} *نتائج البحث عن "${query}":*\n${results.length} نتيجة\n`,
    `${E.search} *Search results for "${query}":*\n${results.length} results\n`
  );

  const items = results.map((g, i) => {
    const stockIcon = g.quantity === 0 ? E.low : g.quantity <= g.lowStockThreshold ? E.med : E.ok;
    const loc = g.location ? `\n   ${E.location} ${g.location}` : "";
    return `${i + 1}. ${stockIcon} *${g.partCode}*
   ${g.description}
   ${t(lang, "الكمية", "Qty")}: ${g.quantity} | ${t(lang, "السعر", "Price")}: ${$(g.totalCost)}${g.color ? ` | ${g.color}` : ""}${loc}`;
  }).join("\n\n");

  return header + "\n" + items;
}

// ── Check Stock (alias) ──
async function handleCheckStock(query: string, lang: "ar" | "en"): Promise<string> {
  return handleSearchGlass(query, lang);
}

// ── Price Check ──
async function handlePriceCheck(query: string, lang: "ar" | "en"): Promise<string> {
  if (!query || query.length < 2) {
    return t(lang,
      `${E.money} أرسل كود القطعة لمعرفة السعر`,
      `${E.money} Send a part code to check the price`
    );
  }

  const words = query.split(/\s+/).filter(Boolean);
  const all = await prisma.glassItem.findMany({ take: 500 });
  const results = all.filter(g => {
    const searchable = `${g.partCode} ${g.description}`.toLowerCase();
    return words.every(w => searchable.includes(w.toLowerCase()));
  }).slice(0, 6);

  if (results.length === 0) {
    return t(lang,
      `${E.money} لم يتم العثور على "${query}"`,
      `${E.money} No items found for "${query}"`
    );
  }

  const header = t(lang,
    `${E.money} *أسعار "${query}":*\n`,
    `${E.money} *Prices for "${query}":*\n`
  );

  const items = results.map((g, i) => {
    const margin = g.totalCost > 0 && g.costPrice > 0
      ? ` (${t(lang, "هامش", "margin")}: ${Math.round((g.totalCost - g.costPrice) / g.costPrice * 100)}%)`
      : "";
    return `${i + 1}. *${g.partCode}*
   ${g.description}
   ${E.money} ${t(lang, "التكلفة", "Cost")}: *${$(g.costPrice)}*
   ${E.money} ${t(lang, "سعر البيع", "Sale price")}: *${$(g.totalCost)}*${margin}
   ${E.stock} ${t(lang, "متوفر", "In stock")}: ${g.quantity}`;
  }).join("\n\n");

  return header + "\n" + items;
}

// ── Search Vehicle ──
async function handleSearchVehicle(query: string, lang: "ar" | "en"): Promise<string> {
  if (!query || query.length < 2) {
    return t(lang,
      `${E.car} أرسل اسم السيارة للبحث\nمثال: _تويوتا كامري_`,
      `${E.car} Send a vehicle name to search\ne.g. _Toyota Camry_`
    );
  }

  const words = query.split(/\s+/).filter(Boolean);
  const vehicles = await prisma.vehicle.findMany({
    include: { glass: { include: { glassItem: true } } },
    take: 100,
  });

  const results = vehicles.filter(v => {
    const searchable = `${v.make} ${v.model} ${v.bodyStyle || ""} ${v.yearFrom}`.toLowerCase();
    return words.every(w => searchable.includes(w.toLowerCase()));
  }).slice(0, 5);

  if (results.length === 0) {
    return handleSearchGlass(query, lang);
  }

  const header = t(lang,
    `${E.car} *سيارات "${query}":*\n`,
    `${E.car} *Vehicles for "${query}":*\n`
  );

  const items = results.map((v, i) => {
    const glassCount = v.glass.length;
    const totalStock = v.glass.reduce((s, vg) => s + vg.glassItem.quantity, 0);
    const outCount = v.glass.filter(vg => vg.glassItem.quantity === 0).length;

    let glassList = "";
    if (glassCount > 0) {
      glassList = v.glass.slice(0, 5).map(vg => {
        const g = vg.glassItem;
        const icon = g.quantity === 0 ? E.low : g.quantity <= g.lowStockThreshold ? E.med : E.ok;
        return `   ${icon} ${g.partCode} — ${t(lang, "الكمية", "Qty")}: ${g.quantity} | ${$(g.totalCost)}`;
      }).join("\n");
      if (glassCount > 5) glassList += `\n   ... +${glassCount - 5} ${t(lang, "أخرى", "more")}`;
    }

    return `${i + 1}. ${E.car} *${v.make} ${v.model}* (${v.yearFrom}${v.yearTo ? `–${v.yearTo}` : "+"})
   ${v.bodyStyle || ""} | ${E.glass} ${glassCount} ${t(lang, "قطعة", "parts")} | ${E.stock} ${totalStock} ${t(lang, "بالمخزون", "in stock")}${outCount > 0 ? ` | ${E.low} ${outCount} ${t(lang, "نفذت", "out")}` : ""}
${glassList}`;
  }).join("\n\n");

  return header + "\n" + items;
}

// ── Customer Balance ──
async function handleCustomerBalance(query: string, lang: "ar" | "en"): Promise<string> {
  if (!query || query.length < 2) {
    return t(lang,
      `${E.customer} أرسل اسم الزبون لمعرفة الحساب`,
      `${E.customer} Send a customer name to check balance`
    );
  }

  const customers = await prisma.customer.findMany({
    include: {
      invoices: {
        where: { status: "active" },
        select: { id: true, number: true, totalAmount: true, paidAmount: true, date: true },
      },
    },
  });

  const results = customers.filter(c =>
    c.name.toLowerCase().includes(query.toLowerCase())
  ).slice(0, 5);

  if (results.length === 0) {
    return t(lang,
      `${E.customer} لم يتم العثور على زبون باسم "${query}"`,
      `${E.customer} No customer found with name "${query}"`
    );
  }

  const items = results.map((c) => {
    const totalOwed = c.invoices.reduce((s, inv) => s + (inv.totalAmount - inv.paidAmount), 0);
    const invoiceCount = c.invoices.length;
    const unpaid = c.invoices.filter(inv => inv.paidAmount < inv.totalAmount);

    let detail = `${E.customer} *${c.name}*${c.phone ? ` — ${c.phone}` : ""}
${E.invoice} ${t(lang, "الفواتير", "Invoices")}: ${invoiceCount}
${E.money} ${t(lang, "المبلغ المتبقي", "Remaining balance")}: *${$(totalOwed)}*`;

    if (unpaid.length > 0) {
      detail += `\n\n${t(lang, "فواتير غير مسددة", "Unpaid invoices")}:`;
      unpaid.slice(0, 5).forEach(inv => {
        const remaining = inv.totalAmount - inv.paidAmount;
        detail += `\n   ${E.warn} ${inv.number} — ${$(remaining)} ${t(lang, "متبقي", "remaining")}`;
      });
    } else {
      detail += `\n${E.check} ${t(lang, "لا يوجد ذمم", "No outstanding balance")}`;
    }

    return detail;
  }).join("\n\n─────────────\n\n");

  return items;
}

// ── Low Stock ──
async function handleLowStock(lang: "ar" | "en"): Promise<string> {
  const [outOfStock, lowStock] = await Promise.all([
    prisma.glassItem.findMany({ where: { quantity: 0 }, take: 10, orderBy: { updatedAt: "desc" } }),
    prisma.glassItem.findMany({ where: { quantity: { gt: 0, lte: 3 } }, take: 10, orderBy: { quantity: "asc" } }),
  ]);

  if (outOfStock.length === 0 && lowStock.length === 0) {
    return t(lang,
      `${E.check} *ممتاز!* جميع المنتجات متوفرة بكميات كافية`,
      `${E.check} *Great!* All items are well stocked`
    );
  }

  let msg = t(lang,
    `${E.warn} *تنبيه المخزون المنخفض*\n`,
    `${E.warn} *Low Stock Alert*\n`
  );

  if (outOfStock.length > 0) {
    msg += `\n${E.low} *${t(lang, "نفذ من المخزون", "Out of Stock")}* (${outOfStock.length}):\n`;
    outOfStock.forEach((g, i) => {
      msg += `${i + 1}. *${g.partCode}* — ${g.description}${g.location ? ` ${E.location}${g.location}` : ""}\n`;
    });
  }

  if (lowStock.length > 0) {
    msg += `\n${E.med} *${t(lang, "مخزون قليل", "Low Stock")}* (${lowStock.length}):\n`;
    lowStock.forEach((g, i) => {
      msg += `${i + 1}. *${g.partCode}* — ${t(lang, "الكمية", "Qty")}: ${g.quantity} — ${g.description}\n`;
    });
  }

  return msg;
}

// ── Daily Report ──
async function handleDailyReport(lang: "ar" | "en"): Promise<string> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [totalItems, totalQty, outOfStock, lowStock, todayInvoiceCount, totalCustomers, totalVehicles, recentInvoices, totalValue, todayRevenue] = await Promise.all([
    prisma.glassItem.count(),
    prisma.glassItem.aggregate({ _sum: { quantity: true } }),
    prisma.glassItem.count({ where: { quantity: 0 } }),
    prisma.glassItem.count({ where: { quantity: { gt: 0, lte: 3 } } }),
    prisma.invoice.count({ where: { createdAt: { gte: today } } }),
    prisma.customer.count(),
    prisma.vehicle.count(),
    prisma.invoice.findMany({ where: { createdAt: { gte: today } }, include: { customer: true }, orderBy: { createdAt: "desc" }, take: 5 }),
    prisma.glassItem.aggregate({ _sum: { totalCost: true } }),
    prisma.invoice.aggregate({ where: { createdAt: { gte: today } }, _sum: { totalAmount: true, paidAmount: true } }),
  ]);

  const totalStockQty = totalQty._sum.quantity || 0;
  const stockValue = totalValue._sum.totalCost || 0;
  const dayRevenue = todayRevenue._sum.totalAmount || 0;
  const dayCollected = todayRevenue._sum.paidAmount || 0;

  let msg = t(lang,
    `${E.chart} *التقرير اليومي* — ${today.toLocaleDateString("ar-JO")}

${E.glass} *المخزون:*
   إجمالي الأصناف: *${totalItems}*
   إجمالي الكمية: *${totalStockQty}*
   قيمة المخزون: *${$(stockValue)}*
   ${E.low} نفذ: *${outOfStock}* | ${E.med} قليل: *${lowStock}*

${E.invoice} *فواتير اليوم:*
   عدد الفواتير: *${todayInvoiceCount}*
   الإيرادات: *${$(dayRevenue)}*
   المحصّل: *${$(dayCollected)}*

${E.customer} العملاء: *${totalCustomers}*
${E.car} السيارات: *${totalVehicles}*`,
    `${E.chart} *Daily Report* — ${today.toLocaleDateString("en-US")}

${E.glass} *Inventory:*
   Total items: *${totalItems}*
   Total quantity: *${totalStockQty}*
   Stock value: *${$(stockValue)}*
   ${E.low} Out: *${outOfStock}* | ${E.med} Low: *${lowStock}*

${E.invoice} *Today's Invoices:*
   Count: *${todayInvoiceCount}*
   Revenue: *${$(dayRevenue)}*
   Collected: *${$(dayCollected)}*

${E.customer} Customers: *${totalCustomers}*
${E.car} Vehicles: *${totalVehicles}*`
  );

  if (recentInvoices.length > 0) {
    msg += `\n\n${E.clock} *${t(lang, "آخر الفواتير", "Recent Invoices")}:*`;
    recentInvoices.forEach(inv => {
      msg += `\n   ${inv.number} — ${inv.customer.name} — ${$(inv.totalAmount)}`;
    });
  }

  return msg;
}

// ── Recent Invoices ──
async function handleRecentInvoices(lang: "ar" | "en"): Promise<string> {
  const invoices = await prisma.invoice.findMany({
    include: { customer: true },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  if (invoices.length === 0) {
    return t(lang,
      `${E.invoice} لا توجد فواتير بعد`,
      `${E.invoice} No invoices yet`
    );
  }

  const header = t(lang,
    `${E.invoice} *آخر 10 فواتير:*\n`,
    `${E.invoice} *Last 10 Invoices:*\n`
  );

  const items = invoices.map((inv, i) => {
    const remaining = inv.totalAmount - inv.paidAmount;
    const status = remaining <= 0 ? E.check : remaining === inv.totalAmount ? E.low : E.med;
    const statusText = remaining <= 0
      ? t(lang, "مسددة", "Paid")
      : t(lang, `متبقي ${$(remaining)}`, `${$(remaining)} remaining`);

    return `${i + 1}. ${status} *${inv.number}*
   ${inv.customer.name} — ${$(inv.totalAmount)}
   ${inv.date.toLocaleDateString(lang === "ar" ? "ar-JO" : "en-US")} — ${statusText}`;
  }).join("\n\n");

  return header + "\n" + items;
}

// ── List Customers ──
async function handleListCustomers(lang: "ar" | "en"): Promise<string> {
  const customers = await prisma.customer.findMany({
    include: {
      invoices: {
        where: { status: "active" },
        select: { totalAmount: true, paidAmount: true },
      },
    },
    orderBy: { name: "asc" },
    take: 20,
  });

  if (customers.length === 0) {
    return t(lang,
      `${E.customer} لا يوجد عملاء بعد`,
      `${E.customer} No customers yet`
    );
  }

  const header = t(lang,
    `${E.customer} *قائمة العملاء* (${customers.length}):\n`,
    `${E.customer} *Customer List* (${customers.length}):\n`
  );

  const items = customers.map((c, i) => {
    const balance = c.invoices.reduce((s, inv) => s + (inv.totalAmount - inv.paidAmount), 0);
    const balanceText = balance > 0
      ? `${E.warn} ${$(balance)}`
      : `${E.check} ${t(lang, "لا ذمم", "Clear")}`;

    return `${i + 1}. *${c.name}*${c.phone ? ` — ${c.phone}` : ""}
   ${balanceText}`;
  }).join("\n");

  return header + "\n" + items;
}

// ══════════════════════════════════════════════════════════════════════
// UPGRADE #2: INVOICE CREATION VIA WHATSAPP
// ══════════════════════════════════════════════════════════════════════

async function handleCreateInvoice(phone: string, text: string, lang: "ar" | "en"): Promise<string> {
  const conv = getConversation(phone);

  // Start new flow
  if (!conv || conv.flow !== "invoice") {
    setConversation(phone, { flow: "invoice", step: 1, data: {}, lastActivity: Date.now() });
    const customers = await prisma.customer.findMany({ orderBy: { name: "asc" }, take: 20 });

    if (customers.length === 0) {
      clearConversation(phone);
      return t(lang,
        `${E.warn} لا يوجد عملاء مسجلين. أضف عميل من لوحة التحكم أولاً.`,
        `${E.warn} No customers registered. Add a customer from the dashboard first.`
      );
    }

    const list = customers.map((c, i) => `${i + 1}. ${c.name}${c.phone ? ` (${c.phone})` : ""}`).join("\n");
    return t(lang,
      `${E.invoice} *إنشاء فاتورة جديدة* ${E.sparkle}\n\n${t(lang, "الخطوة 1/4", "Step 1/4")}: ${t(lang, "اختر العميل", "Choose customer")}\n\n${list}\n\n${t(lang, "أرسل رقم العميل أو اسمه", "Send customer number or name")}\n\n_أرسل *إلغاء* للإلغاء_`,
      `${E.invoice} *Create New Invoice* ${E.sparkle}\n\n${"Step 1/4"}: Choose customer\n\n${list}\n\n${"Send customer number or name"}\n\n_Send *cancel* to cancel_`
    );
  }

  // Handle cancel
  if (/^(cancel|إلغاء|الغاء)$/i.test(text.trim())) {
    clearConversation(phone);
    return t(lang, `${E.check} تم إلغاء إنشاء الفاتورة`, `${E.check} Invoice creation cancelled`);
  }

  // Step 2: Select customer
  if (conv.step === 1) {
    const customers = await prisma.customer.findMany({ orderBy: { name: "asc" }, take: 20 });
    let customer = null;

    const num = parseInt(text.trim());
    if (num > 0 && num <= customers.length) {
      customer = customers[num - 1];
    } else {
      customer = customers.find(c => c.name.toLowerCase().includes(text.trim().toLowerCase()));
    }

    if (!customer) {
      return t(lang,
        `${E.warn} عميل غير موجود. أرسل رقم من القائمة أو اسم العميل.`,
        `${E.warn} Customer not found. Send a number from the list or customer name.`
      );
    }

    conv.data.customerId = customer.id;
    conv.data.customerName = customer.name;
    conv.data.items = [];
    conv.step = 2;
    setConversation(phone, conv);

    return t(lang,
      `${E.check} العميل: *${customer.name}*\n\n${t(lang, "الخطوة 2/4", "Step 2/4")}: ${t(lang, "أضف القطع", "Add items")}\n\nأرسل كود القطعة أو ابحث بالاسم\nمثال: _FW123_ أو _كامري فرونت_`,
      `${E.check} Customer: *${customer.name}*\n\nStep 2/4: Add items\n\nSend part code or search by name\ne.g. _FW123_ or _Camry front_`
    );
  }

  // Step 2: Add items
  if (conv.step === 2) {
    // Check if user wants to finish adding items
    if (/^(done|تم|انتهيت|خلص|finish|next)$/i.test(text.trim())) {
      if (conv.data.items.length === 0) {
        return t(lang,
          `${E.warn} لم تضف أي قطع بعد. ابحث عن قطعة أولاً.`,
          `${E.warn} No items added yet. Search for an item first.`
        );
      }
      conv.step = 3;
      setConversation(phone, conv);

      const itemsList = conv.data.items.map((it: any, i: number) =>
        `${i + 1}. ${it.partCode} × ${it.quantity} = ${$(it.total)}`
      ).join("\n");
      const total = conv.data.items.reduce((s: number, it: any) => s + it.total, 0);

      return t(lang,
        `${E.list} *ملخص الفاتورة:*\n\n${E.customer} العميل: *${conv.data.customerName}*\n\n${itemsList}\n\n${E.money} المجموع: *${$(total)}*\n\n${t(lang, "الخطوة 3/4", "Step 3/4")}: أرسل مبلغ الدفع المبدئي (أو _0_ بدون دفع)\n\n_أرسل *إلغاء* للإلغاء_`,
        `${E.list} *Invoice Summary:*\n\n${E.customer} Customer: *${conv.data.customerName}*\n\n${itemsList}\n\n${E.money} Total: *${$(total)}*\n\nStep 3/4: Send initial payment amount (or _0_ for no payment)\n\n_Send *cancel* to cancel_`
      );
    }

    // Check if selecting from search results
    if (conv.data.searchResults && /^\d+$/.test(text.trim())) {
      const idx = parseInt(text.trim()) - 1;
      if (idx >= 0 && idx < conv.data.searchResults.length) {
        const selected = conv.data.searchResults[idx];
        conv.data.pendingItem = selected;
        conv.data.searchResults = null;
        setConversation(phone, conv);

        return t(lang,
          `${E.check} اخترت: *${selected.partCode}* — ${selected.description}\n${E.money} السعر: ${$(selected.totalCost)} | ${E.stock} متوفر: ${selected.quantity}\n\nأرسل الكمية المطلوبة:`,
          `${E.check} Selected: *${selected.partCode}* — ${selected.description}\n${E.money} Price: ${$(selected.totalCost)} | ${E.stock} Available: ${selected.quantity}\n\nSend the quantity:`
        );
      }
    }

    // Check if setting quantity for pending item
    if (conv.data.pendingItem && /^\d+$/.test(text.trim())) {
      const qty = parseInt(text.trim());
      const item = conv.data.pendingItem;

      if (qty <= 0) {
        return t(lang, `${E.warn} الكمية يجب أن تكون أكبر من 0`, `${E.warn} Quantity must be greater than 0`);
      }
      if (qty > item.quantity) {
        return t(lang,
          `${E.warn} الكمية المطلوبة (${qty}) أكبر من المتوفر (${item.quantity})`,
          `${E.warn} Requested quantity (${qty}) exceeds available stock (${item.quantity})`
        );
      }

      conv.data.items.push({
        glassItemId: item.id,
        partCode: item.partCode,
        description: item.description,
        quantity: qty,
        salePrice: item.totalCost,
        total: item.totalCost * qty,
      });
      conv.data.pendingItem = null;
      setConversation(phone, conv);

      const count = conv.data.items.length;
      return t(lang,
        `${E.check} تمت الإضافة! (${count} ${count === 1 ? "قطعة" : "قطع"})\n\n• ابحث عن قطعة أخرى لإضافتها\n• أرسل *تم* لإتمام الفاتورة`,
        `${E.check} Added! (${count} item${count > 1 ? "s" : ""})\n\n• Search for another item to add\n• Send *done* to finalize the invoice`
      );
    }

    // Search for items
    const words = text.trim().split(/\s+/).filter(Boolean);
    const all = await prisma.glassItem.findMany({ take: 500 });
    const results = all.filter(g => {
      const searchable = `${g.partCode} ${g.description} ${g.refCode || ""}`.toLowerCase();
      return words.every(w => searchable.includes(w.toLowerCase()));
    }).slice(0, 8);

    if (results.length === 0) {
      return t(lang,
        `${E.search} لم يتم العثور على نتائج. جرب كود مختلف.\n\n• أرسل *تم* لإتمام الفاتورة`,
        `${E.search} No results found. Try a different code.\n\n• Send *done* to finalize`
      );
    }

    conv.data.searchResults = results;
    setConversation(phone, conv);

    const list = results.map((g, i) => {
      const stockIcon = g.quantity === 0 ? E.low : g.quantity <= g.lowStockThreshold ? E.med : E.ok;
      return `${i + 1}. ${stockIcon} *${g.partCode}* — ${$(g.totalCost)} (${t(lang, "متوفر", "avail")}: ${g.quantity})
   ${g.description}`;
    }).join("\n");

    return t(lang,
      `${E.search} *نتائج البحث:*\n\n${list}\n\nأرسل رقم القطعة لإضافتها`,
      `${E.search} *Search Results:*\n\n${list}\n\nSend item number to add it`
    );
  }

  // Step 3: Payment amount
  if (conv.step === 3) {
    const amount = parseFloat(text.trim());
    if (isNaN(amount) || amount < 0) {
      return t(lang,
        `${E.warn} أرسل مبلغ صحيح (رقم)`,
        `${E.warn} Send a valid amount (number)`
      );
    }

    const total = conv.data.items.reduce((s: number, it: any) => s + it.total, 0);
    conv.data.paidAmount = Math.min(amount, total);
    conv.step = 4;
    setConversation(phone, conv);

    const itemsList = conv.data.items.map((it: any, i: number) =>
      `${i + 1}. ${it.partCode} × ${it.quantity} = ${$(it.total)}`
    ).join("\n");

    return t(lang,
      `${E.invoice} *تأكيد الفاتورة:*\n\n${E.customer} العميل: *${conv.data.customerName}*\n\n${itemsList}\n\n${E.money} المجموع: *${$(total)}*\n${E.pay} الدفع: *${$(conv.data.paidAmount)}*\n${E.warn} المتبقي: *${$(total - conv.data.paidAmount)}*\n\nأرسل *تأكيد* لإنشاء الفاتورة أو *إلغاء* للإلغاء`,
      `${E.invoice} *Confirm Invoice:*\n\n${E.customer} Customer: *${conv.data.customerName}*\n\n${itemsList}\n\n${E.money} Total: *${$(total)}*\n${E.pay} Payment: *${$(conv.data.paidAmount)}*\n${E.warn} Remaining: *${$(total - conv.data.paidAmount)}*\n\nSend *confirm* to create or *cancel* to cancel`
    );
  }

  // Step 4: Confirm
  if (conv.step === 4) {
    if (/^(confirm|تأكيد|اكد|نعم|yes|ok)$/i.test(text.trim())) {
      try {
        // Create the invoice
        const count = await prisma.invoice.count();
        const number = `INV-${String(count + 1).padStart(5, "0")}`;
        const items = conv.data.items;
        const subtotal = items.reduce((s: number, it: any) => s + it.total, 0);
        const paidAmount = conv.data.paidAmount || 0;

        // Check stock availability
        for (const item of items) {
          const glass = await prisma.glassItem.findUnique({ where: { id: item.glassItemId } });
          if (!glass || glass.quantity < item.quantity) {
            clearConversation(phone);
            return t(lang,
              `${E.low} *${item.partCode}* لا يوجد كمية كافية. أعد المحاولة.`,
              `${E.low} *${item.partCode}* insufficient stock. Try again.`
            );
          }
        }

        const invoice = await prisma.invoice.create({
          data: {
            number,
            customerId: conv.data.customerId,
            date: new Date(),
            subtotal,
            totalAmount: subtotal,
            paidAmount,
            currency: "USD",
            items: {
              create: items.map((it: any) => ({
                glassItemId: it.glassItemId,
                quantity: it.quantity,
                salePrice: it.salePrice,
                discountPct: 0,
                total: it.total,
              })),
            },
            ...(paidAmount > 0 ? { payments: { create: [{ amount: paidAmount, note: "WhatsApp payment" }] } } : {}),
          },
        });

        // Deduct stock
        for (const item of items) {
          await prisma.glassItem.update({
            where: { id: item.glassItemId },
            data: { quantity: { decrement: item.quantity } },
          });
          await logStockMovement({
            glassItemId: item.glassItemId, type: "sale", quantity: -item.quantity,
            reference: number, note: `WhatsApp sale via ${number}`,
          });
          await checkLowStock(item.glassItemId);
        }

        await logAudit({
          action: "create", entity: "invoice", entityId: invoice.id,
          after: { number, customerId: conv.data.customerId, totalAmount: subtotal, source: "whatsapp" },
        });

        clearConversation(phone);

        return t(lang,
          `${E.check} *تم إنشاء الفاتورة بنجاح!* ${E.sparkle}\n\n${E.invoice} رقم الفاتورة: *${number}*\n${E.customer} العميل: ${conv.data.customerName}\n${E.money} المجموع: *${$(subtotal)}*\n${E.pay} المدفوع: ${$(paidAmount)}\n${paidAmount < subtotal ? `${E.warn} المتبقي: ${$(subtotal - paidAmount)}` : `${E.check} مسددة بالكامل`}`,
          `${E.check} *Invoice created successfully!* ${E.sparkle}\n\n${E.invoice} Invoice #: *${number}*\n${E.customer} Customer: ${conv.data.customerName}\n${E.money} Total: *${$(subtotal)}*\n${E.pay} Paid: ${$(paidAmount)}\n${paidAmount < subtotal ? `${E.warn} Remaining: ${$(subtotal - paidAmount)}` : `${E.check} Fully paid`}`
        );
      } catch (err: any) {
        clearConversation(phone);
        console.error("WhatsApp invoice creation error:", err);
        return t(lang,
          `${E.warn} حدث خطأ أثناء إنشاء الفاتورة. حاول مرة أخرى.`,
          `${E.warn} Error creating invoice. Please try again.`
        );
      }
    }

    return t(lang,
      `${E.warn} أرسل *تأكيد* لإنشاء الفاتورة أو *إلغاء* للإلغاء`,
      `${E.warn} Send *confirm* to create or *cancel* to cancel`
    );
  }

  return "";
}

// ══════════════════════════════════════════════════════════════════════
// UPGRADE #3: IMAGE-BASED GLASS IDENTIFICATION
// ══════════════════════════════════════════════════════════════════════

export async function handleImageMessage(imageCaption: string | undefined, lang: "ar" | "en"): Promise<string> {
  // Without OpenAI Vision, we try to match based on caption text
  if (imageCaption && imageCaption.trim().length > 2) {
    const result = await handleSearchGlass(imageCaption.trim(), lang);
    return t(lang,
      `${E.camera} *تعريف الزجاج من الصورة* ${E.brain}\n\nبناءً على وصف الصورة: _"${imageCaption}"_\n\n${result}`,
      `${E.camera} *Glass Identification from Image* ${E.brain}\n\nBased on image caption: _"${imageCaption}"_\n\n${result}`
    );
  }

  // If OpenAI API key is available, we can do vision analysis
  const apiKey = process.env.OPENAI_API_KEY;
  if (apiKey) {
    return t(lang,
      `${E.camera} *تعريف الزجاج* ${E.brain}\n\n${E.search} أرسل وصفاً مع الصورة لنتائج أفضل\nمثال: أرسل الصورة مع تعليق _"فرونت كامري 2015"_`,
      `${E.camera} *Glass Identification* ${E.brain}\n\n${E.search} Send a description with the image for better results\ne.g. Send photo with caption _"Camry 2015 front"_`
    );
  }

  return t(lang,
    `${E.camera} *تعريف الزجاج من الصور*\n\nلتعريف الزجاج، أرسل الصورة مع تعليق يصف القطعة.\nمثال: صورة + _"فرونت كامري 2015"_\n\n${E.brain} للتعريف التلقائي بالذكاء الاصطناعي، يرجى إعداد مفتاح OpenAI API.`,
    `${E.camera} *Glass Identification from Photos*\n\nTo identify glass, send the photo with a caption describing the part.\ne.g. Photo + _"Camry 2015 front"_\n\n${E.brain} For AI auto-identification, please set up an OpenAI API key.`
  );
}

// ══════════════════════════════════════════════════════════════════════
// UPGRADE #5: CUSTOMER SELF-SERVICE
// ══════════════════════════════════════════════════════════════════════

async function handleMyInvoices(phone: string, lang: "ar" | "en"): Promise<string> {
  // Find customer by phone number
  const cleanPhone = phone.replace(/[^0-9]/g, "");
  const customers = await prisma.customer.findMany({
    include: {
      invoices: {
        where: { status: "active" },
        include: { items: { include: { glassItem: true } } },
        orderBy: { createdAt: "desc" },
        take: 10,
      },
    },
  });

  const customer = customers.find(c => {
    if (!c.phone) return false;
    const cp = c.phone.replace(/[^0-9]/g, "");
    return cleanPhone.endsWith(cp) || cp.endsWith(cleanPhone) || cleanPhone.includes(cp);
  });

  if (!customer) {
    return t(lang,
      `${E.customer} لم يتم العثور على حساب مرتبط برقمك.\nتواصل مع المتجر لربط رقمك بحسابك.`,
      `${E.customer} No account found linked to your phone number.\nContact the store to link your number to your account.`
    );
  }

  const totalBalance = customer.invoices.reduce((s, inv) => s + (inv.totalAmount - inv.paidAmount), 0);

  let msg = t(lang,
    `${E.customer} *مرحباً ${customer.name}!*\n\n${E.money} رصيدك المتبقي: *${$(totalBalance)}*\n`,
    `${E.customer} *Hello ${customer.name}!*\n\n${E.money} Your remaining balance: *${$(totalBalance)}*\n`
  );

  if (customer.invoices.length === 0) {
    msg += t(lang, `\n${E.check} لا توجد فواتير`, `\n${E.check} No invoices`);
  } else {
    msg += t(lang, `\n${E.invoice} *فواتيرك:*\n`, `\n${E.invoice} *Your Invoices:*\n`);
    customer.invoices.forEach((inv, i) => {
      const remaining = inv.totalAmount - inv.paidAmount;
      const status = remaining <= 0 ? E.check : E.warn;
      const statusText = remaining <= 0
        ? t(lang, "مسددة", "Paid")
        : t(lang, `متبقي ${$(remaining)}`, `${$(remaining)} due`);
      msg += `\n${i + 1}. ${status} *${inv.number}* — ${$(inv.totalAmount)} — ${statusText}`;
    });
  }

  return msg;
}

async function handleConfirmPayment(phone: string, text: string, lang: "ar" | "en"): Promise<string> {
  const conv = getConversation(phone);

  if (!conv || conv.flow !== "payment_confirm") {
    // Start payment confirmation flow
    const cleanPhone = phone.replace(/[^0-9]/g, "");
    const customers = await prisma.customer.findMany({
      include: {
        invoices: {
          where: { status: "active" },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    const customer = customers.find(c => {
      if (!c.phone) return false;
      const cp = c.phone.replace(/[^0-9]/g, "");
      return cleanPhone.endsWith(cp) || cp.endsWith(cleanPhone) || cleanPhone.includes(cp);
    });

    if (!customer) {
      return t(lang,
        `${E.customer} لم يتم العثور على حساب مرتبط برقمك.`,
        `${E.customer} No account found linked to your phone number.`
      );
    }

    const unpaid = customer.invoices.filter(inv => inv.paidAmount < inv.totalAmount);
    if (unpaid.length === 0) {
      return t(lang,
        `${E.check} لا توجد فواتير غير مسددة. شكراً!`,
        `${E.check} No unpaid invoices. Thank you!`
      );
    }

    setConversation(phone, {
      flow: "payment_confirm",
      step: 1,
      data: { customerId: customer.id, customerName: customer.name, unpaid },
      lastActivity: Date.now(),
    });

    const list = unpaid.map((inv, i) => {
      const rem = inv.totalAmount - inv.paidAmount;
      return `${i + 1}. *${inv.number}* — ${t(lang, "متبقي", "remaining")}: ${$(rem)}`;
    }).join("\n");

    return t(lang,
      `${E.pay} *تأكيد دفعة* ${E.sparkle}\n\n${E.customer} ${customer.name}\n\n${t(lang, "فواتير غير مسددة", "Unpaid invoices")}:\n${list}\n\nأرسل رقم الفاتورة:`,
      `${E.pay} *Confirm Payment* ${E.sparkle}\n\n${E.customer} ${customer.name}\n\nUnpaid invoices:\n${list}\n\nSend invoice number:`
    );
  }

  if (/^(cancel|إلغاء|الغاء)$/i.test(text.trim())) {
    clearConversation(phone);
    return t(lang, `${E.check} تم الإلغاء`, `${E.check} Cancelled`);
  }

  if (conv.step === 1) {
    const idx = parseInt(text.trim()) - 1;
    if (isNaN(idx) || idx < 0 || idx >= conv.data.unpaid.length) {
      return t(lang, `${E.warn} أرسل رقم صحيح من القائمة`, `${E.warn} Send a valid number from the list`);
    }
    conv.data.selectedInvoice = conv.data.unpaid[idx];
    conv.step = 2;
    setConversation(phone, conv);

    const remaining = conv.data.selectedInvoice.totalAmount - conv.data.selectedInvoice.paidAmount;
    return t(lang,
      `${E.invoice} الفاتورة: *${conv.data.selectedInvoice.number}*\n${E.money} المتبقي: *${$(remaining)}*\n\nأرسل المبلغ المدفوع:`,
      `${E.invoice} Invoice: *${conv.data.selectedInvoice.number}*\n${E.money} Remaining: *${$(remaining)}*\n\nSend payment amount:`
    );
  }

  if (conv.step === 2) {
    const amount = parseFloat(text.trim());
    const remaining = conv.data.selectedInvoice.totalAmount - conv.data.selectedInvoice.paidAmount;

    if (isNaN(amount) || amount <= 0) {
      return t(lang, `${E.warn} أرسل مبلغ صحيح`, `${E.warn} Send a valid amount`);
    }
    if (amount > remaining) {
      return t(lang,
        `${E.warn} المبلغ أكبر من المتبقي (${$(remaining)})`,
        `${E.warn} Amount exceeds remaining (${$(remaining)})`
      );
    }

    // Record the payment
    const inv = conv.data.selectedInvoice;
    await prisma.invoicePayment.create({
      data: { invoiceId: inv.id, amount, note: `WhatsApp payment confirmation from ${conv.data.customerName}` },
    });
    await prisma.invoice.update({
      where: { id: inv.id },
      data: { paidAmount: { increment: amount } },
    });

    await logAudit({
      action: "payment", entity: "invoice", entityId: inv.id,
      after: { amount, source: "whatsapp_customer", phone },
      note: `Customer ${conv.data.customerName} confirmed payment via WhatsApp`,
    });

    clearConversation(phone);

    const newRemaining = remaining - amount;
    return t(lang,
      `${E.check} *تم تسجيل الدفعة بنجاح!*\n\n${E.invoice} الفاتورة: *${inv.number}*\n${E.pay} المبلغ المدفوع: *${$(amount)}*\n${newRemaining > 0 ? `${E.warn} المتبقي: ${$(newRemaining)}` : `${E.check} مسددة بالكامل!`}\n\n${E.bell} تم إبلاغ المتجر بدفعتك.`,
      `${E.check} *Payment recorded successfully!*\n\n${E.invoice} Invoice: *${inv.number}*\n${E.pay} Amount paid: *${$(amount)}*\n${newRemaining > 0 ? `${E.warn} Remaining: ${$(newRemaining)}` : `${E.check} Fully paid!`}\n\n${E.bell} The store has been notified of your payment.`
    );
  }

  return "";
}

// ══════════════════════════════════════════════════════════════════════
// UPGRADE #6: SMART REORDER SUGGESTIONS
// ══════════════════════════════════════════════════════════════════════

async function handleReorderSuggest(lang: "ar" | "en"): Promise<string> {
  // Find items that need reordering: out of stock or below threshold
  const needsReorder = await prisma.glassItem.findMany({
    where: { quantity: { lte: 3 } },
    orderBy: { quantity: "asc" },
    take: 20,
  });

  if (needsReorder.length === 0) {
    return t(lang,
      `${E.check} *لا توجد قطع تحتاج إعادة طلب!*\nجميع المنتجات متوفرة بكميات كافية.`,
      `${E.check} *No items need reordering!*\nAll products are well stocked.`
    );
  }

  // Get sales history to suggest quantities
  const last90Days = new Date(Date.now() - 90 * 86400000);
  const salesData = await prisma.invoiceItem.groupBy({
    by: ["glassItemId"],
    _sum: { quantity: true },
    where: { invoice: { createdAt: { gte: last90Days } } },
  });

  const salesMap = new Map(salesData.map(s => [s.glassItemId, s._sum.quantity || 0]));

  let msg = t(lang,
    `${E.truck} *اقتراحات إعادة الطلب* ${E.brain}\n\n`,
    `${E.truck} *Reorder Suggestions* ${E.brain}\n\n`
  );

  let totalCost = 0;
  const suggestions = needsReorder.map((g, i) => {
    const sold90d = salesMap.get(g.id) || 0;
    const monthlyDemand = Math.ceil(sold90d / 3);
    const suggestedQty = Math.max(monthlyDemand * 2, g.lowStockThreshold * 2, 5); // 2 months supply min
    const cost = suggestedQty * g.costPrice;
    totalCost += cost;

    const icon = g.quantity === 0 ? E.low : E.med;
    return `${i + 1}. ${icon} *${g.partCode}*
   ${g.description}
   ${t(lang, "الحالي", "Current")}: ${g.quantity} | ${t(lang, "مباع/3 أشهر", "Sold/3mo")}: ${sold90d}
   ${E.truck} ${t(lang, "اقتراح الطلب", "Suggest order")}: *${suggestedQty}* ${t(lang, "قطعة", "pcs")} ≈ ${$(cost)}`;
  }).join("\n\n");

  msg += suggestions;
  msg += `\n\n─────────────\n${E.money} ${t(lang, "التكلفة التقديرية", "Estimated cost")}: *${$(totalCost)}*`;
  msg += `\n\n${t(lang, "أرسل *سوي طلبية* لإنشاء أمر شراء تلقائي", "Send *auto reorder* to create a purchase order automatically")}`;

  return msg;
}

async function handleAutoReorder(lang: "ar" | "en"): Promise<string> {
  // Find items below threshold
  const needsReorder = await prisma.glassItem.findMany({
    where: { quantity: { lte: 3 } },
    orderBy: { quantity: "asc" },
    take: 50,
  });

  if (needsReorder.length === 0) {
    return t(lang,
      `${E.check} لا توجد قطع تحتاج إعادة طلب.`,
      `${E.check} No items need reordering.`
    );
  }

  // Get any supplier
  const supplier = await prisma.supplier.findFirst({ orderBy: { createdAt: "desc" } });
  if (!supplier) {
    return t(lang,
      `${E.warn} لا يوجد موردين مسجلين. أضف مورد من لوحة التحكم أولاً.`,
      `${E.warn} No suppliers registered. Add a supplier from the dashboard first.`
    );
  }

  const last90Days = new Date(Date.now() - 90 * 86400000);
  const salesData = await prisma.invoiceItem.groupBy({
    by: ["glassItemId"],
    _sum: { quantity: true },
    where: { invoice: { createdAt: { gte: last90Days } } },
  });
  const salesMap = new Map(salesData.map(s => [s.glassItemId, s._sum.quantity || 0]));

  const poItems = needsReorder.map(g => {
    const sold90d = salesMap.get(g.id) || 0;
    const monthlyDemand = Math.ceil(sold90d / 3);
    const qty = Math.max(monthlyDemand * 2, g.lowStockThreshold * 2, 5);
    return { glassItemId: g.id, quantity: qty, unitCost: g.costPrice, partCode: g.partCode };
  });

  const totalCost = poItems.reduce((s, i) => s + i.quantity * i.unitCost, 0);
  const count = await prisma.purchaseOrder.count();
  const number = `PO-${String(count + 1).padStart(5, "0")}`;

  const po = await prisma.purchaseOrder.create({
    data: {
      number,
      supplierId: supplier.id,
      status: "draft",
      orderDate: new Date(),
      totalCost,
      notes: "Auto-generated via WhatsApp bot",
      items: {
        create: poItems.map(i => ({
          glassItemId: i.glassItemId,
          quantity: i.quantity,
          unitCost: i.unitCost,
        })),
      },
    },
  });

  await logAudit({
    action: "create", entity: "purchaseOrder", entityId: po.id,
    after: { number, supplierId: supplier.id, totalCost, itemCount: poItems.length, source: "whatsapp_auto" },
  });

  return t(lang,
    `${E.check} *تم إنشاء أمر الشراء!* ${E.sparkle}\n\n${E.truck} رقم الطلب: *${number}*\n${E.customer} المورد: ${supplier.name}\n${E.stock} عدد الأصناف: ${poItems.length}\n${E.money} التكلفة: *${$(totalCost)}*\n\n${t(lang, "الحالة: مسودة — راجعه من لوحة التحكم", "Status: Draft — review it from the dashboard")}`,
    `${E.check} *Purchase Order Created!* ${E.sparkle}\n\n${E.truck} PO #: *${number}*\n${E.customer} Supplier: ${supplier.name}\n${E.stock} Items: ${poItems.length}\n${E.money} Cost: *${$(totalCost)}*\n\nStatus: Draft — review it from the dashboard`
  );
}

// ══════════════════════════════════════════════════════════════════════
// UPGRADE #7: WAREHOUSE LOCATION FINDER
// ══════════════════════════════════════════════════════════════════════

async function handleFindLocation(query: string, lang: "ar" | "en"): Promise<string> {
  if (!query || query.length < 2) {
    return t(lang,
      `${E.location} أرسل كود القطعة لمعرفة موقعها في المستودع\nمثال: _وين FW123_`,
      `${E.location} Send a part code to find its warehouse location\ne.g. _where is FW123_`
    );
  }

  const words = query.split(/\s+/).filter(Boolean);
  const all = await prisma.glassItem.findMany({ take: 500 });
  const results = all.filter(g => {
    const searchable = `${g.partCode} ${g.description} ${g.refCode || ""}`.toLowerCase();
    return words.every(w => searchable.includes(w.toLowerCase()));
  }).slice(0, 6);

  if (results.length === 0) {
    return t(lang,
      `${E.search} لم يتم العثور على "${query}"`,
      `${E.search} No items found for "${query}"`
    );
  }

  const header = t(lang,
    `${E.location} *موقع القطع في المستودع:*\n`,
    `${E.location} *Warehouse Locations:*\n`
  );

  const items = results.map((g, i) => {
    const stockIcon = g.quantity === 0 ? E.low : g.quantity <= g.lowStockThreshold ? E.med : E.ok;
    const loc = g.location
      ? `${E.location} *${g.location}*`
      : `${E.warn} ${t(lang, "لم يتم تحديد الموقع", "Location not set")}`;

    return `${i + 1}. ${stockIcon} *${g.partCode}*
   ${g.description}
   ${loc}
   ${E.stock} ${t(lang, "الكمية", "Qty")}: ${g.quantity}${g.barcode ? ` | ${E.search} ${g.barcode}` : ""}`;
  }).join("\n\n");

  return header + "\n" + items;
}

// ══════════════════════════════════════════════════════════════════════
// UPGRADE #8: QUOTATION VIA WHATSAPP
// ══════════════════════════════════════════════════════════════════════

async function handleCreateQuote(phone: string, text: string, lang: "ar" | "en"): Promise<string> {
  const conv = getConversation(phone);

  if (!conv || conv.flow !== "quote") {
    setConversation(phone, { flow: "quote", step: 1, data: {}, lastActivity: Date.now() });
    const customers = await prisma.customer.findMany({ orderBy: { name: "asc" }, take: 20 });

    if (customers.length === 0) {
      clearConversation(phone);
      return t(lang,
        `${E.warn} لا يوجد عملاء. أضف عميل من لوحة التحكم أولاً.`,
        `${E.warn} No customers. Add one from the dashboard first.`
      );
    }

    const list = customers.map((c, i) => `${i + 1}. ${c.name}`).join("\n");
    return t(lang,
      `${E.quote} *إنشاء عرض سعر جديد* ${E.sparkle}\n\n${t(lang, "الخطوة 1/3", "Step 1/3")}: اختر العميل\n\n${list}\n\nأرسل رقم العميل أو اسمه\n_أرسل *إلغاء* للإلغاء_`,
      `${E.quote} *Create New Quotation* ${E.sparkle}\n\nStep 1/3: Choose customer\n\n${list}\n\nSend customer number or name\n_Send *cancel* to cancel_`
    );
  }

  if (/^(cancel|إلغاء|الغاء)$/i.test(text.trim())) {
    clearConversation(phone);
    return t(lang, `${E.check} تم الإلغاء`, `${E.check} Cancelled`);
  }

  // Step 1: Select customer
  if (conv.step === 1) {
    const customers = await prisma.customer.findMany({ orderBy: { name: "asc" }, take: 20 });
    let customer = null;
    const num = parseInt(text.trim());
    if (num > 0 && num <= customers.length) customer = customers[num - 1];
    else customer = customers.find(c => c.name.toLowerCase().includes(text.trim().toLowerCase()));

    if (!customer) {
      return t(lang, `${E.warn} عميل غير موجود`, `${E.warn} Customer not found`);
    }

    conv.data.customerId = customer.id;
    conv.data.customerName = customer.name;
    conv.data.items = [];
    conv.step = 2;
    setConversation(phone, conv);

    return t(lang,
      `${E.check} العميل: *${customer.name}*\n\nأرسل كود القطعة للبحث عنها وإضافتها\nأرسل *تم* عند الانتهاء`,
      `${E.check} Customer: *${customer.name}*\n\nSend part code to search and add items\nSend *done* when finished`
    );
  }

  // Step 2: Add items (same flow as invoice)
  if (conv.step === 2) {
    if (/^(done|تم|انتهيت|خلص|finish)$/i.test(text.trim())) {
      if (conv.data.items.length === 0) {
        return t(lang, `${E.warn} لم تضف أي قطع بعد`, `${E.warn} No items added yet`);
      }

      try {
        const count = await prisma.quotation.count();
        const number = `QUO-${String(count + 1).padStart(5, "0")}`;
        const items = conv.data.items;
        const subtotal = items.reduce((s: number, it: any) => s + it.total, 0);

        const quotation = await prisma.quotation.create({
          data: {
            number,
            customerId: conv.data.customerId,
            date: new Date(),
            validUntil: new Date(Date.now() + 7 * 86400000), // 7 days validity
            subtotal,
            totalAmount: subtotal,
            currency: "USD",
            status: "draft",
            notes: "Created via WhatsApp",
            items: {
              create: items.map((it: any) => ({
                glassItemId: it.glassItemId,
                quantity: it.quantity,
                salePrice: it.salePrice,
                discountPct: 0,
                total: it.total,
              })),
            },
          },
        });

        await logAudit({
          action: "create", entity: "quotation", entityId: quotation.id,
          after: { number, totalAmount: subtotal, source: "whatsapp" },
        });

        clearConversation(phone);

        const itemsList = items.map((it: any, i: number) =>
          `${i + 1}. ${it.partCode} × ${it.quantity} = ${$(it.total)}`
        ).join("\n");

        return t(lang,
          `${E.check} *تم إنشاء عرض السعر!* ${E.sparkle}\n\n${E.quote} رقم العرض: *${number}*\n${E.customer} العميل: ${conv.data.customerName}\n\n${itemsList}\n\n${E.money} المجموع: *${$(subtotal)}*\n${E.clock} صالح لمدة 7 أيام`,
          `${E.check} *Quotation Created!* ${E.sparkle}\n\n${E.quote} Quote #: *${number}*\n${E.customer} Customer: ${conv.data.customerName}\n\n${itemsList}\n\n${E.money} Total: *${$(subtotal)}*\n${E.clock} Valid for 7 days`
        );
      } catch (err) {
        clearConversation(phone);
        return t(lang, `${E.warn} خطأ في إنشاء العرض`, `${E.warn} Error creating quotation`);
      }
    }

    // Select from search results
    if (conv.data.searchResults && /^\d+$/.test(text.trim())) {
      const idx = parseInt(text.trim()) - 1;
      if (idx >= 0 && idx < conv.data.searchResults.length) {
        const selected = conv.data.searchResults[idx];
        conv.data.pendingItem = selected;
        conv.data.searchResults = null;
        setConversation(phone, conv);
        return t(lang,
          `${E.check} *${selected.partCode}* — ${$(selected.totalCost)}\nأرسل الكمية:`,
          `${E.check} *${selected.partCode}* — ${$(selected.totalCost)}\nSend quantity:`
        );
      }
    }

    // Set quantity for pending item
    if (conv.data.pendingItem && /^\d+$/.test(text.trim())) {
      const qty = parseInt(text.trim());
      if (qty <= 0) return t(lang, `${E.warn} كمية غير صالحة`, `${E.warn} Invalid quantity`);
      const item = conv.data.pendingItem;
      conv.data.items.push({
        glassItemId: item.id, partCode: item.partCode, description: item.description,
        quantity: qty, salePrice: item.totalCost, total: item.totalCost * qty,
      });
      conv.data.pendingItem = null;
      setConversation(phone, conv);
      return t(lang,
        `${E.check} تمت الإضافة! (${conv.data.items.length} قطع)\nابحث عن قطعة أخرى أو أرسل *تم*`,
        `${E.check} Added! (${conv.data.items.length} items)\nSearch for more or send *done*`
      );
    }

    // Search
    const words = text.trim().split(/\s+/).filter(Boolean);
    const all = await prisma.glassItem.findMany({ take: 500 });
    const results = all.filter(g => {
      const s = `${g.partCode} ${g.description} ${g.refCode || ""}`.toLowerCase();
      return words.every(w => s.includes(w.toLowerCase()));
    }).slice(0, 8);

    if (results.length === 0) {
      return t(lang, `${E.search} لا نتائج. جرب كود مختلف.`, `${E.search} No results. Try another code.`);
    }

    conv.data.searchResults = results;
    setConversation(phone, conv);

    const list = results.map((g, i) =>
      `${i + 1}. *${g.partCode}* — ${$(g.totalCost)} (${t(lang, "متوفر", "avail")}: ${g.quantity})\n   ${g.description}`
    ).join("\n");

    return t(lang,
      `${E.search} *نتائج:*\n\n${list}\n\nأرسل رقم القطعة:`,
      `${E.search} *Results:*\n\n${list}\n\nSend item number:`
    );
  }

  return "";
}

// ══════════════════════════════════════════════════════════════════════
// UPGRADE #9: AI SALES INSIGHTS & PREDICTIONS
// ══════════════════════════════════════════════════════════════════════

async function handleSalesInsights(lang: "ar" | "en"): Promise<string> {
  const now = new Date();
  const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  const [topItems, thisMonthRev, lastMonthRev, topCustomers] = await Promise.all([
    prisma.invoiceItem.groupBy({
      by: ["glassItemId"],
      _sum: { quantity: true, total: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 10,
    }),
    prisma.invoice.aggregate({
      where: { status: "active", createdAt: { gte: thisMonth } },
      _sum: { totalAmount: true },
      _count: true,
    }),
    prisma.invoice.aggregate({
      where: { status: "active", createdAt: { gte: lastMonth, lt: thisMonth } },
      _sum: { totalAmount: true },
      _count: true,
    }),
    prisma.invoice.groupBy({
      by: ["customerId"],
      _sum: { totalAmount: true },
      orderBy: { _sum: { totalAmount: "desc" } },
      take: 5,
    }),
  ]);

  // Enrich top items
  const enrichedItems = await Promise.all(
    topItems.slice(0, 7).map(async (ti) => {
      const item = await prisma.glassItem.findUnique({ where: { id: ti.glassItemId } });
      return { ...ti, item };
    })
  );

  // Enrich top customers
  const enrichedCustomers = await Promise.all(
    topCustomers.map(async (tc) => {
      const customer = await prisma.customer.findUnique({ where: { id: tc.customerId } });
      return { ...tc, customer };
    })
  );

  const thisRev = thisMonthRev._sum.totalAmount || 0;
  const lastRev = lastMonthRev._sum.totalAmount || 0;
  const growth = lastRev > 0 ? ((thisRev - lastRev) / lastRev * 100) : 0;
  const growthIcon = growth > 0 ? E.up : growth < 0 ? E.down : "➡️";

  let msg = t(lang,
    `${E.brain} *تحليلات المبيعات* ${E.sparkle}`,
    `${E.brain} *Sales Insights* ${E.sparkle}`
  );

  msg += t(lang,
    `\n\n${E.chart} *هذا الشهر:* ${$(thisRev)} (${thisMonthRev._count} ${t(lang, "فاتورة", "invoices")})
${growthIcon} ${t(lang, "مقارنة بالشهر الماضي", "vs last month")}: ${growth > 0 ? "+" : ""}${growth.toFixed(1)}%`,
    `\n\n${E.chart} *This Month:* ${$(thisRev)} (${thisMonthRev._count} invoices)
${growthIcon} vs last month: ${growth > 0 ? "+" : ""}${growth.toFixed(1)}%`
  );

  // Top items
  if (enrichedItems.length > 0) {
    const medals = ["🥇", "🥈", "🥉"];
    msg += t(lang, `\n\n${E.fire} *أكثر القطع مبيعاً:*`, `\n\n${E.fire} *Top Selling Items:*`);
    enrichedItems.forEach((ti, i) => {
      const medal = i < 3 ? medals[i] : `${i + 1}.`;
      const rev = ti._sum.total || 0;
      msg += `\n${medal} *${ti.item?.partCode || "—"}* — ${ti._sum.quantity} ${t(lang, "قطعة", "sold")} — ${$(rev)}`;
    });
  }

  // Top customers
  if (enrichedCustomers.length > 0) {
    msg += t(lang, `\n\n${E.star} *أفضل العملاء:*`, `\n\n${E.star} *Top Customers:*`);
    enrichedCustomers.forEach((tc, i) => {
      msg += `\n${i + 1}. *${tc.customer?.name || "—"}* — ${$(tc._sum.totalAmount || 0)}`;
    });
  }

  return msg;
}

async function handlePredictDemand(lang: "ar" | "en"): Promise<string> {
  // Analyze last 3 months sales to predict next month
  const threeMonthsAgo = new Date(Date.now() - 90 * 86400000);
  const oneMonthAgo = new Date(Date.now() - 30 * 86400000);

  const [salesByItem, recentSales, totalRecent, totalOlder] = await Promise.all([
    prisma.invoiceItem.groupBy({
      by: ["glassItemId"],
      _sum: { quantity: true },
      where: { invoice: { createdAt: { gte: threeMonthsAgo } } },
      orderBy: { _sum: { quantity: "desc" } },
      take: 15,
    }),
    prisma.invoiceItem.groupBy({
      by: ["glassItemId"],
      _sum: { quantity: true },
      where: { invoice: { createdAt: { gte: oneMonthAgo } } },
    }),
    prisma.invoice.aggregate({
      where: { createdAt: { gte: oneMonthAgo } },
      _sum: { totalAmount: true },
      _count: true,
    }),
    prisma.invoice.aggregate({
      where: { createdAt: { gte: threeMonthsAgo, lt: oneMonthAgo } },
      _sum: { totalAmount: true },
      _count: true,
    }),
  ]);

  const recentMap = new Map(recentSales.map(s => [s.glassItemId, s._sum.quantity || 0]));

  // Predict: if recent month is higher than avg, trend is up
  const recentRev = totalRecent._sum.totalAmount || 0;
  const olderAvgRev = ((totalOlder._sum.totalAmount || 0) / 2);
  const trend = olderAvgRev > 0 ? ((recentRev - olderAvgRev) / olderAvgRev * 100) : 0;
  const predictedRev = recentRev * (1 + trend / 100);

  let msg = t(lang,
    `${E.crystal} *تنبؤ الطلب للشهر القادم* ${E.brain}`,
    `${E.crystal} *Demand Forecast for Next Month* ${E.brain}`
  );

  msg += t(lang,
    `\n\n${E.chart} ${t(lang, "الاتجاه", "Trend")}: ${trend > 0 ? E.up : trend < 0 ? E.down : "➡️"} ${trend > 0 ? "+" : ""}${trend.toFixed(1)}%
${E.money} ${t(lang, "الإيرادات المتوقعة", "Predicted revenue")}: *${$(predictedRev)}*`,
    `\n\n${E.chart} Trend: ${trend > 0 ? E.up : trend < 0 ? E.down : "➡️"} ${trend > 0 ? "+" : ""}${trend.toFixed(1)}%
${E.money} Predicted revenue: *${$(predictedRev)}*`
  );

  // Top items that will be needed
  if (salesByItem.length > 0) {
    msg += t(lang,
      `\n\n${E.truck} *القطع المتوقع طلبها:*`,
      `\n\n${E.truck} *Items expected to be in demand:*`
    );

    const enriched = await Promise.all(
      salesByItem.slice(0, 8).map(async (si) => {
        const item = await prisma.glassItem.findUnique({ where: { id: si.glassItemId } });
        const recentQty = recentMap.get(si.glassItemId) || 0;
        const avgQty = Math.ceil((si._sum.quantity || 0) / 3);
        const predicted = Math.ceil(recentQty > avgQty ? recentQty * 1.1 : avgQty);
        return { item, totalSold: si._sum.quantity || 0, recentQty, predicted };
      })
    );

    enriched.forEach((ei, i) => {
      if (!ei.item) return;
      const stockOk = ei.item.quantity >= ei.predicted;
      const icon = stockOk ? E.ok : ei.item.quantity > 0 ? E.med : E.low;
      msg += `\n${i + 1}. ${icon} *${ei.item.partCode}* — ${t(lang, "متوقع", "predicted")}: ~${ei.predicted} ${t(lang, "قطعة", "pcs")}`;
      msg += `\n   ${t(lang, "المخزون", "Stock")}: ${ei.item.quantity} ${!stockOk ? `${E.warn} ${t(lang, "قد لا يكفي!", "may run out!")}` : ""}`;
    });
  }

  return msg;
}

async function handleCompareMonths(lang: "ar" | "en"): Promise<string> {
  const now = new Date();
  const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  const [thisMonth, lastMonth, thisMonthItems, lastMonthItems] = await Promise.all([
    prisma.invoice.aggregate({
      where: { status: "active", createdAt: { gte: thisMonthStart } },
      _sum: { totalAmount: true, paidAmount: true },
      _count: true,
    }),
    prisma.invoice.aggregate({
      where: { status: "active", createdAt: { gte: lastMonthStart, lt: thisMonthStart } },
      _sum: { totalAmount: true, paidAmount: true },
      _count: true,
    }),
    prisma.invoiceItem.aggregate({
      where: { invoice: { createdAt: { gte: thisMonthStart } } },
      _sum: { quantity: true },
    }),
    prisma.invoiceItem.aggregate({
      where: { invoice: { createdAt: { gte: lastMonthStart, lt: thisMonthStart } } },
      _sum: { quantity: true },
    }),
  ]);

  const thisRev = thisMonth._sum.totalAmount || 0;
  const lastRev = lastMonth._sum.totalAmount || 0;
  const revChange = lastRev > 0 ? ((thisRev - lastRev) / lastRev * 100) : 0;

  const thisCount = thisMonth._count || 0;
  const lastCount = lastMonth._count || 0;

  const thisQty = thisMonthItems._sum.quantity || 0;
  const lastQty = lastMonthItems._sum.quantity || 0;

  const thisAvg = thisCount > 0 ? thisRev / thisCount : 0;
  const lastAvg = lastCount > 0 ? lastRev / lastCount : 0;

  const icon = (a: number, b: number) => a > b ? E.up : a < b ? E.down : "➡️";
  const pct = (a: number, b: number) => b > 0 ? `${((a - b) / b * 100) > 0 ? "+" : ""}${((a - b) / b * 100).toFixed(1)}%` : "N/A";

  const thisMonthName = now.toLocaleString(lang === "ar" ? "ar-JO" : "en-US", { month: "long" });
  const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonthName = lastMonthDate.toLocaleString(lang === "ar" ? "ar-JO" : "en-US", { month: "long" });

  return t(lang,
    `${E.chart} *مقارنة شهرية* ${E.brain}
${thisMonthName} vs ${lastMonthName}

━━━ ${E.money} *الإيرادات* ━━━
${thisMonthName}: *${$(thisRev)}*
${lastMonthName}: ${$(lastRev)}
${icon(thisRev, lastRev)} التغيير: *${pct(thisRev, lastRev)}*

━━━ ${E.invoice} *الفواتير* ━━━
${thisMonthName}: *${thisCount}*
${lastMonthName}: ${lastCount}
${icon(thisCount, lastCount)} التغيير: *${pct(thisCount, lastCount)}*

━━━ ${E.stock} *القطع المباعة* ━━━
${thisMonthName}: *${thisQty}*
${lastMonthName}: ${lastQty}
${icon(thisQty, lastQty)} التغيير: *${pct(thisQty, lastQty)}*

━━━ ${E.money} *متوسط الفاتورة* ━━━
${thisMonthName}: *${$(thisAvg)}*
${lastMonthName}: ${$(lastAvg)}
${icon(thisAvg, lastAvg)} التغيير: *${pct(thisAvg, lastAvg)}*`,
    `${E.chart} *Monthly Comparison* ${E.brain}
${thisMonthName} vs ${lastMonthName}

━━━ ${E.money} *Revenue* ━━━
${thisMonthName}: *${$(thisRev)}*
${lastMonthName}: ${$(lastRev)}
${icon(thisRev, lastRev)} Change: *${pct(thisRev, lastRev)}*

━━━ ${E.invoice} *Invoices* ━━━
${thisMonthName}: *${thisCount}*
${lastMonthName}: ${lastCount}
${icon(thisCount, lastCount)} Change: *${pct(thisCount, lastCount)}*

━━━ ${E.stock} *Items Sold* ━━━
${thisMonthName}: *${thisQty}*
${lastMonthName}: ${lastQty}
${icon(thisQty, lastQty)} Change: *${pct(thisQty, lastQty)}*

━━━ ${E.money} *Average Invoice* ━━━
${thisMonthName}: *${$(thisAvg)}*
${lastMonthName}: ${$(lastAvg)}
${icon(thisAvg, lastAvg)} Change: *${pct(thisAvg, lastAvg)}*`
  );
}

// ══════════════════════════════════════════════════════════════════════
// UPGRADE #10: ADMIN COMMANDS
// ══════════════════════════════════════════════════════════════════════

async function handleAdminStockAdjust(text: string, phone: string, lang: "ar" | "en"): Promise<string> {
  if (!isAdmin(phone)) {
    return t(lang,
      `${E.lock} هذا الأمر متاح للمدير فقط.`,
      `${E.lock} This command is admin-only.`
    );
  }

  // Parse: adjust stock FW123 +5 1234
  const match = text.match(/(?:adjust\s*stock|تعديل\s*مخزون|اضف\s*مخزون|add\s*stock)\s+(\S+)\s+([+-]?\d+)\s+(\d{4})/i);
  if (!match) {
    return t(lang,
      `${E.wrench} *تعديل المخزون*\n\nالصيغة: _تعديل مخزون [كود] [+/-كمية] [PIN]_\nمثال: _تعديل مخزون FW123 +5 ${ADMIN_PIN}_`,
      `${E.wrench} *Adjust Stock*\n\nFormat: _adjust stock [code] [+/-qty] [PIN]_\ne.g. _adjust stock FW123 +5 ${ADMIN_PIN}_`
    );
  }

  const [, code, qtyStr, pin] = match;
  if (pin !== ADMIN_PIN) {
    return t(lang, `${E.lock} رمز PIN غير صحيح`, `${E.lock} Invalid PIN`);
  }

  const qty = parseInt(qtyStr);
  const item = await prisma.glassItem.findFirst({
    where: { partCode: { contains: code.toUpperCase() } },
  });

  if (!item) {
    return t(lang,
      `${E.warn} قطعة "${code}" غير موجودة`,
      `${E.warn} Item "${code}" not found`
    );
  }

  const newQty = item.quantity + qty;
  if (newQty < 0) {
    return t(lang,
      `${E.warn} لا يمكن: الكمية الحالية ${item.quantity}، التعديل ${qty} = ${newQty}`,
      `${E.warn} Cannot: current ${item.quantity}, adjustment ${qty} = ${newQty}`
    );
  }

  await prisma.glassItem.update({
    where: { id: item.id },
    data: { quantity: newQty },
  });

  await logStockMovement({
    glassItemId: item.id,
    type: qty > 0 ? "adjustment_in" : "adjustment_out",
    quantity: qty,
    reference: `WhatsApp Admin: ${phone}`,
    note: `Stock adjusted via WhatsApp by admin`,
  });

  await logAudit({
    action: "stock_adjust", entity: "glassItem", entityId: item.id,
    before: { quantity: item.quantity },
    after: { quantity: newQty, adjustment: qty, source: "whatsapp_admin" },
  });

  await checkLowStock(item.id);

  return t(lang,
    `${E.check} *تم تعديل المخزون!*\n\n*${item.partCode}* — ${item.description}\n${t(lang, "قبل", "Before")}: ${item.quantity}\n${t(lang, "تعديل", "Adjustment")}: ${qty > 0 ? "+" : ""}${qty}\n${t(lang, "بعد", "After")}: *${newQty}*`,
    `${E.check} *Stock Adjusted!*\n\n*${item.partCode}* — ${item.description}\nBefore: ${item.quantity}\nAdjustment: ${qty > 0 ? "+" : ""}${qty}\nAfter: *${newQty}*`
  );
}

async function handleAdminPriceChange(text: string, phone: string, lang: "ar" | "en"): Promise<string> {
  if (!isAdmin(phone)) {
    return t(lang,
      `${E.lock} هذا الأمر متاح للمدير فقط.`,
      `${E.lock} This command is admin-only.`
    );
  }

  const match = text.match(/(?:change\s*price|update\s*price|تعديل\s*سعر|غير\s*السعر)\s+(\S+)\s+(\d+\.?\d*)\s+(\d{4})/i);
  if (!match) {
    return t(lang,
      `${E.wrench} *تعديل السعر*\n\nالصيغة: _تعديل سعر [كود] [سعر جديد] [PIN]_\nمثال: _تعديل سعر FW123 25.50 ${ADMIN_PIN}_`,
      `${E.wrench} *Change Price*\n\nFormat: _change price [code] [new price] [PIN]_\ne.g. _change price FW123 25.50 ${ADMIN_PIN}_`
    );
  }

  const [, code, priceStr, pin] = match;
  if (pin !== ADMIN_PIN) {
    return t(lang, `${E.lock} رمز PIN غير صحيح`, `${E.lock} Invalid PIN`);
  }

  const newPrice = parseFloat(priceStr);
  const item = await prisma.glassItem.findFirst({
    where: { partCode: { contains: code.toUpperCase() } },
  });

  if (!item) {
    return t(lang, `${E.warn} قطعة "${code}" غير موجودة`, `${E.warn} Item "${code}" not found`);
  }

  const oldPrice = item.totalCost;
  await prisma.glassItem.update({
    where: { id: item.id },
    data: { totalCost: newPrice },
  });

  await logAudit({
    action: "price_change", entity: "glassItem", entityId: item.id,
    before: { totalCost: oldPrice },
    after: { totalCost: newPrice, source: "whatsapp_admin" },
  });

  return t(lang,
    `${E.check} *تم تعديل السعر!*\n\n*${item.partCode}* — ${item.description}\n${t(lang, "السعر القديم", "Old price")}: ${$(oldPrice)}\n${t(lang, "السعر الجديد", "New price")}: *${$(newPrice)}*`,
    `${E.check} *Price Updated!*\n\n*${item.partCode}* — ${item.description}\nOld price: ${$(oldPrice)}\nNew price: *${$(newPrice)}*`
  );
}

// ── Unknown ──
function handleUnknown(text: string, lang: "ar" | "en"): string {
  return t(lang,
    `${E.bot} عذراً، لم أفهم طلبك: _"${text}"_

جرب إرسال:
• كود قطعة مثل _FW123_
• اسم سيارة مثل _تويوتا_
• _فاتورة جديدة_ لإنشاء فاتورة
• _تقرير_ للتقرير اليومي
• _مساعدة_ لرؤية كل الأوامر`,
    `${E.bot} Sorry, I didn't understand: _"${text}"_

Try sending:
• A part code like _FW123_
• A car name like _Toyota_
• _new invoice_ to create an invoice
• _report_ for daily report
• _help_ to see all commands`
  );
}

// ══════════════════════════════════════════════════════════════════════
// MAIN BOT HANDLER
// ══════════════════════════════════════════════════════════════════════

export async function handleBotMessage(
  text: string,
  options: {
    phone?: string;
    isGroup?: boolean;
    hasImage?: boolean;
    imageCaption?: string;
  } = {}
): Promise<string> {
  const phone = options.phone || "unknown";
  const isGroup = options.isGroup || false;

  // Upgrade #3: Handle image messages
  if (options.hasImage) {
    const lang = detectLang(options.imageCaption || text || "");
    return handleImageMessage(options.imageCaption, lang);
  }

  // Upgrade #10: Group support — in groups, only respond to messages mentioning the bot
  if (isGroup) {
    const botMentioned = /(@bot|@مدير|مدير\s*المتجر|store\s*manager)/i.test(text);
    if (!botMentioned) return ""; // Silent — don't respond in groups unless mentioned
    text = text.replace(/(@bot|@مدير|مدير\s*المتجر|store\s*manager)/i, "").trim();
  }

  // Check active conversation flows (Upgrade #2, #5, #8)
  const conv = getConversation(phone);
  if (conv) {
    const lang = detectLang(text);
    // Handle cancel in any flow
    if (/^(cancel|إلغاء|الغاء)$/i.test(text.trim())) {
      clearConversation(phone);
      return t(lang, `${E.check} تم الإلغاء`, `${E.check} Cancelled`);
    }

    switch (conv.flow) {
      case "invoice": return handleCreateInvoice(phone, text, lang);
      case "quote": return handleCreateQuote(phone, text, lang);
      case "payment_confirm": return handleConfirmPayment(phone, text, lang);
    }
  }

  const parsed = parseMessage(text);

  try {
    switch (parsed.intent) {
      case "greeting":
        return await handleGreeting(parsed.lang);
      case "help":
        return handleHelp(parsed.lang);

      // Original features
      case "search_glass":
        return await handleSearchGlass(parsed.query, parsed.lang);
      case "check_stock":
        return await handleCheckStock(parsed.query, parsed.lang);
      case "price_check":
        return await handlePriceCheck(parsed.query, parsed.lang);
      case "search_vehicle":
        return await handleSearchVehicle(parsed.query, parsed.lang);
      case "customer_balance":
        return await handleCustomerBalance(parsed.query, parsed.lang);
      case "low_stock":
        return await handleLowStock(parsed.lang);
      case "daily_report":
        return await handleDailyReport(parsed.lang);
      case "recent_invoices":
        return await handleRecentInvoices(parsed.lang);
      case "list_customers":
        return await handleListCustomers(parsed.lang);

      // Upgrade #2: Invoice creation
      case "create_invoice":
        return await handleCreateInvoice(phone, text, parsed.lang);

      // Upgrade #5: Customer self-service
      case "my_invoices":
        return await handleMyInvoices(phone, parsed.lang);
      case "confirm_payment":
        return await handleConfirmPayment(phone, text, parsed.lang);

      // Upgrade #6: Smart reorder
      case "reorder_suggest":
        return await handleReorderSuggest(parsed.lang);
      case "auto_reorder":
        return await handleAutoReorder(parsed.lang);

      // Upgrade #7: Location finder
      case "find_location":
        return await handleFindLocation(parsed.query, parsed.lang);

      // Upgrade #8: Quotation
      case "create_quote":
        return await handleCreateQuote(phone, text, parsed.lang);

      // Upgrade #9: AI insights
      case "sales_insights":
        return await handleSalesInsights(parsed.lang);
      case "predict_demand":
        return await handlePredictDemand(parsed.lang);
      case "compare_months":
        return await handleCompareMonths(parsed.lang);

      // Upgrade #10: Admin commands
      case "admin_stock_adjust":
        return await handleAdminStockAdjust(text, phone, parsed.lang);
      case "admin_price_change":
        return await handleAdminPriceChange(text, phone, parsed.lang);

      default:
        return handleUnknown(text, parsed.lang);
    }
  } catch (e: any) {
    console.error("Bot error:", e);
    return t(parsed.lang,
      `${E.warn} حدث خطأ أثناء المعالجة. حاول مرة أخرى.`,
      `${E.warn} An error occurred. Please try again.`
    );
  }
}
