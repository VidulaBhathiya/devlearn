# DevLearn - Setup Guide

## Project Structure
```
devlearn-backend/     ← Express API (this folder)
study-sculptor-pro-main/  ← React Frontend (Lovable)
```

---

## Backend Setup

### Step 1: Install dependencies
```powershell
cd devlearn-backend
npm install
```

### Step 2: Update .env file
Open `.env` and fill in your keys:
```
SUPABASE_URL=https://lsrfkccuacxdbuswxuor.supabase.co
SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_KEY=your_service_key
JWT_SECRET=devlearn_secret_key_2026
PORT=5000
```

### Step 3: Run backend
```powershell
npm run dev
```
Backend runs on: http://localhost:5000

---

## Frontend Setup

### Step 1: Update these 2 files in the frontend project:

**File 1:** `src/integrations/supabase/client.ts`
→ Replace with: `frontend-changes/client.ts`

**File 2:** `src/pages/StudyPlan.tsx`
→ Replace with: `frontend-changes/StudyPlan.tsx`

**File 3:** Create `.env` in frontend root
→ Copy from: `frontend-changes/.env`
→ Fill in your anon key

### Step 2: Run frontend
```powershell
cd study-sculptor-pro-main
npm install
npm run dev
```
Frontend runs on: http://localhost:5173

---

## API Endpoints

| Method | URL | Description |
|--------|-----|-------------|
| POST | /api/auth/register | Register |
| POST | /api/auth/login | Login |
| GET | /api/quiz/questions?category=HTML | Get questions |
| POST | /api/quiz/check-answer | Check answer |
| POST | /api/quiz/submit | Submit quiz |
| GET | /api/dashboard | Dashboard data |
| GET | /api/recommendations | Resources |
| POST | /api/study-plan/generate | Generate plan |
| GET | /api/study-plan | Get plan |
| PATCH | /api/study-plan/items/:id/complete | Mark complete |
| GET | /api/admin/overview | Admin stats |
| GET/POST | /api/admin/questions | Manage questions |
| GET/POST | /api/admin/resources | Manage resources |
| GET | /api/admin/users | Manage users |

---

## Test Backend
Open browser: http://localhost:5000/api/health
Should show: `{"status":"ok","message":"DevLearn API running!"}`
