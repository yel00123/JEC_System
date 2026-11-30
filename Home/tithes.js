let pendingTithesQueue = [];
let lastFilteredTithes = [];

function getTithesSupabase() {
  if (typeof supabaseClient !== "undefined" && supabaseClient) return supabaseClient;
  if (typeof initSupabaseClient === "function") return initSupabaseClient();
  return null;
}

function setTitheTodayDate() {
  const dateEl = document.getElementById("giving-date");
  if (dateEl && !dateEl.value) dateEl.value = getTodayDate();
}

function resetTitheFormInputs() {
  const notesInput = document.getElementById("giving-notes");
  const anonCb = document.getElementById("giver-anonymous");
  const nameInput = document.getElementById("giver-name");
  const typeSelect = document.getElementById("giving-type");
  const onlineCb = document.getElementById("giving-online");
  const amountInput = document.getElementById("giving-amount");

  if (notesInput) notesInput.value = "";
  if (anonCb) anonCb.checked = false;
  if (nameInput) {
    nameInput.value = "";
    nameInput.disabled = false;
    nameInput.style.backgroundColor = "#f8fafc";
  }
  if (typeSelect) typeSelect.value = "Tithes";
  if (onlineCb) onlineCb.checked = false;
  if (amountInput) amountInput.value = "";
}

function updateTitheAutocompleteMemory() {
  const nameList = document.getElementById("giver-name-suggestions");
  const notesList = document.getElementById("giving-notes-suggestions");
  const allItems = [...(jecTithesStorage || []), ...(pendingTithesQueue || [])];

  if (nameList) {
    const names = [...new Set(
      allItems
        .map(i => (i.name || "").trim())
        .filter(n => n && n.toLowerCase() !== "anonymous")
    )].sort((a, b) => a.localeCompare(b));

    nameList.innerHTML = names.map(n => `<option value="${esc(n)}"></option>`).join("");
  }

  if (notesList) {
    const notes = [...new Set(
      allItems
        .map(i => (i.notes || "").trim())
        .filter(Boolean)
    )].sort((a, b) => a.localeCompare(b));

    notesList.innerHTML = notes.map(n => `<option value="${esc(n)}"></option>`).join("");
  }
}

function toggleAnonymousName() {
  const anonCb = document.getElementById("giver-anonymous");
  const nameInput = document.getElementById("giver-name");
  if (!anonCb || !nameInput) return;

  if (anonCb.checked) {
    nameInput.value = "Anonymous";
    nameInput.disabled = true;
    nameInput.style.backgroundColor = "#e2e8f0";
  } else {
    if (nameInput.value === "Anonymous") nameInput.value = "";
    nameInput.disabled = false;
    nameInput.style.backgroundColor = "#f8fafc";
    nameInput.focus();
  }
}

