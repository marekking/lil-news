const CATEGORIES = {
  nauka:       { label: "Nauka",        icon: "🧬", bg: "rgba(16,185,129,0.14)", fg: "#059669" },
  technologia: { label: "Technologia",  icon: "🚀", bg: "rgba(59,130,246,0.14)", fg: "#2563eb" },
  swiat:       { label: "Świat",        icon: "🌍", bg: "rgba(99,102,241,0.14)", fg: "#4f46e5" },
  gospodarka:  { label: "Gospodarka",   icon: "📈", bg: "rgba(245,158,11,0.16)", fg: "#d97706" },
  kraj:        { label: "Kraj",         icon: "🏛️", bg: "rgba(239,68,68,0.13)",  fg: "#dc2626" },
  ekologia:    { label: "Ekologia",     icon: "🌿", bg: "rgba(34,197,94,0.15)",  fg: "#16a34a" },
  historia:    { label: "Historia",     icon: "🏺", bg: "rgba(180,83,9,0.15)",   fg: "#b45309" },
  sztuka:      { label: "Sztuka",       icon: "🎨", bg: "rgba(236,72,153,0.14)", fg: "#db2777" },
  muzyka:      { label: "Muzyka",       icon: "🎧", bg: "rgba(168,85,247,0.15)", fg: "#9333ea" },
  sport:       { label: "Sport",        icon: "⚽", bg: "rgba(14,165,233,0.15)", fg: "#0284c7" },
  psychologia: { label: "Psychologia",  icon: "🧠", bg: "rgba(244,63,94,0.14)",  fg: "#e11d48" },
};

const STORAGE_LIBRARY_KEY = "lilnews_library_v1";
const STORAGE_READ_KEY = "lilnews_read_v1";
const STORAGE_THEME_KEY = "lilnews_theme_v1";

const state = {
  dates: [],
  activeDate: null,
  currentEdition: null,
  library: loadJson(STORAGE_LIBRARY_KEY, {}),
  readIds: new Set(loadJson(STORAGE_READ_KEY, [])),
  activeTab: "feed",
  libraryCategoryFilter: "all",
  libraryQuery: "",
  openArticle: null,
};

const els = {
  dateStrip: document.getElementById("dateStrip"),
  editionBanner: document.getElementById("editionBanner"),
  editorialNote: document.getElementById("editorialNote"),
  progressLabel: document.getElementById("progressLabel"),
  progressDoneBadge: document.getElementById("progressDoneBadge"),
  progressFill: document.getElementById("progressFill"),
  feedList: document.getElementById("feedList"),
  viewFeed: document.getElementById("viewFeed"),
  viewLibrary: document.getElementById("viewLibrary"),
  librarySearch: document.getElementById("librarySearch"),
  libraryCategories: document.getElementById("libraryCategories"),
  libraryList: document.getElementById("libraryList"),
  libraryEmpty: document.getElementById("libraryEmpty"),
  libraryCount: document.getElementById("libraryCount"),
  tabBtns: document.querySelectorAll(".tab-btn"),
  themeToggle: document.getElementById("themeToggle"),
  themeIcon: document.getElementById("themeIcon"),
  readerOverlay: document.getElementById("readerOverlay"),
  readerClose: document.getElementById("readerClose"),
  readerBookmark: document.getElementById("readerBookmark"),
  readerBookmarkLabel: document.getElementById("readerBookmarkLabel"),
  readerMeta: document.getElementById("readerMeta"),
  readerTitle: document.getElementById("readerTitle"),
  readerHook: document.getElementById("readerHook"),
  readerParagraphs: document.getElementById("readerParagraphs"),
  readerGlossary: document.getElementById("readerGlossary"),
  glossaryTerm: document.getElementById("glossaryTerm"),
  glossaryDef: document.getElementById("glossaryDef"),
  readerNoteWrap: document.getElementById("readerNoteWrap"),
  readerNoteInput: document.getElementById("readerNoteInput"),
  readerExternalLink: document.getElementById("readerExternalLink"),
  readerExternalLabel: document.getElementById("readerExternalLabel"),
  readerEnNotice: document.getElementById("readerEnNotice"),
  exportBtn: document.getElementById("exportBtn"),
  importInput: document.getElementById("importInput"),
  toast: document.getElementById("toast"),
};

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveLibrary() {
  localStorage.setItem(STORAGE_LIBRARY_KEY, JSON.stringify(state.library));
  updateLibraryBadge();
}

