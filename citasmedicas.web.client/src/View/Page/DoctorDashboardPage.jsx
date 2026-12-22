import { useEffect, useState } from 'react';
import DataTable from '../Components/DataTable.jsx';
import { dashboardEndpoints, dashboardSections } from '../Components/dashboardConfig.js';
import CitaPage from './CitaPage.jsx';
import ConsultorioPage from './ConsultorioPage.jsx';
import HistoriasClinicasPage from './HistoriasClinicasPage.jsx';
import HorarioConsultoriosPage from './HorarioConsultoriosPage.jsx';
import MedicinaPage from './MedicinaPage.jsx';
import PacientePage from './PacientePage.jsx';
import PerfilPage from './PerfilPage.jsx';
import PreciosPage from './PreciosPage.jsx';
import FacturasPage from './FacturasPage.jsx';
import EvaluacionMedicaPage from './EvaluacionMedicaPage.jsx';
import '../../App.css';
import './DoctorDashboardPage.css';

export default function DoctorDashboardPage({ user, onLogout, logoutError }) {
    const [activeSection, setActiveSection] = useState('summary');
    const [data, setData] = useState(null);
    const [dataSection, setDataSection] = useState(null);
    const [error, setError] = useState('');
    const [evaluationContext, setEvaluationContext] = useState(null);

    useEffect(() => {
        let cancelled = false;
        if (['profile', 'patients', 'appointments', 'medicalRecords', 'evaluations', 'medicines', 'offices', 'schedules', 'prices', 'invoices'].includes(activeSection)) return () => { cancelled = true; };
        const endpoint = dashboardEndpoints[activeSection];
        fetch(`/api/doctor/${endpoint}`)
            .then(async (response) => {
                if (response.status === 401) {
                    onLogout();
                    throw new Error('La sesión expiró. Inicia sesión de nuevo.');
                }
                if (!response.ok) throw new Error(`No se pudo cargar esta sección (HTTP ${response.status}).`);
                return response.json();
            })
            .then((result) => {
                if (cancelled) return;
                setData(result);
                setDataSection(activeSection);
            })
            .catch((fetchError) => { if (!cancelled) setError(fetchError.message); });
        return () => { cancelled = true; };
    }, [activeSection, onLogout]);

    const selectSection = (sectionId) => {
        setError('');
        setActiveSection(sectionId);
    };

    const section = dashboardSections.find((item) => item.id === activeSection);
    const standaloneSection = ['profile', 'patients', 'appointments', 'medicalRecords', 'evaluations', 'medicines', 'offices', 'schedules', 'prices', 'invoices'].includes(activeSection);
    const loading = !standaloneSection && dataSection !== activeSection && !error;
    const sectionData = loading ? null : data;

    return <div className="doctor-dashboard">
        <aside className="dashboard-sidebar">
            <a className="brand" href="#panel"><span className="brand-mark"><HeartIcon /></span><span>Cita<span>Médica</span></span></a>
            <p className="dashboard-caption">PANEL MÉDICO</p>
            <nav aria-label="Secciones del panel">{dashboardSections.map((item) =>
                <button key={item.id} className={activeSection === item.id ? 'dashboard-nav active' : 'dashboard-nav'} onClick={() => selectSection(item.id)}><span>{item.icon}</span>{item.label}</button>)}</nav>
            <button className="dashboard-logout" onClick={onLogout}>↪ Cerrar sesión</button>
        </aside>
        <main className="dashboard-main">
            <header className="dashboard-header"><div><span className="dashboard-caption">CITAMÉDICA / PANEL</span><h1>{section?.label}</h1></div><div className="dashboard-user"><span className="dashboard-avatar">{user.name?.slice(0, 1)?.toUpperCase() ?? 'M'}</span><div><strong>{user.name}</strong><small>{user.email}</small></div><button onClick={onLogout} aria-label="Cerrar sesión">↪</button></div></header>
            <div className="dashboard-content">
                {activeSection === 'profile' && <PerfilPage user={user} onLogout={onLogout} />}
                {activeSection === 'summary' && <><p className="dashboard-welcome">Hola, {user.name}. Aquí tienes un resumen de tu actividad.</p>
                    <div className="summary-grid">{[['patients', 'Pacientes', '♧'], ['appointments', 'Citas', '▦'], ['evaluations', 'Evaluaciones', '＋'], ['offices', 'Consultorios', '⌖'], ['prices', 'Precios', '$'], ['invoices', 'Facturas', '▧']].map(([key, label, icon]) => <button key={key} className="summary-card" onClick={() => selectSection(key)}><span>{icon}</span><small>{label}</small><strong>{loading ? '…' : (sectionData?.[key] ?? 0)}</strong></button>)}</div>
                    <div className="profile-notice">Tu perfil profesional puede completarse en cualquier momento desde la sección <button onClick={() => selectSection('profile')}>Perfil</button>.</div>
                </>}
                {activeSection === 'patients' && <PacientePage onLogout={onLogout} />}
                {activeSection === 'appointments' && <CitaPage onLogout={onLogout} onGoToPatients={() => selectSection('patients')} onGoToOffices={() => selectSection('offices')} onGoToSchedules={() => selectSection('schedules')} onAttendAppointment={(appointment) => { setEvaluationContext(appointment); selectSection('evaluations'); }} />}
                {activeSection === 'medicalRecords' && <HistoriasClinicasPage onLogout={onLogout} />}
                {activeSection === 'evaluations' && <EvaluacionMedicaPage onLogout={onLogout} initialContext={evaluationContext} onContextConsumed={() => setEvaluationContext(null)} />}
                {activeSection === 'medicines' && <MedicinaPage onLogout={onLogout} />}
                {activeSection === 'offices' && <ConsultorioPage onLogout={onLogout} />}
                {activeSection === 'schedules' && <HorarioConsultoriosPage onLogout={onLogout} onGoToOffices={() => selectSection('offices')} />}
                {activeSection === 'prices' && <PreciosPage onLogout={onLogout} />}
                {activeSection === 'invoices' && <FacturasPage onLogout={onLogout} />}
                {!loading && !error && !['summary', 'profile', 'patients', 'appointments', 'medicalRecords', 'evaluations', 'medicines', 'offices', 'schedules', 'prices', 'invoices'].includes(activeSection) && <DataTable section={activeSection} data={sectionData} />}
                {loading && <p className="dashboard-status" role="status">Cargando información...</p>}{error && <p className="dashboard-error" role="alert">{error}</p>}{logoutError && <p className="dashboard-error" role="alert">{logoutError}</p>}
            </div>
        </main>
    </div>;
}

function HeartIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.7a5.4 5.4 0 0 0-7.6 0L12 5.9l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6L12 21l8.8-8.7a5.4 5.4 0 0 0 0-7.6Z" /></svg>; }
