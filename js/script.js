// ---- State ----
let transactions  = JSON.parse(localStorage.getItem("transactions"))  || [];
let customCats    = JSON.parse(localStorage.getItem("customCats"))    || [];
let spendingLimit = parseInt(localStorage.getItem("spendingLimit"))   || 0;
let isDark        = localStorage.getItem("theme") === "dark";

// ---- Default categories ----
const DEFAULT_CATS = [
  { name: "Food",      emoji: "🍔" },
  { name: "Transport", emoji: "🚗" },
  { name: "Fun",       emoji: "🎮" },
  { name: "Health",    emoji: "💊" },
  { name: "Shopping",  emoji: "🛍️" },
  { name: "Other",     emoji: "📦" },
];

const PALETTE = [
  "#667eea","#f093fb","#f5a623","#43e97b",
  "#fa709a","#a8edea","#fd7043","#26c6da",
  "#ab47bc","#66bb6a","#ffa726","#ef5350",
];

function allCategories() {
  return [...DEFAULT_CATS, ...customCats];
}

function getCategoryColor(cat) {
  const all = allCategories();
  const idx = all.findIndex(c => c.name === cat);
  return PALETTE[idx % PALETTE.length] || "#ccc";
}

function formatRupiah(n) {
  return "Rp " + n.toLocaleString("id-ID");
}

function saveData() {
  localStorage.setItem("transactions", JSON.stringify(transactions));
}

// ---- DOM refs ----
const form        = document.getElementById("transaction-form");
const list        = document.getElementById("transaction-list");
const balanceEl   = document.getElementById("balance");
const txCountEl   = document.getElementById("tx-count");
const emptyMsg    = document.getElementById("empty-msg");
const sortBy      = document.getElementById("sort-by");
const filterCat   = document.getElementById("filter-category");
const catSelect   = document.getElementById("category");
const newCatInput = document.getElementById("new-cat-name");
const addCatBtn   = document.getElementById("add-cat-btn");
const themeToggle = document.getElementById("theme-toggle");
const limitInput  = document.getElementById("spending-limit");
const setLimitBtn = document.getElementById("set-limit-btn");
const limitBarWrap= document.getElementById("limit-bar-wrap");
const limitBar    = document.getElementById("limit-bar");
const limitLabel  = document.getElementById("limit-label");

// ---- Theme ----
function applyTheme() {
  document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
  themeToggle.textContent = isDark ? "☀️" : "🌙";
  if (pieChart) {
    pieChart.options.plugins.tooltip.bodyColor = isDark ? "#e8e8f0" : "#333";
    pieChart.data.datasets[0].borderColor = isDark ? "#1e2235" : "#fff";
    pieChart.update();
  }
}

themeToggle.addEventListener("click", () => {
  isDark = !isDark;
  localStorage.setItem("theme", isDark ? "dark" : "light");
  applyTheme();
});

// ---- Populate category dropdowns ----
function populateCategoryDropdowns() {
  const cats = allCategories();

  // Form select
  const currentVal = catSelect.value;
  catSelect.innerHTML = '<option value="">Pilih Kategori</option>';
  cats.forEach(c => {
    const opt = document.createElement("option");
    opt.value = c.name;
    opt.textContent = `${c.emoji || "🏷️"} ${c.name}`;
    catSelect.appendChild(opt);
  });
  catSelect.value = currentVal;

  // Filter select
  const filterVal = filterCat.value;
  filterCat.innerHTML = '<option value="all">Semua</option>';
  cats.forEach(c => {
    const opt = document.createElement("option");
    opt.value = c.name;
    opt.textContent = c.name;
    filterCat.appendChild(opt);
  });
  filterCat.value = filterVal || "all";
}

// ---- Add custom category ----
addCatBtn.addEventListener("click", () => {
  const raw = newCatInput.value.trim();
  if (!raw) return;
  const name = raw.charAt(0).toUpperCase() + raw.slice(1);
  if (allCategories().find(c => c.name.toLowerCase() === name.toLowerCase())) {
    alert("Kategori sudah ada.");
    return;
  }
  customCats.push({ name, emoji: "🏷️" });
  localStorage.setItem("customCats", JSON.stringify(customCats));
  newCatInput.value = "";
  populateCategoryDropdowns();
});

// ---- Spending Limit ----
if (spendingLimit > 0) limitInput.value = spendingLimit;

setLimitBtn.addEventListener("click", () => {
  const val = parseInt(limitInput.value);
  if (!val || val < 0) { spendingLimit = 0; localStorage.removeItem("spendingLimit"); }
  else { spendingLimit = val; localStorage.setItem("spendingLimit", val); }
  updateLimitBar();
});

function updateLimitBar() {
  const total = transactions.reduce((s, t) => s + t.amount, 0);
  if (!spendingLimit) { limitBarWrap.style.display = "none"; return; }

  limitBarWrap.style.display = "block";
  const pct = Math.min((total / spendingLimit) * 100, 100);
  limitBar.style.width = pct + "%";
  limitBar.className = "limit-bar" + (pct >= 100 ? " over" : pct >= 75 ? " warn" : "");
  limitLabel.textContent = `${formatRupiah(total)} / ${formatRupiah(spendingLimit)} (${Math.round(pct)}%)`;
}

// ---- Sorting & Filtering ----
function getSortedFiltered() {
  const cat  = filterCat.value;
  const sort = sortBy.value;
  let result = cat === "all" ? [...transactions] : transactions.filter(t => t.category === cat);

  switch (sort) {
    case "newest":   result.sort((a, b) => b.id - a.id); break;
    case "oldest":   result.sort((a, b) => a.id - b.id); break;
    case "highest":  result.sort((a, b) => b.amount - a.amount); break;
    case "lowest":   result.sort((a, b) => a.amount - b.amount); break;
    case "category": result.sort((a, b) => a.category.localeCompare(b.category)); break;
  }
  return result;
}

