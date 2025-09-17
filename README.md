Perfect 👍 — thanks for sharing the service and controllers. Here’s a **showcase-style README** you can drop into your repo. I wrote it as if you’re presenting the project to other developers, not as an assignment.

---

# Wallet System API

A secure and extensible wallet management system built with **NestJS**, **Prisma ORM**, and **PostgreSQL**.
It provides wallet creation, credit, debit, transfers, and transaction history with strong guarantees against race conditions, balance inconsistencies, and replay attacks.

The project also includes a complete authentication flow with **email + password login** and **OTP-based email verification** for added security.

---

## 🚀 Features

- **User Authentication**
  - Signup with email and password
  - Login with JWT-based authentication
  - Email verification via OTP (configurable to skip for flexibility)

- **Wallet Management**
  - Create wallets tied to authenticated users
  - Retrieve all wallets for a user
  - View balances and recent transactions

- **Transactions**
  - Credit and debit operations with idempotency support
  - Safe fund transfers between wallets
  - Transaction history with before/after balance snapshots
  - Built-in maximum wallet balance checks

- **Security Highlights**
  - JWT authentication and bearer tokens for all wallet endpoints
  - OTP verification flow to prevent unauthorized signups
  - Idempotency keys to prevent duplicate credits/debits
  - Database row locking (`SELECT … FOR UPDATE`) + optimistic locking (`version`) to prevent race conditions
  - Strict transaction isolation level (`Serializable`) to guard against write skew
  - Retry mechanism with exponential backoff to handle serialization/deadlock errors safely
  - Maximum wallet balance limits to prevent overflow / abuse
  - Deterministic wallet locking order on transfers to prevent deadlocks
  - Input validation with `class-validator` + global `ValidationPipe`
  - Secure password handling (hashing in the auth layer)
  - CORS enabled, with Swagger UI supporting bearer tokens

---

## 🔄 Application Flow

1. **Signup**
   A new user signs up with their email and password. An OTP is sent to their email address.
   (There’s a flag in the system to skip OTP verification if needed, useful for testing or trusted flows.)

2. **Email Verification**
   The user submits the OTP to verify their email. Once verified, they can log in.

3. **Login**
   The user logs in with email and password. A JWT is issued for authentication.

4. **Wallet Operations**
   - Create a wallet after authentication.
   - Credit, debit, or transfer funds between wallets.
   - Check balances and view recent transactions.

All wallet operations require the user to be authenticated with a valid bearer token.

---

## 🛡️ Security in Depth

- **Authentication Guard**: All wallet endpoints are protected by `JwtAuthGuard`.
- **Bearer Tokens**: Swagger UI and API calls must pass `Authorization: Bearer <jwt>`.
- **OTP Verification**: Prevents fraudulent signups; OTP expiry configurable with environment variables.
- **Idempotency Keys**: Ensures duplicate requests (e.g., network retries) don’t double-credit or debit a wallet.
- **Pessimistic Locking**: `SELECT … FOR UPDATE` ensures only one transaction modifies a wallet row at a time.
- **Optimistic Locking**: Wallets include a `version` field; updates check the version to detect concurrent modifications.
- **Serializable Transactions**: Strongest isolation level to prevent anomalies across concurrent operations.
- **Deadlock Avoidance**: Transfers acquire locks in a deterministic order (sorted by account number / ID).
- **Retries with Backoff**: Automatic retries on serialization/deadlock errors up to 3 times.
- **Max Balance Enforcement**: Prevents exceeding defined wallet limits.
- **Audit Trail**: Each transaction stores before/after balances for transparency and reconciliation.

---

## 📦 Installation

### 1. Clone the repository

```bash
git clone https://github.com/yourusername/wallet-system.git
cd wallet-system
```

### 2. Install dependencies

```bash
npm install
```

### 3. Set up environment variables

Create a `.env` file in the root:

```env
DATABASE_URL="postgresql://postgres:password123@localhost:5432/walletdb?schema=public"
EMAIL_EXPIRY_MINUTES=5
EMAIL_HOST=
EMAIL_PORT=
EMAIL_USER="username@yourdomain.ng"
EMAIL_PASS=xxxxxx
EMAIL_FROM="Wallet Api username@yourdomain.ng"
OTP_EXPIRY_MIN=10
SKIP_EMAIL_VERIFICATION=false
JWT_SECRET="RandomSecret"
```

### 4. Database setup

#### Option A: Local PostgreSQL

- Install PostgreSQL and create a database called `walletdb`.
- Run Prisma migrations:

  ```bash
  npx prisma migrate dev
  ```

#### Option B: Docker Compose (recommended)

A `docker-compose.yml` file is included.
Start PostgreSQL with:

```bash
docker compose up -d
```

This sets up a ready-to-use PostgreSQL instance.

### 5. Generate Prisma client

```bash
npx prisma generate
```

### 6. Start the application

```bash
npm run start:dev
```

---

## 📖 API Documentation

- Swagger UI is available at: [http://localhost:3000/api](http://localhost:3000/api)
- Authorize with your JWT by clicking the **Authorize** button and pasting your token.
- All endpoints include detailed request/response schemas.

---

## 🧪 Testing

You can test the flow manually through Swagger UI:

1. **Signup**: `POST /auth/signup` → Check your email for OTP (or skip if disabled).
2. **Verify Email**: `POST /auth/validate-email` → Submit OTP.
3. **Login**: `POST /auth/login` → Get JWT.
4. **Authorize in Swagger**: Paste JWT into the lock icon.
5. **Wallet Operations**: Try `POST /wallet/create`, `POST /wallet/credit`, etc.

---

## 🛠️ Tech Stack

- [NestJS](https://nestjs.com/) – Node.js framework
- [Prisma](https://www.prisma.io/) – ORM
- [PostgreSQL](https://www.postgresql.org/) – Database
- [JWT](https://jwt.io/) – Authentication
- [Class-Validator](https://github.com/typestack/class-validator) – Input validation
- [Docker Compose](https://docs.docker.com/compose/) – Local DB setup
- [Swagger](https://swagger.io/tools/swagger-ui/) – API documentation

---

## 🌟 Beyond Scope (Future Enhancements)

- Add refresh tokens for longer sessions
- Role-based access control (RBAC)
- Scheduled jobs for transaction reconciliation
- Notification service for completed transactions

---
