"use client";
import { createContext, useContext, useState, useEffect, ReactNode } from "react";

export type Lang = "en" | "ar";

const translations: Record<string, Record<Lang, string>> = {
  // General
  "loading": { en: "Loading...", ar: "جاري التحميل..." },
  "save": { en: "Save", ar: "حفظ" },
  "cancel": { en: "Cancel", ar: "إلغاء" },
  "delete": { en: "Delete", ar: "حذف" },
  "edit": { en: "Edit", ar: "تعديل" },
  "add": { en: "Add", ar: "إضافة" },
  "search": { en: "Search", ar: "بحث" },
  "back": { en: "← Back", ar: "→ رجوع" },
  "view": { en: "View", ar: "عرض" },
  "close": { en: "Close", ar: "إغلاق" },
  "confirm": { en: "Confirm", ar: "تأكيد" },
  "yes": { en: "Yes", ar: "نعم" },
  "no": { en: "No", ar: "لا" },
  "all": { en: "All", ar: "الكل" },
  "none": { en: "None", ar: "لا شيء" },
  "actions": { en: "Actions", ar: "إجراءات" },
  "status": { en: "Status", ar: "الحالة" },
  "date": { en: "Date", ar: "التاريخ" },
  "notes": { en: "Notes", ar: "ملاحظات" },
  "total": { en: "Total", ar: "المجموع" },
  "quantity": { en: "Quantity", ar: "الكمية" },
  "price": { en: "Price", ar: "السعر" },
  "type": { en: "Type", ar: "النوع" },
  "page_of": { en: "Page {page} of {pages}", ar: "صفحة {page} من {pages}" },
  "items_total": { en: "{count} items total", ar: "{count} عنصر إجمالي" },
  "prev": { en: "← Prev", ar: "→ السابق" },
  "next": { en: "Next →", ar: "التالي ←" },

  // Navigation
  "nav_overview": { en: "Overview", ar: "نظرة عامة" },
  "nav_inventory": { en: "Inventory", ar: "المخزون" },
  "nav_invoices": { en: "Invoices", ar: "الفواتير" },
  "nav_customers": { en: "Customers", ar: "العملاء" },
  "nav_returns": { en: "Returns", ar: "المرتجعات" },
  "nav_vehicles": { en: "Vehicles", ar: "المركبات" },
  "nav_suppliers": { en: "Suppliers", ar: "الموردين" },
  "nav_purchase_orders": { en: "Purchase Orders", ar: "أوامر الشراء" },
  "nav_quotations": { en: "Quotations", ar: "عروض الأسعار" },
  "nav_reports": { en: "Reports", ar: "التقارير" },
  "nav_import": { en: "Import Excel", ar: "استيراد إكسل" },
  "nav_settings": { en: "Settings", ar: "الإعدادات" },
  "nav_audit": { en: "Audit Log", ar: "سجل المراجعة" },
  "nav_users": { en: "Users", ar: "المستخدمين" },
  "sign_out": { en: "Sign Out", ar: "تسجيل الخروج" },
  "admin": { en: "👑 Admin", ar: "👑 مدير" },
  "employee": { en: "👤 Employee", ar: "👤 موظف" },
  "glass_inventory": { en: "GLASS INVENTORY", ar: "مخزون الزجاج" },
  "management_system": { en: "Management System", ar: "نظام الإدارة" },
  "search_placeholder": { en: "Search...", ar: "بحث..." },
  "search_all": { en: "Search inventory, invoices, customers, vehicles...", ar: "بحث في المخزون، الفواتير، العملاء، المركبات..." },
  "notifications": { en: "Notifications", ar: "الإشعارات" },
  "mark_all_read": { en: "Mark all read", ar: "تحديد الكل كمقروء" },
  "no_notifications": { en: "No notifications", ar: "لا توجد إشعارات" },

  // Dashboard
  "good_morning": { en: "Good morning", ar: "صباح الخير" },
  "good_afternoon": { en: "Good afternoon", ar: "مساء الخير" },
  "good_evening": { en: "Good evening", ar: "مساء الخير" },
  "new_invoice": { en: "+ New Invoice", ar: "+ فاتورة جديدة" },
  "total_items": { en: "Total Items", ar: "إجمالي العناصر" },
  "total_invoices": { en: "Total Invoices", ar: "إجمالي الفواتير" },
  "this_month": { en: "This Month", ar: "هذا الشهر" },
  "total_revenue": { en: "Total Revenue", ar: "إجمالي الإيرادات" },
  "net_profit": { en: "Net Profit", ar: "صافي الربح" },
  "balance_due": { en: "Balance Due", ar: "الرصيد المستحق" },
  "sales_activity": { en: "Sales Activity (30 days)", ar: "نشاط المبيعات (30 يوم)" },
  "today": { en: "today", ar: "اليوم" },
  "vs_yesterday": { en: "vs yesterday", ar: "مقارنة بالأمس" },
  "recent_invoices": { en: "Recent Invoices", ar: "الفواتير الأخيرة" },
  "view_all": { en: "View all →", ar: "عرض الكل ←" },
  "invoice": { en: "Invoice", ar: "فاتورة" },
  "customer": { en: "Customer", ar: "العميل" },
  "amount": { en: "Amount", ar: "المبلغ" },
  "paid": { en: "Paid", ar: "مدفوع" },
  "paid_status": { en: "✅ Paid", ar: "✅ مدفوع" },
  "partial": { en: "⏳ Partial", ar: "⏳ جزئي" },
  "unpaid": { en: "❌ Unpaid", ar: "❌ غير مدفوع" },
  "overdue_payments": { en: "Overdue Payments", ar: "مدفوعات متأخرة" },
  "low_stock_alert": { en: "Low Stock Alert", ar: "تنبيه المخزون المنخفض" },
  "all_stock_fine": { en: "✅ All stock levels are fine", ar: "✅ جميع مستويات المخزون جيدة" },
  "left": { en: "left", ar: "متبقي" },
  "top_sellers": { en: "🏆 Top Sellers", ar: "🏆 الأكثر مبيعاً" },
  "no_sales_data": { en: "No sales data yet", ar: "لا توجد بيانات مبيعات بعد" },
  "sold": { en: "sold", ar: "مباع" },
  "returns": { en: "Returns", ar: "المرتجعات" },
  "returns_total": { en: "returns total", ar: "إجمالي المرتجعات" },

  // Inventory
  "inventory_title": { en: "Inventory 📦", ar: "📦 المخزون" },
  "scan_barcode": { en: "Scan Barcode", ar: "مسح الباركود" },
  "sort": { en: "Sort:", ar: "ترتيب:" },
  "sort_az": { en: "A → Z", ar: "أ → ي" },
  "sort_top_sellers": { en: "🏆 Top Sellers", ar: "🏆 الأكثر مبيعاً" },
  "sort_out_of_stock": { en: "❌ Out of Stock", ar: "❌ نفذ المخزون" },
  "sort_low_stock": { en: "⚠️ Low Stock", ar: "⚠️ مخزون منخفض" },
  "part_code": { en: "Part Code", ar: "رمز القطعة" },
  "description": { en: "Description", ar: "الوصف" },
  "color": { en: "Color", ar: "اللون" },
  "stock_cost": { en: "Stock Cost", ar: "سعر التكلفة" },
  "qty": { en: "Qty", ar: "الكمية" },
  "location": { en: "Location", ar: "الموقع" },
  "vehicle": { en: "Vehicle", ar: "المركبة" },
  "front": { en: "🚗 Front", ar: "🚗 أمامي" },
  "rear": { en: "🔙 Rear", ar: "🔙 خلفي" },
  "box": { en: "📦 Box", ar: "📦 صندوق" },
  "edit_glass": { en: "Edit Glass Item", ar: "تعديل قطعة الزجاج" },
  "delete_item": { en: "Delete Item?", ar: "حذف العنصر؟" },
  "save_changes": { en: "Save Changes", ar: "حفظ التغييرات" },
  "no_items_found": { en: "No items found", ar: "لم يتم العثور على عناصر" },
  "search_parts": { en: "Search part code, description, barcode...", ar: "بحث برمز القطعة، الوصف، الباركود..." },
  "out_of_stock": { en: "❌ Out of stock", ar: "❌ نفذ المخزون" },

  // Invoices
  "invoices_title": { en: "Invoices 🧾", ar: "🧾 الفواتير" },
  "new_invoice_title": { en: "New Invoice 🧾", ar: "🧾 فاتورة جديدة" },
  "create_new": { en: "Create new", ar: "إنشاء جديد" },
  "invoice_details": { en: "Invoice Details", ar: "تفاصيل الفاتورة" },
  "select_customer": { en: "Select customer...", ar: "اختر العميل..." },
  "add_glass_items": { en: "Add Glass Items", ar: "إضافة قطع زجاج" },
  "search_by_part": { en: "Search by part code or description...", ar: "بحث برمز القطعة أو الوصف..." },
  "search_add_above": { en: "Search and add glass items above", ar: "ابحث وأضف قطع الزجاج أعلاه" },
  "sell_price": { en: "Sell Price", ar: "سعر البيع" },
  "disc": { en: "Disc %", ar: "خصم %" },
  "subtotal": { en: "Subtotal", ar: "المجموع الفرعي" },
  "discount": { en: "Discount", ar: "الخصم" },

  "summary": { en: "Summary", ar: "الملخص" },
  "no_items_added": { en: "No items added", ar: "لم تتم إضافة عناصر" },
  "paid_now": { en: "💵 Paid Now (optional)", ar: "💵 المبلغ المدفوع (اختياري)" },
  "remaining": { en: "Remaining", ar: "المتبقي" },
  "fully_paid": { en: "✅ Fully paid", ar: "✅ مدفوع بالكامل" },
  "create_invoice": { en: "✓ Create Invoice", ar: "✓ إنشاء الفاتورة" },
  "creating": { en: "Creating...", ar: "جاري الإنشاء..." },
  "quick_add_customer": { en: "Quick Add Customer", ar: "إضافة عميل سريع" },
  "find_by_vehicle": { en: "🚗 Find by Vehicle", ar: "🚗 البحث بالمركبة" },
  "type_car_name": { en: "Type a car name to see all available glass", ar: "اكتب اسم السيارة لرؤية جميع الزجاج المتاح" },
  "eg_car": { en: "e.g. Toyota Camry 2020, BMW X5...", ar: "مثال: تويوتا كامري 2020، بي ام دبليو..." },
  "added": { en: "✅ Added", ar: "✅ تمت الإضافة" },
  "invoice_total": { en: "Invoice Total", ar: "إجمالي الفاتورة" },
  "payment_status": { en: "Payment Status", ar: "حالة الدفع" },
  "still_needs_to_pay": { en: "💰 Still Needs to Pay", ar: "💰 المبلغ المتبقي للدفع" },
  "amount_paid": { en: "Amount Paid", ar: "المبلغ المدفوع" },
  "remaining_balance": { en: "Remaining Balance", ar: "الرصيد المتبقي" },
  "paid_percent": { en: "paid", ar: "مدفوع" },
  "add_payment": { en: "💵 Add Payment", ar: "💵 إضافة دفعة" },
  "payment_history": { en: "History", ar: "السجل" },
  "still_owes": { en: "💰 Still owes", ar: "💰 لا يزال مستحق" },
  "invoice_preview": { en: "Invoice Preview", ar: "معاينة الفاتورة" },
  "view_full": { en: "View Full →", ar: "عرض كامل ←" },
  "print": { en: "Print", ar: "طباعة" },
  "whatsapp": { en: "💬 WhatsApp", ar: "💬 واتساب" },
  "copy_link": { en: "🔗 Copy Link", ar: "🔗 نسخ الرابط" },
  "excel": { en: "📥 Excel", ar: "📥 إكسل" },
  "return": { en: "↩️ Return", ar: "↩️ مرتجع" },
  "cancel_invoice": { en: "🗑️ Cancel", ar: "🗑️ إلغاء" },
  "out_of_stock_error": { en: "🚫 Out of Stock!", ar: "🚫 نفذ المخزون!" },
  "admin_view": { en: "🔒 Admin View", ar: "🔒 عرض المدير" },
  "your_cost": { en: "💰 Your Cost", ar: "💰 التكلفة" },
  "profit": { en: "📊 Profit", ar: "📊 الربح" },
  "items": { en: "items", ar: "عناصر" },
  "balance": { en: "Balance", ar: "الرصيد" },
  "no_invoices": { en: "No invoices found", ar: "لم يتم العثور على فواتير" },
  "search_invoice": { en: "Search invoice #, customer...", ar: "بحث رقم الفاتورة، العميل..." },

  // Customers
  "customers_title": { en: "Customers 👤", ar: "👤 العملاء" },
  "add_customer": { en: "Add Customer", ar: "إضافة عميل" },
  "edit_customer": { en: "Edit Customer", ar: "تعديل العميل" },
  "full_name": { en: "Full Name", ar: "الاسم الكامل" },
  "phone": { en: "Phone", ar: "الهاتف" },
  "address": { en: "Address", ar: "العنوان" },
  "no_customers": { en: "No customers yet.", ar: "لا يوجد عملاء بعد." },
  "invoices_count": { en: "invoices", ar: "فواتير" },
  "total_spent": { en: "Total Spent", ar: "إجمالي المصروف" },
  "last_visit": { en: "Last Visit", ar: "آخر زيارة" },
  "never": { en: "Never", ar: "أبداً" },
  "purchase_history": { en: "Purchase History", ar: "سجل المشتريات" },
  "no_purchases": { en: "No purchases yet", ar: "لا توجد مشتريات بعد" },
  "view_profile": { en: "View Full Profile →", ar: "عرض الملف الكامل ←" },
  "delete_customer": { en: "Delete this customer?", ar: "حذف هذا العميل؟" },

  // Vehicles
  "vehicles_title": { en: "Vehicles 🚗", ar: "🚗 المركبات" },
  "add_vehicle": { en: "Add Vehicle", ar: "إضافة مركبة" },
  "search_vehicle": { en: "Search make, model, or year...", ar: "بحث بالشركة، الموديل، أو السنة..." },
  "make": { en: "Make", ar: "الشركة المصنعة" },
  "model": { en: "Model", ar: "الموديل" },
  "year_from": { en: "Year From", ar: "سنة من" },
  "year_to": { en: "Year To", ar: "سنة إلى" },
  "body_style": { en: "Body Style", ar: "نوع الهيكل" },
  "glass_items": { en: "glass items", ar: "قطع زجاج" },
  "glass_map": { en: "Glass Map", ar: "خريطة الزجاج" },
  "available_glass": { en: "Available Glass", ar: "الزجاج المتاح" },
  "total_in_stock": { en: "total in stock", ar: "إجمالي المخزون" },
  "link_glass": { en: "Link compatible glass items", ar: "ربط قطع الزجاج المتوافقة" },
  "search_glass_link": { en: "Search glass to link...", ar: "بحث عن زجاج للربط..." },
  "linked_glass": { en: "Linked Glass", ar: "الزجاج المرتبط" },
  "no_glass_linked": { en: "No glass linked yet", ar: "لم يتم ربط زجاج بعد" },
  "link_glass_items": { en: "+ Link Glass Items", ar: "+ ربط قطع زجاج" },
  "no_vehicles": { en: "No vehicles yet. Add your first vehicle.", ar: "لا توجد مركبات بعد. أضف أول مركبة." },
  "delete_vehicle": { en: "Delete this vehicle?", ar: "حذف هذه المركبة؟" },
  "glass_count": { en: "glass", ar: "زجاج" },
  "windshield": { en: "Windshield", ar: "الزجاج الأمامي" },
  "rear_window": { en: "Rear Window", ar: "الزجاج الخلفي" },
  "front_left": { en: "Front Left", ar: "أمامي يسار" },
  "front_right": { en: "Front Right", ar: "أمامي يمين" },
  "rear_left": { en: "Rear Left", ar: "خلفي يسار" },
  "rear_right": { en: "Rear Right", ar: "خلفي يمين" },
  "quarter": { en: "Quarter", ar: "ربع" },

  // Suppliers
  "suppliers_title": { en: "Suppliers 🚚", ar: "🚚 الموردين" },
  "add_supplier": { en: "Add Supplier", ar: "إضافة مورد" },
  "edit_supplier": { en: "Edit Supplier", ar: "تعديل المورد" },
  "company_name": { en: "Company Name", ar: "اسم الشركة" },
  "contact_person": { en: "Contact Person", ar: "جهة الاتصال" },
  "email": { en: "Email", ar: "البريد الإلكتروني" },
  "country": { en: "Country", ar: "الدولة" },
  "payment_terms": { en: "Payment Terms", ar: "شروط الدفع" },
  "shipping_cost": { en: "Shipping Cost", ar: "تكلفة الشحن" },
  "no_suppliers": { en: "No suppliers yet", ar: "لا يوجد موردين بعد" },
  "purchase_orders": { en: "purchase orders", ar: "أوامر شراء" },
  "delete_supplier": { en: "Delete this supplier?", ar: "حذف هذا المورد؟" },

  // Import
  "import_title": { en: "Import Excel 📥", ar: "📥 استيراد إكسل" },
  "upload_stock": { en: "Upload stock data", ar: "رفع بيانات المخزون" },
  "how_it_works": { en: "📋 How it works", ar: "📋 كيف يعمل" },
  "drop_file": { en: "Drop your Excel file here", ar: "اسحب ملف الإكسل هنا" },
  "or_browse": { en: "or click to browse", ar: "أو انقر للتصفح" },
  "click_to_change": { en: "Click to change", ar: "انقر للتغيير" },
  "import_now": { en: "🚀 Import Now", ar: "🚀 استيراد الآن" },
  "importing": { en: "Importing...", ar: "جاري الاستيراد..." },
  "import_done": { en: "Import Done!", ar: "تم الاستيراد!" },
  "new_items_added": { en: "New items added", ar: "عناصر جديدة مضافة" },
  "items_updated": { en: "Items updated", ar: "عناصر محدثة" },

  // Quotations
  "quotations_title": { en: "Quotations 📋", ar: "📋 عروض الأسعار" },
  "new_quotation": { en: "+ New Quotation", ar: "+ عرض سعر جديد" },
  "convert_to_invoice": { en: "🧾 Convert to Invoice", ar: "🧾 تحويل إلى فاتورة" },
  "mark_sent": { en: "📤 Mark Sent", ar: "📤 تحديد كمرسل" },
  "accept": { en: "✅ Accept", ar: "✅ قبول" },
  "valid_until": { en: "Valid until", ar: "صالح حتى" },

  // Settings
  "settings_title": { en: "Settings ⚙️", ar: "⚙️ الإعدادات" },
  "system_config": { en: "System Configuration", ar: "تكوين النظام" },
  "company_info": { en: "🏢 Company Information", ar: "🏢 معلومات الشركة" },
  "currency": { en: "💱 Currency", ar: "💱 العملة" },

  "language": { en: "🌐 Language", ar: "🌐 اللغة" },
  "english": { en: "English", ar: "English" },
  "arabic": { en: "العربية", ar: "العربية" },
  "saved": { en: "Saved!", ar: "تم الحفظ!" },
  "saving": { en: "Saving...", ar: "جاري الحفظ..." },

  // Reports
  "reports_title": { en: "Reports 📊", ar: "📊 التقارير" },

  // Audit
  "audit_title": { en: "Audit Log 📜", ar: "📜 سجل المراجعة" },

  // Users
  "users_title": { en: "Users 👥", ar: "👥 المستخدمين" },

  // Returns
  "returns_title": { en: "Returns ↩️", ar: "↩️ المرتجعات" },
  "create_return": { en: "↩️ Create Return", ar: "↩️ إنشاء مرتجع" },
  "reason": { en: "Reason", ar: "السبب" },
  "defective": { en: "Defective", ar: "معيب" },
  "wrong_item": { en: "Wrong Item", ar: "عنصر خاطئ" },
  "customer_changed_mind": { en: "Customer Changed Mind", ar: "العميل غير رأيه" },
  "other": { en: "Other", ar: "أخرى" },
  "refund_type": { en: "Refund Type", ar: "نوع الاسترداد" },
  "cash_refund": { en: "💵 Cash Refund", ar: "💵 استرداد نقدي" },
  "store_credit": { en: "💳 Store Credit", ar: "💳 رصيد المتجر" },
  "total_refund": { en: "Total Refund", ar: "إجمالي الاسترداد" },
  "confirm_return": { en: "Confirm Return", ar: "تأكيد المرتجع" },

  // Purchase Orders
  "purchase_orders_title": { en: "Purchase Orders 📦", ar: "📦 أوامر الشراء" },

  // Login
  "login_title": { en: "Sign In", ar: "تسجيل الدخول" },
  "username": { en: "Username", ar: "اسم المستخدم" },
  "password": { en: "Password", ar: "كلمة المرور" },
  "sign_in": { en: "Sign In", ar: "تسجيل الدخول" },
};

