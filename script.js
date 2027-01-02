const toc = document.querySelector(".table-of-contents");
const tocLinks = [...document.querySelectorAll(".table-of-contents a")];
const sections = tocLinks.map(link => document.querySelector(link.getAttribute("href"))).filter(Boolean);
function updatePageChrome() {
  toc.classList.toggle("visible", window.scrollY > 850 && window.scrollY < document.body.scrollHeight - window.innerHeight - 250);
  let current = sections[0];
  for (const section of sections) {
    if (section.getBoundingClientRect().top <= 180) current = section;
  }
  tocLinks.forEach(link => link.classList.toggle("active", link.hash === `#${current?.id}`));
}

window.addEventListener("scroll", updatePageChrome, { passive: true });
window.addEventListener("resize", updatePageChrome);
updatePageChrome();

const downloadModal = document.querySelector(".download-modal");
let downloadTrigger;

function closeDownloadModal() {
  if (!downloadModal.open || downloadModal.hasAttribute("data-closing")) return;
  downloadModal.setAttribute("data-closing", "");
}

document.querySelectorAll("[data-download]").forEach(button => {
  button.addEventListener("click", () => {
    downloadTrigger = button;
    downloadModal.showModal();
  });
});

document.querySelectorAll("[data-modal-close]").forEach(button => {
  button.addEventListener("click", closeDownloadModal);
});

downloadModal.addEventListener("cancel", event => {
  event.preventDefault();
  closeDownloadModal();
});

downloadModal.addEventListener("click", event => {
  if (event.target !== downloadModal) return;
  const bounds = downloadModal.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) {
    closeDownloadModal();
  }
});

downloadModal.addEventListener("animationend", event => {
  if (event.target === downloadModal && event.animationName === "download-modal-out") {
    downloadModal.close();
  }
});

downloadModal.addEventListener("close", () => {
  downloadModal.removeAttribute("data-closing");
  downloadTrigger?.focus();
});


const pages = [...document.querySelectorAll("main > article")];
const navigation = document.querySelectorAll(".primary a");
function showRoute() {
  const route = location.hash.slice(1);

  const selected = pages.find(page => page.id === route) || pages[0];
  for (const page of pages) page.hidden = page !== selected;
  for (const link of navigation) {
    if (link.hash === "#" + selected.id) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  document.title = selected.querySelector("h1").textContent;
  if (route === selected.id || !route) {
    window.scrollTo({top: 0, behavior: "instant"});
    document.querySelector("main").focus({preventScroll: true});
  } else {
    document.getElementById(route)?.scrollIntoView();
  }
  updatePageChrome();
}
document.querySelector(".skip-link").addEventListener("click", event => {
  event.preventDefault();
  document.querySelector("main").focus();
});
window.addEventListener("hashchange", showRoute);
showRoute();

const periods = document.querySelectorAll(".billing button");
periods.forEach((button, index) => button.addEventListener("click", () => {
  const annual = index === 1;
  periods.forEach(option => option.setAttribute("aria-pressed", option === button));
  document.querySelectorAll("[data-price]").forEach(price => {
    const monthly = Number(price.dataset.price) * (annual ? 0.8 : 1);
    price.textContent = "$" + monthly;
    price.closest("section").querySelector("small").textContent =
      annual ? "$" + monthly * 12 + " billed annually" : "Billed monthly";
  });
}));

const balance = document.querySelector("#balance");
function previewRefill() {
  const current = balance.valueAsNumber;
  const after = Math.min(Number(balance.max), current + 100);
  document.querySelector("#current").value = current;
  document.querySelector("#added").value = "+" + (after - current);
  document.querySelector("#after").value = after;
  document.querySelector(".sim progress").value = after;
}
balance.addEventListener("input", previewRefill);
document.querySelectorAll("[data-start]").forEach(button => {
  button.addEventListener("click", () => {
    balance.value = button.dataset.start;
    previewRefill();
  });
});
previewRefill();

const memoryPlan = document.querySelector("#memory-plan");
const memoryUsage = document.querySelector("#memory-usage");
const memoryCleanup = document.querySelector("#memory-cleanup");
const memoryOptimize = document.querySelector("#memory-optimize");

const memoryCapacityMB = {
  Standard: 100,
  Plus: 500,
  Pro: 1000,
  Max: 2000
};

function formatMemoryAmount(mb) {
  return mb >= 1000 ? `${Number((mb / 1000).toFixed(1))} GB` : `${Math.round(mb)} MB`;
}

function updateMemoryDemo() {
  const plan = memoryPlan.value;
  const capacity = memoryCapacityMB[plan];
  const percent = Number(memoryUsage.value);
  const used = capacity * percent / 100;
  const available = Math.max(0, capacity - used);
  const count = percent === 0 ? 0 : Math.max(1, Math.round(percent * 0.2));

  document.querySelector("#memory-total").textContent = formatMemoryAmount(capacity);
  document.querySelector("#memory-used").textContent = formatMemoryAmount(used);
  document.querySelector("#memory-available").textContent = formatMemoryAmount(available);
  document.querySelector("#memory-percent").textContent = `${percent}%`;
  document.querySelector("#memory-count").textContent = String(count);

  const fill = document.querySelector("#memory-progress-fill");
  const progress = document.querySelector(".memory-progress");
  fill.style.width = `${percent}%`;
  progress.className = "memory-progress";
  progress.setAttribute("aria-valuenow", String(percent));

  let warning = "Memory usage is within the normal range.";
  if (percent >= 100) {
    warning = "Full capacity: optimize or manage saved memories.";
    progress.classList.add("full");
  } else if (percent >= 95) {
    warning = "Critical: Memory Pool is almost full. Strongly recommend optimization.";
    progress.classList.add("critical");
  } else if (percent >= 85) {
    warning = memoryCleanup.checked
      ? "Automatic cleanup is enabled. Cleanup is triggered at 85%."
      : "Automatic cleanup is disabled. Manual optimization is recommended.";
    progress.classList.add("critical");
  } else if (percent >= 80) {
    warning = "Approaching capacity: the Memory Pool is 80% full.";
    progress.classList.add("warning");
  }
  document.querySelector("#memory-warning").textContent = warning;
}

function optimizeMemoryDemo() {
  const percent = Number(memoryUsage.value);
  if (percent === 0) {
    document.querySelector("#memory-recovered").textContent =
      "No storage is in use. Example saved memories remain at zero.";
    return;
  }

  let target = percent >= 85 ? 70 : Math.max(0, percent - 8);
  if (percent >= 100) target = 72;
  const recovered = Math.max(0, percent - target);
  memoryUsage.value = String(target);
  document.querySelector("#memory-recovered").textContent =
    `${Math.round(recovered)}% of simulated usage recovered through duplicate and low-relevance cleanup.`;
  updateMemoryDemo();
}

memoryPlan?.addEventListener("change", updateMemoryDemo);
memoryUsage?.addEventListener("input", () => {
  document.querySelector("#memory-recovered").textContent =
    "Example optimization can recover storage by removing duplicate or low-relevance records.";
  updateMemoryDemo();
});
memoryCleanup?.addEventListener("change", updateMemoryDemo);
memoryOptimize?.addEventListener("click", optimizeMemoryDemo);
if (memoryPlan && memoryUsage) updateMemoryDemo();
