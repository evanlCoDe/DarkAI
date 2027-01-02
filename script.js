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

const contributorForm = document.querySelector(".contribute-form");
const contributorSubmitButton = contributorForm.querySelector(".contribute-submit");
const contributorSubmitLabel = contributorForm.querySelector("[data-contribute-submit-label]");
const contributorSpinner = contributorForm.querySelector("[data-contribute-spinner]");
const contributorStatus = document.querySelector("#contribute-form-status");
let contributorSubmissionInProgress = false;

contributorForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (contributorSubmissionInProgress || contributorSubmitButton.disabled) return;

  contributorSubmissionInProgress = true;
  contributorSubmitButton.disabled = true;
  contributorSubmitButton.setAttribute("aria-busy", "true");
  contributorSubmitLabel.textContent = "Submitting…";
  contributorSpinner.hidden = false;
  contributorStatus.textContent = "Submitting application…";
  contributorStatus.hidden = false;

  try {
    const response = await fetch(contributorForm.action, {
      method: "POST",
      body: new FormData(contributorForm),
      headers: { Accept: "application/json" }
    });
    const result = await response.json();
    if (!response.ok || result.ok !== true) {
      throw new Error(`Formspree submission failed with status ${response.status}`);
    }

    contributorForm.reset();
    contributorStatus.textContent = "Application submitted successfully. Thank you for your interest in contributing to Dark AI.";
  } catch (error) {
    console.error("Contributor application submission failed.", error);
    contributorStatus.textContent = "Unable to submit your application. Please try again later.";
  } finally {
    contributorSubmissionInProgress = false;
    contributorSubmitButton.disabled = false;
    contributorSubmitButton.removeAttribute("aria-busy");
    contributorSubmitLabel.textContent = "Submit application";
    contributorSpinner.hidden = true;
  }
});

const checkoutDialog = document.querySelector(".checkout-modal");
const periods = document.querySelectorAll(".billing button");
let checkoutTrigger = null;
const checkoutPlanNames = document.querySelectorAll("[data-checkout-plan-name]");
const checkoutPlanLabel = document.querySelector("[data-checkout-selected-plan]");
const checkoutPeriodLabel = document.querySelector("[data-checkout-period]");
const checkoutTotalLabel = document.querySelector("[data-checkout-total]");
const checkoutTotalDetail = document.querySelector("[data-checkout-total-detail]");
const checkoutBenefits = document.querySelector("[data-checkout-benefits]");
const checkoutPaymentStatus = document.querySelector("#checkout-payment-status");
const checkoutFields = document.querySelector(".checkout-fields");
const cardNumberInput = document.querySelector("[data-card-number]");
const cardBrand = document.querySelector("[data-card-brand]");
const cardBrandLabel = document.querySelector("[data-card-brand-label]");
const expiryInput = document.querySelector("[data-card-expiry]");
const cvcInput = document.querySelector("[data-card-cvc]");
let selectedCheckoutPlan = null;

const cardNetworks = [
  { id: "amex", label: "AMEX", maxDigits: 15, groups: [4, 6, 5], pattern: /^3[47]/ },
  { id: "visa", label: "VISA", maxDigits: 19, pattern: /^4/ },
  { id: "mastercard", label: "Mastercard", maxDigits: 16, pattern: /^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d{2}|27[01]\d|2720)/ },
  { id: "discover", label: "Discover", maxDigits: 19, pattern: /^(6011|65|64[4-9]|622(12[6-9]|1[3-9]\d|[2-8]\d\d|9[01]\d|92[0-5]))/ },
  { id: "jcb", label: "JCB", maxDigits: 19, pattern: /^35(2[89]|[3-8]\d)/ },
  { id: "diners", label: "Diners Club", maxDigits: 14, groups: [4, 6, 4], pattern: /^3(0[0-5]|6|8|9)/ },
  { id: "unionpay", label: "UnionPay", maxDigits: 19, pattern: /^62/ }
];

function formatCardNumber(value) {
  const rawDigits = value.replace(/\D/g, "");
  const network = cardNetworks.find(card => card.pattern.test(rawDigits));
  const digits = rawDigits.slice(0, network?.maxDigits ?? 19);
  const groups = network?.groups ?? [4, 4, 4, 4, 4];
  const chunks = [];
  let offset = 0;

  for (const size of groups) {
    if (offset >= digits.length) break;
    chunks.push(digits.slice(offset, offset + size));
    offset += size;
  }
  if (offset < digits.length) chunks.push(digits.slice(offset));

  return {
    value: chunks.join(" "),
    network,
    digitCount: digits.length
  };
}

