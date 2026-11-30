const EXPENSE_CATEGORY_LABELS = { "Other": "Other" };
let pendingExpensesQueue = [];
let lastFilteredExpenses = [];

function getExpensesSupabase() {
  if (typeof supabaseClient !== "undefined" && supabaseClient) return supabaseClient;
  if (typeof initSupabaseClient === "function") return initSupabaseClient();
  return null;
}

function setTodayDate() {
  const expEl = document.getElementById("expense-date");
  if (expEl && !expEl.value) expEl.value = getTodayDate();
}

function updateExpenseAutocompleteMemory() {
  const titleList = document.getElementById("expense-title-suggestions");
  const notesList = document.getElementById("expense-notes-suggestions");
  const allItems = [...(jecExpensesStorage || []), ...(pendingExpensesQueue || [])];

  if (titleList) {
    const uniqueTitles = [...new Set(
      allItems
        .map(item => (item.title || "").trim())
        .filter(t => t && t !== "Other Expense")
    )].sort((a, b) => a.localeCompare(b));

    titleList.innerHTML = uniqueTitles
      .map(t => `<option value="${esc(t)}"></option>`)
      .join("");
  }

  if (notesList) {
    const uniqueNotes = [...new Set(
      allItems
        .map(item => (item.notes || "").trim())
        .filter(Boolean)
    )].sort((a, b) => a.localeCompare(b));

    notesList.innerHTML = uniqueNotes
      .map(n => `<option value="${esc(n)}"></option>`)
      .join("");
  }
}

function renderExpenseCategoryOptions(selectedValue = null) {
  const catEl = document.getElementById("expense-category");
  if (!catEl) return;

  const prevVal = selectedValue || catEl.value || "Other";
  const merged = [...new Set([...jecExpenseCategories.filter(c => c !== "Other"), "Other"])];

  catEl.innerHTML =
    merged
      .map(cat => `<option value="${esc(cat)}">${esc(EXPENSE_CATEGORY_LABELS[cat] || cat)}</option>`)
      .join("") + `<option value="__ADD_NEW__">+ Magdagdag ng Choice...</option>`;

  if ([...catEl.options].some(o => o.value === prevVal && o.value !== "__ADD_NEW__")) {
    catEl.value = prevVal;
  } else {
    catEl.value = merged.includes("Other") ? "Other" : (merged[0] || "Other");
  }
}

function handleExpenseCategoryChange(focusTitleIfOther = false) {
  const catEl = document.getElementById("expense-category");
  const selectWrap = document.getElementById("expense-category-select-wrap");
  const wrap = document.getElementById("expense-title-wrapper");
  const titleInput = document.getElementById("expense-title");
  const newChoiceWrap = document.getElementById("new-expense-choice-wrapper");
  const newChoiceInput = document.getElementById("new-expense-choice-input");
  if (!catEl || !wrap) return;

  if (catEl.value === "__ADD_NEW__") {
    catEl.blur();
    wrap.style.display = "none";
    if (selectWrap) selectWrap.style.display = "none";
    if (newChoiceWrap) {
      newChoiceWrap.style.display = "flex";
      if (newChoiceInput) {
        newChoiceInput.value = "";
        setTimeout(() => newChoiceInput.focus(), 50);
      }
    }
    return;
  }

  if (selectWrap) selectWrap.style.display = "block";
  if (newChoiceWrap) newChoiceWrap.style.display = "none";

  if (catEl.value === "Other") {
    wrap.style.display = "block";
    if (focusTitleIfOther && titleInput) titleInput.focus();
  } else {
    wrap.style.display = "none";
    if (titleInput) titleInput.value = "";
  }
}

