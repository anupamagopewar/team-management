(function () {
  const taskContainer = document.querySelector("[data-dashboard-tasks]");

  function dateLabel(value) {
    if (!value) return "No due date";
    const date = new Date(`${value}T00:00:00`);
    return Number.isNaN(date.valueOf()) ? value : date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }

  function renderTasks(tasks) {
    if (!tasks.length) {
      taskContainer.innerHTML = '<div class="empty-state"><span class="empty-icon">✓</span><strong>You’re all caught up</strong><p>No tasks are assigned to you right now.</p></div>';
      return;
    }

    taskContainer.innerHTML = tasks.slice(0, 6).map((task) => `
      <a class="task-preview-row" href="/tasks.html?projectId=${encodeURIComponent(task.project_id)}">
        <span class="task-check ${task.status === "Completed" ? "is-complete" : ""}">${task.status === "Completed" ? "✓" : ""}</span>
        <span class="task-preview-copy"><strong>${window.api.escapeHtml(task.title)}</strong><small>${window.api.escapeHtml(task.project_name || "Project")}</small></span>
        <span class="badge badge-${task.priority.toLowerCase()}">${window.api.escapeHtml(task.priority)}</span>
        <span class="task-date">${window.api.escapeHtml(dateLabel(task.due_date))}</span>
      </a>
    `).join("");
  }

  window.appReady.then(async (user) => {
    if (!user) return;
    try {
      const [stats, taskResult] = await Promise.all([
        window.api.request("/api/dashboard"),
        window.api.request(`/api/tasks${window.api.queryString({ assignedTo: user.id, sortBy: "due_date", sortOrder: "asc" })}`),
      ]);
      Object.entries(stats).forEach(([key, value]) => {
        const element = document.querySelector(`[data-stat="${key}"]`);
        if (element) element.textContent = String(value);
      });
      renderTasks(taskResult.tasks);
    } catch (error) {
      taskContainer.innerHTML = '<div class="empty-state"><strong>Could not load your overview</strong><p>Try refreshing the page.</p></div>';
      window.showNotice(error.message, "error");
    }
  });
})();
