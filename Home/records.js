function addDocument() {
  const title = document.getElementById("doc-title").value.trim(),
    category = document.getElementById("doc-category").value,
    content = document.getElementById("doc-content").value.trim();
  if (!title || !content) return alert("Pakilagay ang Pamagat at Detalye.");
  jecMemoryStorage.unshift({ id: Date.now(), title, category, content });
  saveToLocal();
  document.getElementById("doc-title").value = "";
  document.getElementById("doc-content").value = "";
  renderDocuments();
}

function deleteDocument(id, btn) {
  confirmTwoTapDelete(btn, () => {
    jecMemoryStorage = jecMemoryStorage.filter(d => String(d.id) !== String(id));
    saveToLocal();
    renderDocuments();
  });
}

function renderDocuments() {
  const list = document.getElementById("records-list"),
    q = document.getElementById("search-input").value.toLowerCase();
  const res = jecMemoryStorage.filter(
    d =>
      d.title.toLowerCase().includes(q) ||
      d.content.toLowerCase().includes(q) ||
      d.category.toLowerCase().includes(q)
  );
  document.getElementById("record-count").textContent = res.length;
  list.innerHTML = res.length
    ? res
        .map(
          d =>
            `<div class="record-card"><div class="record-info"><h3>${esc(d.title)}</h3><span class="category-tag">${esc(d.category)}</span><p>${esc(d.content)}</p></div><button type="button" class="btn-delete" onclick="deleteDocument('${d.id}', this)">Burahin</button></div>`
        )
        .join("")
    : `<p style="color:#64748b;text-align:center;padding:20px;">Walang nahanap.</p>`;
}

document.addEventListener("DOMContentLoaded", renderDocuments);
