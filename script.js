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


