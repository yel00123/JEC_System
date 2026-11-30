const SUPABASE_URL = "https://" + "btcgiudoiqvkzaqvfism.supabase.co";
const SUPABASE_KEY = "sb_publishable_XSoWJDmjQlCJjJ14RSOy3g_u4o92uCX";

let supabaseClient = null;

function initSupabaseClient() {
  if (supabaseClient) return supabaseClient;
  if (window.supabase && typeof window.supabase.createClient === "function") {
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
    return supabaseClient;
  }
  return null;
}
initSupabaseClient();

const loadLS = (k, fb) => {
  try {
    const r = localStorage.getItem(k);
    return r ? JSON.parse(r) : fb;
  } catch (e) {
    return fb;
  }
};

let jecMemoryStorage = loadLS("jecMemoryStorage", []);
let jecTithesStorage = loadLS("jecTithesStorage", []);
let jecExpensesStorage = loadLS("jecExpensesStorage", []);
let jecExpenseCategories = loadLS("jecExpenseCategories", ["Other"]);
let currentLanguage = loadLS("jecLanguage", "Tagalog");

function saveToLocal() {
  try {
    localStorage.setItem("jecMemoryStorage", JSON.stringify(jecMemoryStorage));
    localStorage.setItem("jecTithesStorage", JSON.stringify(jecTithesStorage));
    localStorage.setItem("jecExpensesStorage", JSON.stringify(jecExpensesStorage));
    localStorage.setItem("jecExpenseCategories", JSON.stringify(jecExpenseCategories));
  } catch (e) {}
}

const getTodayDate = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const peso = n =>
  "₱" + Number(n || 0).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const esc = s =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

