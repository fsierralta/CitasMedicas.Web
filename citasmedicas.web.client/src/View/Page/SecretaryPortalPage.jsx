import { useEffect, useMemo, useState } from 'react';
import '../../App.css';
import './DoctorDashboardPage.css';
import './PatientPortalPage.css';
import './SecretaryPortalPage.css';

function timeValue(value) {
    return value ? value.slice(0, 5) : '';
}

async function fetchAppointments(onLogout) {
    const response = await fetch('/api/secretary/appointments');
    if (response.status === 401) {
        onLogout();
        throw new Error('La sesión expiró. Inicia sesión de nuevo.');
    }
    const body = await response.json().catch(() => null);
    if (!response.ok) throw new Error(body?.message ?? `No se pudieron cargar las citas (HTTP ${response.status}).`);
    return body;
}

export default function SecretaryPortalPage({ user, onLogout, logoutError }) {
    const [appointments, setAppointments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [savingId, setSavingId] = useState(null);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [activeSection, setActiveSection] = useState('summary');
    const [search, setSearch] = useState('');

    useEffect(() => {
        let cancelled = false;
        fetchAppointments(onLogout).then((result) => { if (!cancelled) setAppointments(result); })
            .catch((loadError) => { if (!cancelled) setError(loadError.message); })
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [onLogout]);

    const pendingAppointments = appointments.filter((appointment) => appointment.estado === 'pendiente');
    const confirmedAppointments = appointments.filter((appointment) => appointment.estado === 'confirmada');
    const todayValue = new Date().toLocaleDateString('sv-SE');
    const todayAppointments = appointments.filter((appointment) => appointment.fechaCita === todayValue && appointment.estado !== 'cancelada');
    const patients = useMemo(() => {
        const byName = new Map();
        appointments.forEach((appointment) => {
            const current = byName.get(appointment.paciente) ?? { nombre: appointment.paciente, citas: 0, medicos: new Set(), ultimaCita: appointment.fechaCita };
            current.citas += 1;
            current.medicos.add(appointment.doctor);
            if (appointment.fechaCita > current.ultimaCita) current.ultimaCita = appointment.fechaCita;
            byName.set(appointment.paciente, current);
        });
        return [...byName.values()].map((patient) => ({ ...patient, medicos: [...patient.medicos] }))
            .sort((first, second) => first.nombre.localeCompare(second.nombre, 'es'));
    }, [appointments]);
    const filteredAppointments = appointments.filter((appointment) => {
        const matchesSection = activeSection !== 'requests' || appointment.estado === 'pendiente';
        const term = search.trim().toLocaleLowerCase();
        const matchesSearch = !term || [appointment.paciente, appointment.doctor, appointment.consultorio, appointment.estado]
            .some((value) => value?.toLocaleLowerCase().includes(term));
        return matchesSection && matchesSearch;
    });
    const sections = [
        { id: 'summary', label: 'Resumen', icon: '⌂' },
        { id: 'requests', label: 'Solicitudes pendientes', icon: '◷' },
        { id: 'agenda', label: 'Agenda de citas', icon: '▦' },
        { id: 'patients', label: 'Pacientes', icon: '♧' }
    ];
    const activeLabel = sections.find((section) => section.id === activeSection)?.label ?? 'Resumen';
    const selectSection = (section) => {
        setError('');
        setMessage('');
        setSearch('');
        setActiveSection(section);
    };

    const changeStatus = async (appointment, estado) => {
        setSavingId(appointment.id);
        setError('');
        setMessage('');
        try {
            const response = await fetch(`/api/secretary/appointments/${appointment.id}/status`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ estado })
            });
            const body = await response.json().catch(() => null);
            if (response.status === 401) { onLogout(); throw new Error('La sesión expiró. Inicia sesión de nuevo.'); }
            if (!response.ok) throw new Error(body?.message ?? `No se pudo actualizar la cita (HTTP ${response.status}).`);
            setAppointments((current) => current.map((item) => item.id === appointment.id ? { ...item, estado: body.estado } : item));
            setMessage(estado === 'confirmada' ? 'Cita confirmada correctamente.' : 'Cita cancelada correctamente.');
        } catch (updateError) {
            setError(updateError.message);
        } finally {
            setSavingId(null);
        }
    };

    return <div className="doctor-dashboard patient-portal secretary-portal">
        <aside className="dashboard-sidebar patient-sidebar">
            <a className="brand" href="#secretaria" aria-label="CitaMédica inicio"><span className="brand-mark">+</span><span>Cita<span>Médica</span></span></a>
            <p className="dashboard-caption">PANEL DE SECRETARÍA</p>
            <nav aria-label="Opciones de secretaría">{sections.map((section) => <button key={section.id} type="button" className={activeSection === section.id ? 'dashboard-nav active' : 'dashboard-nav'} onClick={() => selectSection(section.id)}><span>{section.icon}</span>{section.label}{section.id === 'requests' && pendingAppointments.length > 0 && <small className="patient-nav-badge">{pendingAppointments.length}</small>}</button>)}</nav>
            <button type="button" className="dashboard-logout" onClick={onLogout}>↪ Cerrar sesión</button>
        </aside>
        <main className="dashboard-main">
            <header className="dashboard-header"><div><span className="dashboard-caption">CITAMÉDICA / SECRETARÍA</span><h1>{activeLabel}</h1></div><div className="dashboard-user"><span className="dashboard-avatar">{user.name?.slice(0, 1)?.toUpperCase() ?? 'S'}</span><div><strong>{user.name}</strong><small>{user.email}</small></div><button type="button" onClick={onLogout} aria-label="Cerrar sesión">↪</button></div></header>
            <div className="dashboard-content patient-content">
                {logoutError && <p className="dashboard-error" role="alert">{logoutError}</p>}
                {message && <p className="profile-success" role="status">{message}</p>}
                {error && <p className="dashboard-error" role="alert">{error}</p>}
                {loading ? <p className="dashboard-status" role="status">Cargando agenda...</p> : <>
                    {activeSection === 'summary' && <section className="patient-overview" aria-labelledby="secretary-overview-title">
                        <div className="patient-welcome"><span className="dashboard-caption">VISTA GENERAL</span><h2 id="secretary-overview-title">Hola, {user.name}</h2><p>Administra solicitudes y citas de todos los médicos desde un solo lugar.</p></div>
                        <div className="patient-summary-grid secretary-summary-grid">
                            <button type="button" className="patient-summary-card" onClick={() => selectSection('requests')}><span className="patient-summary-icon patient-pending-icon">◷</span><small>Solicitudes pendientes</small><strong>{pendingAppointments.length}</strong><span>Revisar solicitudes →</span></button>
                            <button type="button" className="patient-summary-card" onClick={() => selectSection('agenda')}><span className="patient-summary-icon">▦</span><small>Citas confirmadas</small><strong>{confirmedAppointments.length}</strong><span>Ver agenda →</span></button>
                            <button type="button" className="patient-summary-card" onClick={() => selectSection('agenda')}><span className="patient-summary-icon">◷</span><small>Citas de hoy</small><strong>{todayAppointments.length}</strong><span>Consultar día →</span></button>
                            <button type="button" className="patient-summary-card" onClick={() => selectSection('patients')}><span className="patient-summary-icon">♧</span><small>Pacientes registrados</small><strong>{patients.length}</strong><span>Ver pacientes →</span></button>
                        </div>
                        <section className="patient-next-appointment secretary-quick-actions" aria-label="Accesos rápidos"><div><span className="dashboard-caption">ACCESOS RÁPIDOS</span><h3>¿Qué deseas gestionar?</h3><p>Revisa primero las nuevas solicitudes o consulta la agenda completa.</p></div><div className="secretary-action-buttons"><button type="button" className="button button-primary" onClick={() => selectSection('requests')}>Ver solicitudes</button><button type="button" className="secretary-secondary-button" onClick={() => selectSection('agenda')}>Abrir agenda</button></div></section>
                    </section>}
                    {(activeSection === 'requests' || activeSection === 'agenda') && <section className="medicina-page patient-panel" aria-labelledby="secretary-appointments-title">
                        <div className="medicina-heading"><div><span className="dashboard-caption">TODOS LOS MÉDICOS</span><h2 id="secretary-appointments-title">{activeSection === 'requests' ? 'Solicitudes pendientes' : 'Agenda de citas'}</h2><p>{activeSection === 'requests' ? 'Confirma las solicitudes pendientes o cancélalas si es necesario.' : 'Consulta y administra las citas registradas para todos los médicos.'}</p></div><button className="button button-primary" type="button" disabled={loading} onClick={() => { setLoading(true); setError(''); fetchAppointments(onLogout).then(setAppointments).catch((loadError) => setError(loadError.message)).finally(() => setLoading(false)); }}>Actualizar</button></div>
                        <label className="secretary-search">Buscar por paciente, médico, consultorio o estado<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Escribe para filtrar..." /></label>
                        {filteredAppointments.length === 0 ? <div className="dashboard-empty">{activeSection === 'requests' && pendingAppointments.length === 0 ? 'No hay solicitudes pendientes.' : 'No se encontraron citas con esos criterios.'}</div> : <div className="dashboard-table-wrap"><table className="dashboard-table secretary-table"><thead><tr><th>Fecha</th><th>Hora</th><th>Paciente</th><th>Médico</th><th>Consultorio</th><th>Motivo</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>{filteredAppointments.map((appointment) => <tr key={appointment.id}><td>{appointment.fechaCita}</td><td>{timeValue(appointment.horaInicio)}–{timeValue(appointment.horaFin)}</td><td>{appointment.paciente}</td><td>{appointment.doctor}</td><td>{appointment.consultorio}</td><td>{appointment.motivo || '—'}</td><td><span className={`patient-status patient-status-${appointment.estado}`}>{appointment.estado}</span></td><td className="medicine-actions">{appointment.estado === 'pendiente' && <><button type="button" disabled={savingId === appointment.id} onClick={() => changeStatus(appointment, 'confirmada')}>Confirmar</button><button type="button" className="delete-action" disabled={savingId === appointment.id} onClick={() => changeStatus(appointment, 'cancelada')}>Cancelar</button></>}{appointment.estado === 'confirmada' && <button type="button" className="delete-action" disabled={savingId === appointment.id} onClick={() => changeStatus(appointment, 'cancelada')}>Cancelar cita</button>}</td></tr>)}</tbody></table></div>}
                    </section>}
                    {activeSection === 'patients' && <section className="medicina-page patient-panel" aria-labelledby="secretary-patients-title">
                        <div className="medicina-heading"><div><span className="dashboard-caption">DIRECTORIO DE ATENCIÓN</span><h2 id="secretary-patients-title">Pacientes</h2><p>Pacientes que han solicitado o tienen citas en la plataforma.</p></div><span className="secretary-result-count">{patients.length} pacientes</span></div>
                        {patients.length === 0 ? <div className="dashboard-empty">Aún no hay pacientes asociados a citas.</div> : <div className="dashboard-table-wrap"><table className="dashboard-table"><thead><tr><th>Paciente</th><th>Total de citas</th><th>Médicos</th><th>Última cita</th></tr></thead><tbody>{patients.map((patient) => <tr key={patient.nombre}><td>{patient.nombre}</td><td>{patient.citas}</td><td>{patient.medicos.join(', ')}</td><td>{patient.ultimaCita}</td></tr>)}</tbody></table></div>}
                    </section>}
                </>}
            </div>
        </main>
    </div>;
}
