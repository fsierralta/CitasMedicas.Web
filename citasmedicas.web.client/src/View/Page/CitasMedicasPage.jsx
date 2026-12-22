import { useCallback, useEffect, useState } from 'react';
import DoctorDashboardPage from './DoctorDashboardPage.jsx';
import LandingPage from './LandingPage.jsx';
import PatientPortalPage from './PatientPortalPage.jsx';
import SecretaryPortalPage from './SecretaryPortalPage.jsx';

export default function CitasMedicasPage() {
    const [user, setUser] = useState(null);
    const [checkingSession, setCheckingSession] = useState(true);
    const [logoutError, setLogoutError] = useState('');

    useEffect(() => {
        let cancelled = false;
        fetch('/api/auth/me')
            .then((response) => response.ok ? response.json() : null)
            .then((currentUser) => { if (!cancelled) setUser(currentUser); })
            .catch(() => { if (!cancelled) setUser(null); })
            .finally(() => { if (!cancelled) setCheckingSession(false); });
        return () => { cancelled = true; };
    }, []);

    const handleLogout = useCallback(async () => {
        try {
            const response = await fetch('/api/auth/logout', { method: 'POST' });
            if (!response.ok) throw new Error(`No se pudo cerrar la sesión (HTTP ${response.status}).`);
            setLogoutError('');
            setUser(null);
        } catch (error) {
            setLogoutError(error.message);
        }
    }, []);

    if (checkingSession) return <div className="session-loading" role="status">Cargando...</div>;
    if (user?.rol === 'medico') return <DoctorDashboardPage user={user} onLogout={handleLogout} logoutError={logoutError} />;
    if (user?.rol === 'paciente') return <PatientPortalPage user={user} onLogout={handleLogout} logoutError={logoutError} />;
    if (user?.rol === 'secretaria') return <SecretaryPortalPage user={user} onLogout={handleLogout} logoutError={logoutError} />;
    if (user) return <main className="session-loading"><p>El rol de esta cuenta no está configurado correctamente.</p><button onClick={handleLogout}>Cerrar sesión</button>{logoutError && <p role="alert">{logoutError}</p>}</main>;
    return <LandingPage onAuthenticated={setUser} />;
}
