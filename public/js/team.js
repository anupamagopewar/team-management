(function () {
  const projectSelect = document.querySelector("[data-project-select]") || document.querySelector("#team-project");
  const memberList = document.querySelector("[data-member-list]");
  const memberCount = document.querySelector("[data-team-count]");
  const invitePanel = document.querySelector("[data-invite-panel]");
  const addForm = document.querySelector("[data-add-member]");
  const userSelect = addForm.elements.userId;
  let projects = [];
  let currentUser;
  let members = [];

  function renderMembers() {
    memberCount.textContent = `${members.length} ${members.length === 1 ? "member" : "members"}`;
    if (!members.length) {
      memberList.innerHTML = '<div class="empty-state"><span class="empty-icon">♧</span><strong>No members yet</strong><p>Add people who should be able to work on this project.</p></div>';
      return;
    }
    const canManageTeam = ["Administrator", "Manager"].includes(currentUser.role);
    memberList.innerHTML = members.map((member) => {
      const roleControl = currentUser.role === "Administrator"
        ? `<label class="sr-only" for="member-role-${member.id}">Role for ${window.api.escapeHtml(member.name)}</label><select class="role-select" id="member-role-${member.id}" data-user-role-id="${member.id}">${["Administrator", "Manager", "Team Member"].map((role) => `<option ${member.role === role ? "selected" : ""}>${role}</option>`).join("")}</select>`
        : `<span class="role-pill">${window.api.escapeHtml(member.role)}</span>`;
      const removeButton = canManageTeam
        ? `<button class="icon-button danger-icon" type="button" aria-label="Remove ${window.api.escapeHtml(member.name)} from project" title="Remove from project" data-remove-member="${member.id}">×</button>`
        : "";
      return `<article class="member-row"><div class="member-avatar">${window.api.escapeHtml(member.name.trim().charAt(0).toUpperCase())}</div><div class="member-info"><strong>${window.api.escapeHtml(member.name)}</strong><span>${window.api.escapeHtml(member.email)}</span></div>${roleControl}${removeButton}</article>`;
    }).join("");
  }

  async function loadTeam(projectId) {
    if (!projectId) {
      members = [];
      memberCount.textContent = "— members";
      memberList.innerHTML = '<div class="empty-state"><strong>Select a project</strong><p>Choose a project to see its team.</p></div>';
      return;
    }
    memberList.innerHTML = '<div class="loading-state"><span class="spinner"></span> Loading members…</div>';
    userSelect.replaceChildren(new Option("Choose a user", ""));
    try {
      const [memberResult] = await Promise.all([
        window.api.request(`/api/projects/${projectId}/members`),
      ]);
      members = memberResult.members;
      renderMembers();

      if (["Administrator", "Manager"].includes(currentUser.role)) {
        const userResult = await window.api.request(`/api/users${window.api.queryString({ projectId })}`);
        const currentIds = new Set(members.map((member) => member.id));
        userResult.users
          .filter((user) => !currentIds.has(user.id))
          .forEach((user) => userSelect.add(new Option(`${user.name} · ${user.role}`, String(user.id))));
        if (userSelect.options.length === 1) {
          userSelect.replaceChildren(new Option("No available users", ""));
          userSelect.disabled = true;
        } else {
          userSelect.disabled = false;
        }
      }
    } catch (error) {
      memberList.innerHTML = '<div class="empty-state"><strong>Could not load team members</strong><p>Try again in a moment.</p></div>';
      window.showNotice(error.message, "error");
    }
  }

  projectSelect.addEventListener("change", () => {
    const url = new URL(window.location.href);
    if (projectSelect.value) url.searchParams.set("projectId", projectSelect.value);
    else url.searchParams.delete("projectId");
    window.history.replaceState({}, "", url);
    loadTeam(projectSelect.value);
  });

  addForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!addForm.reportValidity() || !projectSelect.value || !userSelect.value) return;
    const submit = addForm.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      await window.api.request(`/api/projects/${projectSelect.value}/members`, {
        method: "POST",
        body: { userId: userSelect.value },
      });
      window.showNotice("Member added to project.", "success");
      await loadTeam(projectSelect.value);
    } catch (error) {
      window.showNotice(error.message, "error");
    } finally {
      submit.disabled = false;
    }
  });

  memberList.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-remove-member]");
    if (!button) return;
    const member = members.find((item) => String(item.id) === button.dataset.removeMember);
    if (!member || !window.confirm(`Remove ${member.name} from this project? Reassign their tasks first.`)) return;
    try {
      await window.api.request(`/api/projects/${projectSelect.value}/members/${member.id}`, { method: "DELETE" });
      window.showNotice("Member removed from project.", "success");
      await loadTeam(projectSelect.value);
    } catch (error) {
      window.showNotice(error.message, "error");
    }
  });

  memberList.addEventListener("change", async (event) => {
    const select = event.target.closest("[data-user-role-id]");
    if (!select) return;
    const member = members.find((item) => String(item.id) === select.dataset.userRoleId);
    if (!member || !window.confirm(`Change ${member.name}'s account-wide role to ${select.value}?`)) {
      if (member) select.value = member.role;
      return;
    }
    select.disabled = true;
    try {
      await window.api.request(`/api/users/${member.id}/role`, {
        method: "PUT",
        body: { role: select.value },
      });
      window.showNotice("User role updated.", "success");
      await loadTeam(projectSelect.value);
    } catch (error) {
      window.showNotice(error.message, "error");
      select.value = member.role;
    } finally {
      select.disabled = false;
    }
  });

  window.appReady.then(async (user) => {
    if (!user) return;
    currentUser = user;
    invitePanel.hidden = !["Administrator", "Manager"].includes(user.role);
    try {
      const result = await window.api.request("/api/projects");
      projects = result.projects;
      projectSelect.replaceChildren(new Option("Choose a project", ""));
      projects.forEach((project) => projectSelect.add(new Option(project.name, String(project.id))));
      const requestedProject = new URLSearchParams(window.location.search).get("projectId");
      if (requestedProject && projects.some((project) => String(project.id) === requestedProject)) {
        projectSelect.value = requestedProject;
      } else if (projects.length) {
        projectSelect.value = String(projects[0].id);
      }
      await loadTeam(projectSelect.value);
    } catch (error) {
      memberList.innerHTML = '<div class="empty-state"><strong>Could not load projects</strong><p>Try again in a moment.</p></div>';
      window.showNotice(error.message, "error");
    }
  });
})();