interface I18nContextType {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
  dir: "ltr" | "rtl";
}

const I18nContext = createContext<I18nContextType>({
  lang: "en",
  setLang: () => {},
  t: (key) => key,
  dir: "ltr",
});

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("ar");

  useEffect(() => {
    const saved = localStorage.getItem("glass-inv-lang") as Lang;
    if (saved === "en") {
      setLangState("en");
    } else {
      // Default to Arabic always
      setLangState("ar");
      localStorage.setItem("glass-inv-lang", "ar");
      document.documentElement.dir = "rtl";
      document.documentElement.lang = "ar";
    }
  }, []);

  const setLang = (l: Lang) => {
    setLangState(l);
    localStorage.setItem("glass-inv-lang", l);
    document.documentElement.dir = l === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = l;
  };

  useEffect(() => {
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = lang;
  }, [lang]);

  const t = (key: string, params?: Record<string, string | number>) => {
    let text = translations[key]?.[lang] || translations[key]?.["en"] || key;
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        text = text.replace(`{${k}}`, String(v));
      });
    }
    return text;
  };

  return (
    <I18nContext.Provider value={{ lang, setLang, t, dir: lang === "ar" ? "rtl" : "ltr" }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}

// Language switcher component
export function LanguageSwitcher({ compact }: { compact?: boolean }) {
  const { lang, setLang } = useI18n();

  if (compact) {
    return (
      <button onClick={() => setLang(lang === "en" ? "ar" : "en")}
        className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-all"
        style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.5)", border: "1px solid rgba(255,255,255,0.08)" }}>
        🌐 {lang === "en" ? "عربي" : "EN"}
      </button>
    );
  }

  return (
    <div className="flex gap-2">
      <button onClick={() => setLang("en")}
        className="flex items-center gap-2 px-4 py-3 rounded-2xl text-sm font-bold transition-all"
        style={lang === "en"
          ? { background: "linear-gradient(135deg, rgba(14,165,233,0.15), rgba(99,102,241,0.15))", color: "#38BDF8", border: "1px solid rgba(14,165,233,0.3)" }
          : { background: "rgba(255,255,255,0.03)", color: "rgba(255,255,255,0.4)", border: "1px solid rgba(255,255,255,0.06)" }}>
        🇬🇧 English
      </button>
      <button onClick={() => setLang("ar")}
        className="flex items-center gap-2 px-4 py-3 rounded-2xl text-sm font-bold transition-all"
        style={lang === "ar"
          ? { background: "linear-gradient(135deg, rgba(14,165,233,0.15), rgba(99,102,241,0.15))", color: "#38BDF8", border: "1px solid rgba(14,165,233,0.3)" }
          : { background: "rgba(255,255,255,0.03)", color: "rgba(255,255,255,0.4)", border: "1px solid rgba(255,255,255,0.06)" }}>
        🇸🇦 العربية
      </button>
    </div>
  );
}