function saveNewExpenseChoice() {
  const newChoiceInput = document.getElementById("new-expense-choice-input");
  const newChoiceWrap = document.getElementById("new-expense-choice-wrapper");
  const selectWrap = document.getElementById("expense-category-select-wrap");
  const catEl = document.getElementById("expense-category");
  if (!newChoiceInput || !catEl) return;

  const cleaned = newChoiceInput.value.trim();
  if (!cleaned) {
    newChoiceInput.focus();
    return;
  }

  const exists = jecExpenseCategories.find(c => c.toLowerCase() === cleaned.toLowerCase());
  const finalChoice = exists || cleaned;

  if (!exists) {
    jecExpenseCategories.push(finalChoice);
    saveToLocal();
  }

  newChoiceInput.value = "";
  if (newChoiceWrap) newChoiceWrap.style.display = "none";
  if (selectWrap) selectWrap.style.display = "block";

  renderExpenseCategoryOptions(finalChoice);
  catEl.value = finalChoice;
  handleExpenseCategoryChange(false);
}

function cancelNewExpenseChoice() {
  const newChoiceInput = document.getElementById("new-expense-choice-input");
  const newChoiceWrap = document.getElementById("new-expense-choice-wrapper");
  const selectWrap = document.getElementById("expense-category-select-wrap");
  if (newChoiceInput) newChoiceInput.value = "";
  if (newChoiceWrap) newChoiceWrap.style.display = "none";
  if (selectWrap) selectWrap.style.display = "block";

  renderExpenseCategoryOptions("Other");
  handleExpenseCategoryChange(false);
}

async function fetchExpensesFromSupabase(retryCount = 0) {
  const client = getExpensesSupabase();
  if (!client) {
    if (retryCount < 20) {
      setTimeout(() => fetchExpensesFromSupabase(retryCount + 1), 300);
    } else {
      updateExpenseAutocompleteMemory();
      populateExpenseDateFilter();
      renderExpenses();
    }
    return;
  }

  try {
    const { data, error } = await client
      .from("expenses")
      .select("*")
      .order("date", { ascending: false })
      .order("id", { ascending: false });

    if (error) throw error;

    jecExpensesStorage = data.map(row => ({
      id: row.id,
      category: row.category || "Other",
      title: row.title || row.category || "Expense",
      amount: Number(row.amount),
      date: row.date,
      notes: row.notes || ""
    }));
    saveToLocal();
    updateExpenseAutocompleteMemory();
    populateExpenseDateFilter();
    renderExpenses();
  } catch (err) {
    console.error("Supabase Fetch Expenses Error:", err);
    updateExpenseAutocompleteMemory();
    populateExpenseDateFilter();
    renderExpenses();
  }
}

function queueExpenseEntry() {
  const category = document.getElementById("expense-category").value;
  if (category === "__ADD_NEW__") {
    document.getElementById("new-expense-choice-input")?.focus();
    return;
  }

  const customTitle = document.getElementById("expense-title").value.trim();
  const title = category === "Other" ? customTitle || "Other Expense" : category;
  const amount = parseFloat(document.getElementById("expense-amount").value);
  const dateEl = document.getElementById("expense-date");
  const date = dateEl.value || getTodayDate();
  const notes = document.getElementById("expense-notes").value.trim();

  if (category === "Other" && !customTitle) {
    document.getElementById("expense-title").focus();
    return;
  }
  if (isNaN(amount) || amount <= 0) {
    document.getElementById("expense-amount").focus();
    return;
  }
  if (!date) {
    dateEl.focus();
    return;
  }

  pendingExpensesQueue.push({
    tempId: Date.now() + Math.random(),
    category,
    title,
    amount,
    date,
    notes
  });

  document.getElementById("expense-amount").value = "";
  document.getElementById("expense-title").value = "";
  document.getElementById("expense-notes").value = "";
  updateExpenseAutocompleteMemory();
  renderPendingExpensesQueue();
}

function removeQueuedExpense(tempId) {
  pendingExpensesQueue = pendingExpensesQueue.filter(item => item.tempId !== tempId);
  updateExpenseAutocompleteMemory();
  renderPendingExpensesQueue();
}

