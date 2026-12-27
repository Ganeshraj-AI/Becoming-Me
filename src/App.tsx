import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppProvider, useApp } from './context/AppContext';
import { Sidebar } from './components/layout/Sidebar';
import { MobileNav } from './components/layout/MobileNav';
import { ToastContainer } from './components/ui/Toast';
import { BearAssistant } from './components/mascot/BearAssistant';
import { AuthPage } from './pages/AuthPage';
import { HomePage } from './pages/HomePage';
import { CalendarPage } from './pages/CalendarPage';
import { TasksPage } from './pages/TasksPage';
import { HabitsPage } from './pages/HabitsPage';
import { ActivityXpPage } from './pages/ActivityXpPage';
import { WellnessPage } from './pages/WellnessPage';
import { FinancePage } from './pages/FinancePage';
import { JournalPage } from './pages/JournalPage';
import { LibraryPage } from './pages/LibraryPage';
import { VisionBoardPage } from './pages/VisionBoardPage';
import { NotesPage } from './pages/NotesPage';
import { GoalsPage } from './pages/GoalsPage';
import { WeeklyReviewPage } from './pages/WeeklyReviewPage';
import { SettingsPage } from './pages/SettingsPage';

const AppShell: React.FC = () => {
  const { activeRoute, setActiveRoute, state, syncing, loadError, retryLoad } = useApp();
  const { signOut } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const renderPage = () => {
    switch (activeRoute) {
      case 'home':
        return <HomePage />;
      case 'calendar':
        return <CalendarPage />;
      case 'tasks':
        return <TasksPage />;
      case 'habits':
        return <HabitsPage />;
      case 'activity-xp':
        return <ActivityXpPage />;
      case 'wellness':
        return <WellnessPage />;
      case 'finance':
        return <FinancePage />;
      case 'journal':
        return <JournalPage />;
      case 'library':
        return <LibraryPage />;
      case 'vision-board':
        return <VisionBoardPage />;
      case 'notes':
        return <NotesPage />;
      case 'goals':
        return <GoalsPage />;
      case 'weekly-review':
        return <WeeklyReviewPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <HomePage />;
    }
  };

  if (syncing) {
    return (
      <div className="min-h-screen paper-texture flex flex-col items-center justify-center gap-3 text-[#292A24]">
        <span className="font-editorial text-4xl font-bold">
          becoming me<span className="text-[#C94F32]">.</span>
        </span>
        <p className="text-xs text-[#5E594D] tracking-wide">Loading your private space...</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen paper-texture flex items-center justify-center p-6">
        <div className="max-w-md w-full editorial-panel p-7 text-center space-y-4">
          <h2 className="font-editorial text-3xl font-bold text-[#292A24]">
            Could not load your data
          </h2>
          <p className="text-xs text-[#9E2D1E] bg-[#D94B37]/10 border border-[#D94B37]/25 rounded-xl p-3 break-words">
            {loadError}
          </p>
          <div className="flex items-center justify-center gap-3 pt-1">
            <button
              onClick={retryLoad}
              className="px-5 py-2 rounded-full bg-[#C94F32] text-[#FBF5EA] text-xs font-medium hover:bg-[#AE4127]"
            >
              Retry
            </button>
            <button
              onClick={() => signOut()}
              className="px-5 py-2 rounded-full border border-[#292A24]/20 text-xs font-medium"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F8F0E2] text-[#292A24]">
      <Sidebar
        activeRoute={activeRoute}
        onNavigate={setActiveRoute}
        className="hidden lg:flex sticky top-0 h-screen"
      />
      <MobileNav
        open={mobileMenuOpen}
        setOpen={setMobileMenuOpen}
        activeRoute={activeRoute}
        onNavigate={setActiveRoute}
        initials={state.profile.initials}
      />
      <div className="flex-1 min-w-0">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeRoute}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="min-h-screen"
          >
            {renderPage()}
          </motion.div>
        </AnimatePresence>
      </div>
      <ToastContainer />
      <BearAssistant />
    </div>
  );
};

const ProtectedGate: React.FC = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen paper-texture flex flex-col items-center justify-center gap-2">
        <span className="font-editorial text-4xl font-bold text-[#292A24]">
          becoming me<span className="text-[#C94F32]">.</span>
        </span>
        <p className="text-xs text-[#7E786B]">Checking session...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return (
    <AppProvider key={user.id} userId={user.id} userEmail={user.email}>
      <AppShell />
    </AppProvider>
  );
};

export function App() {
  return (
    <AuthProvider>
      <ProtectedGate />
    </AuthProvider>
  );
}

export default App;
