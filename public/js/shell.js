(function () {
  const path = window.location.pathname;
  const pageLink = document.querySelector(`.nav-link[href="${path === "/" ? "/index.html" : path}"]`);
  if (pageLink) pageLink.classList.add("active");

  window.showNotice = function (message, type) {
    const notice = document.querySelector("[data-notice]");
    if (!notice) return;
    notice.textContent = message;
    notice.className = `notice notice-${type || "info"}`;
    notice.hidden = false;
    notice.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  window.appReady = (async function () {
    if (!window.api.getToken()) {
      window.location.replace("/login.html");
      return null;
    }

    try {
      const { user } = await window.api.request("/api/auth/me");
      window.currentUser = user;
      document.querySelectorAll("[data-user-name]").forEach((element) => {
        element.textContent = user.name;
      });
      document.querySelectorAll("[data-user-role]").forEach((element) => {
        element.textContent = user.role;
      });
      document.querySelectorAll("[data-avatar]").forEach((element) => {
        element.textContent = user.name.trim().charAt(0).toUpperCase() || "U";
      });
      return user;
    } catch (error) {
      if (window.api.getToken()) window.showNotice(error.message, "error");
      return null;
    }
  })();

  document.querySelectorAll("[data-logout]").forEach((button) => {
    button.addEventListener("click", () => {
      window.api.clearToken();
      window.location.assign("/login.html");
    });
  });

  const menuToggle = document.querySelector("[data-menu-toggle]");
  const sidebar = document.getElementById("sidebar");
  if (menuToggle && sidebar) {
    menuToggle.addEventListener("click", () => {
      const open = sidebar.classList.toggle("sidebar-open");
      menuToggle.setAttribute("aria-expanded", String(open));
    });
    sidebar.querySelectorAll(".nav-link").forEach((link) => {
      link.addEventListener("click", () => {
        sidebar.classList.remove("sidebar-open");
        menuToggle.setAttribute("aria-expanded", "false");
      });
    });
  }
})();
