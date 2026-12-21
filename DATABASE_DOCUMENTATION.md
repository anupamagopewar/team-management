\# Database Documentation



\## 1. Database Overview



The application uses \*\*SQLite\*\* as its relational database. The database stores user accounts, projects, tasks, and project membership information.



The database uses foreign-key constraints to maintain relationships between records.



\## 2. Database Tables



\### 2.1 Users



Stores registered user information.



| Column | Type | Description |

|---|---|---|

| id | INTEGER | Primary key |

| name | TEXT | User's name |

| email | TEXT | User's email |

| password | TEXT | Hashed password |

| role | TEXT | User role; default is Team Member |



Available global roles:

\- Administrator

\- Manager

\- Team Member



\### 2.2 Projects



Stores project details.



| Column | Type | Description |

|---|---|---|

| id | INTEGER | Primary key |

| name | TEXT | Project name |

| description | TEXT | Project description |

| created\_by | INTEGER | References users.id |



\### 2.3 Tasks



Stores tasks belonging to projects.



| Column | Type | Description |

|---|---|---|

| id | INTEGER | Primary key |

| title | TEXT | Task title |

| description | TEXT | Task description |

| status | TEXT | Task status; default is Open |

| priority | TEXT | Task priority; default is Medium |

| due\_date | TEXT | Task due date |

| project\_id | INTEGER | References projects.id |

| assigned\_to | INTEGER | References users.id |



Task statuses:

\- Open

\- In Progress

\- Completed



Task priorities:

\- Low

\- Medium

\- High



\### 2.4 Project Members



Stores information about users who are members of projects.



| Column | Type | Description |

|---|---|---|

| project\_id | INTEGER | References projects.id |

| user\_id | INTEGER | References users.id |

| added\_by | INTEGER | User who added the member |

| created\_at | TEXT | Membership creation timestamp |

| project\_role | TEXT | Member's role within the project |



The combination of `project\_id` and `user\_id` forms the composite primary key.



Project roles:

\- Manager

\- Team Member



\## 3. Database Relationships



\- One user can create multiple projects.

\- One project can contain multiple tasks.

\- One user can be assigned multiple tasks.

\- Users can belong to multiple projects.

\- Projects can have multiple members.

\- The `project\_members` table manages the many-to-many relationship between users and projects.



\## 4. Entity Relationship Diagram



```text

USERS

\-----

id (PK)

name

email

password

role

&#x20;  |

&#x20;  | created\_by

&#x20;  v

PROJECTS

\--------

id (PK)

name

description

created\_by (FK)

&#x20;  |

&#x20;  | project\_id

&#x20;  v

TASKS

\-----

id (PK)

title

description

status

priority

due\_date

project\_id (FK)

assigned\_to (FK) ---> USERS.id



USERS

&#x20; |

&#x20; | user\_id

&#x20; v

PROJECT\_MEMBERS

\---------------

project\_id (PK, FK)

user\_id (PK, FK)

added\_by (FK)

created\_at

project\_role

&#x20; |

&#x20; +---- PROJECTS.id

```



\## 5. Database Migration



The application uses a migration script located at:



```text

database/migrate.js

```



Current database schema version: \*\*2\*\*



The migration process:

1\. Checks the existing core database tables and their column definitions.

2\. Validates foreign-key relationships.

3\. Creates the `project\_members` table when migrating from version 0.

4\. Adds the `project\_role` column and its role constraint.

5\. Validates the schema and foreign keys.

6\. Updates the database version.



Run the migration command:



```powershell

npm run db:migrate

```



The migration script checks the existing core schema before applying changes. It does not create the initial users, projects, and tasks tables.



\## 6. Data Integrity and Security



\- Primary keys identify records uniquely.

\- Foreign keys maintain relationships between tables.

\- Project membership uses a composite primary key to prevent duplicate memberships.

\- Project membership records are removed when their referenced project or user is deleted.

\- Passwords are stored as bcrypt hashes, not plain text.

\- Foreign-key enforcement is enabled in the database connection.

