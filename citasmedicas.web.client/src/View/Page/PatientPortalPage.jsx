import { useEffect, useState } from 'react';
import '../../App.css';
import './DoctorDashboardPage.css';
import './PatientPortalPage.css';

const emptyProfile = {
    nombre: '', apellido: '', cedula: '', telefono: '', fechaNacimiento: '',
    sexo: '', direccion: '', ciudad: ''
};

function timeValue(value) {
    return value ? value.slice(0, 5) : '';
}

function weekdayName(value) {
    const weekdays = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
    const name = weekdays[value];
    return name ? `${name[0].toLocaleUpperCase()}${name.slice(1)}` : `Día ${value}`;
}

function dayValue(date) {
    const [year, month, day] = date.split('-').map(Number);
    return new Date(year, month - 1, day).getDay();
}

function timeSlots(schedule, date) {
    if (!schedule || !date || dayValue(date) !== schedule.diaSemana) return [];
    const [openHour, openMinute] = timeValue(schedule.horaApertura).split(':').map(Number);
    const [closeHour, closeMinute] = timeValue(schedule.horaCierre).split(':').map(Number);
    const duration = (Number(schedule.tiempoPorConsulta.slice(0, 2)) * 60)
        + Number(schedule.tiempoPorConsulta.slice(3, 5));
    const open = openHour * 60 + openMinute;
    const close = closeHour * 60 + closeMinute;
    if (!duration || close <= open) return [];
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const selected = new Date(`${date}T00:00:00`);
    const earliest = selected.getTime() === today.getTime()
        ? now.getHours() * 60 + now.getMinutes() + 1
        : open;
    const slots = [];
    for (let start = open; start + duration <= close; start += duration) {
        if (start < earliest) continue;
        slots.push(`${String(Math.floor(start / 60)).padStart(2, '0')}:${String(start % 60).padStart(2, '0')}`);
    }
    return slots;
}

async function readJson(response, label) {
    const body = await response.json().catch(() => null);
    if (!response.ok) throw new Error(body?.message ?? `No se pudieron cargar ${label} (HTTP ${response.status}).`);
    return body;
}

async function fetchPortalData(onLogout) {
    const responses = await Promise.all([
        fetch('/api/patient/profile'),
        fetch('/api/patient/appointments'),
        fetch('/api/patient/booking-options')
    ]);
    if (responses.some((response) => response.status === 401)) {
        onLogout();
        throw new Error('La sesión expiró. Inicia sesión de nuevo.');
    }
    const [profile, appointments, doctors] = await Promise.all([
        readJson(responses[0], 'tu perfil'),
        readJson(responses[1], 'tus citas'),
        readJson(responses[2], 'los médicos disponibles')
    ]);
    return { profile, appointments, doctors };
}

