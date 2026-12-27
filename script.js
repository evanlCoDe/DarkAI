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

