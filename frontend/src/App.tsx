import { useState, useEffect } from 'react';
import { AuthProvider, ProtectedRoute } from './context/AuthContext';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminOverviewPage } from './pages/AdminOverviewPage';
import { KnowledgeBasePage } from './pages/KnowledgeBasePage';
import { BotSettingsPage } from './pages/BotSettingsPage';
import { ConversationsPage } from './pages/ConversationsPage';
import { StudentChatDemoPage } from './pages/StudentChatDemoPage';

export default function App() {
  const [currentPath, setCurrentPath] = useState<string>(window.location.pathname);

  useEffect(() => {
    const handleLocationChange = () => {
      setCurrentPath(window.location.pathname);
    };

    window.addEventListener('popstate', handleLocationChange);
    return () => window.removeEventListener('popstate', handleLocationChange);
  }, []);

  const renderAdminScreen = () => {
    if (currentPath === '/admin/knowledge') {
      return <KnowledgeBasePage />;
    }
    if (currentPath === '/admin/settings') {
      return <BotSettingsPage />;
    }
    if (currentPath === '/admin/conversations') {
      return <ConversationsPage />;
    }
    // Default admin screen -> Overview Dashboard
    return <AdminOverviewPage />;
  };

  return (
    <AuthProvider>
      {/* Route matching */}
      {currentPath.startsWith('/admin') ? (
        currentPath === '/admin/login' ? (
          <AdminLoginPage />
        ) : (
          <ProtectedRoute>
            {renderAdminScreen()}
          </ProtectedRoute>
        )
      ) : (
        <StudentChatDemoPage />
      )}
    </AuthProvider>
  );
}
