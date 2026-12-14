<div align="center">

# 🍔 PulseBite — Food Delivery Order Workflow Management System

**A full-stack platform that manages food delivery orders from placement to doorstep, built around a strict, auditable order-lifecycle state machine.**

![Python](https://img.shields.io/badge/Python-3.11+-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?logo=fastapi&logoColor=white)
![SQLAlchemy](https://img.shields.io/badge/SQLAlchemy-2.0-D71F00?logo=sqlalchemy&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

</div>

---

## 📖 About

**PulseBite** simulates the back-office of a real food delivery service. Customers browse restaurants and place orders, restaurants move those orders through the kitchen and delivery pipeline, and administrators monitor the whole platform through live KPIs and an audit log.

The heart of the system is a centralized **Order Workflow State Machine**. Every status change, from `PLACED` to `DELIVERED`, is validated against one set of rules, checked against the actor's role, protected from race conditions with optimistic locking, and recorded in an immutable history table.

## ✨ Highlights

- 🔁 **Single-source-of-truth state machine**: all transition rules live in one module; invalid moves return `409 Conflict`.
- 🔐 **JWT authentication + role-based access control** for three roles: Customer, Restaurant and Admin.
- ⚡ **Concurrency-safe updates** using version-based optimistic locking (`expected_version`) plus row-level locking.
- 💰 **Server-side pricing**: subtotal, delivery fee and 8% tax are always calculated by the backend, never trusted from the client.
- 🧾 **Immutable audit trail**: every transition logs who did it, their role, a note and a UTC timestamp.
- 📊 **Three dashboards** (Customer, Restaurant, Admin) with live polling and Recharts analytics.
- 🧪 **Tested**: Pytest suites for the transition matrix, RBAC and concurrency; Vitest + React Testing Library on the frontend.
- 🐳 **Runs anywhere**: Docker Compose, one-command PowerShell scripts, or manual setup (SQLite fallback for quick local runs).

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Python, FastAPI, SQLAlchemy 2.0, Pydantic v2, PyJWT, pwdlib (Argon2/bcrypt) |
| **Database** | PostgreSQL 16 (SQLite fallback for local development) |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS 4, React Router 7, Recharts, Lucide icons |
| **Testing** | Pytest, HTTPX, Vitest, React Testing Library, jsdom |
| **DevOps** | Docker, Docker Compose, PowerShell start/stop scripts, oxlint |

---

## 🏗️ Architecture Overview

```
food-delivery-workflow/
├── backend/
│   ├── app/
│   │   ├── api/            # FastAPI routers (auth, restaurants, orders, admin)
│   │   ├── core/           # Config, DB engine/session, JWT security, exception handlers, seed data
│   │   ├── models/         # SQLAlchemy ORM models & enums
│   │   ├── repositories/   # Data access & locking queries
│   │   ├── schemas/        # Pydantic v2 request/response contracts
│   │   ├── services/       # Business logic & centralized OrderStateMachine
│   │   └── main.py         # FastAPI application entrypoint
│   ├── tests/              # Pytest unit, integration & concurrency tests
│   ├── .env.example
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/     # StatusBadge, OrderWorkflowTracker, OrderTimeline, CartDrawer, OrderDetailModal
│   │   ├── contexts/       # AuthContext, CartContext
│   │   ├── layouts/        # AppShell navigation layout
│   │   ├── pages/          # Customer, Restaurant, Admin, Login & Register views
│   │   ├── services/       # Typed REST API client
│   │   ├── test/           # Vitest + React Testing Library component/context tests
│   │   ├── types/          # TypeScript domain models
│   │   └── utils/          # Currency/date formatters & status metadata
│   ├── .env.example
│   ├── Dockerfile
│   └── package.json
├── docker-compose.yml
├── start.ps1 / stop.ps1    # One-command Windows startup & shutdown
└── README.md
```

The backend follows a layered design: **API routers → services (business rules) → repositories (data access) → ORM models**, so the workflow logic never leaks into the HTTP layer.

### Order Lifecycle

```mermaid
stateDiagram-v2
    [*] --> PLACED
    PLACED --> CONFIRMED
    PLACED --> CANCELLED
    CONFIRMED --> PREPARING
    CONFIRMED --> CANCELLED
    PREPARING --> READY_FOR_PICKUP
    READY_FOR_PICKUP --> PICKED_UP
    PICKED_UP --> OUT_FOR_DELIVERY
    OUT_FOR_DELIVERY --> DELIVERED
    DELIVERED --> [*]
    CANCELLED --> [*]
```

---

## 🔁 Core Feature: Order Workflow State Machine

All transition rules live exclusively in `backend/app/services/order_state_machine.py` (`OrderStateMachine`):

```
PLACED ──▶ CONFIRMED ──▶ PREPARING ──▶ READY_FOR_PICKUP ──▶ PICKED_UP ──▶ OUT_FOR_DELIVERY ──▶ DELIVERED
  │            │
  ▼            ▼
CANCELLED    CANCELLED
```

- **Terminal states**: `DELIVERED` and `CANCELLED` allow zero outgoing transitions.
- **Cancellation eligibility**: Permitted only from `PLACED` or `CONFIRMED`.
- **HTTP 409 Conflict**: Any invalid state transition or stale `expected_version` optimistic-lock mismatch returns HTTP `409 Conflict` with structured error metadata.
- **Role-based transition authorization**: Customers can only cancel their own eligible orders; Restaurants advance kitchen/delivery stages for their own restaurant's orders; Admins have platform-wide audit and override visibility.
- **Immutable audit trail**: Every transition inserts an `OrderStatusHistory` row with `from_status`, `to_status`, actor user ID, role, note, and UTC timestamp inside the same database transaction.

---

## 🖥️ Perspectives & Dashboards

1. **Customer Dashboard (`/customer`, `/customer/orders`, `/customer/orders/:id`)**
   - Browse seeded restaurants, filter by cuisine, inspect categorized menus, and add available items to a single-restaurant cart.
   - Demo checkout with backend-verified pricing (subtotal, delivery fee, 8% tax).
   - Live-polling 7-step `OrderWorkflowTracker`, complete status audit timeline, and eligible-state order cancellation.
2. **Restaurant Dashboard (`/restaurant`)**
   - Live-polling kitchen queue with status filter tabs (`Incoming`, `Confirmed`, `Preparing`, `Ready`, `Picked Up`, `Out for Delivery`, `Delivered`, `Cancelled`).
   - Visually distinct status-accented order cards with one-click workflow action buttons and optimistic concurrency checks (`expected_version`).
3. **Administrator Dashboard (`/admin`)**
   - Executive KPIs (Total Orders, Active, Delivered, Cancelled, Customers, Restaurants, Gross Revenue, Average Order Value).
   - Interactive Recharts visualizations (Order Distribution by Status, Daily Order Volume) and Restaurant Performance table.
   - Filterable Platform Order Audit Log with slide-over `OrderDetailModal` inspection.

---

## ⚙️ Environment Configuration

### Backend (`backend/.env`)

Copy `backend/.env.example` to `backend/.env`:

```env
APP_NAME=PulseBite Order Workflow API
APP_ENV=development
DEBUG=true
DATABASE_URL=postgresql+psycopg://postgres:postgres@localhost:5432/food_delivery
SECRET_KEY=replace-with-secure-random-64-char-secret-key
ACCESS_TOKEN_EXPIRE_MINUTES=1440
ALGORITHM=HS256
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
SEED_DEMO_DATA=true
```

### Frontend (`frontend/.env`)

Copy `frontend/.env.example` to `frontend/.env` if overriding the default Vite `/api` proxy:

```env
VITE_API_URL=/api
VITE_BACKEND_ORIGIN=http://localhost:8000
```

---

## 📋 Prerequisites

- **Python** 3.11+
- **Node.js** 20+ and **npm** 10+
- **PostgreSQL** 16+ (or Docker Compose; local development falls back cleanly to SQLite via `backend/.env`)

---

## ▶️ Running the Application

### Option 1: One-Command Windows Startup (`start.ps1` / `stop.ps1`)

From the project root (`food-delivery-workflow/`):

```powershell
.\start.ps1
```

This checks dependencies, verifies `backend/` and `frontend/`, starts both FastAPI (`http://127.0.0.1:8000`) and Vite (`http://localhost:5173`) in separate PowerShell windows with visible logs, waits for health checks, and opens the application in your default browser.

To stop only the servers started by `start.ps1`:

```powershell
.\stop.ps1
```

### Option 2: Docker Compose (PostgreSQL + Backend + Frontend)

```bash
docker compose up --build
```

### Option 3: Manual Local Development

#### 1. Start the Backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

#### 2. Start the Frontend

From the `frontend/` directory (or using the root workspace shortcuts `npm run dev`, `npm run build`, `npm test` from the project root):

```bash
cd frontend
npm install
npm run dev
```

### Application URLs

- **Frontend**: `http://localhost:5173`
- **Backend API**: `http://127.0.0.1:8000`
- **Health Check**: `http://127.0.0.1:8000/health` (and `/api/health`)
- **Swagger UI**: `http://127.0.0.1:8000/docs`

---

## 🔑 Demo Login Credentials

On startup with `SEED_DEMO_DATA=true` (and `APP_ENV != production`), the backend automatically seeds three dedicated demonstration accounts. You can also seed them manually at any time with:

```bash
cd backend
python -m app.core.seed
```

| Role | Email | Password |
| :--- | :--- | :--- |
| **Customer** | `customer@pulsebite.demo` | `PulseCustomer@2026` |
| **Restaurant** | `restaurant@pulsebite.demo` | `PulseRestaurant@2026` |
| **Administrator** | `admin@pulsebite.demo` | `PulseAdmin@2026` |

- **Quick Demo Sign-In**: Open `http://localhost:5173/login` and click any of the three **Quick Demo Sign-In** buttons to authenticate via `POST /api/auth/login`, store the JWT session, and redirect to the corresponding dashboard.
- **Manual Sign-In**: Enter any of the emails and passwords above into the login form.
- Additional seeded sample accounts (`alex@customer.io`, `owner@emberhearth.io`, `admin@pulsebite.io`, etc.) are also populated for multi-restaurant demonstration data.

---

## 📚 API Documentation

Interactive OpenAPI / Swagger documentation is automatically served by FastAPI:

- **Swagger UI**: `http://localhost:8000/docs`
- **ReDoc**: `http://localhost:8000/redoc`
- **OpenAPI JSON**: `http://localhost:8000/openapi.json`

### Key Endpoints

- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- **Restaurants**: `GET /api/restaurants`, `GET /api/restaurants/{id}`, `GET /api/restaurants/{id}/menu`
- **Orders**: `POST /api/orders`, `GET /api/orders`, `GET /api/orders/{id}`, `GET /api/orders/{id}/history`, `PATCH /api/orders/{id}/status`, `POST /api/orders/{id}/cancel`
- **Administration**: `GET /api/admin/dashboard`, `GET /api/admin/orders`, `GET /api/admin/statistics`

---

## 🧪 Running Tests

### Backend Tests (Pytest)

```bash
cd backend
pytest -v
```

Covers the exhaustive state-machine transition matrix, terminal state enforcement, cancellation rules, backend price calculation, RBAC isolation, 404 handling, and concurrent status updates.

### Frontend Tests (Vitest)

```bash
cd frontend
npm run build
npm test
```

---

## 🚀 Future Improvements

- Real-time updates with WebSockets instead of polling
- Delivery-partner role with live location tracking
- Payment gateway integration (sandbox)
- CI pipeline with GitHub Actions for tests and linting

## 👤 Author

**Risshit M**, B.E. Computer Science & Engineering (AI & ML), Sai Vidya Institute of Technology, Bengaluru

- GitHub: [@risshitm-imtb](https://github.com/risshitm-imtb)

---

<div align="center">

⭐ If you found this project useful, consider giving it a star!

</div>
