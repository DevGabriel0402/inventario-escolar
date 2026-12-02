import { useEffect, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { getSchoolSettings } from '../../services/schoolService.js';
import { listAssets } from '../../services/assetService.js';
import Sidebar from './Sidebar.jsx';
import Header from './Header.jsx';
import MobileNav from './MobileNav.jsx';

export default function AppLayout() {
  const { profile, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [schoolName, setSchoolName] = useState('');
  const [alertCount, setAlertCount] = useState(0);

  useEffect(() => {
    let active = true;
    getSchoolSettings()
      .then((s) => {
        if (active && s?.name) setSchoolName(s.name);
      })
      .catch(() => {});

    listAssets()
      .then((assets) => {
        if (!active) return;
        const count = assets.filter(
          (a) =>
            a.status === 'manutencao' ||
            (!a.locationId && a.status !== 'baixado') ||
            a.conservationStatus === 'ruim' ||
            a.conservationStatus === 'inservivel'
        ).length;
        setAlertCount(count);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('Sessão encerrada.');
      navigate('/login', { replace: true });
    } catch {
      toast.error('Erro ao encerrar sessão.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar
        isAdmin={isAdmin}
        onLogout={handleLogout}
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
      />

      <div className="flex min-h-screen flex-col lg:pl-64">
        <Header
          profile={profile}
          schoolName={schoolName}
          alertCount={alertCount}
          onOpenMenu={() => setMenuOpen(true)}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-24 pt-5 sm:px-6 lg:pb-8 lg:pt-6">
          <Outlet context={{ refreshSchoolName: setSchoolName }} />
        </main>
      </div>

      <MobileNav onOpenMenu={() => setMenuOpen(true)} />
    </div>
  );
}
