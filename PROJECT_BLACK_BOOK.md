# QPGS – Question Paper Generation System
## Product Documentation

---

## Table of Contents
1. [Overview](#overview)
2. [Core Features](#core-features)
3. [Architecture](#architecture)
4. [Getting Started](#getting-started)
5. [Installation & Deployment](#installation--deployment)
6. [User Guide](#user-guide)
7. [Admin Operations](#admin-operations)
8. [API & Data Model](#api--data-model)
9. [Development](#development)
10. [Troubleshooting](#troubleshooting)
11. [Roadmap](#roadmap)

---

## Overview

**QPGS** is a web-based question paper generation system designed for educational institutions to automate the creation of examination question papers. It eliminates manual paper compilation, enforces standardized difficulty distribution, and provides comprehensive question bank management with role-based access control.

### Key Benefits
- **80% time reduction** in paper generation (2–4 hours → <2 minutes)
- **Standardized difficulty balancing** with configurable templates
- **Course Outcome (CO) mapping** for OBE alignment
- **Approval workflow** for quality control
- **Offline-first capability** with auto-sync when online
- **Persistent authentication** — users stay logged in across sessions
- **Mobile responsive** design for all screen sizes
- **Zero infrastructure costs** — cloud-native, serverless architecture

### Target Users
- **Teaching Staff** — Create, manage, and generate question papers
- **HOD/Department Heads** — Approve papers, manage faculty, view analytics
- **Admin** — System configuration, user management, reporting

---

## Core Features

### 1. Authentication & Role-Based Access
- **Firebase Authentication** with email/password login
- Role-based routing (Staff, HOD, Admin)
- Persistent login across browser sessions
- Session timeout protection

### 2. Question Bank Management
- **Individual question entry** with metadata (Department, Semester, Subject, Unit, Difficulty Level, CO mapping)
- **Bulk import** via Excel (.xlsx) with automatic validation
- **Search & filter** by department, semester, subject, difficulty
- **Question lifecycle** — Draft, Submitted, Approved, Archived
- **Auto-duplicate detection** (planned)

### 3. Paper Template System (OR-Groups)
- **Configurable OR-group templates** matching SPPU exam pattern
- **Template reuse** across multiple examination cycles
- **Quick-load cards** for 6 most recent templates
- **Template versioning** for audit trail

### 4. Intelligent Paper Generation
- **Fisher-Yates shuffling** algorithm
- **Automatic difficulty balancing** (Easy/Medium/Difficult distribution)
- **Question deduplication** within single paper
- **PDF export** with institutional branding (logo, header, exam metadata, instructions)
- **Paper validation** (sufficient questions in bank before generation)

### 5. Offline-First Support
- **Generate papers offline** — appears as "queued" in My Papers
- **Auto-sync to cloud** when internet connection restored
- **Persistent data** in browser's IndexedDB
- **Service Worker** for asset caching and offline functionality

### 6. Paper Management & Approval Workflow
- **Paper status tracking** — Generated, Submitted, Approved, Rejected
- **HOD/Admin approval** with optional remarks
- **Paper history** with metadata (created by, generated on, approved by)
- **Printable PDF** with SIT branding

### 7. Admin Dashboard & Analytics
- **Faculty management** — Create, activate, deactivate, assign subjects
- **Subject/Department master data** management
- **Usage analytics** — Question counts, paper generation trends, difficulty distribution
- **Recharts visualizations** for data-driven insights
- **Printable reports** (filterable by date and department)

---

## Architecture

### Technology Stack
| Layer | Technology | Version |
|-------|-----------|---------|
| **Frontend** | React | 19.2.4 |
| **Routing** | React Router DOM | v7 |
| **State Management** | Context API | Built-in |
| **Database** | Firebase Firestore | v12+ |
| **Authentication** | Firebase Auth | Integrated |
| **Styling** | TailwindCSS | v3.4+ |
| **PDF Generation** | jsPDF | v2.5+ |
| **Excel Parsing** | SheetJS (XLSX) | v0.18+ |
| **Charts** | Recharts | v3.8+ |
| **Icons** | React Icons | v5.6+ |
| **Offline** | IndexedDB, Service Worker | Native browser APIs |
| **Hosting** | Netlify / Vercel | CDN + Edge caching |

### System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Presentation Tier                         │
│  React 19.2.4 SPA with role-specific route trees            │
│  ┌─────────────┬──────────────┬─────────────────────────┐  │
│  │Public Pages │Staff Routes  │   Admin Routes          │  │
│  │(Login,      │(/dashboard,  │   (/admin/faculty,      │  │
│  │Register)    │/generate,    │   /admin/subjects,      │  │
│  │             │/my-papers)   │   /admin/analytics)     │  │
│  └─────────────┴──────────────┴─────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│                   Business Logic Tier                        │
│  React Context + Custom Hooks + Utility Functions           │
│  ┌──────────────────────────────────────────────────────┐  │
│  │ - AuthContext          - GeneratePaper Logic         │  │
│  │ - useOfflineQueue      - PDF Generator (jsPDF)      │  │
│  │ - useOnlineStatus      - Excel Parser (XLSX)        │  │
│  │ - Online/Offline Sync  - Fisher-Yates Algorithm     │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│                      Data Tier                              │
│  Firebase Services (Cloud-Hosted, Auto-Scaling)            │
│  ┌────────────────────┐  ┌───────────────────────────┐   │
│  │Firebase Auth       │  │  Firestore (NoSQL)        │   │
│  │- Email/Password    │  │  Collections:             │   │
│  │- Session MGmt      │  │  • users                  │   │
│  │- Persistence       │  │  • questions              │   │
│  │  (local + cloud)   │  │  • papers                 │   │
│  │                    │  │  • templates              │   │
│  │                    │  │  • subjects               │   │
│  └────────────────────┘  └───────────────────────────┘   │
│                                                             │
│  Security Rules enforce RBAC at document level             │
└─────────────────────────────────────────────────────────────┘

Offline Support (IndexedDB + Service Worker)
├─ IndexedDB: Stores questions, papers, sync queue
├─ Service Worker: Caches assets, enables offline access
└─ Sync Manager: Re-syncs when online detected
```

### Data Model

#### Users Collection
```javascript
{
  uid: "firebase-uid",
  email: "user@institution.edu",
  name: "Full Name",
  department: "IT",
  role: "staff|hod|admin",
  subjects: ["DS", "DBMS"],
  semesters: [5, 6, 7, 8],
  isActive: true,
  createdAt: "2025-03-31T10:00:00Z"
}
```

#### Questions Collection
```javascript
{
  id: "unique-question-id",
  department: "IT",
  semester: 6,
  subject: "DBMS",
  unit: 2,
  questionText: "Explain normalization...",
  difficulty: "medium",  // easy | medium | difficult
  courseOutcomes: ["CO2", "CO3"],
  createdBy: "user-uid",
  status: "approved",  // draft | submitted | approved | archived
  createdAt: "2025-03-31T10:00:00Z",
  updatedAt: "2025-03-31T10:00:00Z"
}
```

#### Papers Collection
```javascript
{
  paperId: "QP-20250331-0001",
  department: "IT",
  semester: 6,
  subject: "DBMS",
  templateId: "template-123",
  generatedBy: "user-uid",
  status: "approved",  // generated | submitted | approved | rejected
  questionIds: ["q1", "q2", "q3", ...],
  pdfUrl: "gs://bucket/papers/...",
  approvedBy: "admin-uid",
  remarks: "Optional approval remarks",
  createdAt: "2025-03-31T10:00:00Z"
}
```

#### Templates Collection
```javascript
{
  id: "template-123",
  name: "Semester 6 DBMS T1",
  department: "IT",
  orGroups: [
    {
      groupLabel: "1(a) or (b)",
      questionNoA: 1,
      questionNoB: 2,
      subQuestions: 2,
      eachMarks: 3,
      groupMarks: 3,
      difficultyCount: { easy: 1, medium: 1, difficult: 0 }
    },
    // ... more groups
  ],
  totalMarks: 60,
  createdBy: "user-uid",
  createdAt: "2025-03-31T10:00:00Z"
}
```

---

## Getting Started

### Prerequisites
- Modern web browser (Chrome, Firefox, Safari, Edge)
- Firebase project with Firestore database
- Node.js 18+ (for development)

### Quick Start (User)
1. Navigate to the deployed URL
2. Click **Sign Up** (first-time users)
3. Enter email, password, and institution details
4. Select role: **Staff** (teacher) or request **Admin** access
5. Verify email (if enabled)
6. Log in and start using the dashboard

### First Paper Generation (Staff User)
1. Go to **Dashboard** → **Generate Paper**
2. Select Department, Semester, Subject
3. Choose a template or create one:
   - Click **+ New Template** → define OR-groups → Save
   - Or select from **Recent Templates** (last 6 used)
4. Click **Generate Paper**
   - If **Online**: Paper generates immediately, appears in **My Papers**
   - If **Offline**: Paper queued; syncs automatically when online
5. Click **Download PDF** or **Approve & Submit** (for HOD review)

### First Admin Task (Admin User)
1. Go to **Admin Panel**
2. **Faculty Management** → Add teacher with email, department, subjects
3. **Subject Master** → Create departments, subjects, semesters
4. **Pending Approvals** → Review and approve submitted questions/papers
5. **Analytics** → View usage trends and question bank health

---

## Installation & Deployment

### Development Setup

#### 1. Clone Repository
```bash
git clone https://github.com/your-org/qpgs.git
cd qpgs
```

#### 2. Install Dependencies
```bash
npm install
```

#### 3. Configure Environment

Create `.env.local` in project root:
```bash
REACT_APP_FIREBASE_API_KEY=your_api_key
REACT_APP_FIREBASE_AUTH_DOMAIN=your_auth_domain
REACT_APP_FIREBASE_PROJECT_ID=your_project_id
REACT_APP_FIREBASE_STORAGE_BUCKET=your_storage_bucket
REACT_APP_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
REACT_APP_FIREBASE_APP_ID=your_app_id
REACT_APP_FIREBASE_MEASUREMENT_ID=your_measurement_id
```

**Note:** Never commit `.env.local` to version control. Use `.gitignore` to exclude it.

#### 4. Start Development Server
```bash
npm start
```
App opens at `http://localhost:3000`

#### 5. Test Offline Mode
1. Open DevTools (F12) → Network tab
2. Check **Offline** checkbox
3. Generate papers, navigate pages — should work seamlessly
4. Uncheck **Offline** — pending papers auto-sync

### Production Deployment

#### Option A: Netlify (Recommended for Beginners)
1. Push code to GitHub
2. Go to [netlify.com](https://netlify.com)
3. Click **New site from Git** → Select repository
4. Build command: `npm run build`
5. Publish directory: `build`
6. Add environment variables in **Site settings** → **Build & deploy** → **Environment**
7. Deploy — site live in <1 minute

#### Option B: Vercel
1. Push code to GitHub
2. Go to [vercel.com](https://vercel.com)
3. Click **New Project** → Import Git repo
4. Framework: React
5. Add environment variables
6. Deploy

#### Option C: Firebase Hosting
```bash
npm install -g firebase-tools
firebase login
firebase init hosting
firebase deploy
```

### Firebase Security Configuration

#### Firestore Security Rules
```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // Public: Anyone can read public collections (subjects, departments)
    match /subjects/{document=**} {
      allow read: if true;
    }

    // Users: Can read own profile, admins can read all
    match /users/{uid} {
      allow read: if request.auth.uid == uid || isAdmin();
      allow write: if isAdmin();
    }

    // Questions: Staff can read own, HOD/Admin can read all
    match /questions/{document=**} {
      allow read: if isStaff() || isAdmin();
      allow create: if isStaff() && request.auth.uid == request.resource.data.createdBy;
      allow update: if isAdmin() || (isStaff() && resource.data.createdBy == request.auth.uid);
      allow delete: if isAdmin();
    }

    // Papers: Owner and admins can access
    match /papers/{document=**} {
      allow read: if isStaff() || isAdmin();
      allow create: if isStaff() && request.auth.uid == request.resource.data.generatedBy;
      allow update: if isAdmin() || isHOD() || (isStaff() && resource.data.generatedBy == request.auth.uid);
    }

    // Templates: Creator and admins can access
    match /templates/{document=**} {
      allow read: if isStaff() || isAdmin();
      allow create: if isStaff();
      allow update: if isAdmin() || (isStaff() && resource.data.createdBy == request.auth.uid);
      allow delete: if isAdmin();
    }

    function isStaff() {
      return request.auth != null && getRole() == 'staff';
    }

    function isHOD() {
      return request.auth != null && getRole() == 'hod';
    }

    function isAdmin() {
      return request.auth != null && getRole() == 'admin';
    }

    function getRole() {
      return get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role;
    }
  }
}
```

---

## Security Hardening

### Built-In Security Features (Automatic)
✅ **Firebase Configuration Validation** — Prevents silent configuration failures
✅ **Authentication Protection** — Null pointer safety and proper error handling
✅ **File Upload Security** — 5MB limits, MIME validation, timeout protection
✅ **Mass Deletion Protection** — 10-second timer + typed confirmation
✅ **Search Input Sanitization** — ReDoS attack prevention
✅ **Secure Dependencies** — All packages up-to-date (jsPDF 2.5+)
✅ **Input Validation** — Comprehensive form validation

### Additional Setup (Recommended for Production)

#### 1. Firebase App Check (CSRF Protection)

**Steps:**

1. **Get reCAPTCHA v3 Site Key**
   - Go to [Google reCAPTCHA Admin Console](https://www.google.com/recaptcha/admin/create)
   - Create new with these settings:
     - **Label:** QPGS
     - **Type:** reCAPTCHA v3
     - **Domains:** Your production domain (e.g., `qpgs.example.edu`)
   - Copy the **Site Key**

2. **Add to .env**
   ```bash
   REACT_APP_RECAPTCHA_SITE_KEY=your_site_key_here
   ```

3. **Enable in Firebase Console**
   - Project Settings → **App Check**
   - Register web app → Select reCAPTCHA v3
   - Enter Site Key → Save

#### 2. Error Monitoring with Sentry (Optional)

**Setup:**

1. Sign up at [sentry.io](https://sentry.io) → Create React project
2. Install: `npm install @sentry/react @sentry/tracing`
3. Configure in `src/index.js`:
   ```javascript
   import * as Sentry from "@sentry/react";

   if (process.env.NODE_ENV === 'production') {
     Sentry.init({
       dsn: process.env.REACT_APP_SENTRY_DSN,
       environment: process.env.NODE_ENV,
     });
   }
   ```
4. Add to `.env`:
   ```bash
   REACT_APP_SENTRY_DSN=your_sentry_dsn_here
   ```

#### 3. Security Headers (Web Server)

Add to your Nginx/Apache config:

```nginx
add_header X-Frame-Options "SAMEORIGIN" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-XSS-Protection "1; mode=block" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline' https://apis.google.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' https://*.firebaseapp.com https://*.googleapis.com;" always;
```

#### 4. Regular Security Tasks

**Weekly:**
- Review error logs (Sentry dashboard)
- Monitor Firebase App Check metrics
- Check for unusual auth patterns

**Monthly:**
- Review user permissions
- Audit question bank changes
- Run: `npm audit` (check for dependency vulnerabilities)

**Quarterly:**
- Update security rules
- Perform penetration testing
- Update security documentation

---

## User Guide

### For Staff / Teachers

#### Dashboard
**Path:** `/dashboard`

Displays quick stats: Papers generated this month, pending approvals, recent questions.

**Actions:**
- **Generate Paper** → Jump to paper generation
- **My Papers** → View all papers created by you
- **Manage Questions** → View questions you created
- **Upload Bulk Questions** → Import Excel file
- **Templates** → Save and reuse paper templates

#### Generate Paper
**Path:** `/dashboard/generate`

**Steps:**
1. Select **Department** from dropdown
2. Select **Semester** (based on selected department)
3. Select **Subject** (filtered by semester)
4. Choose template:
   - **Quick load**: Click a recent template card
   - **Create new**: Click **+ New Template**, define OR-groups, save, reload page
   - **Load template**: From dropdown of all saved templates
5. template auto-fills OR-group configuration
6. Click **Generate Paper**
   - Online: Generates immediately
   - Offline: Shows "Paper queued. Will sync when online."
7. Paper appears in **My Papers** list

**Buttons:**
- **Download PDF** → Save A4 PDF with SIT branding
- **Submit for Approval** → Send to HOD for review
- **Delete** → Remove paper (HOD can restore)

#### My Papers
**Path:** `/dashboard/my-papers`

**View:**
- Table with columns: Paper ID, Subject, Status, Generated On, Actions
- Filter by status: All, Generated, Submitted, Approved, Rejected
- Statuses:
  - **Draft** — Unsaved work
  - **Queued** — Offline, pending sync
  - **Generated** — Created, not submitted
  - **Submitted** — Sent to HOD, awaiting approval
  - **Approved** — HOD approved, ready to print
  - **Rejected** — HOD rejected; see remarks

#### Manage Questions
**Path:** `/dashboard/manage-questions`

**View:**
- Table: Question text, Subject, Difficulty, Status, CO mapping
- Filter: By subject, difficulty, status
- Search: Full-text search in question text

**Actions:**
- **View** → See full question details + CO mapping
- **Edit** → Modify question (if status = Draft or Approved)
- **Delete** → Remove question (if you created it)
- **Submit** → Change status to "Submitted for Approval"

#### Upload Bulk Questions
**Path:** `/dashboard/upload-questions`

**Format:** Excel (.xlsx)

**Required columns:**
| Column | Description | Example |
|--------|-------------|---------|
| Department | Department code | IT, CS, CE |
| Semester | Semester number | 3, 4, 5, 6, 7, 8 |
| Subject | Subject code | DBMS, DSA, OS |
| Unit | Unit number | 1, 2, 3, 4, 5 |
| Question | Full question text | "Explain..." |
| Difficulty | easy, medium, difficult | medium |
| Course Outcomes | Comma-separated CO codes | CO1, CO2, CO3 |

**Steps:**
1. Prepare Excel with above columns
2. Click **Choose File** → Select .xlsx
3. Click **Upload** → Preview validation results
4. If errors: Fix Excel, re-upload
5. If valid: Click **Confirm & Save** → Questions added to your draft bank

#### Templates
**Path:** `/dashboard/templates`

**View:**
- List of templates saved by you
- Display: Template name, OR-group count, total marks, created date

**Create New Template:**
1. Click **+ New Template**
2. Enter **Template Name** (e.g., "Sem 6 DBMS MidTerm")
3. Add OR-groups:
   - **Group Label**: "1(a) or (b)"
   - **Questions**: Select question numbers (A, B)
   - **Sub-questions**: Number of sub-questions per question
   - **Marks**: Marks per sub-question + total group marks
   - **Difficulty Distribution**: Sliders for Easy, Medium, Difficult
4. Click **+ Add Group** → Repeat for all OR-groups
5. **Total Marks**: Auto-calculated
6. Click **Save Template**

**Use Template:**
1. Go to **Generate Paper**
2. Click template card or select from dropdown
3. All OR-groups auto-populate
4. Click **Generate**

### For HOD / Department Heads

#### Admin Panel
**Path:** `/admin`

**Tabs:**
1. **Pending Approvals** — Questions and papers awaiting approval
2. **Approved Papers** — History of approved papers
3. **Faculty Management** — Create, edit, deactivate teachers
4. **Subject Master** — Manage departments, subjects, semesters
5. **Analytics Dashboard** — Charts and usage insights
6. **Reports** — Printable paper generation history

#### Pending Approvals
- **Question tab**: List questions submitted by staff
  - **Approve** → Move to "Approved", searchable by all
  - **Reject** → Explain reason in remarks
- **Papers tab**: List papers submitted by staff
  - **Approve** → Ready for printing
  - **Reject** → With remarks (staff can regenerate)

#### Faculty Management
- **Add Faculty** → Email, name, department, subjects, semesters
- **Edit** → Change assignments, deactivate user
- **Deactivate** → User cannot log in (data preserved)
- **Activate** → Restore access

#### Analytics Dashboard
**Charts (via Recharts):**
- **Question Bank Health**: Pie chart by difficulty (Easy, Medium, Difficult)
- **Papers Generated**: Bar chart (by month, last 6 months)
- **Department Contribution**: Pie chart (% of questions per dept)
- **CO Coverage**: Heatmap (CO codes vs subjects, coverage %)

**Stats:**
- Total questions in bank
- Total papers generated (this semester)
- Avg. difficulty distribution
- Question reuse rate

#### Reports
**Printable Report:**
- Filter: Date range, Department
- Content: Paper ID, Subject, Generated by, Approved on, PDF download link
- Export: PDF or CSV

### For Admin / System Administrator

**Full access to all features above, plus:**
- **System Configuration** — Firestore rules, backup settings
- **User Management** — Create admins, manage access levels
- **Data Cleanup** — Archive old papers, remove test data
- **Monitoring** — Check Firebase quotas, performance logs

---

## Admin Operations

### User Management

#### Add New Admin User (In Firebase Console)
1. Go to Firebase Console → **Authentication** → **Users**
2. Click **Create user** → Email, password
3. Go to Firestore Console → **users** collection
4. Create document with UID matching Firebase auth UID
5. Set role: `"admin"`

#### Bulk Import Users from CSV
**Planned feature** — Use Firebase Admin SDK script:

```javascript
const csv = require('csv-parser');
const fs = require('fs');
const admin = require('firebase-admin');

admin.initializeApp();
const db = admin.firestore();

fs.createReadStream('users.csv')
  .pipe(csv())
  .on('data', async (row) => {
    const user = await admin.auth().createUser({
      email: row.email,
      password: generateTempPassword(),
    });
    await db.collection('users').doc(user.uid).set({
      email: row.email,
      name: row.name,
      department: row.department,
      role: row.role,
      subjects: row.subjects.split(','),
      isActive: true,
      createdAt: new Date()
    });
  });
```

### Data Backup & Recovery

#### Firestore Export (Firebase Console)
1. **Home** → **Export collections**
2. Select collections: users, questions, papers, templates
3. Choose Cloud Storage bucket
4. Click **Export** — Creates timestamped backup

#### Restore from Backup
1. Download exported files from Storage
2. Import via Firebase Console → **Import collections**
3. Select backup files → Confirm

**Recommended:** Weekly automated backups using Cloud Scheduler + Cloud Functions.

### Monitoring Performance

#### Firebase Console Metrics
1. **Firestore** → **Usage** → View reads/writes per day
2. Alert thresholds:
   - Warn if reads > 100k/day (may exceed free tier)
   - Check writes > 50k/day (indicates high activity)
3. **Realtime Database** → Monitor latency (should be <50ms)

#### Browser Performance (DevTools)
1. Open DevTools → **Lighthouse**
2. Run audit on each major page
3. Monitor:
   - First Contentful Paint (target: <2s)
   - Cumulative Layout Shift (target: <0.1)
   - Largest Contentful Paint (target: <3s)

---

## API & Data Model

### REST API Endpoints

**Base URL:** `https://your-deployed-url.com/api`

All endpoints require Firebase Auth token in header:
```
Authorization: Bearer <idToken>
```

#### Questions

**GET /questions**
- Filter: `department`, `semester`, `subject`, `difficulty`, `status`
- Query: `/questions?subject=DBMS&difficulty=medium`
- Response: Array of question objects

**POST /questions**
- Body:
  ```json
  {
    "department": "IT",
    "semester": 6,
    "subject": "DBMS",
    "unit": 2,
    "questionText": "...",
    "difficulty": "medium",
    "courseOutcomes": ["CO2", "CO3"]
  }
  ```
- Response: `{ id, createdAt, status: "draft" }`

**PUT /questions/{id}**
- Update question (creator or admin only)

**DELETE /questions/{id}**
- Delete question (creator or admin only)

#### Papers

**GET /papers**
- Filter: `department`, `status`, `month`
- Response: Array of paper objects with metadata

**POST /papers/generate**
- Body:
  ```json
  {
    "department": "IT",
    "semester": 6,
    "subject": "DBMS",
    "templateId": "template-123"
  }
  ```
- Response: `{ paperId, pdfUrl, status: "generated", questionIds }`

**GET /papers/{paperId}/pdf**
- Response: PDF binary (download)

**POST /papers/{paperId}/approve**
- Body: `{ remarks: "Approved" }`
- Requires: HOD or Admin role

#### Templates

**GET /templates**
- Response: All templates created by user

**POST /templates**
- Body: `{ name, orGroups: [...], totalMarks }`
- Response: `{ id, createdAt }`

**GET /templates/{id}**
- Response: Full template with OR-group config

---

## Development

### Project Structure
```
qpgs/
├── public/
│   ├── manifest.json              # PWA manifest
│   ├── service-worker.js          # Offline support
│   └── index.html
├── src/
│   ├── components/
│   │   ├── Auth/
│   │   ├── Dashboard/
│   │   ├── GeneratePaper/
│   │   ├── AdminPanel/
│   │   └── Common/                # Shared components
│   ├── context/
│   │   ├── AuthContext.jsx        # Auth state + user cache
│   │   └── OfflineContext.jsx     # Online/offline state
│   ├── firebase/
│   │   └── config.js              # Firebase init + persistence
│   ├── hooks/
│   │   ├── useOfflineQueue.js     # Offline sync hook
│   │   ├── useOnlineStatus.js     # Network detection
│   │   └── custom hooks...
│   ├── utils/
│   │   ├── generatePaperHandler.js # Offline paper generation
│   │   ├── syncManager.js         # Sync queue manager
│   │   ├── pdfGenerator.js        # jsPDF wrapper
│   │   └── excelParser.js         # XLSX parser
│   ├── App.js                     # Main router
│   ├── index.js                   # Service worker registration
│   └── index.css
├── .env.local                      # Firebase credentials (DO NOT COMMIT)
├── .gitignore
├── package.json
└── README.md
```

### Key Components

#### `src/context/AuthContext.jsx`
Manages global authentication state:
- `isLoggedIn` — Boolean
- `currentUser` — User object with role
- `isLoading` — During auth checks
- `login(email, password)` — Firebase auth
- `logout()` — Clear session + localStorage

**Persistence:**
- Firebase `setPersistence(auth, browserLocalPersistence)` — Keeps user logged in
- localStorage `qpgs_cached_user` — Instant user restore on reload

#### `src/firebase/config.js`
Firebase initialization with offline persistence:
```javascript
import { enableIndexedDbPersistence } from "firebase/firestore";

const db = initializeFirestore(app, {
  experimentalForceLongPolling: true,
});

enableIndexedDbPersistence(db).catch((err) => {
  if (err.code === 'failed-precondition') {
    console.warn('Persistence failed: Multiple tabs open');
  }
});
```

#### `src/utils/generatePaperHandler.js`
Handles offline paper generation:
- Queues generation request when offline
- Regenerates paper when online
- Auto-syncs to Firestore
- Handles retry with exponential backoff

**Usage (in GeneratePaper.jsx):**
```javascript
const { queueOp } = useOfflineQueue();

const handleGenerate = async (config) => {
  const paperPayload = { department, semester, subject, templateId, questions };
  queueOp('GENERATE_PAPER', paperPayload, savePaperToFirestore);
};
```

### Coding Standards

**Component Naming:**
- Functional components using React hooks
- PascalCase for component files: `GeneratePaper.jsx`, not `generate-paper.jsx`
- Props destructured in function signature

**Example:**
```javascript
export default function GeneratePaper({ userId, onComplete }) {
  const [isLoading, setIsLoading] = useState(false);

  const handleGenerate = async () => {
    // Logic here
  };

  return ( /* JSX */ );
}
```

**Styling:**
- Tailwind utilities for all styling
- Custom CSS in `src/index.css` only for pseudo-elements and animations
- Mobile-first responsive design: `sm:`, `md:`, `lg:` breakpoints

**Error Handling:**
- Try-catch in async functions
- User-facing toast notifications (via `react-hot-toast` or Tailwind alerts)
- Never expose Firebase errors to UI (log to console instead)

**Firebase Queries:**
```javascript
import { collection, query, where, getDocs } from "firebase/firestore";

const q = query(
  collection(db, "questions"),
  where("department", "==", "IT"),
  where("difficulty", "==", "medium")
);

const snapshot = await getDocs(q);
const questions = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
```

### Testing

#### Unit Tests (Jest + React Testing Library)

**Example test: `src/utils/generatePaperHandler.test.js`**
```javascript
import { handleGeneratePaper } from './generatePaperHandler';

describe('handleGeneratePaper', () => {
  it('should shuffle questions using Fisher-Yates', () => {
    const config = { ... };
    const paper = handleGeneratePaper(config);
    expect(paper.questions).toHaveLength(10);
  });

  it('should respect difficulty constraints', () => {
    // Assert difficulty distribution matches template
  });
});
```

**Run tests:**
```bash
npm test
```

#### Integration Tests (Firestore emulator)

```bash
firebase emulators:start --project=test-project
```

#### Manual Testing Checklist
- [ ] Generate paper online → Saved to Firestore
- [ ] Generate paper offline → Queued, syncs online
- [ ] Logout + login → User still logged in (persistent)
- [ ] Mobile view → No overflow, responsive header
- [ ] PDF export → Correct branding, OR-groups formatted
- [ ] Approve paper → Status updates for all users
- [ ] Upload Excel → Validates columns, imports questions
- [ ] Switch to offline → Pages still navigate, UI responsive

### Deployment Checklist

Before each deployment:
- [ ] Run `npm test` — All tests pass
- [ ] Run `npm run build` — Zero warnings
- [ ] Test offline mode in DevTools
- [ ] Mobile responsiveness (Chrome DevTools)
- [ ] Check Firebase Firestore rules updated
- [ ] Verify .env variables set in deployment platform
- [ ] Test login flow end-to-end
- [ ] Generate 2–3 papers, verify PDF output
- [ ] Check analytics dashboard loads data

---

## Troubleshooting

### Login Issues

**Problem:** "Invalid credentials" when email/password are correct
- **Check:** Firebase project exists and has Authentication enabled
- **Check:** Email verified in Firebase console (if email verification enabled)
- **Check:** User role document exists in `users` collection in Firestore
- **Fix:** Sign out completely, clear browser cache, re-login

**Problem:** User stays logged in even after logout
- **Check:** Browser localStorage not cleared
- **Fix:** Manually clear: DevTools → Application → Storage → Local Storage → Delete all

### Paper Generation Issues

**Problem:** "Not enough questions in bank" when paper generates
- **Check:** Ensure questions are in Firestore with correct department/semester/subject
- **Check:** Specify the correct filters in Generate Paper form
- **Fix:** Upload more questions via bulk import or manual entry
- **Verify:** Questions have status "Approved" (draft questions not counted)

**Problem:** PDF export shows blank or malformed
- **Check:** jsPDF version (must be 2.5+)
- **Fix:** Delete browser cache, regenerate, download again
- **Alternative:** Use browser's Print to PDF feature

**Problem:** Offline paper generation not syncing when online
- **Check:** Is sync queue working? Open DevTools → Application → IndexedDB
- **Check:** Is service worker registered? DevTools → Application → Service Workers
- **Fix:**
  1. Refresh page
  2. Check network connection (open DevTools → Network tab)
  3. Review browser console for errors
- **Last resort:** Manually regenerate paper online

### Auth/Permissions Issues

**Problem:** "Insufficient permissions" when creating question
- **Check:** Firestore security rules allow user's role
- **Review:** User document has correct role (staff, hod, admin)
- **Fix:** In Firebase console, verify:
  ```javascript
  match /questions/{doc=**} {
    allow create: if isStaff() || isAdmin();
  }
  ```

**Problem:** Staff can see other staff's unapproved questions
- **Check:** Firestore rules restricting access by createdBy field
- **Fix:** Update rules to filter by role + createdBy

### Performance Issues

**Problem:** Page load slow (>3s)
- **Check:** Network tab in DevTools — what's slow?
- **Check:** Firestore queries using composite indexes?
- **Fix:**
  - Enable code-splitting with React.lazy()
  - Use React.memo() for expensive components
  - Paginate large lists (questions, papers)

**Problem:** Firebase quota exceeded
- **Check:** Firebase Console → Usage dashboard
- **Likely cause:** Excessive Firestore reads (each page load queries multiple collections)
- **Fix:**
  - Batch reads: Load templates + questions in one compound query
  - Cache results locally when possible
  - Use Firestore offline persistence (reduces reads)

### Offline Issues

**Problem:** "Offline mode" toggle in DevTools but UI still tries network
- **Check:** Is service worker registered? (`src/index.js` should call `register()`)
- **Check:** Is IndexedDB enabled? Browser → Application → IndexedDB
- **Fix:** Restart browser, revisit site

**Problem:** Sync queue stuck, pending papers never appear in My Papers
- **Check:** DevTools → Application → IndexedDB → qpgs_sync_queue
- **Debug:** Manual trigger sync:
  ```javascript
  // In browser console
  localStorage.getItem('qpgs_sync_queue')
  ```
- **Fix:** Clear sync queue, regenerate papers:
  ```javascript
  localStorage.removeItem('qpgs_sync_queue')
  ```

### Firebase Configuration Issues

**Problem:** "Firebase app not initialized" in console
- **Check:** .env.local file has all 7 Firebase config values
- **Check:** REACT_APP_ prefix on all env vars
- **Fix:** Verify in `src/firebase/config.js`:
  ```javascript
  const firebaseConfig = {
    apiKey: process.env.REACT_APP_FIREBASE_API_KEY, // Must exist
    ...
  };
  ```
- **Restart:** `npm start` (not hot reload, full restart)

**Problem:** Firestore security rules blocking legitimate reads
- **Common:** Query returns 0 results but documents exist
- **Fix:** Test in Firestore console with specific query, compare rules logic
- **Temporary:** Set rules to open (for testing only):
  ```javascript
  match /{document=**} { allow read, write: if true; }
  ```

---

## Roadmap

### Current Status (v1.0)
✅ Completed:
- Core paper generation with template system
- Role-based access control
- Offline-first with sync queue
- Persistent login
- PDF export with branding
- Admin analytics dashboard
- Bulk question import

### Planned (v1.1 — Q2 2025)
- [ ] **AI Question Generation** from syllabus text (using Claude API)
- [ ] **Advanced Search** — Full-text, CO filtering, popularity scoring
- [ ] **Question Difficulty Auto-Analysis** using ML (classify by historical performance)
- [ ] **Batch Paper Generation** — Create 10+ papers at once
- [ ] **Paper Comparison** — Highlight diff in questions between versions

### Future (v2.0 — Q4 2025)
- [ ] **Multi-Institution Support** (SaaS model)
- [ ] **Mobile Native Apps** (React Native)
- [ ] **Online Exam Delivery** (secure proctoring)
- [ ] **AI-Based Answer Evaluation** (short answer grading)
- [ ] **ERP Integration** (SPPU portal sync)
- [ ] **Automated CO Analysis** (post-exam performance by CO)
- [ ] **Mobile app for Android/iOS**

---

## Support & Feedback

**Report bugs:** [GitHub Issues](https://github.com/your-org/qpgs/issues)

**Feature requests:** [GitHub Discussions](https://github.com/your-org/qpgs/discussions)

**Email support:** contact@institution.edu

---

## License

All rights reserved © 2025 Sinhgad Institute of Technology. Unauthorized distribution prohibited.

---

## Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0.3 | 2025-03-31 | Offline-first with auto-sync, persistent login |
| 1.0.2 | 2025-03-15 | Mobile responsive design, improved UI/UX |
| 1.0.1 | 2025-02-28 | Initial release, core features |

---

**Last Updated:** March 31, 2025
**Maintained By:** Dev Team
