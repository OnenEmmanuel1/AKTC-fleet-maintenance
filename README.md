# AKTCFleetGuard

**AKTCFleetGuard** is a production-ready three-tier Fleet Maintenance & Safety Evaluation System built specifically for the **Akwa Ibom Transport Company (AKTC)**. It implements role-based access controls (RBAC), daily alert warning checks, road safety incident tracking, and a dynamic weighted safety risk scoring engine.

---

## Technology Stack

- **Runtime Engine**: Node.js & Express.js
- **Presentation Layer**: EJS templates with partial layout modularity
- **Styling Core**: Custom flat solid-color design system (CSS variables, `aktc-` class prefix)
- **Database Engine**: MySQL 8.0, interacting through parameterized `mysql2` queries
- **Auth Systems**: `express-session` + `bcryptjs`
- **Containerization**: Docker Compose

---

## Role-Based Access Control Credentials

Authentication is role-based. Use the credentials below to log into the respective consoles:

| Account Role | E-mail Address | Default Password | Access Level |
| :--- | :--- | :--- | :--- |
| **Management / Admin** | `admin@aktc.com` | `password123` | Full administrative overview, analytical reports, CSV exports, on-demand evaluations |
| **Maintenance Officer** | `maintenance@aktc.com` | `password123` | Access maintenance queue, log vehicle repair/services, resolve warning alerts |
| **Safety Officer** | `safety@aktc.com` | `password123` | File vehicle safety inspection checklists, log road accidents, update driver training compliance |
| **Driver** | `driver1@aktc.com` <br> `driver2@aktc.com` <br> `driver3@aktc.com` | `password123` | Read-only access to own license validity status, compliance expiry, and road incident records |

---

## Setup & Deployment Instructions

### Method A: Running with Docker Compose (Recommended)

To run the application with isolated container environments, execute:

```bash
docker-compose up --build
```

- This starts the MySQL database container (`db` service) and mounts `db/schema.sql` and `db/seed.sql` to initialize and pre-populate the tables.
- It starts the Node application container (`app` service) on port `3000`.
- Access the web interface at: [http://localhost:3000](http://localhost:3000)

### Method B: Running Locally

1. **Install Dependencies**:
   ```bash
   npm install
   ```
2. **Setup Database**:
   - Create a MySQL database (e.g., `aktc_fleet_db`).
   - Run the script [db/schema.sql](file:///c:/Users/USER/Desktop/project/nodejs%20%20back-end/EJS/school%20project%20sw/Fleet%20Maintenance/db/schema.sql) against it, followed by [db/seed.sql](file:///c:/Users/USER/Desktop/project/nodejs%20%20back-end/EJS/school%20project%20sw/Fleet%20Maintenance/db/seed.sql) to seed default accounts and vehicle data.
3. **Configure Environment Variables**:
   - Copy `.env.example` to a new file named `.env`.
   - Update `DB_HOST`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME` to match your local database settings.
4. **Run Server**:
   ```bash
   npm run start
   ```
   or for hot-reloads during development:
   ```bash
   npm run dev
   ```

---

## Risk Evaluation Scoring Formulas

Our safety evaluation engine ([engine/aktcEngine.js](file:///c:/Users/USER/Desktop/project/nodejs%20%20back-end/EJS/school%20project%20sw/Fleet%20Maintenance/engine/aktcEngine.js)) computes composite safety risk scores (from 0 to 100) using a rule-based weighted algorithm.

### Vehicle Risk Score Formula

The total risk score is capped at `100` and calculated as follows:

$$\text{Vehicle Risk Score} = \min(100, W_{\text{inspect}} + W_{\text{alerts}} + W_{\text{maint\_gap}} + W_{\text{incidents}})$$

Where:
- **Safety Inspections ($W_{\text{inspect}}$)**: $+40$ points if the vehicle failed its most recent safety inspection.
- **Maintenance Alerts ($W_{\text{alerts}}$)**:
  - Overdue alerts: $+30$ points per active overdue alert (capped at $+60$).
  - Upcoming alerts: $+10$ points per active upcoming alert (capped at $+20$).
- **Maintenance History Gaps ($W_{\text{maint\_gap}}$)**: $+15$ points if the vehicle has no logged maintenance history, or if the latest service record is older than 180 days.
- **Incidents History ($W_{\text{incidents}}$)**: Incidents logged within the last 12 months contribute:
  - Minor severity: $+10$ points each
  - Medium severity: $+25$ points each
  - Major severity: $+45$ points each
  - *Incident points are capped at $+60$*.

### Driver Risk Score Formula

The total risk score is capped at `100` and calculated as follows:

$$\text{Driver Risk Score} = \min(100, W_{\text{license}} + W_{\text{training}} + W_{\text{compliance}} + W_{\text{incidents}} + W_{\text{veh\_risk}})$$

Where:
- **License Status ($W_{\text{license}}$)**:
  - Expired: $+40$ points.
  - Expiring within 30 days: $+20$ points.
- **Training Completeness ($W_{\text{training}}$)**: $+20$ points if compliance training is incomplete.
- **Compliance Status ($W_{\text{compliance}}$)**:
  - Compliance expiry is in the past: $+20$ points.
  - Compliance expiring within 30 days: $+10$ points.
- **Driver Incident History ($W_{\text{incidents}}$)**: Logged incidents in the last 12 months where this driver was operating:
  - Minor severity: $+15$ points each
  - Medium severity: $+30$ points each
  - Major severity: $+50$ points each
  - *Driver incident points are capped at $+60$*.
- **Assigned Vehicle Risk ($W_{\text{veh\_risk}}$)**: $+20$ points if the driver is assigned to a vehicle that has a failed inspection or has a high risk classification.

### Risk Classifications

Scores are grouped into three distinct colors/levels:
- **Low Risk (Green)**: Score $0 - 29$
- **Medium Risk (Yellow)**: Score $30 - 59$
- **High Risk (Red)**: Score $60 - 100$
