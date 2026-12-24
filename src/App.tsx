import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { LorryBusinessPage } from './pages/LorryBusinessPage';
import { TripsPage } from './pages/TripsPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { CustomersPage } from './pages/CustomersPage';
import { DieselMaintenancePage } from './pages/DieselMaintenancePage';
import { FamilyAccountsPage } from './pages/FamilyAccountsPage';
import { LoansPage } from './pages/LoansPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

function AppRoutes() {
  const { session } = useApp();

  if (session.mode === 'unauthenticated' || session.needsFamilySetup) {
    return <LoginPage />;
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/business" element={<LorryBusinessPage />} />
        <Route path="/trips" element={<TripsPage />} />
        <Route path="/transactions" element={<TransactionsPage />} />
        <Route path="/customers" element={<CustomersPage />} />
        <Route path="/diesel-maintenance" element={<DieselMaintenancePage />} />
        <Route path="/family" element={<FamilyAccountsPage />} />
        <Route path="/loans" element={<LoansPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProvider>
  );
}
