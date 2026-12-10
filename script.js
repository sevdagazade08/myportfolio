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
