import { AdminErrorBoundary } from '../../components/admin/AdminErrorBoundary';
import { useAuth } from '../../contexts/AuthContext';
import { AdminDashboard } from './AdminDashboard';
import { AdminLogin } from './AdminLogin';

export function AdminPage() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f0f0f1]">
        <div className="flex flex-col items-center gap-3 text-sm text-slate-600">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-slate-300 border-t-[#2271b1]" />
          <span>Đang kiểm tra phiên đăng nhập...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AdminErrorBoundary sectionName="Đăng nhập Quản trị">
        <AdminLogin />
      </AdminErrorBoundary>
    );
  }

  return (
    <AdminErrorBoundary sectionName="Trang Quản trị">
      <AdminDashboard />
    </AdminErrorBoundary>
  );
}
