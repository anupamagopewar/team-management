(function () {
  const form = document.querySelector("[data-auth-form]");
  if (!form) return;

  const message = document.querySelector("[data-auth-message]");
  const submitButton = form.querySelector('button[type="submit"]');
  const submitLabel = form.querySelector("[data-submit-label]");

  function showMessage(text, kind) {
    message.textContent = text;
    message.className = `notice notice-${kind || "error"}`;
    message.hidden = false;
  }

  if (window.api.getToken()) {
    window.api.request("/api/auth/me")
      .then(() => window.location.replace("/index.html"))
      .catch(() => {});
  }

  const params = new URLSearchParams(window.location.search);
  if (params.get("expired")) {
    showMessage("Your session expired. Please sign in again.", "info");
  } else if (params.get("registered")) {
    showMessage("Your account is ready. Sign in to continue.", "success");
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    message.hidden = true;
    if (!form.reportValidity()) return;

    const values = Object.fromEntries(new FormData(form).entries());
    if (form.dataset.authForm === "register") {
      values.name = values.name.trim();
      values.email = values.email.trim();
      if (values.password.length < 8) {
        showMessage("Use a password with at least 8 characters.");
        return;
      }
    } else {
      values.email = values.email.trim();
    }

    submitButton.disabled = true;
    submitLabel.textContent = "Please wait…";
    try {
      if (form.dataset.authForm === "login") {
        const result = await window.api.request("/api/auth/login", {
          method: "POST",
          body: { email: values.email, password: values.password },
        });
        window.api.setToken(result.token);
        window.location.assign("/index.html");
        return;
      }

      await window.api.request("/api/auth/register", {
        method: "POST",
        body: { name: values.name, email: values.email, password: values.password },
      });
      form.reset();
      window.location.assign("/login.html?registered=1");
    } catch (error) {
      showMessage(error.message);
    } finally {
      submitButton.disabled = false;
      submitLabel.textContent = form.dataset.authForm === "login" ? "Sign in" : "Create account";
    }
  });
})();