function updateCardNumber() {
  const input = cardNumberInput;
  const digitsBeforeCaret = input.value.slice(0, input.selectionStart ?? input.value.length).replace(/\D/g, "").length;
  const formatted = formatCardNumber(input.value);
  input.value = formatted.value;
  cardBrand.dataset.network = formatted.network?.id ?? "unknown";
  cardBrand.setAttribute("aria-label", formatted.network ? `${formatted.network.label} card` : "Card network unknown");
  cardBrandLabel.textContent = formatted.network && !["visa", "mastercard", "discover", "amex"].includes(formatted.network.id)
    ? formatted.network.label
    : "";

  let caretPosition = 0;
  let digitsAtCaret = 0;
  while (caretPosition < input.value.length && digitsAtCaret < digitsBeforeCaret) {
    if (/\d/.test(input.value[caretPosition])) digitsAtCaret++;
    caretPosition++;
  }
  input.setSelectionRange(caretPosition, caretPosition);
}

function clearCheckoutFields() {
  checkoutFields.querySelectorAll("input").forEach(input => { input.value = ""; });
  cardBrand.dataset.network = "unknown";
  cardBrand.setAttribute("aria-label", "Card network unknown");
  cardBrandLabel.textContent = "";
  checkoutPaymentStatus.textContent = "";
  checkoutPaymentStatus.hidden = true;
}

cardNumberInput.addEventListener("input", updateCardNumber);
expiryInput.addEventListener("input", () => {
  const digits = expiryInput.value.replace(/\D/g, "").slice(0, 4);
  expiryInput.value = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
});
cvcInput.addEventListener("input", () => {
  cvcInput.value = cvcInput.value.replace(/\D/g, "").slice(0, 4);
});

function updateCheckoutSummary() {
  if (!selectedCheckoutPlan) return;
  const isAnnual = document.querySelector('.billing button[aria-pressed="true"]') === periods[1];
  const monthlyPrice = Number(selectedCheckoutPlan.querySelector("[data-price]").dataset.price);
  const total = isAnnual ? monthlyPrice * 0.8 * 12 : monthlyPrice;
  const planName = selectedCheckoutPlan.querySelector("h2").textContent;

  checkoutPlanNames.forEach(element => { element.textContent = planName; });
  checkoutPlanLabel.textContent = planName;
  checkoutPeriodLabel.textContent = isAnnual ? "Annual" : "Monthly";
  checkoutTotalLabel.textContent = "$" + total.toLocaleString("en-US");
  checkoutTotalDetail.textContent = isAnnual ? "USD · billed once annually" : "USD · billed monthly";
  checkoutBenefits.replaceChildren(...[...selectedCheckoutPlan.querySelectorAll("ul li")].map(item => {
    const benefit = document.createElement("li");
    benefit.textContent = item.textContent;
    return benefit;
  }));
}

function closeCheckout() {
  if (!checkoutDialog.open || checkoutDialog.hasAttribute("data-closing")) return;
  checkoutDialog.setAttribute("data-closing", "");
}

document.querySelectorAll("[data-checkout-plan]").forEach(button => {
  button.addEventListener("click", () => {
    checkoutTrigger = button;
    selectedCheckoutPlan = button.closest(".plans section");
    clearCheckoutFields();
    updateCheckoutSummary();
    if (!checkoutDialog.open) checkoutDialog.showModal();
  });
});

document.querySelector(".checkout-subscribe").addEventListener("click", () => {
  checkoutPaymentStatus.textContent = "Payment processing is temporarily unavailable. Please try again later.";
  checkoutPaymentStatus.hidden = false;
});

document.querySelector("[data-checkout-close]").addEventListener("click", closeCheckout);
checkoutDialog.addEventListener("cancel", event => {
  event.preventDefault();
  closeCheckout();
});
checkoutDialog.addEventListener("click", event => {
  if (event.target !== checkoutDialog) return;
  const bounds = checkoutDialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) {
    closeCheckout();
  }
});
checkoutDialog.addEventListener("animationend", event => {
  if (event.target === checkoutDialog && event.animationName === "checkout-modal-out") {
    checkoutDialog.close();
  }
});
checkoutDialog.addEventListener("close", () => {
  checkoutDialog.removeAttribute("data-closing");
  clearCheckoutFields();
  checkoutTrigger?.focus();
});