export default function PatientPortalPage({ user, onLogout, logoutError }) {
    const [profile, setProfile] = useState(emptyProfile);
    const [appointments, setAppointments] = useState([]);
    const [doctors, setDoctors] = useState([]);
    const [doctorUserId, setDoctorUserId] = useState('');
    const [scheduleId, setScheduleId] = useState('');
    const [date, setDate] = useState('');
    const [startTime, setStartTime] = useState('');
    const [reason, setReason] = useState('');
    const [loading, setLoading] = useState(true);
    const [savingProfile, setSavingProfile] = useState(false);
    const [requestingAppointment, setRequestingAppointment] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [activeSection, setActiveSection] = useState('summary');

    const selectedDoctor = doctors.find((doctor) => String(doctor.doctorUserId) === doctorUserId);
    const schedules = selectedDoctor?.horarios ?? [];
    const selectedSchedule = schedules.find((schedule) => String(schedule.id) === scheduleId);
    const slots = timeSlots(selectedSchedule, date);
    const profileComplete = Boolean(profile.nombre.trim() && profile.apellido.trim() && profile.cedula.trim());
    const today = new Date().toLocaleDateString('sv-SE');

    useEffect(() => {
        let cancelled = false;
        fetchPortalData(onLogout).then((result) => {
            if (cancelled) return;
            setProfile({ ...emptyProfile, ...result.profile, fechaNacimiento: result.profile.fechaNacimiento ?? '' });
            setAppointments(result.appointments);
            setDoctors(result.doctors);
        }).catch((loadError) => { if (!cancelled) setError(loadError.message); })
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [onLogout]);

    const saveProfile = async (event) => {
        event.preventDefault();
        setSavingProfile(true);
        setError('');
        setMessage('');
        try {
            const response = await fetch('/api/patient/profile', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...profile, fechaNacimiento: profile.fechaNacimiento || null })
            });
            if (response.status === 401) { onLogout(); throw new Error('La sesión expiró. Inicia sesión de nuevo.'); }
            const result = await readJson(response, 'el perfil');
            setProfile({ ...emptyProfile, ...result, fechaNacimiento: result.fechaNacimiento ?? '' });
            setMessage('Perfil guardado correctamente.');
        } catch (saveError) {
            setError(saveError.message);
        } finally {
            setSavingProfile(false);
        }
    };

    const requestAppointment = async (event) => {
        event.preventDefault();
        setRequestingAppointment(true);
        setError('');
        setMessage('');
        try {
            const response = await fetch('/api/patient/appointments', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    doctorUserId: Number(doctorUserId),
                    horarioConsultorioId: Number(scheduleId),
                    fechaCita: date,
                    horaInicio: `${startTime}:00`,
                    motivo: reason
                })
            });
            if (response.status === 401) { onLogout(); throw new Error('La sesión expiró. Inicia sesión de nuevo.'); }
            await readJson(response, 'la solicitud de cita');
            setMessage('Solicitud enviada. La cita quedará pendiente hasta ser confirmada.');
            setDate('');
            setStartTime('');
            setReason('');
            const result = await fetchPortalData(onLogout);
            setProfile({ ...emptyProfile, ...result.profile, fechaNacimiento: result.profile.fechaNacimiento ?? '' });
            setAppointments(result.appointments);
            setDoctors(result.doctors);
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setRequestingAppointment(false);
        }
    };

    const updateProfile = (event) => setProfile((current) => ({ ...current, [event.target.name]: event.target.value }));
    const sections = [
        { id: 'summary', label: 'Resumen', icon: '⌂' },
        { id: 'profile', label: 'Mi perfil', icon: '○' },
        { id: 'request', label: 'Solicitar cita', icon: '+' },
        { id: 'appointments', label: 'Mis citas', icon: '▦' }
    ];
    const activeLabel = sections.find((section) => section.id === activeSection)?.label ?? 'Resumen';
    const pendingAppointments = appointments.filter((appointment) => appointment.estado === 'pendiente').length;
    const nextAppointment = appointments
        .filter((appointment) => appointment.estado !== 'cancelada' && appointment.fechaCita >= today)
        .sort((first, second) => `${first.fechaCita}T${first.horaInicio}`.localeCompare(`${second.fechaCita}T${second.horaInicio}`))[0];
    const selectSection = (section) => {
        setError('');
        setMessage('');
        setActiveSection(section);
    };

    return <div className="doctor-dashboard patient-portal">
        <aside className="dashboard-sidebar patient-sidebar">
            <a className="brand" href="#portal" aria-label="CitaMédica inicio"><span className="brand-mark">+</span><span>Cita<span>Médica</span></span></a>
            <p className="dashboard-caption">PORTAL DEL PACIENTE</p>
            <nav aria-label="Opciones del paciente">{sections.map((section) => <button key={section.id} type="button" className={activeSection === section.id ? 'dashboard-nav active' : 'dashboard-nav'} onClick={() => selectSection(section.id)}><span>{section.icon}</span>{section.label}{section.id === 'appointments' && pendingAppointments > 0 && <small className="patient-nav-badge">{pendingAppointments}</small>}</button>)}</nav>
            <button type="button" className="dashboard-logout" onClick={onLogout}>↪ Cerrar sesión</button>
        </aside>
        <main className="dashboard-main">
            <header className="dashboard-header"><div><span className="dashboard-caption">CITAMÉDICA / PACIENTE</span><h1>{activeLabel}</h1></div><div className="dashboard-user"><span className="dashboard-avatar">{(profile.nombre || user.name || 'P').slice(0, 1).toUpperCase()}</span><div><strong>{profile.nombre || user.name}</strong><small>{user.email}</small></div><button type="button" onClick={onLogout} aria-label="Cerrar sesión">↪</button></div></header>
            <div className="dashboard-content patient-content">
                {logoutError && <p className="dashboard-error" role="alert">{logoutError}</p>}
                {message && <p className="profile-success" role="status">{message}</p>}
                {error && <p className="dashboard-error" role="alert">{error}</p>}
                {loading ? <p className="dashboard-status" role="status">Cargando tu portal...</p> : <>
                    {activeSection === 'summary' && <section className="patient-overview" aria-labelledby="patient-overview-title">
                        <div className="patient-welcome"><span className="dashboard-caption">TU ESPACIO DE SALUD</span><h2 id="patient-overview-title">Hola, {profile.nombre || user.name}</h2><p>Administra tu información y mantente al tanto de tus citas.</p></div>
                        {!profileComplete && <div className="profile-notice patient-profile-reminder">Completa tu perfil básico para poder solicitar una cita.<button type="button" onClick={() => selectSection('profile')}>Completar perfil</button></div>}
                        <div className="patient-summary-grid">
                            <button type="button" className="patient-summary-card" onClick={() => selectSection('appointments')}><span className="patient-summary-icon">▦</span><small>Citas registradas</small><strong>{appointments.length}</strong><span>Ver mis citas →</span></button>
                            <button type="button" className="patient-summary-card" onClick={() => selectSection('appointments')}><span className="patient-summary-icon patient-pending-icon">◷</span><small>Solicitudes pendientes</small><strong>{pendingAppointments}</strong><span>Revisar estado →</span></button>
                            <button type="button" className="patient-summary-card" onClick={() => selectSection('profile')}><span className="patient-summary-icon">○</span><small>Perfil</small><strong>{profileComplete ? 'Completo' : 'Incompleto'}</strong><span>{profileComplete ? 'Revisar datos →' : 'Completar ahora →'}</span></button>
                        </div>
                        <section className="patient-next-appointment" aria-labelledby="next-appointment-title"><div><span className="dashboard-caption">PRÓXIMA CITA</span><h3 id="next-appointment-title">{nextAppointment ? nextAppointment.doctor : 'Todavía no tienes una cita próxima'}</h3>{nextAppointment ? <p>{nextAppointment.fechaCita} · {timeValue(nextAppointment.horaInicio)} · {nextAppointment.consultorio}</p> : <p>Busca un especialista y solicita un horario disponible.</p>}</div><button type="button" className="button button-primary" onClick={() => selectSection('request')}>{nextAppointment ? 'Solicitar otra cita' : 'Encontrar una cita'}</button></section>
                    </section>}
                    {activeSection === 'profile' && <section className="medicina-page patient-panel" aria-labelledby="patient-profile-title">
                        <div className="medicina-heading"><div><span className="dashboard-caption">INFORMACIÓN PERSONAL</span><h2 id="patient-profile-title">Mi perfil</h2><p>Mantén tus datos básicos actualizados para facilitar la atención.</p></div></div>
                        <form onSubmit={saveProfile}>
                            <div className="patient-form-grid">
                                <label>Nombre<input name="nombre" required maxLength="200" value={profile.nombre} onChange={updateProfile} /></label>
                                <label>Apellido<input name="apellido" required maxLength="200" value={profile.apellido} onChange={updateProfile} /></label>
                                <label>Cédula<input name="cedula" required maxLength="50" value={profile.cedula} onChange={updateProfile} /></label>
                                <label>Teléfono<input name="telefono" maxLength="50" value={profile.telefono ?? ''} onChange={updateProfile} /></label>
                                <label>Fecha de nacimiento<input name="fechaNacimiento" type="date" max={today} value={profile.fechaNacimiento ?? ''} onChange={updateProfile} /></label>
                                <label>Sexo<select name="sexo" value={profile.sexo ?? ''} onChange={updateProfile}><option value="">No especificado</option><option value="M">Masculino</option><option value="F">Femenino</option><option value="O">Otro</option></select></label>
                                <label>Dirección<input name="direccion" maxLength="300" value={profile.direccion ?? ''} onChange={updateProfile} /></label>
                                <label>Ciudad<input name="ciudad" maxLength="100" value={profile.ciudad ?? ''} onChange={updateProfile} /></label>
                            </div>
                            <div className="medicine-modal-actions"><button className="button button-primary" type="submit" disabled={savingProfile}>{savingProfile ? 'Guardando...' : 'Guardar perfil'}</button></div>
                        </form>
                    </section>}
                    {activeSection === 'request' && <section className="medicina-page patient-panel" aria-labelledby="request-appointment-title">
                        <div className="medicina-heading"><div><span className="dashboard-caption">AGENDA MÉDICA</span><h2 id="request-appointment-title">Solicitar una cita</h2><p>Elige médico, consultorio y horario. Tu solicitud quedará pendiente hasta ser confirmada.</p></div></div>
                        {!profileComplete && <div className="profile-notice">Completa primero tu nombre, apellido y cédula. <button type="button" onClick={() => selectSection('profile')}>Ir a mi perfil</button></div>}
                        {doctors.length === 0 && <div className="dashboard-empty">Todavía no hay médicos con horarios disponibles.</div>}
                        <form onSubmit={requestAppointment}>
                            <div className="patient-form-grid">
                                <label>Médico<select required disabled={!profileComplete} value={doctorUserId} onChange={(event) => { setDoctorUserId(event.target.value); setScheduleId(''); setStartTime(''); }}><option value="">Selecciona un médico</option>{doctors.map((doctor) => <option key={doctor.doctorUserId} value={doctor.doctorUserId}>{doctor.nombre} — {doctor.especialidad}</option>)}</select></label>
                                <label>Consultorio / horario<select required disabled={!selectedDoctor} value={scheduleId} onChange={(event) => { setScheduleId(event.target.value); setStartTime(''); }}><option value="">Selecciona un horario</option>{schedules.map((schedule) => <option key={schedule.id} value={schedule.id}>{schedule.consultorio} · {weekdayName(schedule.diaSemana)} · {timeValue(schedule.horaApertura)}–{timeValue(schedule.horaCierre)}</option>)}</select></label>
                                <label>Fecha<input type="date" required min={today} disabled={!selectedSchedule} value={date} onChange={(event) => { setDate(event.target.value); setStartTime(''); }} /></label>
                                <label>Hora disponible<select required disabled={!date || slots.length === 0} value={startTime} onChange={(event) => setStartTime(event.target.value)}><option value="">{date && slots.length === 0 ? 'No hay horas para ese día' : 'Selecciona una hora'}</option>{slots.map((slot) => <option key={slot} value={slot}>{slot}</option>)}</select></label>
                                <label className="patient-field-wide">Motivo de consulta<input maxLength="500" value={reason} onChange={(event) => setReason(event.target.value)} /></label>
                            </div>
                            <div className="medicine-modal-actions"><button className="button button-primary" type="submit" disabled={!profileComplete || requestingAppointment || slots.length === 0}>{requestingAppointment ? 'Enviando...' : 'Enviar solicitud'}</button></div>
                        </form>
                    </section>}
                    {activeSection === 'appointments' && <section className="medicina-page patient-panel" aria-labelledby="patient-appointments-title">
                        <div className="medicina-heading"><div><span className="dashboard-caption">SEGUIMIENTO</span><h2 id="patient-appointments-title">Mis citas</h2><p>Consulta el estado de tus solicitudes y citas médicas.</p></div><button type="button" className="button button-primary" onClick={() => selectSection('request')}>+ Solicitar cita</button></div>
                        {appointments.length === 0 ? <div className="dashboard-empty">Aún no tienes citas solicitadas. <button type="button" onClick={() => selectSection('request')}>Solicitar mi primera cita</button></div> : <div className="dashboard-table-wrap"><table className="dashboard-table"><thead><tr><th>Fecha</th><th>Hora</th><th>Médico</th><th>Consultorio</th><th>Motivo</th><th>Estado</th></tr></thead><tbody>{appointments.map((appointment) => <tr key={appointment.id}><td>{appointment.fechaCita}</td><td>{timeValue(appointment.horaInicio)}–{timeValue(appointment.horaFin)}</td><td>{appointment.doctor}</td><td>{appointment.consultorio}</td><td>{appointment.motivo || '—'}</td><td><span className={`patient-status patient-status-${appointment.estado}`}>{appointment.estado}</span></td></tr>)}</tbody></table></div>}
                    </section>}
                </>}
            </div>
        </main>
    </div>;
}
