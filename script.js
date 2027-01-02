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
