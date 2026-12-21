\# API Documentation



\## Base URL



```text

http://localhost:5000/api

```



\## Authentication



Protected endpoints require a JWT token in the request header:



```text

Authorization: Bearer YOUR\_JWT\_TOKEN

```



Register or log in to obtain a token.



\## 1. Authentication APIs



| Method | Endpoint | Description | Access |

|---|---|---|---|

| POST | `/auth/register` | Register a new user | Public |

| POST | `/auth/login` | Log in and receive JWT token | Public |

| GET | `/auth/me` | Get current logged-in user | Protected |



\## 2. Project APIs



| Method | Endpoint | Description | Access |

|---|---|---|---|

| GET | `/projects` | Get accessible projects | Protected |

| POST | `/projects` | Create a project | Admin / Manager |

| GET | `/projects/:id` | Get project details | Project access |

| PUT | `/projects/:id` | Update project | Admin / Project Manager |

| DELETE | `/projects/:id` | Delete project | Admin / Project Manager |

| GET | `/projects/:id/members` | Get project members | Protected |

| POST | `/projects/:id/members` | Add a member to project | Admin / Project Manager |

| DELETE | `/projects/:id/members/:userId` | Remove a project member | Admin / Project Manager |



\## 3. Task APIs



| Method | Endpoint | Description | Access |

|---|---|---|---|

| GET | `/tasks` | Get tasks with optional filters | Protected |

| POST | `/tasks` | Create a task | Admin / Project Manager |

| GET | `/tasks/:id` | Get task details | Project access |

| PUT | `/tasks/:id` | Update a task | Admin / Manager / Assigned Team Member |

| DELETE | `/tasks/:id` | Delete a task | Admin / Project Manager |



\### Task filters



The GET `/tasks` endpoint supports optional query parameters:



\- `projectId` – Filter by project.

\- `status` – Filter by task status.

\- `priority` – Filter by priority.

\- `assignedTo` – Filter by assigned user.

\- `search` – Search tasks.

\- `sortBy` – Sort by `due\_date`, `priority`, or `created\_at`.

\- `sortOrder` – `asc` or `desc`.



\### Task statuses



\- Open

\- In Progress

\- Completed



\### Task priorities



\- Low

\- Medium

\- High



\## 4. User APIs



| Method | Endpoint | Description | Access |

|---|---|---|---|

| GET | `/users` | Get users | Admin / Authorized Manager |

| PUT | `/users/:id/role` | Update a user's role | Administrator |



Available roles:



\- Administrator

\- Manager

\- Team Member



\## 5. Dashboard API



| Method | Endpoint | Description | Access |

|---|---|---|---|

| GET | `/dashboard` | Get dashboard statistics | Protected |



The dashboard provides:



\- Total projects

\- Total tasks

\- Completed tasks

\- Pending tasks

\- In-progress tasks

\- Tasks assigned to the logged-in user



\## 6. Protected API



| Method | Endpoint | Description | Access |

|---|---|---|---|

| GET | `/protected` | Test protected route authentication | Valid JWT required |



\## 7. HTTP Status Codes



| Status Code | Meaning |

|---|---|

| 200 | Request successful |

| 201 | Resource created successfully |

| 400 | Invalid request data |

| 401 | Authentication required or invalid token |

| 403 | Access denied |

| 404 | Resource not found |

| 409 | Conflict, such as duplicate data or database constraint |

| 500 | Internal server error |



\## 8. Security



\- Passwords are hashed using bcryptjs.

\- JSON Web Tokens are used for authentication.

\- Protected routes require a valid JWT.

\- Role-based authorization restricts sensitive operations.

\- Project access is checked before allowing project-related operations.