async function fetchTithesFromSupabase(retryCount = 0) {
  const client = getTithesSupabase();
  if (!client) {
    if (retryCount < 20) {
      setTimeout(() => fetchTithesFromSupabase(retryCount + 1), 300);
    } else {
      updateTitheAutocompleteMemory();
      populateTitheDateFilter();
      renderTithes();
    }
    return;
  }

  try {
    const { data, error } = await client
      .from("tithes")
      .select("*")
      .order("date", { ascending: false })
      .order("id", { ascending: false });

    if (error) throw error;

    jecTithesStorage = data.map(row => ({
      id: row.id,
      name: row.name || row.giver_name || "Anonymous",
      type: row.type || "Tithes",
      amount: Number(row.amount),
      date: row.date,
      is_online: Boolean(row.is_online),
      notes: row.notes || ""
    }));
    saveToLocal();
    updateTitheAutocompleteMemory();
    populateTitheDateFilter();
    renderTithes();
  } catch (err) {
    console.error("Supabase Fetch Tithes Error:", err);
    updateTitheAutocompleteMemory();
    populateTitheDateFilter();
    renderTithes();
  }
}
function queueTitheEntry() {
  const anonCb = document.getElementById("giver-anonymous");
  const nameInput = document.getElementById("giver-name");
  const rawName = nameInput ? nameInput.value.trim() : "";
  const name = anonCb && anonCb.checked ? "Anonymous" : rawName || "Anonymous";
  const type = document.getElementById("giving-type")?.value || "Tithes";
  const isOnline = Boolean(document.getElementById("giving-online")?.checked);
  const amount = parseFloat(document.getElementById("giving-amount")?.value);
  const dateEl = document.getElementById("giving-date");
  const date = dateEl?.value || getTodayDate();
  const notes = (document.getElementById("giving-notes")?.value || "").trim();

  if (isNaN(amount) || amount <= 0) {
    document.getElementById("giving-amount")?.focus();
    return;
  }
  if (!date) {
    dateEl?.focus();
    return;
  }

  pendingTithesQueue.push({
    tempId: Date.now() + Math.random(),
    name,
    type,
    amount,
    date,
    is_online: isOnline,
    notes
  });

  if (nameInput && !(anonCb && anonCb.checked)) nameInput.value = "";
  if (document.getElementById("giving-amount")) document.getElementById("giving-amount").value = "";
  updateTitheAutocompleteMemory();
  renderPendingTithesQueue();
}

function removeQueuedTithe(tempId) {
  pendingTithesQueue = pendingTithesQueue.filter(item => item.tempId !== tempId);
  updateTitheAutocompleteMemory();
  renderPendingTithesQueue();
}

function renderPendingTithesQueue() {
  const box = document.getElementById("pending-tithes-box");
  const list = document.getElementById("pending-tithes-list");
  const saveBtn = document.getElementById("add-tithe-btn");
  if (!box || !list) return;

  if (!pendingTithesQueue.length) {
    box.style.display = "none";
    if (saveBtn) saveBtn.textContent = "I-save Lahat sa Database (0)";
    return;
  }

  box.style.display = "block";
  document.getElementById("pending-count").textContent = pendingTithesQueue.length;
  const total = pendingTithesQueue.reduce((s, item) => s + item.amount, 0);
  document.getElementById("pending-subtotal").textContent = peso(total);
  if (saveBtn) saveBtn.textContent = `I-save Lahat sa Database (${pendingTithesQueue.length})`;

  list.innerHTML = pendingTithesQueue
    .map(
      (item, idx) => `
    <div style="display:flex;justify-content:space-between;align-items:center;background:#ffffff;padding:8px 10px;border-radius:6px;border:1px solid #bae6fd;font-size:13px;">
      <div>
        <strong>${idx + 1}. ${esc(item.name)}</strong> • ${esc(item.type)} ${item.is_online ? '<span style="background:#dbeafe;color:#1d4ed8;font-size:10px;padding:1px 5px;border-radius:4px;font-weight:700;">ONLINE</span>' : ""}
        <div style="color:#0284c7;font-weight:700;">${peso(item.amount)} <span style="color:#64748b;font-weight:400;">(${esc(item.date)}${item.notes ? ` • ${esc(item.notes)}` : ""})</span></div>
      </div>
      <button type="button" onclick="removeQueuedTithe(${item.tempId})" style="background:#fee2e2;color:#dc2626;border:none;border-radius:6px;padding:4px 8px;font-weight:700;cursor:pointer;">✕</button>
    </div>
  `
    )
    .join("");
}