// ---- Render Transactions ----
function renderTransactions() {
  const data = getSortedFiltered();
  list.innerHTML = "";
  emptyMsg.style.display = data.length === 0 ? "block" : "none";

  // Per-transaction limit: highlight if single tx > limit
  data.forEach(t => {
    const li = document.createElement("li");
    li.style.borderLeftColor = getCategoryColor(t.category);

    const isOver = spendingLimit > 0 && t.amount > spendingLimit;
    if (isOver) li.classList.add("over-limit");

    li.innerHTML = `
      <div class="tx-info">
        <div class="tx-name">${t.name}</div>
        <div class="tx-meta">${t.category}</div>
      </div>
      <span class="tx-amount${isOver ? " over-limit" : ""}">${formatRupiah(t.amount)}</span>
      <button class="tx-delete" onclick="deleteTransaction(${t.id})" title="Hapus">✕</button>
    `;
    list.appendChild(li);
  });

  updateBalance();
  updateLimitBar();
  updateChart();
  renderMonthlySummary();
}

// ---- Balance & Count ----
function updateBalance() {
  const total = transactions.reduce((s, t) => s + t.amount, 0);
  balanceEl.textContent = formatRupiah(total);
  txCountEl.textContent = transactions.length;
}

// ---- Delete ----
function deleteTransaction(id) {
  transactions = transactions.filter(t => t.id !== id);
  saveData();
  renderTransactions();
}

// ---- Form Submit ----
form.addEventListener("submit", function(e) {
  e.preventDefault();
  const name     = document.getElementById("name").value.trim();
  const amount   = parseInt(document.getElementById("amount").value);
  const category = catSelect.value;
  if (!name || !amount || !category) return;

  transactions.push({ id: Date.now(), name, amount, category });
  saveData();
  renderTransactions();
  form.reset();
});

sortBy.addEventListener("change", renderTransactions);
filterCat.addEventListener("change", renderTransactions);

// ---- Tabs ----
document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    const tab = btn.dataset.tab;
    document.getElementById("tab-history").style.display  = tab === "history" ? "block" : "none";
    document.getElementById("tab-monthly").style.display  = tab === "monthly" ? "block" : "none";
  });
});

// ---- Monthly Summary ----
function renderMonthlySummary() {
  const container = document.getElementById("monthly-summary");
  if (!transactions.length) {
    container.innerHTML = '<p class="empty-msg">Belum ada transaksi.</p>';
    return;
  }

  // Group by YYYY-MM
  const groups = {};
  transactions.forEach(t => {
    const d   = new Date(t.id);
    const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
    if (!groups[key]) groups[key] = [];
    groups[key].push(t);
  });

  // Sort months descending
  const months = Object.keys(groups).sort((a, b) => b.localeCompare(a));

  container.innerHTML = months.map(m => {
    const [yr, mo] = m.split("-");
    const label = new Date(yr, mo-1).toLocaleDateString("id-ID", { month: "long", year: "numeric" });

    // Group by category within month
    const catTotals = {};
    groups[m].forEach(t => {
      catTotals[t.category] = (catTotals[t.category] || 0) + t.amount;
    });

    const monthTotal = groups[m].reduce((s, t) => s + t.amount, 0);
    const isOverMonth = spendingLimit > 0 && monthTotal > spendingLimit;

    const rows = Object.entries(catTotals).map(([cat, amt]) => `
      <div class="month-row">
        <span style="display:flex;align-items:center;gap:6px">
          <span style="width:8px;height:8px;border-radius:50%;background:${getCategoryColor(cat)};display:inline-block"></span>
          ${cat}
        </span>
        <span>${formatRupiah(amt)}</span>
      </div>
    `).join("");

    return `
      <div class="month-group">
        <div class="month-title">${label}</div>
        ${rows}
        <div class="month-total">
          <span>Total${isOverMonth ? " ⚠️" : ""}</span>
          <span style="color:${isOverMonth ? "#e74c3c" : "inherit"}">${formatRupiah(monthTotal)}</span>
        </div>
      </div>
    `;
  }).join("");
}

// ---- Chart ----
let pieChart = null;

function updateChart() {
  const totals = {};
  transactions.forEach(t => {
    totals[t.category] = (totals[t.category] || 0) + t.amount;
  });

  const labels = Object.keys(totals);
  const data   = Object.values(totals);
  const colors = labels.map(getCategoryColor);
  const ctx    = document.getElementById("chart").getContext("2d");

  if (pieChart) {
    pieChart.data.labels = labels;
    pieChart.data.datasets[0].data   = data;
    pieChart.data.datasets[0].backgroundColor = colors;
    pieChart.data.datasets[0].borderColor = isDark ? "#1e2235" : "#fff";
    pieChart.update();
  } else {
    pieChart = new Chart(ctx, {
      type: "doughnut",
      data: {
        labels,
        datasets: [{
          data,
          backgroundColor: colors,
          borderWidth: 2,
          borderColor: isDark ? "#1e2235" : "#fff",
          hoverOffset: 8,
        }]
      },
      options: {
        responsive: true,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: c => ` ${c.label}: ${formatRupiah(c.parsed)}`
            }
          }
        },
        cutout: "62%",
      }
    });
  }

  document.getElementById("legend").innerHTML = labels.map((l, i) => `
    <div class="legend-item">
      <span class="legend-dot" style="background:${colors[i]}"></span>${l}
    </div>
  `).join("");
}

// ---- Init ----
applyTheme();
populateCategoryDropdowns();
renderTransactions();
