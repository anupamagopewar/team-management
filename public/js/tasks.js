(function () {
  const filters = document.querySelector("[data-task-filters]");
  const list = document.querySelector("[data-task-list]");
  const dialog = document.querySelector("[data-task-dialog]");
  const form = document.querySelector("[data-task-form]");
  const createButton = document.querySelector("[data-create-task]");
  const projectFilter = filters.elements.projectId;
  const formProject = form.elements.projectId;
  const filterAssignee = filters.elements.assignedTo;
  const formAssignee = form.elements.assignedTo;
  const memberCache = new Map();
  let projects = [];
  let currentUser;
  let canManage = false;

  function dateLabel(value) {
    if (!value) return "—";
    const date = new Date(`${value}T00:00:00`);
    return Number.isNaN(date.valueOf()) ? value : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  }

  function statusClass(status) {
    return status === "Completed" ? "badge-completed" : status === "In Progress" ? "badge-progress" : "badge-open";
  }

  async function getProjectMembers(projectId) {
    if (!memberCache.has(String(projectId))) {
      const request = window.api.request(`/api/projects/${projectId}/members`)
        .then((result) => result.members)
        .catch((error) => {
          memberCache.delete(String(projectId));
          throw error;
        });
      memberCache.set(String(projectId), request);
    }
    return memberCache.get(String(projectId));
  }

  async function populateAssigneeOptions(projectId, selectedId) {
    formAssignee.replaceChildren(new Option("Unassigned", ""));
    if (!projectId) return;
    try {
      const members = await getProjectMembers(projectId);
      members.forEach((member) => {
        const option = new Option(`${member.name} · ${member.role}`, String(member.id));
        option.selected = String(member.id) === String(selectedId || "");
        formAssignee.add(option);
      });
    } catch (error) {
      window.showNotice(error.message, "error");
    }
  }

  async function populateFilterAssignees() {
    const selected = filterAssignee.value;
    filterAssignee.replaceChildren(
      new Option("Anyone", ""),
      new Option("Assigned to me", String(currentUser.id)),
      new Option("Unassigned", "unassigned")
    );
    try {
      const memberGroups = await Promise.all(projects.map((project) => getProjectMembers(project.id)));
      const members = new Map();
      memberGroups.flat().forEach((member) => members.set(member.id, member));
      [...members.values()]
        .filter((member) => member.id !== currentUser.id)
        .sort((a, b) => a.name.localeCompare(b.name))
        .forEach((member) => filterAssignee.add(new Option(member.name, String(member.id))));
      if ([...filterAssignee.options].some((option) => option.value === selected)) {
        filterAssignee.value = selected;
      }
    } catch (error) {
      window.showNotice(error.message, "error");
    }
  }

  function renderTasks(tasks) {
    if (!tasks.length) {
      list.innerHTML = '<tr><td colspan="7"><div class="empty-state"><span class="empty-icon">✓</span><strong>No matching tasks</strong><p>Change your filters or add a task to get started.</p></div></td></tr>';
      return;
    }

    list.innerHTML = tasks.map((task) => {
      const assignedToMe = task.assigned_to === currentUser.id;
      const taskStatus = task.status || "Open";
      const taskPriority = task.priority || "Medium";
      let statusControl = `<span class="badge ${statusClass(taskStatus)}">${window.api.escapeHtml(taskStatus)}</span>`;
      if (!canManage && currentUser.role === "Team Member" && assignedToMe) {
        statusControl = `<label class="sr-only" for="task-status-${task.id}">Update status for ${window.api.escapeHtml(task.title)}</label><select class="inline-status ${statusClass(taskStatus)}" id="task-status-${task.id}" data-status-task="${task.id}">${["Open", "In Progress", "Completed"].map((status) => `<option ${taskStatus === status ? "selected" : ""}>${status}</option>`).join("")}</select>`;
      }
      const actions = canManage
        ? `<button class="icon-button" type="button" aria-label="Edit ${window.api.escapeHtml(task.title)}" title="Edit task" data-edit-task="${task.id}">✎</button><button class="icon-button danger-icon" type="button" aria-label="Delete ${window.api.escapeHtml(task.title)}" title="Delete task" data-delete-task="${task.id}">⌫</button>`
        : "";
      return `<tr>
        <td><div class="table-task-title"><strong>${window.api.escapeHtml(task.title)}</strong>${task.description ? `<small>${window.api.escapeHtml(task.description)}</small>` : ""}</div></td>
        <td><span class="table-project">${window.api.escapeHtml(task.project_name || "No project")}</span></td>
        <td>${window.api.escapeHtml(task.assigned_name || "Unassigned")}</td>
        <td><span class="badge badge-${window.api.escapeHtml(taskPriority.toLowerCase())}">${window.api.escapeHtml(taskPriority)}</span></td>
        <td class="nowrap">${window.api.escapeHtml(dateLabel(task.due_date))}</td>
        <td>${statusControl}</td>
        <td class="table-actions">${actions}</td>
      </tr>`;
    }).join("");
  }

  function readFilterValues() {
    const values = Object.fromEntries(new FormData(filters).entries());
    if (values.assignedTo === "me") values.assignedTo = String(currentUser.id);
    return values;
  }

  async function loadTasks() {
    list.innerHTML = '<tr><td colspan="7"><div class="loading-state"><span class="spinner"></span> Loading tasks…</div></td></tr>';
    try {
      const result = await window.api.request(`/api/tasks${window.api.queryString(readFilterValues())}`);
      renderTasks(result.tasks);
    } catch (error) {
      list.innerHTML = '<tr><td colspan="7"><div class="empty-state"><strong>Could not load tasks</strong><p>Try again in a moment.</p></div></td></tr>';
      window.showNotice(error.message, "error");
    }
  }

  async function openTaskForm(taskId) {
    form.reset();
    form.elements.taskId.value = "";
    document.querySelector("#task-dialog-title").textContent = taskId ? "Edit task" : "New task";
    document.querySelector("[data-task-submit]").textContent = taskId ? "Save changes" : "Create task";
    if (taskId) {
      try {
        const result = await window.api.request(`/api/tasks/${taskId}`);
        const task = result.task;
        form.elements.taskId.value = task.id;
        form.elements.title.value = task.title;
        form.elements.description.value = task.description || "";
        formProject.value = String(task.project_id);
        form.elements.priority.value = task.priority;
        form.elements.status.value = task.status;
        form.elements.dueDate.value = task.due_date || "";
        await populateAssigneeOptions(task.project_id, task.assigned_to);
      } catch (error) {
        window.showNotice(error.message, "error");
        return;
      }
    } else {
      await populateAssigneeOptions(formProject.value, "");
    }
    dialog.showModal();
  }

  async function saveTask(event) {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const id = form.elements.taskId.value;
    const body = {
      title: form.elements.title.value.trim(),
      description: form.elements.description.value.trim(),
      projectId: formProject.value,
      assignedTo: formAssignee.value || null,
      priority: form.elements.priority.value,
      status: form.elements.status.value,
      dueDate: form.elements.dueDate.value || null,
    };
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      if (id) {
        await window.api.request(`/api/tasks/${id}`, { method: "PUT", body });
      } else {
        await window.api.request("/api/tasks", { method: "POST", body });
      }
      dialog.close();
      window.showNotice(id ? "Task updated." : "Task created.", "success");
      await loadTasks();
    } catch (error) {
      window.showNotice(error.message, "error");
    } finally {
      submit.disabled = false;
    }
  }

  filters.addEventListener("submit", (event) => {
    event.preventDefault();
    loadTasks();
  });
  document.querySelector("[data-clear-filters]").addEventListener("click", () => {
    filters.reset();
    filters.elements.sortBy.value = "due_date";
    filterAssignee.value = "";
    loadTasks();
  });
  projectFilter.addEventListener("change", loadTasks);
  formProject.addEventListener("change", () => populateAssigneeOptions(formProject.value, ""));
  createButton.addEventListener("click", () => openTaskForm(null));
  document.querySelectorAll("[data-close-task]").forEach((button) => button.addEventListener("click", () => dialog.close()));
  form.addEventListener("submit", saveTask);

  list.addEventListener("change", async (event) => {
    const statusSelect = event.target.closest("[data-status-task]");
    if (!statusSelect) return;
    statusSelect.disabled = true;
    try {
      await window.api.request(`/api/tasks/${statusSelect.dataset.statusTask}`, {
        method: "PUT",
        body: { status: statusSelect.value },
      });
      window.showNotice("Task status updated.", "success");
      await loadTasks();
    } catch (error) {
      window.showNotice(error.message, "error");
      await loadTasks();
    }
  });

  list.addEventListener("click", async (event) => {
    const edit = event.target.closest("[data-edit-task]");
    const remove = event.target.closest("[data-delete-task]");
    if (edit) return openTaskForm(edit.dataset.editTask);
    if (remove) {
      const taskName = remove.closest("tr").querySelector(".table-task-title strong").textContent;
      if (!window.confirm(`Delete “${taskName}”?`)) return;
      try {
        await window.api.request(`/api/tasks/${remove.dataset.deleteTask}`, { method: "DELETE" });
        window.showNotice("Task deleted.", "success");
        await loadTasks();
      } catch (error) {
        window.showNotice(error.message, "error");
      }
    }
  });

  window.appReady.then(async (user) => {
    if (!user) return;
    currentUser = user;
    canManage = ["Administrator", "Manager"].includes(user.role);
    createButton.hidden = !canManage;
    formProject.replaceChildren(new Option("Choose a project", ""));
    try {
      const result = await window.api.request("/api/projects");
      projects = result.projects;
      projects.forEach((project) => {
        projectFilter.add(new Option(project.name, String(project.id)));
        formProject.add(new Option(project.name, String(project.id)));
      });
      await populateFilterAssignees();

      const params = new URLSearchParams(window.location.search);
      if (params.has("projectId")) projectFilter.value = params.get("projectId");
      if (params.has("status")) filters.elements.status.value = params.get("status");
      if (params.has("priority")) filters.elements.priority.value = params.get("priority");
      if (params.has("assignedTo")) {
        filterAssignee.value = params.get("assignedTo") === "me"
          ? String(user.id)
          : params.get("assignedTo");
      }
      await loadTasks();
    } catch (error) {
      window.showNotice(error.message, "error");
      list.innerHTML = '<tr><td colspan="7"><div class="empty-state"><strong>Could not load projects for task filters</strong></div></td></tr>';
    }
  });
})();