async function saveAllQueuedTithes() {
  if (!pendingTithesQueue.length) return;
  const saveBtn = document.getElementById("add-tithe-btn");
  const client = getTithesSupabase();

  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = "Nagse-save sa Database...";
  }

  const payload = pendingTithesQueue.map(item => ({
    name: item.name,
    type: item.type,
    amount: item.amount,
    date: item.date,
    is_online: item.is_online,
    notes: item.notes
  }));

  try {
    if (client) {
      const { error } = await client.from("tithes").insert(payload);
      if (error) throw error;
      pendingTithesQueue = [];
      renderPendingTithesQueue();
      resetTitheFormInputs();
      await fetchTithesFromSupabase();
    } else {
      payload.forEach(p => {
        jecTithesStorage.unshift({ id: Date.now() + Math.random(), ...p });
      });
      saveToLocal();
      pendingTithesQueue = [];
      updateTitheAutocompleteMemory();
      renderPendingTithesQueue();
      resetTitheFormInputs();
      populateTitheDateFilter();
      renderTithes();
    }
  } catch (err) {
    alert("Error habang nagse-save: " + (err.message || "Check connection."));
  } finally {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = `I-save Lahat sa Database (${pendingTithesQueue.length})`;
    }
  }
}

function formatReadableTitheDate(dateStr) {
  if (!dateStr) return "";
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function populateTitheDateFilter() {
  const filterEl = document.getElementById("week-filter");
  if (!filterEl) return;

  const currentVal = filterEl.value || "ALL";
  const uniqueDates = [...new Set(jecTithesStorage.map(t => t.date).filter(Boolean))].sort((a, b) => b.localeCompare(a));

  filterEl.innerHTML =
    `<option value="ALL">📅 Lahat ng Petsa (All Dates)</option>` +
    uniqueDates.map(d => `<option value="${esc(d)}">📅 ${formatReadableTitheDate(d)} (${esc(d)})</option>`).join("");

  if ([...filterEl.options].some(o => o.value === currentVal)) {
    filterEl.value = currentVal;
  }
}
function extractSmartTitheKeywords(rawQuery) {
  const stopWords = new Set([
    "hello", "hi", "po", "please", "pls", "bigyan", "bigay", "mo", "ako", "sakin", "saakin", "ng", "nang",
    "copy", "list", "listahan", "lahat", "all", "mga", "collection", "collections", "record", "records",
    "yung", "ung", "ang", "sa", "para", "kay", "namin", "natin", "ko", "ito", "yan",
    "hanapin", "pakihanap", "paki", "show", "give", "me", "find", "search", "for", "the", "of"
  ]);

  return rawQuery
    .toLowerCase()
    .replace(/[^\w\s-]/g, " ")
    .split(/\s+/)
    .filter(w => w.length > 1 && !stopWords.has(w));
}

function renderAiTitheAssistant(rawSearch, filtered, filteredTotal, keywords) {
  const aiBox = document.getElementById("ai-tithe-assistant-box");
  if (!aiBox) return;

  if (!rawSearch) {
    aiBox.style.display = "none";
    aiBox.innerHTML = "";
    return;
  }

  aiBox.style.display = "block";
  const topicLabel = keywords.length ? `"${keywords.join(", ").toUpperCase()}"` : "lahat ng naitalang collection";

  let messageHtml = "";
  if (filtered.length === 0) {
    messageHtml = `Pasensya na, wala akong nakitang collection record para sa <strong>${esc(topicLabel)}</strong>. Subukan ang ibang pangalan, petsa, o uri ng giving.`;
  } else {
    messageHtml = `Narito ang <strong>${filtered.length} record${filtered.length > 1 ? "s" : ""}</strong> para sa <strong>${esc(topicLabel)}</strong> na may kabuuang halaga na <strong style="color:#0284c7;">${peso(filteredTotal)}</strong>. Pwede mo nang i-download ang CSV file o i-copy ang listahan sa ibaba:`;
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
              <button type="button" onclick="downloadFilteredTithesCSV()" style="background:#16a34a;color:#ffffff;border:none;border-radius:8px;padding:8px 12px;font-size:12px;font-weight:700;display:inline-flex;align-items:center;gap:5px;cursor:pointer;">
                📥 Download CSV (${filtered.length})
              </button>
              <button type="button" onclick="copyFilteredTithesList()" style="background:#0284c7;color:#ffffff;border:none;border-radius:8px;padding:8px 12px;font-size:12px;font-weight:700;display:inline-flex;align-items:center;gap:5px;cursor:pointer;">
                📋 Copy Summary
              </button>
            </div>`
          : ""
      }
    </div>
  `;
}

function renderTithes() {
  const listEl = document.getElementById("tithes-list");
  const countEl = document.getElementById("tithe-count");
  const tithesTotalEl = document.getElementById("val-total-tithes");
  const offeringsTotalEl = document.getElementById("val-total-offerings");
  const grandTotalEl = document.getElementById("val-grand-total");
  const dateFilter = document.getElementById("week-filter")?.value || "ALL";
  const rawSearch = (document.getElementById("search-tithe-input")?.value || "").trim();

  if (!listEl) return;

  const totalTithes = jecTithesStorage
    .filter(t => (t.type || "").toLowerCase() === "tithes")
    .reduce((s, t) => s + Number(t.amount || 0), 0);
  const totalOfferings = jecTithesStorage
    .filter(t => (t.type || "").toLowerCase() !== "tithes")
    .reduce((s, t) => s + Number(t.amount || 0), 0);
  const grandTotal = totalTithes + totalOfferings;

  if (tithesTotalEl) tithesTotalEl.textContent = peso(totalTithes);
  if (offeringsTotalEl) offeringsTotalEl.textContent = peso(totalOfferings);
  if (grandTotalEl) grandTotalEl.textContent = peso(grandTotal);

  const keywords = extractSmartTitheKeywords(rawSearch);

  const filtered = jecTithesStorage.filter(item => {
    const matchDate = dateFilter === "ALL" || item.date === dateFilter;
    if (!matchDate) return false;
    if (!rawSearch) return true;

    const readable = formatReadableTitheDate(item.date).toLowerCase();
    const searchableBlob = [
      item.name || "",
      item.type || "",
      item.notes || "",
      item.date || "",
      readable,
      item.is_online ? "online" : "cash",
      String(item.amount || "")
    ]
      .join(" ")
      .toLowerCase();

    if (keywords.length === 0) return true;
    return keywords.some(kw => searchableBlob.includes(kw));
  });

  lastFilteredTithes = filtered;
  const filteredTotal = filtered.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  if (countEl) countEl.textContent = filtered.length;

  renderAiTitheAssistant(rawSearch, filtered, filteredTotal, keywords);

  if (!filtered.length) {
    listEl.innerHTML = `<div class="card" style="text-align:center;color:#64748b;padding:20px;">Walang naitalang collection sa napiling filter.</div>`;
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

  listEl.innerHTML = sortedDates
    .map(dateKey => {
      const items = grouped[dateKey];
      const dayTotal = items.reduce((s, i) => s + Number(i.amount || 0), 0);
      const readableDate = formatReadableTitheDate(dateKey);

      const itemsHtml = items
        .map(
          item => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:#f8fafc;border-radius:8px;border-left:4px solid ${item.type === "Tithes" ? "#0284c7" : "#16a34a"};margin-top:8px;">
          <div>
            <div style="font-weight:700;font-size:15px;color:#0f172a;">${esc(item.name)}</div>
            <div style="margin-top:4px;display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
              <span style="background:${item.type === "Tithes" ? "#e0f2fe" : "#dcfce7"};color:${item.type === "Tithes" ? "#0369a1" : "#15803d"};font-size:11px;font-weight:700;padding:2px 8px;border-radius:6px;">${esc(item.type)}</span>
              ${item.is_online ? `<span style="background:#ede9fe;color:#6d28d9;font-size:10px;font-weight:700;padding:2px 6px;border-radius:6px;">ONLINE</span>` : ""}
              ${item.notes ? `<span style="font-size:12px;color:#475569;">• ${esc(item.notes)}</span>` : ""}
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <strong style="color:#0284c7;font-size:15px;">${peso(item.amount)}</strong>
            <button type="button" class="btn-delete" style="padding:6px 10px;font-size:12px;" onclick="deleteTithe(${item.id})">Burahin</button>
          </div>
        </div>
      `
        )
        .join("");

      return `
      <details class="card" ${autoOpenAttr} style="padding:0;overflow:hidden;margin-bottom:10px;border:1px solid #e2e8f0;">
        <summary style="list-style:none;cursor:pointer;padding:14px 16px;display:flex;justify-content:space-between;align-items:center;background:#ffffff;user-select:none;">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span>📅</span>
            <strong style="font-size:15px;color:#0f172a;">${esc(readableDate)}</strong>
            <span style="font-size:12px;color:#64748b;">(${esc(dateKey)})</span>
            <span style="background:#f1f5f9;color:#475569;font-size:11px;font-weight:700;padding:2px 6px;border-radius:99px;">${items.length}</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <strong style="color:#0284c7;font-size:16px;">${peso(dayTotal)}</strong>
            <span style="font-size:11px;color:#64748b;">▼</span>
          </div>
        </summary>
        <div style="padding:4px 14px 14px;border-top:1px solid #f1f5f9;background:#ffffff;">
          ${itemsHtml}
        </div>
      </details>
    `;
    })
    .join("");
}

async function deleteTithe(id) {
  if (!confirm("Sigurado ka bang buburahin ang record na ito?")) return;
  const client = getTithesSupabase();

  try {
    if (client) {
      const { error } = await client.from("tithes").delete().eq("id", id);
      if (error) throw error;
    }
    jecTithesStorage = jecTithesStorage.filter(item => item.id !== id);
    saveToLocal();
    updateTitheAutocompleteMemory();
    populateTitheDateFilter();
    renderTithes();
  } catch (err) {
    alert("Hindi mabura sa database: " + (err.message || "Error"));
  }
}

function copyFilteredTithesList() {
  if (!lastFilteredTithes.length) {
    alert("Walang listahan na mako-copy.");
    return;
  }
  const lines = lastFilteredTithes.map(
    (item, i) => `${i + 1}. [${item.date}] ${item.name} - ${item.type}${item.is_online ? " (Online)" : ""}: ${peso(item.amount)}${item.notes ? ` | ${item.notes}` : ""}`
  );
  const total = lastFilteredTithes.reduce((s, i) => s + Number(i.amount || 0), 0);
  lines.push(`\nTOTAL: ${peso(total)}`);

  navigator.clipboard.writeText(lines.join("\n")).then(() => {
    alert("Na-copy na ang listahan ng Tithes & Offerings!");
  });
}

function downloadFilteredTithesCSV() {
  if (!lastFilteredTithes.length) {
    alert("Walang data na maida-download.");
    return;
  }
  const headers = ["Date", "Name", "Type", "Mode", "Amount", "Notes"];
  const rows = lastFilteredTithes.map(item => [
    `"${(item.date || "").replace(/"/g, '""')}"`,
    `"${(item.name || "").replace(/"/g, '""')}"`,
    `"${(item.type || "").replace(/"/g, '""')}"`,
    item.is_online ? "Online" : "Cash",
    item.amount,
    `"${(item.notes || "").replace(/"/g, '""')}"`
  ]);

  const csvContent = "\uFEFF" + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `JEC_Tithes_${getTodayDate()}.csv`;
  link.click();
}

document.addEventListener("DOMContentLoaded", () => {
  setTitheTodayDate();
  const dateEl = document.getElementById("giving-date");
  if (dateEl) {
    dateEl.addEventListener("change", resetTitheFormInputs);
  }
  updateTitheAutocompleteMemory();
  populateTitheDateFilter();
  renderTithes();
  fetchTithesFromSupabase();
});