function renderPendingExpensesQueue() {
  const box = document.getElementById("pending-expenses-box");
  const list = document.getElementById("pending-expenses-list");
  const saveBtn = document.getElementById("add-expense-btn");
  if (!box || !list) return;

  if (!pendingExpensesQueue.length) {
    box.style.display = "none";
    if (saveBtn) saveBtn.textContent = "I-save Lahat sa Database (0)";
    return;
  }

  box.style.display = "block";
  document.getElementById("pending-expense-count").textContent = pendingExpensesQueue.length;
  const total = pendingExpensesQueue.reduce((s, item) => s + item.amount, 0);
  document.getElementById("pending-expense-subtotal").textContent = peso(total);
  if (saveBtn) saveBtn.textContent = `I-save Lahat sa Database (${pendingExpensesQueue.length})`;

  list.innerHTML = pendingExpensesQueue
    .map(
      (item, idx) => `
    <div style="display: flex; justify-content: space-between; align-items: center; background: #ffffff; padding: 8px 10px; border-radius: 6px; border: 1px solid #fecaca; font-size: 13px;">
      <div>
        <strong>${idx + 1}. ${esc(item.title)}</strong> • ${esc(item.category)}
        <div style="color: #dc2626; font-weight: 700;">${peso(item.amount)} <span style="color:#64748b; font-weight:400;">(${esc(item.date)}${item.notes ? ` • ${esc(item.notes)}` : ""})</span></div>
      </div>
      <button type="button" onclick="removeQueuedExpense(${item.tempId})" style="background: #fee2e2; color: #dc2626; border: none; border-radius: 6px; padding: 4px 8px; font-weight: 700; cursor: pointer;">✕</button>
    </div>
  `
    )
    .join("");
}

