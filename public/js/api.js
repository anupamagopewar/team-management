(function () {
  const TOKEN_KEY = "teamflow.jwt";

  function getToken() {
    return sessionStorage.getItem(TOKEN_KEY);
  }

  function setToken(token) {
    sessionStorage.setItem(TOKEN_KEY, token);
  }

  function clearToken() {
    sessionStorage.removeItem(TOKEN_KEY);
  }

  async function request(url, options) {
    const settings = options || {};
    const headers = new Headers(settings.headers || {});
    headers.set("Accept", "application/json");

    if (settings.body !== undefined && typeof settings.body !== "string") {
      headers.set("Content-Type", "application/json");
      settings.body = JSON.stringify(settings.body);
    }

    const token = getToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);

    let response;
    try {
      response = await fetch(url, { ...settings, headers });
    } catch (error) {
      throw new Error("Could not reach the server. Check your connection and try again.");
    }

    let payload = {};
    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      try {
        payload = await response.json();
      } catch (error) {
        throw new Error("The server returned an unreadable response.");
      }
    }

    if (response.status === 401 && token && !url.endsWith("/api/auth/login")) {
      clearToken();
      window.location.replace("/login.html?expired=1");
      throw new Error("Your session expired. Please sign in again.");
    }

    if (!response.ok) {
      throw new Error(payload.message || `Request failed (${response.status}).`);
    }
    return payload;
  }

  function queryString(values) {
    const query = new URLSearchParams();
    Object.entries(values || {}).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") query.set(key, value);
    });
    const result = query.toString();
    return result ? `?${result}` : "";
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[character]);
  }

  window.api = {
    request,
    queryString,
    getToken,
    setToken,
    clearToken,
    escapeHtml,
  };
})();
