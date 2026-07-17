document.addEventListener("DOMContentLoaded", () => {
  const container = document.getElementById("navbar-container");
  if (!container) return;

  fetch("navbar.html")
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Failed to load navbar: ${response.status}`);
      }
      return response.text();
    })
    .then((html) => {
      container.innerHTML = html;

      const currentPath = window.location.pathname;
      const navLinks = container.querySelectorAll(".main-nav a");

      navLinks.forEach((link) => {
        const href = link.getAttribute("href");
        const isIndex = currentPath.endsWith("index.html") || currentPath === "/" || currentPath.endsWith("/");

        if (isIndex && href === "index.html") {
          link.classList.add("is-active");
        } else if (currentPath.includes("admin.html") && href.includes("admin.html")) {
          link.classList.add("is-active");
        } else if (currentPath.includes("historial.html") && href.includes("historial.html")) {
          link.classList.add("is-active");
        } else if (currentPath.includes("ciudad.html") && href.includes("city-title")) {
          link.classList.add("is-active");
        } else {
          link.classList.remove("is-active");
        }
      });
    })
    .catch((err) => console.error("Error loading navigation:", err));
});
