(function () {
  const list = document.querySelector("[data-project-list]");
  const searchForm = document.querySelector("[data-project-search]");
  const dialog = document.querySelector("[data-project-dialog]");
  const form = document.querySelector("[data-project-form]");
  const detailsDialog = document.querySelector("[data-project-details]");
  const createButton = document.querySelector("[data-create-project]");
  const permissionNote = document.querySelector("[data-project-permission]");
  let currentUser;
  let projects = [];

  function closeDialog(target) {
    if (target.open) target.close();
  }

  function renderProjects() {
    document.querySelector("[data-project-count]").textContent = `${projects.length} ${projects.length === 1 ? "project" : "projects"}`;
    if (!projects.length) {
      list.innerHTML = '<div class="empty-state project-empty"><span class="empty-icon">▦</span><strong>No projects found</strong><p>Try another search or start a project when you’re ready.</p></div>';
      return;
    }

    list.innerHTML = projects.map((project) => {
      const canManage = currentUser.role === "Administrator" || currentUser.role === "Manager";
      return `
        <article class="project-card">
          <div class="project-card-top"><span class="project-card-icon">▦</span><span class="project-id">PROJECT ${String(project.id).padStart(2, "0")}</span></div>
          <h2><button class="project-title-button" type="button" data-view-project="${project.id}">${window.api.escapeHtml(project.name)}</button></h2>
          <p class="project-description">${window.api.escapeHtml(project.description || "No description added yet.")}</p>
          <div class="project-card-meta"><span class="creator-avatar">${window.api.escapeHtml((project.creator_name || "U").charAt(0).toUpperCase())}</span><span>Created by ${window.api.escapeHtml(project.creator_name || "Unknown")}</span></div>
          <div class="project-card-actions">
            <a class="button button-secondary button-small" href="/tasks.html?projectId=${encodeURIComponent(project.id)}">Tasks <span aria-hidden="true">→</span></a>
            <a class="button button-quiet button-small" href="/team.html?projectId=${encodeURIComponent(project.id)}">Team</a>
            ${canManage ? `<button class="icon-button" type="button" aria-label="Edit ${window.api.escapeHtml(project.name)}" title="Edit project" data-edit-project="${project.id}">✎</button><button class="icon-button danger-icon" type="button" aria-label="Delete ${window.api.escapeHtml(project.name)}" title="Delete project" data-delete-project="${project.id}">⌫</button>` : ""}
          </div>
        </article>`;
    }).join("");
  }

  async function loadProjects(search) {
    list.innerHTML = '<div class="loading-state"><span class="spinner"></span> Loading projects…</div>';
    try {
      const result = await window.api.request(`/api/projects${window.api.queryString({ search })}`);
      projects = result.projects;
      renderProjects();
    } catch (error) {
      list.innerHTML = '<div class="empty-state"><strong>Could not load projects</strong><p>Try again in a moment.</p></div>';
      window.showNotice(error.message, "error");
    }
  }

  function openProjectForm(project) {
    form.reset();
    form.elements.projectId.value = project ? project.id : "";
    form.elements.name.value = project ? project.name : "";
    form.elements.description.value = project ? project.description || "" : "";
    document.querySelector("#project-dialog-title").textContent = project ? "Edit project" : "New project";
    document.querySelector("[data-project-submit]").textContent = project ? "Save changes" : "Create project";
    dialog.showModal();
  }

  async function viewProject(projectId) {
    try {
      const result = await window.api.request(`/api/projects/${projectId}`);
      const project = result.project;
      document.querySelector("#project-details-title").textContent = project.name;
      document.querySelector("[data-project-description]").textContent = project.description || "No description added yet.";
      document.querySelector("[data-project-meta]").textContent = `Project #${project.id} · Created by ${projects.find((item) => item.id === project.id)?.creator_name || "a team member"}`;
      document.querySelector("[data-project-tasks]").href = `/tasks.html?projectId=${encodeURIComponent(project.id)}`;
      document.querySelector("[data-project-team]").href = `/team.html?projectId=${encodeURIComponent(project.id)}`;
      detailsDialog.showModal();
    } catch (error) {
      window.showNotice(error.message, "error");
    }
  }

  searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    loadProjects(new FormData(searchForm).get("search").trim());
  });
  createButton.addEventListener("click", () => openProjectForm(null));
  document.querySelectorAll("[data-close-project]").forEach((button) => button.addEventListener("click", () => closeDialog(dialog)));
  document.querySelector("[data-close-details]").addEventListener("click", () => closeDialog(detailsDialog));

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    form.elements.name.setCustomValidity("");
    if (!form.elements.name.value.trim()) {
      form.elements.name.setCustomValidity("Project name is required.");
    }
    if (!form.reportValidity()) return;
    const projectId = form.elements.projectId.value;
    const body = {
      name: form.elements.name.value.trim(),
      description: form.elements.description.value.trim(),
    };
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      if (projectId) {
        await window.api.request(`/api/projects/${projectId}`, { method: "PUT", body });
      } else {
        await window.api.request("/api/projects", { method: "POST", body });
      }
      closeDialog(dialog);
      window.showNotice(projectId ? "Project updated." : "Project created.", "success");
      await loadProjects(searchForm.elements.search.value.trim());
    } catch (error) {
      window.showNotice(error.message, "error");
    } finally {
      submit.disabled = false;
    }
  });

  list.addEventListener("click", async (event) => {
    const viewButton = event.target.closest("[data-view-project]");
    const editButton = event.target.closest("[data-edit-project]");
    const deleteButton = event.target.closest("[data-delete-project]");
    if (viewButton) return viewProject(viewButton.dataset.viewProject);
    if (editButton) {
      const project = projects.find((item) => String(item.id) === editButton.dataset.editProject);
      if (project) openProjectForm(project);
    }
    if (deleteButton) {
      const project = projects.find((item) => String(item.id) === deleteButton.dataset.deleteProject);
      if (!project || !window.confirm(`Delete “${project.name}”? Projects with tasks must have their tasks moved or deleted first.`)) return;
      try {
        await window.api.request(`/api/projects/${project.id}`, { method: "DELETE" });
        window.showNotice("Project deleted.", "success");
        await loadProjects(searchForm.elements.search.value.trim());
      } catch (error) {
        window.showNotice(error.message, "error");
      }
    }
  });

  window.appReady.then((user) => {
    if (!user) return;
    currentUser = user;
    permissionNote.hidden = ["Administrator", "Manager"].includes(user.role);
    loadProjects("");
  });
})();
