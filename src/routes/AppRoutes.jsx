import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute.jsx';
import AppLayout from '../components/layout/AppLayout.jsx';

import LoginPage from '../pages/Login/LoginPage.jsx';
import DashboardPage from '../pages/Dashboard/DashboardPage.jsx';
import AssetsPage from '../pages/Assets/AssetsPage.jsx';
import CategoriesPage from '../pages/Categories/CategoriesPage.jsx';
import LocationsPage from '../pages/Locations/LocationsPage.jsx';
import MovementsPage from '../pages/Movements/MovementsPage.jsx';
import InventoriesPage from '../pages/Inventories/InventoriesPage.jsx';
import MaintenancePage from '../pages/Maintenance/MaintenancePage.jsx';
import ReportsPage from '../pages/Reports/ReportsPage.jsx';
import UsersPage from '../pages/Users/UsersPage.jsx';
import SettingsPage from '../pages/Settings/SettingsPage.jsx';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="patrimonio" element={<AssetsPage />} />
          <Route path="categorias" element={<CategoriesPage />} />
          <Route path="setores" element={<LocationsPage />} />
          <Route path="movimentacoes" element={<MovementsPage />} />
          <Route path="inventario" element={<InventoriesPage />} />
          <Route path="manutencoes" element={<MaintenancePage />} />
          <Route path="relatorios" element={<ReportsPage />} />
          <Route path="configuracoes" element={<SettingsPage />} />

          <Route element={<ProtectedRoute adminOnly />}>
            <Route path="usuarios" element={<UsersPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
