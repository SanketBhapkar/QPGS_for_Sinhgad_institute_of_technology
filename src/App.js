import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { lazy, Suspense, useEffect } from "react";
import ErrorBoundary from "./ErrorBoundary";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { UpdateNotifier } from "./components/UpdateNotifier";
import { initSyncManager, registerOperationHandler } from "./utils/syncManager";
import { handleGeneratePaperOfflineSync } from "./utils/generatePaperHandler"; // 📱 PWA: Offline paper generation
import { handleDeletePaperOfflineSync, handleUpdateProfileOfflineSync, handleUpdateSettingsOfflineSync } from "./utils/offlineHandlers"; // 📱 PWA: Offline handlers

// Public (keep eagerly loaded — small & needed on first paint)
import Landing  from "./pages/Landing/Landing";
import Login    from "./pages/Login/Login";
import Register from "./pages/Register/Register";

// Lazy-loaded public pages
const About   = lazy(() => import("./pages/About/About"));
const Contact = lazy(() => import("./pages/Contact/Contact"));

// Lazy-loaded teacher pages
const TeacherLayout   = lazy(() => import("./teacher/Layout/TeacherLayout"));
const Dashboard       = lazy(() => import("./teacher/Dashboard/Dashboard"));
const GeneratePaper   = lazy(() => import("./teacher/GeneratePaper/GeneratePaper"));
const MyPapers        = lazy(() => import("./teacher/MyPapers/MyPapers"));
const ManageQuestions = lazy(() => import("./teacher/Questions/ManageQuestions"));
const UploadQuestions = lazy(() => import("./teacher/Questions/UploadQuestions"));
const ViewQuestions   = lazy(() => import("./teacher/Questions/ViewQuestions"));
const MySubmissions   = lazy(() => import("./teacher/MySubmissions/MySubmissions"));
const Templates       = lazy(() => import("./teacher/templates/Templates"));
const Subjects        = lazy(() => import("./teacher/Subjects/Subjects"));
const TeacherSettings = lazy(() => import("./teacher/settings/Teachersettings"));
const SyllabusAI      = lazy(() => import("./teacher/SyllabusAI/SyllabusAI"));

// Lazy-loaded admin pages
const AdminLayout          = lazy(() => import("./admin/Layout/AdminLayout"));
const AdminDashboard       = lazy(() => import("./admin/Dashboard/AdminDashboard"));
const ManageFaculty        = lazy(() => import("./admin/ManageFaculty/ManageFaculty"));
const ApproveQuestions     = lazy(() => import("./admin/ApproveQuestions/ApproveQuestions"));
const AdminManageQuestions = lazy(() => import("./admin/ManageQuestions/ManageQuestions"));
const Analytics            = lazy(() => import("./admin/Analytics/Analytics"));
const Reports              = lazy(() => import("./admin/Reports/Reports"));
const Settings             = lazy(() => import("./admin/Settings/Settings"));
const ApprovePapers        = lazy(() => import("./admin/ApprovePapers/ApprovePapers"));
const SubjectsManagement   = lazy(() => import("./admin/SubjectsManagement/SubjectsManagement"));

const PageSpinner = () => (
  <div style={{ minHeight:"100vh", background:"#060d1f", display:"flex", alignItems:"center", justifyContent:"center" }}>
    <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:"14px" }}>
      <div style={{ width:"36px", height:"36px", border:"3px solid rgba(99,102,241,0.3)", borderTop:"3px solid #6366f1", borderRadius:"50%", animation:"spin 0.8s linear infinite" }} />
      <p style={{ color:"#475569", fontSize:"14px", fontFamily:"sans-serif" }}>Loading…</p>
    </div>
    <style>{`@keyframes spin { to { transform:rotate(360deg); } }`}</style>
  </div>
);

function TeacherPage({ component: C }) {
  return <Suspense fallback={<PageSpinner />}><TeacherLayout><C /></TeacherLayout></Suspense>;
}
function AdminPage({ component: C }) {
  return <Suspense fallback={<PageSpinner />}><AdminLayout><C /></AdminLayout></Suspense>;
}

