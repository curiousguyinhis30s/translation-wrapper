import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { Home, BookOpen, Sparkles, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';

export default function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const isActive = (path) => {
    if (path === '/' && location.pathname === '/') return true;
    if (path !== '/' && location.pathname.startsWith(path)) return true;
    return false;
  };

  const handleLogout = async () => {
    try {
      await signOut();
      toast.success('Signed out successfully');
      navigate('/login');
    } catch (error) {
      toast.error('Failed to sign out');
    }
  };

  return (
    <div className="min-h-screen bg-yes-gray flex flex-col">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-md border-b border-gray-100 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            {/* Logo */}
            <Link to="/" className="flex items-center group">
              <div className="relative">
                <div className="w-10 h-10 bg-gradient-to-br from-primary-500 to-primary-600 rounded-xl flex items-center justify-center shadow-button transform transition-all duration-300 group-hover:scale-105 group-hover:rotate-3">
                  <span className="text-white font-extrabold text-xl">Y</span>
                </div>
                <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-yes-navy rounded-full flex items-center justify-center">
                  <Sparkles className="w-2.5 h-2.5 text-white" />
                </div>
              </div>
              <div className="ml-3">
                <h1 className="text-lg font-bold text-yes-navy leading-tight">
                  Translation Wrapper
                </h1>
                <p className="text-xs text-gray-500 font-medium">
                  Yes by YTL
                </p>
              </div>
            </Link>

            {/* Navigation */}
            <nav className="flex items-center gap-2">
              <Link
                to="/"
                className={isActive('/') && location.pathname === '/' ? 'nav-link-active' : 'nav-link'}
              >
                <Home className="w-4 h-4" />
                <span>Projects</span>
              </Link>
              <Link
                to="/glossary"
                className={isActive('/glossary') ? 'nav-link-active' : 'nav-link'}
              >
                <BookOpen className="w-4 h-4" />
                <span>Glossary</span>
              </Link>

              {/* User & Logout */}
              <div className="flex items-center gap-3 ml-4 pl-4 border-l border-gray-200">
                <span className="text-sm text-gray-500 hidden sm:block">
                  {user?.email?.split('@')[0]}
                </span>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </div>
            </nav>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="animate-fade-in">
          <Outlet />
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-100 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 bg-gradient-to-br from-primary-500 to-primary-600 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-xs">Y</span>
              </div>
              <span className="text-sm text-gray-500">
                Powered by <span className="font-semibold text-yes-navy">Yes</span>
              </span>
            </div>
            <p className="text-sm text-gray-400">
              © 2025 YTL Communications Sdn. Bhd. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