periods.forEach((button, index) => button.addEventListener("click", () => {
  const annual = index === 1;
  periods.forEach(option => option.setAttribute("aria-pressed", option === button));
  document.querySelectorAll("[data-price]").forEach(price => {
    const monthly = Number(price.dataset.price) * (annual ? 0.8 : 1);
    price.textContent = "$" + monthly;
    price.closest("section").querySelector("small").textContent =
      annual ? "$" + monthly * 12 + " billed annually" : "Billed monthly";
  });
  updateCheckoutSummary();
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

// Public promotions intentionally contain no redemption codes or private validation fields.
// Public promotion records may use these fields:
// id, name, description, rewardType, creditAmount, eligiblePlans,
// targetTier, upgradeDuration, discountPercent, discountDuration,
// startDate, endDate, redemptionDeadline, holiday, terms, publicationStatus.
// Never add redemption codes or private validation fields.
const publicPromotions = [];

function publicPromotionStatus(promotion, now = new Date()) {
  if (promotion.publicationStatus !== "published") return "Not announced";
  const start = promotion.startDate ? new Date(promotion.startDate) : null;
  const end = promotion.endDate ? new Date(promotion.endDate) : null;
  if (start && now < start) return "Scheduled";
  if (end && now > end) return "Expired";
  return "Available now";
}

function easterSunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

function nthWeekday(year, monthIndex, weekday, occurrence) {
  const first = new Date(year, monthIndex, 1);
  const offset = (weekday - first.getDay() + 7) % 7;
  return new Date(year, monthIndex, 1 + offset + (occurrence - 1) * 7);
}

function lastWeekday(year, monthIndex, weekday) {
  const last = new Date(year, monthIndex + 1, 0);
  const offset = (last.getDay() - weekday + 7) % 7;
  return new Date(year, monthIndex, last.getDate() - offset);
}

function addDays(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function usHolidayCalendar(year) {
  const easter = easterSunday(year);
  const thanksgiving = nthWeekday(year, 10, 4, 4);
  const potential = (amount) => [`Potential annual reward · ${amount} credits`, "potential", amount];
  return [
    ["New Year's Day", new Date(year, 0, 1), potential(150)],
    ["Martin Luther King Jr. Day", nthWeekday(year, 0, 1, 3), potential(50)],
    ["Valentine's Day", new Date(year, 1, 14), potential(50)],
    ["Presidents' Day", nthWeekday(year, 1, 1, 3), potential(50)],
    ["Easter", easter, potential(50)],
    ["Memorial Day", lastWeekday(year, 4, 1), potential(50)],
    ["Juneteenth", new Date(year, 5, 19), potential(50)],
    ["Independence Day", new Date(year, 6, 4), potential(100)],
    ["Labor Day", nthWeekday(year, 8, 1, 1), potential(50)],
    ["Halloween", new Date(year, 9, 31), potential(50)],
    ["Veterans Day", new Date(year, 10, 11), potential(50)],
    ["Thanksgiving", thanksgiving, potential(100)],
    ["Black Friday", addDays(thanksgiving, 1), potential(50)],
    ["Cyber Monday", addDays(thanksgiving, 4), potential(50)],
    ["Christmas Eve", new Date(year, 11, 24), potential(50)],
    ["Christmas Day", new Date(year, 11, 25), potential(150)],
    ["New Year's Eve", new Date(year, 11, 31), potential(50)]
  ];
}

function renderPromotions() {
  const list = document.querySelector("#promotion-list");
  if (!list) return;
  if (publicPromotions.length === 0) {
    list.className = "promo-empty";
    list.textContent = "No promotions are active at this time.";
  }
}

function renderHolidayCalendar(year) {
  const grid = document.querySelector("#holiday-grid");
  if (!grid) return;
  const monthNames = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  grid.replaceChildren();
  usHolidayCalendar(year).forEach(([name, date, rewardData]) => {
    const [reward, kind] = rewardData;
    const row = document.createElement("article");
    row.className = "holiday-row";
    row.tabIndex = 0;
    const heading = document.createElement("h3");
    heading.textContent = name;
    const time = document.createElement("time");
    time.dateTime = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    time.textContent = `${monthNames[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
    const detail = document.createElement("p");
    detail.textContent = reward;
    detail.className = kind === "credit" ? "reward-confirmed" : "reward-potential";
    row.append(heading, time, detail);
    grid.append(row);
  });
}

const holidayYear = document.querySelector("#holiday-year");
if (holidayYear) {
  const currentYear = new Date().getFullYear();
  let selectedYear = currentYear;
  let minYear = currentYear - 20;
  let maxYear = currentYear + 20;
  const itemHeight = 44;

  function renderYearItems() {
    holidayYear.replaceChildren();
    for (let year = minYear; year <= maxYear; year++) {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "year-option";
      item.dataset.year = String(year);
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", year === selectedYear ? "true" : "false");
      item.textContent = String(year);
      item.addEventListener("click", () => selectYear(year, true));
      holidayYear.append(item);
    }
  }

  function centerYearOption(year) {
    if (holidayYear.closest("article")?.hidden) return;
    const item = [...holidayYear.querySelectorAll(".year-option")]
      .find(option => Number(option.dataset.year) === year);
    if (!item) return;
    holidayYear.scrollTo({
      top: item.offsetTop + item.offsetHeight / 2 - holidayYear.clientHeight / 2,
      behavior: "smooth"
    });
  }

  function selectYear(year, scrollToItem) {
    if (year < minYear || year > maxYear) {
      const previousMinYear = minYear;
      const previousHeight = holidayYear.scrollHeight;
      while (year < minYear) minYear -= 20;
      while (year > maxYear) maxYear += 20;
      renderYearItems();
      if (year < previousMinYear) holidayYear.scrollTop += holidayYear.scrollHeight - previousHeight;
    }
    selectedYear = year;
    holidayYear.querySelectorAll(".year-option").forEach(item => {
      item.classList.toggle("selected", Number(item.dataset.year) === year);
      item.setAttribute("aria-selected", Number(item.dataset.year) === year ? "true" : "false");
    });
    renderHolidayCalendar(year);
    if (scrollToItem) centerYearOption(year);
  }

  let scrollTimer;
  function handleYearScroll() {
    window.clearTimeout(scrollTimer);
    scrollTimer = window.setTimeout(() => {
      if (holidayYear.closest("article")?.hidden) return;
      const pickerCenter = holidayYear.getBoundingClientRect().top + holidayYear.clientHeight / 2;
      const closestOption = [...holidayYear.querySelectorAll(".year-option")]
        .reduce((closest, option) => {
          const distance = Math.abs(option.getBoundingClientRect().top + option.offsetHeight / 2 - pickerCenter);
          return !closest || distance < closest.distance ? { option, distance } : closest;
        }, null);
      if (closestOption) selectYear(Number(closestOption.option.dataset.year), false);

      if (holidayYear.scrollTop < itemHeight * 5) {
        const oldHeight = holidayYear.scrollHeight;
        minYear -= 20;
        renderYearItems();
        holidayYear.scrollTop += holidayYear.scrollHeight - oldHeight;
      } else if (holidayYear.scrollHeight - holidayYear.scrollTop - holidayYear.clientHeight < itemHeight * 5) {
        maxYear += 20;
        renderYearItems();
      }
    }, 110);
  }

  renderYearItems();
  renderHolidayCalendar(currentYear);
  renderPromotions();
  requestAnimationFrame(() => centerYearOption(selectedYear));
  window.addEventListener("hashchange", () => requestAnimationFrame(() => centerYearOption(selectedYear)));
  holidayYear.addEventListener("scroll", handleYearScroll, { passive: true });
  holidayYear.addEventListener("keydown", event => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      selectYear(selectedYear + (event.key === "ArrowDown" ? 1 : -1), true);
    }
  });
}

document.querySelectorAll(".faq-page .faq-list details").forEach(detail => {
  const summary = detail.querySelector("summary");
  summary?.addEventListener("click", event => {
    event.preventDefault();
    if (detail.open) {
      detail.classList.add("faq-closing");
      window.setTimeout(() => {
        detail.open = false;
        detail.classList.remove("faq-closing");
      }, 260);
    } else {
      detail.classList.remove("faq-closing");
      detail.open = true;
    }
  });
});

const narration = document.querySelector("#article-narration");
narration.preservesPitch = true;
const inlineNarration = document.querySelector("#article-audio");
const inlineNarrationReadout = document.querySelector("[data-narration-inline-readout]");
const narrationMini = document.querySelector("[data-narration-mini]");
const narrationError = document.querySelector("[data-narration-error]");
const narrationSpeeds = [1, 1.5, 2, 0.5];
let narrationStarted = false;
let narrationDismissed = false;
let inlineNarrationVisible = true;

function formatAudioTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "—:——";
  const wholeSeconds = Math.floor(seconds);
  return `${Math.floor(wholeSeconds / 60)}:${String(wholeSeconds % 60).padStart(2, "0")}`;
}

function isHomeVisible() {
  return document.querySelector("main > article:not([hidden])")?.id === "home";
}

function setNarrationMiniVisible(visible) {
  if (!visible && narrationMini.contains(document.activeElement)) {
    document.activeElement.blur();
  }
  narrationMini.classList.toggle("is-visible", visible);
  narrationMini.setAttribute("aria-hidden", String(!visible));
  narrationMini.inert = !visible;
}

function syncNarrationControls() {
  const duration = narration.duration;
  const currentTime = narration.currentTime || 0;
  const percent = Number.isFinite(duration) && duration > 0 ? currentTime / duration * 100 : 0;
  const playing = !narration.paused && !narration.ended;
  document.querySelectorAll("[data-narration-play]").forEach(button => {
    button.classList.toggle("is-playing", playing);
    button.setAttribute("aria-label", playing ? "Pause article narration" : "Play article narration");
  });
  document.querySelectorAll("[data-narration-progress]").forEach(progress => {
    progress.value = String(Math.round(percent * 10));
    progress.style.setProperty("--progress", `${percent}%`);
    progress.setAttribute("aria-valuetext", `${formatAudioTime(currentTime)} of ${formatAudioTime(duration)}`);
  });
  document.querySelectorAll("[data-narration-duration]").forEach(label => {
    label.textContent = formatAudioTime(duration);
  });
  inlineNarrationReadout.classList.toggle("is-listening", !narrationStarted);
  inlineNarrationReadout.textContent = narrationStarted
    ? `${formatAudioTime(currentTime)} / ${formatAudioTime(duration)}`
    : `Listen to article · ${formatAudioTime(duration)}`;
  document.querySelector("[data-narration-mini-time]").textContent =
    `${formatAudioTime(currentTime)} / ${formatAudioTime(duration)}`;
  document.querySelectorAll("[data-narration-speed]").forEach(button => {
    const speed = narration.playbackRate || 1;
    button.textContent = `${speed}×`;
    button.setAttribute("aria-label", `Playback speed ${speed} times`);
  });
}

async function playNarration() {
  narrationStarted = true;
  narrationDismissed = false;
  narrationError.hidden = true;
  if (narration.ended) narration.currentTime = 0;
  try {
    await narration.play();
  } catch (error) {
    narrationStarted = false;
    narrationError.textContent = `Narration could not start: ${error.message}`;
    narrationError.hidden = false;
    syncNarrationControls();
  }
}

document.querySelectorAll("[data-narration-play]").forEach(button => {
  button.addEventListener("click", () => {
    if (narration.paused || narration.ended) void playNarration();
    else narration.pause();
  });
});
document.querySelectorAll("[data-narration-skip]").forEach(button => {
  button.addEventListener("click", () => {
    if (!Number.isFinite(narration.duration)) return;
    narration.currentTime = Math.max(0, Math.min(narration.duration, narration.currentTime + Number(button.dataset.narrationSkip)));
  });
});
document.querySelectorAll("[data-narration-speed]").forEach(button => {
  button.addEventListener("click", () => {
    const currentIndex = narrationSpeeds.findIndex(speed => Math.abs(speed - narration.playbackRate) < 0.01);
    narration.playbackRate = narrationSpeeds[(currentIndex + 1) % narrationSpeeds.length];
    syncNarrationControls();
  });
});
document.querySelectorAll("[data-narration-progress]").forEach(progress => {
  progress.addEventListener("input", () => {
    if (!Number.isFinite(narration.duration)) return;
    narration.currentTime = narration.duration * Number(progress.value) / 1000;
  });
});
document.querySelector("[data-narration-close]").addEventListener("click", () => {
  narration.pause();
  narrationDismissed = true;
  setNarrationMiniVisible(false);
  syncNarrationControls();
});
document.querySelector("[data-narration-return]").addEventListener("click", () => {
  inlineNarration.scrollIntoView({ behavior: "smooth", block: "center" });
});

["loadedmetadata", "durationchange", "timeupdate", "play", "pause", "ended", "ratechange", "seeking", "seeked"].forEach(eventName => {
  narration.addEventListener(eventName, syncNarrationControls);
});
narration.addEventListener("error", () => {
  narrationError.textContent = "The article narration could not be loaded. Please try again later.";
  narrationError.hidden = false;
});

if ("IntersectionObserver" in window) {
  const narrationObserver = new IntersectionObserver(entries => {
    inlineNarrationVisible = entries[0].isIntersecting;
    const showMini = narrationStarted && !narrationDismissed && !inlineNarrationVisible && isHomeVisible();
    setNarrationMiniVisible(showMini);
  }, { threshold: 0.05 });
  narrationObserver.observe(inlineNarration);
}

function stopNarrationOffHome() {
  if (isHomeVisible()) return;
  narration.pause();
  narrationStarted = false;
  narrationDismissed = false;
  setNarrationMiniVisible(false);
  syncNarrationControls();
}
window.addEventListener("hashchange", stopNarrationOffHome);
syncNarrationControls();