function ProtectedRoute({ children, allowedRoles }) {
  const auth     = useAuth();
  const location = useLocation();

  // Critical fix: Null check for authentication context
  if (!auth) {
    if (process.env.NODE_ENV === 'development') console.error("❌ Authentication system unavailable - AuthContext not properly initialized");
    return (
      <Navigate
        to="/login"
        state={{
          from: location,
          error: "Authentication system unavailable. Please refresh the page."
        }}
        replace
      />
    );
  }

  if (auth.loading) return <PageSpinner />;

  if (!auth.uid)      return <Navigate to="/login" state={{ from: location }} replace />;
  if (!auth.isActive) return (
    <div style={{ minHeight:"100vh", background:"#060d1f", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", fontFamily:"sans-serif", color:"#e2e8f0", gap:"12px" }}>
      <div style={{ fontSize:"48px" }}>🔒</div>
      <h2 style={{ margin:0 }}>Account Deactivated</h2>
      <p style={{ color:"#64748b" }}>Contact your admin.</p>
    </div>
  );
  if (!allowedRoles.includes(auth.role)) return <Navigate to="/dashboard" replace />;

  return children;
}

function NotFound() {
  const auth     = useAuth();
  const navigate = useNavigate();

  // Critical fix: Null check for authentication context
  const isAdmin  = auth?.role === "admin" || auth?.role === "hod";
  const home     = !auth?.uid ? "/" : isAdmin ? "/admin" : "/dashboard";

  return (
    <div style={{ minHeight:"100vh", background:"#060d1f", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", color:"#e2e8f0", fontFamily:"sans-serif", gap:"16px" }}>
      <div style={{ fontSize:"64px" }}>🔭</div>
      <h1 style={{ margin:0, fontSize:"28px", fontWeight:"800" }}>404 — Page Not Found</h1>
      <p style={{ color:"#64748b", margin:0 }}>The page you're looking for doesn't exist.</p>
      <button
        onClick={() => navigate(home)}
        style={{ padding:"12px 28px", background:"linear-gradient(135deg,#6366f1,#8b5cf6)", borderRadius:"10px", color:"#fff", fontWeight:"700", border:"none", cursor:"pointer", fontSize:"14px", boxShadow:"0 4px 16px rgba(99,102,241,0.4)" }}>
        Go to {!auth?.uid ? "Home" : isAdmin ? "Admin Panel" : "Dashboard"}
      </button>
    </div>
  );
}

const STAFF = ["staff", "hod", "admin"];
const ADMIN  = ["admin", "hod"];

function AppRoutes() {
  return (
    <Suspense fallback={<PageSpinner />}>
      <Routes>
        {/* ── Public ── */}
        <Route path="/"         element={<Landing />} />
        <Route path="/about"    element={<About />} />
        <Route path="/contact"  element={<Contact />} />
        <Route path="/login"    element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* ── Teacher / Staff ── */}
        <Route path="/dashboard"        element={<ProtectedRoute allowedRoles={STAFF}><TeacherPage component={Dashboard} /></ProtectedRoute>} />
        <Route path="/generate-paper"   element={<ProtectedRoute allowedRoles={STAFF}><TeacherPage component={GeneratePaper} /></ProtectedRoute>} />
        <Route path="/my-papers"        element={<ProtectedRoute allowedRoles={STAFF}><TeacherPage component={MyPapers} /></ProtectedRoute>} />
        <Route path="/manage-questions" element={<ProtectedRoute allowedRoles={STAFF}><TeacherPage component={ManageQuestions} /></ProtectedRoute>} />
        <Route path="/upload-questions" element={<ProtectedRoute allowedRoles={STAFF}><TeacherPage component={UploadQuestions} /></ProtectedRoute>} />
        <Route path="/view-questions"   element={<ProtectedRoute allowedRoles={STAFF}><TeacherPage component={ViewQuestions} /></ProtectedRoute>} />
        <Route path="/my-submissions"   element={<ProtectedRoute allowedRoles={STAFF}><TeacherPage component={MySubmissions} /></ProtectedRoute>} />
        <Route path="/templates"        element={<ProtectedRoute allowedRoles={STAFF}><TeacherPage component={Templates} /></ProtectedRoute>} />
        <Route path="/subjects"         element={<ProtectedRoute allowedRoles={STAFF}><TeacherPage component={Subjects} /></ProtectedRoute>} />
        <Route path="/settings"         element={<ProtectedRoute allowedRoles={STAFF}><TeacherPage component={TeacherSettings} /></ProtectedRoute>} />
        <Route path="/syllabus-ai"      element={<ProtectedRoute allowedRoles={STAFF}><TeacherPage component={SyllabusAI} /></ProtectedRoute>} />

        {/* ── Admin ── */}
        <Route path="/admin"                    element={<ProtectedRoute allowedRoles={ADMIN}><AdminPage component={AdminDashboard} /></ProtectedRoute>} />
        <Route path="/admin/manage-faculty"     element={<ProtectedRoute allowedRoles={ADMIN}><AdminPage component={ManageFaculty} /></ProtectedRoute>} />
        <Route path="/admin/approve-questions"  element={<ProtectedRoute allowedRoles={ADMIN}><AdminPage component={ApproveQuestions} /></ProtectedRoute>} />
        <Route path="/admin/manage-questions"   element={<ProtectedRoute allowedRoles={ADMIN}><AdminPage component={AdminManageQuestions} /></ProtectedRoute>} />
        <Route path="/admin/analytics"          element={<ProtectedRoute allowedRoles={ADMIN}><AdminPage component={Analytics} /></ProtectedRoute>} />
        <Route path="/admin/reports"            element={<ProtectedRoute allowedRoles={ADMIN}><AdminPage component={Reports} /></ProtectedRoute>} />
        <Route path="/admin/settings"           element={<ProtectedRoute allowedRoles={ADMIN}><AdminPage component={Settings} /></ProtectedRoute>} />
        <Route path="/admin/approve-papers"     element={<ProtectedRoute allowedRoles={ADMIN}><AdminPage component={ApprovePapers} /></ProtectedRoute>} />
        <Route path="/admin/subjects-management" element={<ProtectedRoute allowedRoles={ADMIN}><AdminPage component={SubjectsManagement} /></ProtectedRoute>} />

        {/* ── 404 ── */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
          <UpdateNotifier />
          <OfflineIndicator />
          <SyncInitializer />
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

// Initialize PWA sync on app load
function SyncInitializer() {
  useEffect(() => {
    initSyncManager();
    // 📱 PWA: Register handlers for offline operations
    registerOperationHandler('GENERATE_PAPER', handleGeneratePaperOfflineSync);
    registerOperationHandler('DELETE_PAPER', handleDeletePaperOfflineSync);
    registerOperationHandler('UPDATE_PROFILE', handleUpdateProfileOfflineSync);
    registerOperationHandler('UPDATE_SETTINGS', handleUpdateSettingsOfflineSync);
  }, []);

  return null;
}