document.documentElement.classList.add("js");

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const ambientEffects = document.createElement("div");
ambientEffects.className = "ambient-effects";
ambientEffects.setAttribute("aria-hidden", "true");
document.body.prepend(ambientEffects);

if (!reduceMotion) {
  const particles = [
    { x: 8, y: 19, size: 3, duration: 35, delay: -12, drift: 14 },
    { x: 17, y: 68, size: 2, duration: 42, delay: -23, drift: -12 },
    { x: 29, y: 38, size: 4, duration: 38, delay: -8, drift: 18 },
    { x: 38, y: 86, size: 2, duration: 44, delay: -31, drift: -15 },
    { x: 47, y: 14, size: 3, duration: 37, delay: -17, drift: 11 },
    { x: 56, y: 57, size: 2, duration: 41, delay: -27, drift: -18 },
    { x: 66, y: 28, size: 4, duration: 34, delay: -5, drift: 13 },
    { x: 74, y: 79, size: 2, duration: 46, delay: -34, drift: -11 },
    { x: 83, y: 43, size: 3, duration: 39, delay: -19, drift: 17 },
    { x: 92, y: 12, size: 2, duration: 43, delay: -29, drift: -14 },
    { x: 13, y: 91, size: 3, duration: 36, delay: -15, drift: 12 },
    { x: 88, y: 69, size: 4, duration: 40, delay: -25, drift: -16 },
  ];

  particles.forEach(({ x, y, size, duration, delay, drift }) => {
    const particle = document.createElement("span");
    particle.className = "ambient-particle";
    particle.style.left = `${x}%`;
    particle.style.top = `${y}%`;
    particle.style.width = `${size}px`;
    particle.style.height = `${size}px`;
    particle.style.animationDuration = `${duration}s`;
    particle.style.animationDelay = `${delay}s`;
    particle.style.setProperty("--particle-drift", `${drift}px`);
    ambientEffects.append(particle);
  });

  if (window.matchMedia("(pointer: fine)").matches) {
    let pointerFrame = 0;
    let pointerX = 0;
    let pointerY = 0;

    window.addEventListener("pointermove", (event) => {
      pointerX = event.clientX;
      pointerY = event.clientY;

      if (pointerFrame) return;
      pointerFrame = window.requestAnimationFrame(() => {
        pointerFrame = 0;
        ambientEffects.style.setProperty("--pointer-x", `${pointerX}px`);
        ambientEffects.style.setProperty("--pointer-y", `${pointerY}px`);
        ambientEffects.classList.add("has-pointer");
      });
    }, { passive: true });
  }
}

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
    if (!button.hasAttribute("data-keep-label")) {
      label.textContent = isExpanded ? "View project details" : "Hide project details";
    }
    icon.textContent = isExpanded ? "+" : "−";
  });
});

const revealItems = document.querySelectorAll("[data-reveal]");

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
