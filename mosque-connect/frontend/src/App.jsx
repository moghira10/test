import { Routes, Route, Link, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './api/AuthContext.jsx';
import Home from './pages/Home.jsx';
import MosqueDetail from './pages/MosqueDetail.jsx';
import AdminLogin from './pages/AdminLogin.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import SuperAdminDashboard from './pages/SuperAdminDashboard.jsx';
import ResetPassword from './pages/ResetPassword.jsx';

function RequireRole({ role, children }) {
  const { admin, ready } = useAuth();
  if (!ready) return null;
  if (!admin) return <Navigate to="/admin/login" replace />;
  if (admin.role !== role) return <Navigate to="/" replace />;
  return children;
}

function Header() {
  const { admin, logout } = useAuth();
  return (
    <header className="bg-brand-700 text-white">
      <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
        <Link to="/" className="text-lg font-semibold">
          🕌 Mosque Connect
        </Link>
        <nav className="flex items-center gap-3 text-sm">
          {!admin && (
            <Link to="/admin/login" className="hover:underline">
              Admin login
            </Link>
          )}
          {admin?.role === 'mosque_admin' && (
            <Link to="/admin" className="hover:underline">
              Dashboard
            </Link>
          )}
          {admin?.role === 'super_admin' && (
            <Link to="/superadmin" className="hover:underline">
              Super Admin
            </Link>
          )}
          {admin && (
            <button onClick={logout} className="hover:underline">
              Log out
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-6">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/mosques/:id" element={<MosqueDetail />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin/reset-password" element={<ResetPassword />} />
          <Route
            path="/admin"
            element={
              <RequireRole role="mosque_admin">
                <AdminDashboard />
              </RequireRole>
            }
          />
          <Route
            path="/superadmin"
            element={
              <RequireRole role="super_admin">
                <SuperAdminDashboard />
              </RequireRole>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </AuthProvider>
  );
}