function saveReadIds() {
  localStorage.setItem(STORAGE_READ_KEY, JSON.stringify([...state.readIds]));
}

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.hidden = false;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => {
    els.toast.hidden = true;
  }, 2200);
}

function formatDateLabel(dateStr, index) {
  if (index === 0) return "Dziś";
  if (index === 1) return "Wczoraj";
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString("pl-PL", { day: "numeric", month: "short" });
}

function getCategoryMeta(catKey) {
  return CATEGORIES[catKey] || { label: catKey || "Temat", icon: "✦", bg: "var(--accent-soft)", fg: "var(--accent)" };
}

function buildMetaHtml(article) {
  const cat = getCategoryMeta(article.category);
  const enBadge = article.lang === "en" ? `<span class="en-badge" title="Oryginał po angielsku">EN</span>` : "";
  const timeTxt = article.read_time_min ? `· ${article.read_time_min} min` : "";
  return `
    <span class="cat-pill" style="--cat-bg:${cat.bg};--cat-fg:${cat.fg}">
      <span>${cat.icon}</span><span>${cat.label}</span>
    </span>
    ${enBadge}
    <span>${escapeHtml(article.source)} ${timeTxt}</span>
  `;
}

function escapeHtml(str) {
  return String(str || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function createArticleCard(article, { showNote = false } = {}) {
  const saved = Boolean(state.library[article.id]);
  const isRead = state.readIds.has(article.id);

  const card = document.createElement("article");
  card.className = `article-card${isRead && !showNote ? " is-read" : ""}`;
  card.innerHTML = `
    <div class="card-top">
      <div class="card-meta">${buildMetaHtml(article)}</div>
      <button class="card-bookmark-btn${saved ? " saved" : ""}" type="button" aria-label="Zapisz na później">
        ${saved ? "🔖" : "📑"}
      </button>
    </div>
    <h3 class="card-title">${escapeHtml(article.title)}</h3>
    <p class="card-hook">${escapeHtml(article.hook)}</p>
    ${showNote && article.note ? `<p class="card-note-preview">📝 ${escapeHtml(article.note)}</p>` : ""}
    <div class="card-footer">
      <span>${isRead && !showNote ? "✓ Przeczytane" : "Streszczenie (3 min)"}</span>
      <span class="read-cta">Czytaj →</span>
    </div>
  `;

  card.addEventListener("click", (e) => {
    if (e.target.closest(".card-bookmark-btn")) return;
    openReader(article);
  });

  card.querySelector(".card-bookmark-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    toggleBookmark(article);
  });

  return card;
}

function renderDateStrip() {
  els.dateStrip.innerHTML = "";
  state.dates.forEach((dateStr, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `date-pill${dateStr === state.activeDate ? " active" : ""}`;
    btn.textContent = formatDateLabel(dateStr, idx);
    btn.addEventListener("click", () => loadEdition(dateStr));
    els.dateStrip.appendChild(btn);
  });
}

function updateProgress() {
  const articles = state.currentEdition?.articles || [];
  if (!articles.length) return;
  const readCount = articles.filter((a) => state.readIds.has(a.id)).length;
  const pct = Math.round((readCount / articles.length) * 100);
  els.progressLabel.textContent = `Przeczytane: ${readCount} / ${articles.length}`;
  els.progressFill.style.width = `${pct}%`;
  els.progressDoneBadge.hidden = readCount < articles.length;
}

function renderFeed() {
  els.feedList.innerHTML = "";
  const edition = state.currentEdition;
  if (!edition) return;

  els.editionBanner.hidden = false;
  els.editorialNote.textContent = edition.editorial_note || "Dzisiejsza siódemka tematów ze świata i Polski.";
  updateProgress();

  edition.articles.forEach((article) => {
    els.feedList.appendChild(createArticleCard(article));
  });
}

function renderLibrary() {
  const savedItems = Object.values(state.library).sort(
    (a, b) => (b.savedAt || 0) - (a.savedAt || 0)
  );

  // Category filter pills
  const presentCats = [...new Set(savedItems.map((i) => i.category))];
  els.libraryCategories.innerHTML = "";
  if (savedItems.length > 0) {
    const allPill = document.createElement("button");
    allPill.type = "button";
    allPill.className = `date-pill${state.libraryCategoryFilter === "all" ? " active" : ""}`;
    allPill.textContent = `Wszystkie (${savedItems.length})`;
    allPill.addEventListener("click", () => {
      state.libraryCategoryFilter = "all";
      renderLibrary();
    });
    els.libraryCategories.appendChild(allPill);

    presentCats.forEach((catKey) => {
      const meta = getCategoryMeta(catKey);
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = `date-pill${state.libraryCategoryFilter === catKey ? " active" : ""}`;
      pill.textContent = `${meta.icon} ${meta.label}`;
      pill.addEventListener("click", () => {
        state.libraryCategoryFilter = catKey;
        renderLibrary();
      });
      els.libraryCategories.appendChild(pill);
    });
  }

  const q = state.libraryQuery.trim().toLowerCase();
  const filtered = savedItems.filter((item) => {
    if (state.libraryCategoryFilter !== "all" && item.category !== state.libraryCategoryFilter) {
      return false;
    }
    if (!q) return true;
    const hay = `${item.title} ${item.hook} ${item.source} ${item.note || ""} ${(item.paragraphs || []).join(" ")}`.toLowerCase();
    return hay.includes(q);
  });

  els.libraryList.innerHTML = "";
  els.libraryEmpty.hidden = savedItems.length > 0;

  if (savedItems.length > 0 && filtered.length === 0) {
    els.libraryList.innerHTML = `<p style="text-align:center;color:var(--text-muted);padding:24px">Brak pasujących artykułów.</p>`;
    return;
  }

  filtered.forEach((item) => {
    els.libraryList.appendChild(createArticleCard(item, { showNote: true }));
  });
}

function updateLibraryBadge() {
  const count = Object.keys(state.library).length;
  els.libraryCount.textContent = count;
  els.libraryCount.hidden = count === 0;
}

function toggleBookmark(article) {
  if (state.library[article.id]) {
    delete state.library[article.id];
    showToast("Usunięto z biblioteki");
  } else {
    state.library[article.id] = {
      ...article,
      savedAt: Date.now(),
      note: "",
    };
    showToast("Zapisano w bibliotece 🔖");
  }
  saveLibrary();
  renderFeed();
  renderLibrary();
  if (state.openArticle && state.openArticle.id === article.id) {
    syncReaderBookmarkUI(article);
  }
}

function syncReaderBookmarkUI(article) {
  const savedItem = state.library[article.id];
  const isSaved = Boolean(savedItem);
  els.readerBookmark.classList.toggle("saved", isSaved);
  els.readerBookmarkLabel.textContent = isSaved ? "Zapisano" : "Na później";
  els.readerNoteWrap.hidden = !isSaved;
  if (isSaved) {
    els.readerNoteInput.value = savedItem.note || "";
  }
}

function openReader(article) {
  state.openArticle = article;
  state.readIds.add(article.id);
  saveReadIds();
  renderFeed();

  els.readerMeta.innerHTML = buildMetaHtml(article);
  els.readerTitle.textContent = article.title;
  els.readerHook.textContent = article.hook;
  els.readerParagraphs.innerHTML = (article.paragraphs || [])
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join("");

  if (article.glossary && article.glossary.term) {
    els.readerGlossary.hidden = false;
    els.glossaryTerm.textContent = article.glossary.term;
    els.glossaryDef.textContent = article.glossary.definition;
  } else {
    els.readerGlossary.hidden = true;
  }

  const isEn = article.lang === "en";
  els.readerExternalLink.href = article.url;
  els.readerExternalLabel.textContent = isEn
    ? `Czytaj oryginał w ${article.source} (EN)`
    : `Czytaj oryginał w ${article.source}`;
  els.readerEnNotice.hidden = !isEn;

  syncReaderBookmarkUI(article);
  els.readerOverlay.hidden = false;
  document.body.style.overflow = "hidden";
}

function closeReader() {
  els.readerOverlay.hidden = true;
  document.body.style.overflow = "";
  state.openArticle = null;
}

async function loadEdition(dateStr) {
  state.activeDate = dateStr;
  renderDateStrip();
  try {
    const res = await fetch(`./data/${dateStr}.json`, { cache: "no-cache" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    state.currentEdition = await res.json();
    renderFeed();
  } catch (err) {
    els.feedList.innerHTML = `<div class="empty-state"><h2>Nie udało się wczytać wydania</h2><p>Sprawdź połączenie z internetem i odśwież stronę.</p></div>`;
    console.error(err);
  }
}

async function initData() {
  try {
    const res = await fetch("./data/index.json", { cache: "no-cache" });
    const idx = await res.json();
    state.dates = idx.dates || [];
    if (state.dates.length) {
      await loadEdition(idx.latest || state.dates[0]);
    }
  } catch (err) {
    console.error("Błąd ładowania index.json:", err);
  }
}

function initTheme() {
  const saved = localStorage.getItem(STORAGE_THEME_KEY);
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const theme = saved || (prefersDark ? "dark" : "light");
  applyTheme(theme);

  els.themeToggle.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    localStorage.setItem(STORAGE_THEME_KEY, next);
    applyTheme(next);
  });
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  els.themeIcon.textContent = theme === "dark" ? "☀️" : "🌙";
}

function initEvents() {
  els.tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.tab;
      state.activeTab = tab;
      els.tabBtns.forEach((b) => b.classList.toggle("active", b === btn));
      els.viewFeed.hidden = tab !== "feed";
      els.viewLibrary.hidden = tab !== "library";
      if (tab === "library") renderLibrary();
    });
  });

  els.readerClose.addEventListener("click", closeReader);
  els.readerOverlay.addEventListener("click", (e) => {
    if (e.target === els.readerOverlay) closeReader();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !els.readerOverlay.hidden) closeReader();
  });

  els.readerBookmark.addEventListener("click", () => {
    if (state.openArticle) toggleBookmark(state.openArticle);
  });

  els.readerNoteInput.addEventListener("input", () => {
    if (!state.openArticle || !state.library[state.openArticle.id]) return;
    state.library[state.openArticle.id].note = els.readerNoteInput.value;
    saveLibrary();
    if (state.activeTab === "library") renderLibrary();
  });

  els.librarySearch.addEventListener("input", (e) => {
    state.libraryQuery = e.target.value;
    renderLibrary();
  });

  els.exportBtn.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state.library, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lil-news-biblioteka-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Wyeksportowano kopię biblioteki");
  });

  els.importInput.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const imported = JSON.parse(await file.text());
      state.library = { ...state.library, ...imported };
      saveLibrary();
      renderLibrary();
      showToast("Zaimportowano bibliotekę ✓");
    } catch {
      showToast("Nieprawidłowy plik kopii");
    }
    e.target.value = "";
  });
}

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

initTheme();
initEvents();
updateLibraryBadge();
initData();
