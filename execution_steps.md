# Execution Steps for Risk-Aware Inventory Decision Support System

This document outlines the steps required to set up and run the full-stack project locally.

## Prerequisites
- **Node.js**: Ensure Node.js (v18+) is installed.
- **pnpm**: The project uses `pnpm` as its package manager. Install it via `npm install -g pnpm` if you don't have it.

## 1. Install Dependencies
Open your terminal in the root directory of the project (`Risk-Aware-Inventory`) and install all dependencies across the workspace:
```bash
pnpm install
```

## 2. Environment Configuration
The project requires a `.env` file for database connections, API keys, etc.
- Locate or create the `.env` file in the root directory.
- Ensure the required variables are set. For example:
  - `DATABASE_URL` for PostgreSQL
  - `GOOGLE_GENAI_API_KEY` for Google Generative AI integration

## 3. Database Setup (If applicable)
If you need to push the schema to your database or run migrations, use `drizzle-kit`:
```bash
# Push schema changes to the database
pnpm --filter "@workspace/db" run db:push
```

## 4. Running the Application
The project is a monorepo consisting of two main parts: the `api-server` (Backend) and the `inventory-dashboard` (Frontend). You can run them concurrently from the root directory or individually.

### Option A: Run everything from the root
If the root `package.json` contains a `dev` script (like `pnpm run dev`), you can run it:
```bash
pnpm run dev
```

### Option B: Run components individually
If you prefer running them in separate terminals:

**Terminal 1: Start the API Server (Backend)**
```bash
cd artifacts/api-server
pnpm run dev
```
This will start the backend server, usually accessible on `http://localhost:3000` or `http://localhost:5000`.

**Terminal 2: Start the Inventory Dashboard (Frontend)**
```bash
cd artifacts/inventory-dashboard
pnpm run dev
```
This will start the Vite development server for the dashboard. Open the provided local URL (typically `http://localhost:5173`) in your web browser.

## 5. Building for Production
To create a production build for the workspace:
```bash
pnpm run build
```
This compiles the TypeScript files and bundles the frontend.
