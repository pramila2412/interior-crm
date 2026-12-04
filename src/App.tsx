import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { Layout } from './components/layout/Layout';
import { Dashboard } from './pages/Dashboard';
import { Users } from './pages/Users';
import { Customers } from './pages/Customers';
import { CustomerDetails } from './pages/CustomerDetails';
import { ServicesManagement } from './pages/ServicesManagement';
import { CalendarView } from './pages/CalendarView';
import { Landing } from './pages/Landing';
import { Login } from './pages/Login';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { Projects } from './pages/Projects';
import { ProjectDetails } from './pages/ProjectDetails';
import { Tasks } from './pages/Tasks';
import { TaskDetails } from './pages/TaskDetails';
import { Quotations } from './pages/Quotations';
import { Orders } from './pages/Orders';
import { Production } from './pages/Production';
import { Installations } from './pages/Installations';
import { Inventory } from './pages/Inventory';
import { Reports } from './pages/Reports';
import { Payments } from './pages/Payments';
import { TrackProject } from './pages/TrackProject';
import { Leaves } from './pages/Leaves';
import { Measurements } from './pages/Measurements';
import { getDefaultHomePath, getStoredUser } from './lib/auth';
import type { Role } from './api/db';

function RequireAuth({ children }: { children: ReactNode }) {
  const user = getStoredUser();
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const user = getStoredUser();
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) {
    return <Navigate to={getDefaultHomePath(user.role)} replace />;
  }
  return <>{children}</>;
}

function AdminHome() {
  const user = getStoredUser();
  if (user?.role === 'Measurement') return <Navigate to="/admin/measurements" replace />;
  if (user?.role === 'Installation') return <Navigate to="/admin/installations" replace />;
  if (user?.role === 'HR') return <Navigate to="/admin/leaves" replace />;
  return <Dashboard />;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/track/:id" element={<TrackProject />} />
        <Route path="/portal/:id" element={<TrackProject />} />
        <Route path="/admin" element={<RequireAuth><Layout /></RequireAuth>}>
          <Route index element={<AdminHome />} />
          <Route path="projects" element={<RequireRole roles={['Superadmin', 'Admin', 'Sales', 'Measurement', 'Manager', 'Staff']}><Projects /></RequireRole>} />
          <Route path="projects/:id" element={<RequireRole roles={['Superadmin', 'Admin', 'Sales', 'Measurement', 'Manager', 'Staff']}><ProjectDetails /></RequireRole>} />
          <Route path="measurements" element={<RequireRole roles={['Superadmin', 'Admin', 'Measurement']}><Measurements /></RequireRole>} />
          <Route path="tasks" element={<RequireRole roles={['Superadmin', 'Admin', 'Manager', 'Staff']}><Tasks /></RequireRole>} />
          <Route path="tasks/:id" element={<RequireRole roles={['Superadmin', 'Admin', 'Manager', 'Staff']}><TaskDetails /></RequireRole>} />
          <Route path="customers" element={<RequireRole roles={['Superadmin', 'Admin', 'Sales', 'Manager', 'Staff']}><Customers /></RequireRole>} />
          <Route path="customers/:id" element={<RequireRole roles={['Superadmin', 'Admin', 'Sales', 'Manager', 'Staff']}><CustomerDetails /></RequireRole>} />
          <Route path="quotations" element={<RequireRole roles={['Superadmin', 'Admin', 'Sales', 'Manager']}><Quotations /></RequireRole>} />
          <Route path="orders" element={<RequireRole roles={['Superadmin', 'Admin', 'Manager']}><Orders /></RequireRole>} />
          <Route path="production" element={<RequireRole roles={['Superadmin', 'Admin', 'Manager']}><Production /></RequireRole>} />
          <Route path="installations" element={<RequireRole roles={['Superadmin', 'Admin', 'Installation', 'Manager']}><Installations /></RequireRole>} />
          <Route path="payments" element={<RequireRole roles={['Superadmin', 'Admin', 'Manager']}><Payments /></RequireRole>} />
          <Route path="calendar" element={<RequireRole roles={['Superadmin', 'Admin', 'HR', 'Sales', 'Measurement', 'Installation', 'Manager']}><CalendarView /></RequireRole>} />
          <Route path="leaves" element={<RequireRole roles={['Superadmin', 'Admin', 'HR', 'Sales', 'Measurement', 'Installation']}><Leaves /></RequireRole>} />
          <Route path="inventory" element={<RequireRole roles={['Superadmin', 'Admin', 'Sales', 'Manager']}><Inventory /></RequireRole>} />
          <Route path="users" element={<RequireRole roles={['Superadmin', 'HR']}><Users /></RequireRole>} />
          <Route path="services" element={<RequireRole roles={['Superadmin', 'Admin']}><ServicesManagement /></RequireRole>} />
          <Route path="reports" element={<RequireRole roles={['Superadmin', 'Admin', 'Manager']}><Reports /></RequireRole>} />
          <Route path="settings" element={<RequireRole roles={['Superadmin', 'Admin']}><PlaceholderPage title="System Settings" /></RequireRole>} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