function formatPrettyDate(isoStr) {
  if (!isoStr) return "";
  const parts = isoStr.split("-");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${months[Number(parts) - 1]} ${Number(parts)}, ${parts}`;
}

function extractDate(q) {
  const iso = q.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (iso) {
    return {
      isoDate: `${iso}-${String(Number(iso)).padStart(2, "0")}-${String(Number(iso)).padStart(2, "0")}`
    };
  }
  const monthsMap = {
    jan: "01", january: "01", enero: "01",
    feb: "02", february: "02", pebrero: "02",
    mar: "03", march: "03", marso: "03",
    apr: "04", april: "04", abril: "04",
    may: "05", mayo: "05",
    jun: "06", june: "06", hunyo: "06",
    jul: "07", july: "07", hulyo: "07",
    aug: "08", august: "08", agosto: "08",
    sep: "09", sept: "09", september: "09", setyembre: "09",
    oct: "10", october: "10", oktubre: "10",
    nov: "11", november: "11", nobyembre: "11",
    dec: "12", december: "12", disyembre: "12"
  };
  const mMatch = q.match(
    /\b(jan(?:uary)?|enero|feb(?:ruary)?|pebrero|mar(?:ch)?|marso|apr(?:il)?|abril|mayo?|jun(?:e)?|hunyo|jul(?:y)?|hulyo|aug(?:ust)?|agosto|sep(?:t|tember)?|setyembre|oct(?:ober)?|oktubre|nov(?:ember)?|nobyembre|dec(?:ember)?|disyembre)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(\d{4}))?\b/i
  );
  if (mMatch) {
    const mm = monthsMap[mMatch.toLowerCase()];
    const dd = String(Number(mMatch)).padStart(2, "0");
    const yyyy = mMatch || String(new Date().getFullYear());
    return { isoDate: `${yyyy}-${mm}-${dd}` };
  }
  return null;
}

function copyText(txt) {
  if (navigator.clipboard && navigator.clipboard.writeText)
    navigator.clipboard.writeText(txt).then(() => alert("Nakopya na!")).catch(() => fallbackCopy(txt));
  else fallbackCopy(txt);
}

function fallbackCopy(txt) {
  const ta = document.createElement("textarea");
  ta.value = txt;
  ta.style.cssText = "position:fixed;opacity:0";
  document.body.appendChild(ta);
  ta.select();
  document.execCommand("copy");
  document.body.removeChild(ta);
  alert("Nakopya na!");
}

function downloadCSVFile(filename, headers, rows) {
  const escapeCsv = val => '"' + String(val ?? "").replace(/"/g, '""') + '"';
  const csvContent = [headers.map(escapeCsv).join(","), ...rows.map(r => r.map(escapeCsv).join(","))].join("\n");
  const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function confirmTwoTapDelete(btn, onConfirmCallback) {
  if (!btn) return;
  if (btn.dataset.confirming === "true") {
    btn.dataset.confirming = "false";
    btn.disabled = true;
    btn.textContent = "Binubura...";
    onConfirmCallback();
  } else {
    btn.dataset.confirming = "true";
    const origText = btn.textContent;
    btn.textContent = "Sigurado?";
    btn.style.backgroundColor = "#b91c1c";
    btn.style.color = "#ffffff";
    setTimeout(() => {
      if (btn && btn.dataset.confirming === "true") {
        btn.dataset.confirming = "false";
        btn.textContent = origText;
        btn.style.backgroundColor = "";
        btn.style.color = "";
      }
    }, 3500);
  }
}

const ADMIN_DELETE_PIN = "121552";
let deleteAllTargetTab = null;
let currentGeneratedOtp = "";

function setOtpModalStatus(msg, isError = true) {
  let statusEl = document.getElementById("otp-modal-status-msg");
  if (!statusEl) {
    const desc = document.getElementById("otp-modal-desc");
    if (!desc) return;
    statusEl = document.createElement("div");
    statusEl.id = "otp-modal-status-msg";
    statusEl.style.cssText = "font-size:12px;font-weight:700;padding:8px 10px;border-radius:8px;margin-bottom:10px;text-align:center;";
    desc.insertAdjacentElement("afterend", statusEl);
  }
  if (!msg) {
    statusEl.style.display = "none";
    return;
  }
  statusEl.style.display = "block";
  statusEl.style.background = isError ? "#fee2e2" : "#dcfce7";
  statusEl.style.color = isError ? "#b91c1c" : "#15803d";
  statusEl.textContent = msg;
}

function openDeleteAllOtpModal(targetTab) {
  deleteAllTargetTab = targetTab;
  currentGeneratedOtp = String(Math.floor(100000 + Math.random() * 900000));
  const desc = document.getElementById("otp-modal-desc");
  const otpDisp = document.getElementById("generated-otp-display");
  const pinInp = document.getElementById("otp-admin-pin");
  const otpInp = document.getElementById("otp-code-input");
  const modal = document.getElementById("otp-delete-modal");

  setOtpModalStatus("");
  if (desc) {
    desc.innerHTML = targetTab === "tithes"
      ? 'Mabubura ang <strong>LAHAT</strong> ng Tithes & Offerings records sa database.'
      : 'Mabubura ang <strong>LAHAT</strong> ng Expenses records sa database.';
  }
  if (otpDisp) otpDisp.textContent = currentGeneratedOtp;
  if (pinInp) pinInp.value = "";
  if (otpInp) otpInp.value = "";
  if (modal) modal.style.display = "flex";
  if (pinInp) pinInp.focus();
}

function closeDeleteAllOtpModal() {
  const modal = document.getElementById("otp-delete-modal");
  if (modal) modal.style.display = "none";
  setOtpModalStatus("");
  deleteAllTargetTab = null;
  currentGeneratedOtp = "";
}

async function verifyAndDeleteAll() {
  const pinVal = (document.getElementById("otp-admin-pin")?.value || "").trim();
  const otpVal = (document.getElementById("otp-code-input")?.value || "").trim();

  if (pinVal !== ADMIN_DELETE_PIN) {
    setOtpModalStatus("❌ Mali ang Admin PIN.");
    return;
  }
  if (otpVal !== currentGeneratedOtp) {
    setOtpModalStatus("❌ Hindi tugma ang 6-digit OTP code.");
    return;
  }

  const client = initSupabaseClient();
  if (!client) {
    setOtpModalStatus("⚠️ Walang koneksyon sa Supabase. I-refresh ang page.");
    return;
  }

  const btn = document.getElementById("verify-delete-all-btn");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Binubura lahat...";
  }
  setOtpModalStatus("⏳ Binubura ang mga records sa database...", false);

  try {
    if (deleteAllTargetTab === "tithes") {
      const { error } = await client.from("tithes").delete().gt("id", 0);
      if (error) throw error;
      jecTithesStorage = [];
      saveToLocal();
      if (typeof window.populateTitheDateFilter === "function") window.populateTitheDateFilter();
      if (typeof window.renderTithes === "function") window.renderTithes();
    } else if (deleteAllTargetTab === "expenses") {
      const { error } = await client.from("expenses").delete().gt("id", 0);
      if (error) throw error;
      jecExpensesStorage = [];
      saveToLocal();
      if (typeof window.populateExpenseDateFilter === "function") window.populateExpenseDateFilter();
      if (typeof window.renderExpenses === "function") window.renderExpenses();
    }
    setOtpModalStatus("✅ Matagumpay na nabura ang lahat!", false);
    setTimeout(() => closeDeleteAllOtpModal(), 800);
  } catch (err) {
    setOtpModalStatus("❌ Error: " + (err.message || "Hindi mabura sa database."));
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "✅ I-verify at Burahin Lahat";
    }
  }
}

function toggleLanguage() {
  currentLanguage = currentLanguage === "Tagalog" ? "English" : "Tagalog";
  localStorage.setItem("jecLanguage", JSON.stringify(currentLanguage));
  const isTL = currentLanguage === "Tagalog";
  const langBtn = document.getElementById("lang-btn");
  if (langBtn) langBtn.textContent = isTL ? "🌐 Tagalog" : "🌐 English";
  if (typeof window.renderTithes === "function") window.renderTithes();
  if (typeof window.renderExpenses === "function") window.renderExpenses();
}
// === SECURITY: AUTH GUARD, AUTO-LOGOUT ON REFRESH & 20-MIN IDLE TIMEOUT ===
(function initJecSecurityGuard() {
  const LOGIN_URL = "../Login/login.html";
  const IDLE_LIMIT_MS = 20 * 60 * 1000; // 20 minutes

  function forceLogoutToLogin() {
    try {
      localStorage.removeItem("jec_current_user");
    } catch (e) {}
    window.location.replace(LOGIN_URL);
  }

  // 1. Check kung naka-login (i-block pag walang active session)
  if (!localStorage.getItem("jec_current_user")) {
    forceLogoutToLogin();
    return;
  }

  // 2. Auto-logout kapag ni-refresh ang page (hindi apektado ang paglipat ng tabs)
  const navEntries = performance.getEntriesByType ? performance.getEntriesByType("navigation") : [];
  const isReload =
    (navEntries.length > 0 && navEntries[0].type === "reload") ||
    (window.performance && window.performance.navigation && window.performance.navigation.type === 1);

  if (isReload) {
    forceLogoutToLogin();
    return;
  }

  // 3. 20-Minute Idle Auto-Logout
  let idleTimer = null;

  function resetIdleTimer() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(forceLogoutToLogin, IDLE_LIMIT_MS);
  }

  ["touchstart", "touchmove", "mousemove", "mousedown", "keydown", "scroll", "click"].forEach(evt => {
    window.addEventListener(evt, resetIdleTimer, { passive: true });
  });

  // I-check din kung lumampas na ng 20 mins habang naka-sleep ang phone/screen
  let lastActiveAt = Date.now();
  ["touchstart", "mousemove", "keydown", "scroll", "click"].forEach(evt => {
    window.addEventListener(evt, () => { lastActiveAt = Date.now(); }, { passive: true });
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      if (Date.now() - lastActiveAt >= IDLE_LIMIT_MS) {
        forceLogoutToLogin();
      } else {
        resetIdleTimer();
      }
    }
  });

  resetIdleTimer();
})();
// === ROLE-BASED ACCESS CONTROL (STAFF = VIEW & SEARCH ONLY) ===
(function initJecRolePermissions() {
  function getCurrentUserRole() {
    try {
      const raw = localStorage.getItem("jec_current_user");
      if (!raw) return "staff";
      const user = JSON.parse(raw);
      return (user.role || "staff").toLowerCase();
    } catch (e) {
      return "staff";
    }
  }

  const isStaff = getCurrentUserRole() === "staff";
  if (!isStaff) return;

  const ALLOWED_IDS = new Set([
    "lang-btn",
    "search-input",
    "search-tithe-input",
    "week-filter",
    "copy-list-btn",
    "download-tithes-csv-btn",
    "search-expense-input",
    "expense-week-filter",
    "verify-delete-all-btn"
  ]);

  function lockElement(el) {
    if (!el || ALLOWED_IDS.has(el.id)) return;
    if (el.closest(".smart-search-bar") || el.closest("#ai-tithe-assistant-box") || el.closest("#ai-expense-assistant-box")) {
      return;
    }
    el.disabled = true;
    el.style.opacity = "0.5";
    el.style.cursor = "not-allowed";
    el.style.pointerEvents = "none";
  }

  function applyStaffRestrictions() {
    document.querySelectorAll("input, select, textarea, button").forEach(lockElement);
  }

  // I-block din ang pagbukas ng Delete All OTP Modal
  window.openDeleteAllOtpModal = function () {
    alert("Access Denied: Admin lang ang puwedeng magbura ng records.");
  };

  document.addEventListener("DOMContentLoaded", () => {
    applyStaffRestrictions();

    // Bantayan ang dynamic lists pag nag-render galing Supabase
    const observer = new MutationObserver(() => applyStaffRestrictions());
    observer.observe(document.body, { childList: true, subtree: true });
  });
})();
