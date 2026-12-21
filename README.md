# Task & Team Collaboration Management Web Application

## 1. Project Overview

The Task & Team Collaboration Management Web Application is a web-based application designed to help teams organize projects, manage tasks, assign responsibilities, and collaborate efficiently.

The application provides user authentication, project management, task management, team membership management, and role-based access control.

## 2. Key Features

### User Authentication

- User registration and login.
- Password hashing using bcrypt.
- JWT-based authentication.
- Protected API routes.

### Project Management

- Create new projects.
- View available projects.
- Update project details.
- Delete projects.
- Search projects.
- Add and remove project members.

### Task Management

- Create, view, update, and delete tasks.
- Assign tasks to project members.
- Set task priority.
- Set task status.
- Add task due dates.
- Search, filter, and sort tasks.

### Team Management

- View project members.
- Add existing users to projects.
- Remove project members.
- Manage user roles through administrator permissions.

### Dashboard

- View total projects.
- View total tasks.
- Track completed, pending, and in-progress tasks.
- View tasks assigned to the logged-in user.

## 3. Technologies Used

| Technology     | Purpose                         |
| -------------- | ------------------------------- |
| HTML5          | Web page structure              |
| CSS3           | Styling and responsive layout   |
| JavaScript     | Frontend functionality          |
| Node.js        | Backend runtime                 |
| Express.js     | Backend API development         |
| SQLite         | Database                        |
| better-sqlite3 | SQLite database connectivity    |
| bcryptjs       | Password hashing                |
| JSON Web Token | User authentication             |
| dotenv         | Environment variable management |

## 4. Project Structure

```text
team-management/
│
├── database/
│   ├── db.js
│   └── migrate.js
│
├── middleware/
│   ├── authMiddleware.js
│   └── authorization.js
│
├── public/
│   ├── css/
│   │   └── styles.css
│   │
│   ├── js/
│   │   ├── api.js
│   │   ├── auth.js
│   │   ├── dashboard.js
│   │   ├── projects.js
│   │   ├── shell.js
│   │   ├── tasks.js
│   │   └── team.js
│   │
│   ├── index.html
│   ├── login.html
│   ├── register.html
│   ├── projects.html
│   ├── tasks.html
│   └── team.html
│
├── routes/
│   ├── auth.js
│   ├── dashboard.js
│   ├── projects.js
│   ├── tasks.js
│   └── users.js
│
├── scripts/
│   ├── createAdmin.js
│   └── migrate.js
│
├── .env
├── package.json
├── package-lock.json
└── Server.js
```

## 5. Installation and Setup

### Prerequisites

Install the following:

- Node.js
- npm
- Visual Studio Code (recommended)

### Step 1: Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

### Step 2: Navigate to the project folder

```bash
cd team-management
```

### Step 3: Install dependencies

```bash
npm install
```

### Step 4: Configure environment variables

Create a `.env` file in the root directory.

Add the following:

```env
PORT=5000
JWT_SECRET=replace_with_a_long_random_secret
```

Do not commit your actual `.env` file or secret values to GitHub.

### Step 5: Prepare the database

Ensure the existing SQLite database file is available at:

```text
database/team-management.db
```

Run the database migration:

```bash
npm run db:migrate
```

### Step 6: Start the application

```bash
node Server.js
```

### Step 7: Open the application

Visit:

```text
http://localhost:5000
```

## 6. User Roles

The application supports three user roles:

| Role          | Responsibilities                                        |
| ------------- | ------------------------------------------------------- |
| Administrator | Manage projects, users, and permissions                 |
| Manager       | Manage assigned projects, tasks, and project members    |
| Team Member   | View permitted projects and update assigned task status |

Access to protected operations is controlled through authentication and authorization middleware.

## 7. API Overview

| API Module     | Base Endpoint    | Purpose                           |
| -------------- | ---------------- | --------------------------------- |
| Authentication | `/api/auth`      | Registration and login            |
| Projects       | `/api/projects`  | Project management and membership |
| Tasks          | `/api/tasks`     | Task management                   |
| Users          | `/api/users`     | User listing and role management  |
| Dashboard      | `/api/dashboard` | Dashboard statistics              |

Protected endpoints require a valid JWT access token in the Authorization header.

```text
Authorization: Bearer YOUR_JWT_TOKEN
```

See `API_DOCUMENTATION.md` for endpoint details.

## 8. Database

The application uses SQLite for storing application data.

Main database tables:

- `users`
- `projects`
- `tasks`
- `project_members`

Foreign key relationships are used to maintain relationships between users, projects, and tasks.

See `DATABASE_DOCUMENTATION.md` for the database structure and relationships.

## 9. Security Measures

- Passwords are hashed before being stored.
- JWT tokens are used for authentication.
- Protected API routes require authentication.
- Role-based authorization restricts sensitive operations.
- Parameterized SQL queries are used for database operations.
- Environment variables are used for sensitive configuration.

## 10. Future Improvements

- More comprehensive automated testing.
- Complete validation of all role-based permissions.
- Improved user experience and responsive design.
- Additional project and task reporting features.
- More detailed error handling and application monitoring.

## 11. Author

Developed as a Full Stack Development Intern Assessment Project.

**Project:** Task & Team Collaboration Management Web Application

**Developer:** Anupama Gopewar
