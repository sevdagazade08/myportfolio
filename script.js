document.documentElement.classList.add("js");

const themeButton = document.querySelector(".theme-toggle");
const themePreferenceKey = "sevda-portfolio-theme";
const themeMeta = document.querySelector('meta[name="theme-color"]');
const storedTheme = localStorage.getItem(themePreferenceKey);

document.documentElement.dataset.theme = storedTheme === "dark" ? "dark" : "light";

const updateThemeButton = () => {
  const isDark = document.documentElement.dataset.theme === "dark";
  themeButton.setAttribute("aria-pressed", String(isDark));
  themeButton.setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} theme`);
  themeButton.querySelector(".theme-toggle-label").textContent = isDark ? "Light" : "Dark";
  themeMeta.content = isDark ? "#10151c" : "#f5f0e7";
};

if (themeButton && themeMeta) {
  updateThemeButton();
  themeButton.addEventListener("click", () => {
    const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    localStorage.setItem(themePreferenceKey, nextTheme);
    document.documentElement.dataset.theme = nextTheme;
    updateThemeButton();
  });
}

const catGuide = document.createElement("aside");
catGuide.className = "cat-guide";
catGuide.setAttribute("aria-hidden", "true");
catGuide.innerHTML = `
  <span class="cat-guide-bubble"></span>
  <svg class="cat-guide-illustration" viewBox="0 0 90 84" aria-hidden="true">
    <path class="cat-guide-tail" d="M61 65c17 3 19-9 13-13-4-3-9 0-8 4" />
    <ellipse class="cat-guide-body" cx="45" cy="61" rx="20" ry="18" />
    <path class="cat-guide-chest" d="M36 58c2-7 16-7 18 0l4 14H32z" />
    <path class="cat-guide-head" d="M25 44 23 19l17 9c4-1 7-1 11 0l17-9-2 25c-1 8-8 12-20 12S26 52 25 44z" />
    <path class="cat-guide-ear" d="m28 25-2-1 1 11zm34 0 2-1-1 11z" />
    <path class="cat-guide-face" d="M34 40c2-2 5-2 7 0m8 0c2-2 5-2 7 0" />
    <path class="cat-guide-nose" d="m42 45 3 2 3-2" />
    <path class="cat-guide-whiskers" d="m33 46-9-2m9 5-9 2m33-5 9-2m-9 5 9 2" />
    <g class="cat-guide-paw" transform="rotate(0 49 51)">
      <path d="M48 51h22" />
      <circle cx="72" cy="51" r="5" />
      <path d="m70 48 1-3m3 3 2-2" />
    </g>
  </svg>`;
document.body.append(catGuide);

const catBubble = catGuide.querySelector(".cat-guide-bubble");
const catPaw = catGuide.querySelector(".cat-guide-paw");
const catIllustration = catGuide.querySelector(".cat-guide-illustration");
const catTargets = document.querySelectorAll(
  ".button, .text-link, .contact-circle, .details-button, .theme-toggle, .menu-toggle, .site-nav a, .footer-nav a, .github-link"
);
let currentCatTarget = null;
let catHideTimer;

const getCatMessage = (target) => {
  if (target.matches(".details-button, .menu-toggle")) return "Click here!";
  if (target.matches(".theme-toggle")) return "Switch themes!";
  if (target.matches(".github-link")) return "Visit my GitHub!";
  const label = target.textContent.toLowerCase();
  if (label.includes("project")) return "Explore my projects!";
  if (label.includes("about")) return "Read about me!";
  return "Click here!";
};

const positionCatGuide = () => {
  if (!currentCatTarget || !currentCatTarget.isConnected) return;
  const targetRect = currentCatTarget.getBoundingClientRect();
  if (targetRect.bottom < 0 || targetRect.top > window.innerHeight) {
    catGuide.classList.remove("is-visible");
    return;
  }
  catGuide.classList.add("is-visible");

  const guideWidth = catGuide.offsetWidth;
  const guideHeight = catGuide.offsetHeight;
  const targetCenterX = targetRect.left + targetRect.width / 2;
  const targetCenterY = targetRect.top + targetRect.height / 2;
  const maxLeft = Math.max(8, window.innerWidth - guideWidth - 8);
  const maxTop = Math.max(8, window.innerHeight - guideHeight - 8);
  const clamp = (value, max) => Math.max(8, Math.min(value, max));
  const candidates = [
    { left: targetRect.right + 10, top: targetCenterY - guideHeight / 2 },
    { left: targetRect.left - guideWidth - 10, top: targetCenterY - guideHeight / 2 },
    { left: targetCenterX - guideWidth / 2, top: targetRect.bottom + 10 },
    { left: targetCenterX - guideWidth / 2, top: targetRect.top - guideHeight - 10 }
  ].map((candidate) => ({
    left: clamp(candidate.left, maxLeft),
    top: clamp(candidate.top, maxTop)
  }));
  const obstacles = [...catTargets].filter((target) => target.getClientRects().length > 0);
  const candidateScore = (candidate) => obstacles.reduce((score, target) => {
    const rect = target.getBoundingClientRect();
    const overlapWidth = Math.max(0, Math.min(candidate.left + guideWidth, rect.right) - Math.max(candidate.left, rect.left));
    const overlapHeight = Math.max(0, Math.min(candidate.top + guideHeight, rect.bottom) - Math.max(candidate.top, rect.top));
    return score + overlapWidth * overlapHeight;
  }, 0);
  const position = candidates.reduce((best, candidate) =>
    candidateScore(candidate) < candidateScore(best) ? candidate : best
  );

  catGuide.style.left = `${position.left}px`;
  catGuide.style.top = `${position.top}px`;

  const svgRect = catIllustration.getBoundingClientRect();
  const pawX = svgRect.left + svgRect.width * (49 / 90);
  const pawY = svgRect.top + svgRect.height * (51 / 84);
  const angle = Math.atan2(targetCenterY - pawY, targetCenterX - pawX) * (180 / Math.PI);
  catPaw.setAttribute("transform", `rotate(${angle} 49 51)`);
};

const showCatGuide = (target) => {
  window.clearTimeout(catHideTimer);
  currentCatTarget = target;
  catBubble.textContent = getCatMessage(target);
  catGuide.classList.add("is-visible");
  requestAnimationFrame(positionCatGuide);
};

const hideCatGuideSoon = () => {
  window.clearTimeout(catHideTimer);
  catHideTimer = window.setTimeout(() => catGuide.classList.remove("is-visible"), 1400);
};

catTargets.forEach((target) => {
  target.addEventListener("mouseenter", () => showCatGuide(target));
  target.addEventListener("focus", () => showCatGuide(target));
  target.addEventListener("mouseleave", hideCatGuideSoon);
  target.addEventListener("blur", hideCatGuideSoon);
});

window.addEventListener("resize", positionCatGuide);
window.addEventListener("scroll", positionCatGuide, { passive: true });

const preferredCatTarget = document.querySelector(".button-primary, .about-next .text-link, .details-button");
const firstCatTarget = preferredCatTarget || document.querySelector('.site-nav a[aria-current="page"]');
if (firstCatTarget) {
  currentCatTarget = firstCatTarget;
  catBubble.textContent = getCatMessage(firstCatTarget);
  const firstTargetRect = firstCatTarget.getBoundingClientRect();
  if (firstTargetRect.bottom > 0 && firstTargetRect.top < window.innerHeight) {
    showCatGuide(firstCatTarget);
  }
}

const menuButton = document.querySelector(".menu-toggle");
const navigation = document.querySelector(".site-nav");

if (menuButton && navigation) {
  const closeMenu = () => {
    menuButton.setAttribute("aria-expanded", "false");
    document.body.classList.remove("menu-open");
  };

  menuButton.addEventListener("click", () => {
    const isExpanded = menuButton.getAttribute("aria-expanded") === "true";
    menuButton.setAttribute("aria-expanded", String(!isExpanded));
    document.body.classList.toggle("menu-open", !isExpanded);
  });

  navigation.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("a")) closeMenu();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenu();
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 680) closeMenu();
  });
}

document.querySelectorAll(".details-button").forEach((button) => {
  const panelId = button.getAttribute("aria-controls");
  const panel = panelId ? document.getElementById(panelId) : null;
  const label = button.querySelector(".details-label");
  const icon = button.querySelector(".details-icon");

  if (!panel || !label || !icon) {
    throw new Error("A project details button is missing its panel or labels.");
  }

  button.addEventListener("click", () => {
    const isExpanded = button.getAttribute("aria-expanded") === "true";
    button.setAttribute("aria-expanded", String(!isExpanded));
    panel.hidden = isExpanded;
    label.textContent = isExpanded ? "View project details" : "Hide project details";
    icon.textContent = isExpanded ? "+" : "−";
  });
});

const revealItems = document.querySelectorAll("[data-reveal]");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if ("IntersectionObserver" in window && !reduceMotion) {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  revealItems.forEach((item) => revealObserver.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add("is-visible"));
}