async function saveAllQueuedExpenses() {
  if (!pendingExpensesQueue.length) return;
  const saveBtn = document.getElementById("add-expense-btn");
  const client = getExpensesSupabase();

  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = "Nagse-save sa Database...";
  }

  const payload = pendingExpensesQueue.map(item => ({
    category: item.category,
    title: item.title,
    amount: item.amount,
    date: item.date,
    notes: item.notes
  }));

  try {
    if (client) {
      const { error } = await client.from("expenses").insert(payload);
      if (error) throw error;
      pendingExpensesQueue = [];
      renderPendingExpensesQueue();
      await fetchExpensesFromSupabase();
    } else {
      payload.forEach(p => {
        jecExpensesStorage.unshift({ id: Date.now() + Math.random(), ...p });
      });
      saveToLocal();
      pendingExpensesQueue = [];
      updateExpenseAutocompleteMemory();
      renderPendingExpensesQueue();
      populateExpenseDateFilter();
      renderExpenses();
      }
      }
      catch (err) {
        alert("Error habang nagse-save: " + (err.message || "Check connection."));
      } finally {
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.textContent = `I-save Lahat sa Database (${pendingExpensesQueue.length})`;
        }
      }
      }
      
      function populateExpenseDateFilter() {
        const filterEl = document.getElementById("expense-week-filter");
        if (!filterEl) return;
        
        const currentVal = filterEl.value || "ALL";
        const uniqueDates = [...new Set(jecExpensesStorage.map(e => e.date).filter(Boolean))].sort((a, b) => b.localeCompare(a));
        
        filterEl.innerHTML =
          `<option value="ALL">📅 Lahat ng Petsa (All Dates)</option>` +
          uniqueDates.map(d => `<option value="${esc(d)}">📅 ${formatReadableDate(d)} (${esc(d)})</option>`).join("");
        
        if ([...filterEl.options].some(o => o.value === currentVal)) {
          filterEl.value = currentVal;
        }
      }
      
      function formatReadableDate(dateStr) {
        if (!dateStr) return "";
        const parts = dateStr.split("-");
        if (parts.length !== 3) return dateStr;
        const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
        if (isNaN(d.getTime())) return dateStr;
        return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      }
      
      function extractSmartExpenseKeywords(rawQuery) {
        const stopWords = new Set([
          "hello", "hi", "po", "please", "pls", "bigyan", "bigay", "mo", "ako", "sakin", "saakin", "ng", "nang",
          "copy", "list", "listahan", "lahat", "all", "mga", "gastos", "expense", "expenses",
          "yung", "ung", "ang", "sa", "para", "kay", "namin", "natin", "ko", "ito", "yan",
          "hanapin", "pakihanap", "paki", "show", "give", "me", "find", "search", "for", "the", "of"
        ]);
        
        return rawQuery
          .toLowerCase()
          .replace(/[^\w\s-]/g, " ")
          .split(/\s+/)
          .filter(w => w.length > 1 && !stopWords.has(w));
      }
      
      function renderAiExpenseAssistant(rawSearch, filtered, filteredTotal, keywords) {
        const searchBar = document.querySelector(".smart-search-bar");
        if (!searchBar) return;
        
        let aiBox = document.getElementById("ai-expense-assistant-box");
        if (!aiBox) {
          aiBox = document.createElement("div");
          aiBox.id = "ai-expense-assistant-box";
          searchBar.insertAdjacentElement("afterend", aiBox);
        }
        
        if (!rawSearch) {
          aiBox.style.display = "none";
          aiBox.innerHTML = "";
          return;
        }
        
        aiBox.style.display = "block";
        const topicLabel = keywords.length ? `"${keywords.join(", ").toUpperCase()}"` : "lahat ng naitalang gastos";
        
        let messageHtml = "";
        if (filtered.length === 0) {
          messageHtml = `Pasensya na, wala akong nakitang gastos para sa <strong>${esc(topicLabel)}</strong>. Subukan ang ibang keyword o petsa.`;
        } else {
          messageHtml = `Narito ang <strong>${filtered.length} record${filtered.length > 1 ? "s" : ""}</strong> para sa <strong>${esc(topicLabel)}</strong> na may kabuuang halaga na <strong style="color:#dc2626;">${peso(filteredTotal)}</strong>. Pwede mo nang i-download ang CSV file o i-copy ang listahan sa ibaba:`;
        }
        
        aiBox.innerHTML = `
    <div style="margin-top:12px;padding:14px;background:linear-gradient(135deg,#f0f9ff 0%,#e0f2fe 100%);border:1px solid #bae6fd;border-radius:12px;box-shadow:0 2px 6px rgba(2,132,199,0.08);">
      <div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;">
        <span style="font-size:16px;">🤖</span>
        <strong style="font-size:13px;color:#0369a1;letter-spacing:0.3px;">JEC AI ASSISTANT</strong>
      </div>
      <p style="font-size:13.5px;color:#0f172a;line-height:1.45;margin:0 0 10px;">
        ${messageHtml}
      </p>
      ${
        filtered.length > 0
          ? `<div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" onclick="downloadFilteredExpensesCSV()" style="background:#16a34a;color:#ffffff;border:none;border-radius:8px;padding:8px 12px;font-size:12px;font-weight:700;display:inline-flex;align-items:center;gap:5px;cursor:pointer;">
                📥 Download CSV (${filtered.length})
              </button>
              <button type="button" onclick="copyFilteredExpensesList()" style="background:#0284c7;color:#ffffff;border:none;border-radius:8px;padding:8px 12px;font-size:12px;font-weight:700;display:inline-flex;align-items:center;gap:5px;cursor:pointer;">
                📋 Copy Summary
              </button>
            </div>`
          : ""
      }
    </div>
  `;
      }
      
      function renderExpenses() {
        const listEl = document.getElementById("expenses-list");
        const countEl = document.getElementById("expense-count");
        const filteredTotalEl = document.getElementById("val-filtered-expenses");
        const overallTotalEl = document.getElementById("val-total-expenses");
        const dateFilter = document.getElementById("expense-week-filter")?.value || "ALL";
        const rawSearch = (document.getElementById("search-expense-input")?.value || "").trim();
        
        if (!listEl) return;
        
        const overallTotal = jecExpensesStorage.reduce((sum, item) => sum + Number(item.amount || 0), 0);
        if (overallTotalEl) overallTotalEl.textContent = peso(overallTotal);
        
        const keywords = extractSmartExpenseKeywords(rawSearch);
        
        const filtered = jecExpensesStorage.filter(item => {
          const matchDate = dateFilter === "ALL" || item.date === dateFilter;
          if (!matchDate) return false;
          if (!rawSearch) return true;
          
          const readable = formatReadableDate(item.date).toLowerCase();
          const searchableBlob = [
              item.title || "",
              item.category || "",
              item.notes || "",
              item.date || "",
              readable,
              String(item.amount || "")
            ]
            .join(" ")
            .toLowerCase();
          
          if (keywords.length === 0) return true;
          return keywords.some(kw => searchableBlob.includes(kw));
        });
        
        lastFilteredExpenses = filtered;
        const filteredTotal = filtered.reduce((sum, item) => sum + Number(item.amount || 0), 0);
        if (filteredTotalEl) filteredTotalEl.textContent = peso(filteredTotal);
        if (countEl) countEl.textContent = filtered.length;
        
        renderAiExpenseAssistant(rawSearch, filtered, filteredTotal, keywords);
        
        if (!filtered.length) {
          listEl.innerHTML = `<div class="card" style="text-align:center;color:#64748b;padding:20px;">Walang naitalang gastos na tugma sa filter.</div>`;
          return;
        }
        
        const grouped = {};
        filtered.forEach(item => {
          const key = item.date || "No Date";
          if (!grouped[key]) grouped[key] = [];
          grouped[key].push(item);
        });
        
        const sortedDates = Object.keys(grouped).sort((a, b) => b.localeCompare(a));
        const autoOpenAttr = rawSearch ? "open" : "";
        
        const innerCardsHtml = sortedDates
          .map(dateKey => {
            const items = grouped[dateKey];
            const dayTotal = items.reduce((s, i) => s + Number(i.amount || 0), 0);
            const readableDate = formatReadableDate(dateKey);
            
            const itemsHtml = items
              .map(
                item => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:#f8fafc;border-radius:8px;border-left:4px solid #dc2626;margin-top:8px;">
          <div>
            <div style="font-weight:700;font-size:15px;color:#0f172a;">${esc(item.title)}</div>
            <div style="margin-top:4px;display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
              <span style="background:#e0f2fe;color:#0369a1;font-size:11px;font-weight:700;padding:2px 8px;border-radius:6px;">${esc(item.category)}</span>
              ${item.notes ? `<span style="font-size:12px;color:#475569;">• ${esc(item.notes)}</span>` : ""}
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <strong style="color:#dc2626;font-size:15px;">${peso(item.amount)}</strong>
            <button type="button" class="btn-delete" style="padding:6px 10px;font-size:12px;" onclick="deleteExpense(${item.id})">Burahin</button>
          </div>
        </div>
      `
              )
              .join("");
            
            return `
      <details class="card" ${autoOpenAttr} style="padding:0;overflow:hidden;margin-bottom:8px;border:1px solid #e2e8f0;box-shadow:none;">
        <summary style="list-style:none;cursor:pointer;padding:12px 14px;display:flex;justify-content:space-between;align-items:center;background:#f8fafc;user-select:none;">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span>📅</span>
            <strong style="font-size:14px;color:#0f172a;">${esc(readableDate)}</strong>
            <span style="font-size:11px;color:#64748b;">(${esc(dateKey)})</span>
            <span style="background:#e2e8f0;color:#334155;font-size:11px;font-weight:700;padding:1px 6px;border-radius:99px;">${items.length}</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <strong style="color:#dc2626;font-size:15px;">${peso(dayTotal)}</strong>
            <span style="font-size:11px;color:#64748b;">▼</span>
          </div>
        </summary>
        <div style="padding:4px 12px 12px;border-top:1px solid #e2e8f0;background:#ffffff;">
          ${itemsHtml}
        </div>
      </details>
    `;
          })
          .join("");
        
        listEl.innerHTML = `
    <details class="card" ${autoOpenAttr} style="padding:0;overflow:hidden;border:1px solid #fecaca;">
      <summary style="list-style:none;cursor:pointer;padding:15px 16px;display:flex;justify-content:space-between;align-items:center;background:linear-gradient(135deg,#fff5f5 0%,#fef2f2 100%);user-select:none;">
        <div style="display:flex;align-items:center;gap:8px;">
          <span style="font-size:18px;">📂</span>
          <div>
            <strong style="font-size:15px;color:#991b1b;display:block;">Buksan ang Listahan ng Gastos</strong>
            <span style="font-size:12px;color:#b91c1c;">${sortedDates.length} petsa • ${filtered.length} total items</span>
          </div>
        </div>
                </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <strong style="color:#dc2626;font-size:15px;">${peso(filteredTotal)}</strong>
          <span style="font-size:12px;color:#991b1b;">▼</span>
        </div>
      </summary>
      <div style="padding:12px;border-top:1px solid #fecaca;background:#ffffff;">
        ${innerCardsHtml}
      </div>
    </details>
  `;
}

async function deleteExpense(id) {
  if (!confirm("Sigurado ka bang buburahin ang gastos na ito?")) return;
  const client = getExpensesSupabase();

  try {
    if (client) {
      const { error } = await client.from("expenses").delete().eq("id", id);
      if (error) throw error;
    }
    jecExpensesStorage = jecExpensesStorage.filter(item => item.id !== id);
    saveToLocal();
    updateExpenseAutocompleteMemory();
    populateExpenseDateFilter();
    renderExpenses();
  } catch (err) {
    alert("Hindi mabura sa database: " + (err.message || "Error"));
  }
}

function copyFilteredExpensesList() {
  if (!lastFilteredExpenses.length) {
    alert("Walang listahan na mako-copy.");
    return;
  }
  const lines = lastFilteredExpenses.map(
    (item, i) => `${i + 1}. [${item.date}] ${item.title} (${item.category}) - ${peso(item.amount)}${item.notes ? ` | ${item.notes}` : ""}`
  );
  const total = lastFilteredExpenses.reduce((s, i) => s + Number(i.amount || 0), 0);
  lines.push(`\nTOTAL: ${peso(total)}`);

  navigator.clipboard.writeText(lines.join("\n")).then(() => {
    alert("Na-copy na ang listahan ng gastos!");
  });
}

function downloadFilteredExpensesCSV() {
  if (!lastFilteredExpenses.length) {
    alert("Walang data na maida-download.");
    return;
  }
  const headers = ["Date", "Category", "Item/Title", "Amount", "Notes"];
  const rows = lastFilteredExpenses.map(item => [
    `"${(item.date || "").replace(/"/g, '""')}"`,
    `"${(item.category || "").replace(/"/g, '""')}"`,
    `"${(item.title || "").replace(/"/g, '""')}"`,
    item.amount,
    `"${(item.notes || "").replace(/"/g, '""')}"`
  ]);

  const csvContent = "\uFEFF" + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `JEC_Expenses_${getTodayDate()}.csv`;
  link.click();
}

document.addEventListener("DOMContentLoaded", () => {
  setTodayDate();
  renderExpenseCategoryOptions();
  handleExpenseCategoryChange(false);
  updateExpenseAutocompleteMemory();
  populateExpenseDateFilter();
  renderExpenses();
  fetchExpensesFromSupabase();
});
