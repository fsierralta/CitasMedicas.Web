import { useEffect, useState } from 'react';
import '../../App.css';

const appointmentStates = [
    ['pendiente', 'Pendiente'], ['confirmada', 'Confirmada'],
    ['cancelada', 'Cancelada'], ['completada', 'Atendida']
];

const emptyAppointment = {
    pacienteId: '', consultorioId: '', horarioConsultorioId: '',
    fechaCita: '', horaInicio: '', estado: 'pendiente', motivo: '', observaciones: ''
};

function timeValue(value) {
    return value ? value.slice(0, 5) : '';
}

function dateValue(value) {
    return value ? value.slice(0, 10) : '';
}

export default function CitaPage({ onLogout, onGoToPatients, onGoToOffices, onGoToSchedules, onAttendAppointment }) {
    const [appointments, setAppointments] = useState(null);
    const [patients, setPatients] = useState([]);
    const [offices, setOffices] = useState([]);
    const [schedules, setSchedules] = useState([]);
    const [loadedVersion, setLoadedVersion] = useState(-1);
    const [reloadVersion, setReloadVersion] = useState(0);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [modalAppointment, setModalAppointment] = useState(null);
    const [form, setForm] = useState(emptyAppointment);
    const [saving, setSaving] = useState(false);
    const loading = loadedVersion !== reloadVersion;

    useEffect(() => {
        let cancelled = false;
        const loadJson = async (url, label) => {
            const response = await fetch(url);
            if (response.status === 401) {
                onLogout();
                throw new Error('La sesión expiró. Inicia sesión de nuevo.');
            }
            if (!response.ok) throw new Error(`No se pudieron cargar ${label} (HTTP ${response.status}).`);
            return response.json();
        };

        Promise.all([
            loadJson('/api/doctor/appointments', 'las citas'),
            loadJson('/api/doctor/patients', 'los pacientes'),
            loadJson('/api/doctor/offices', 'los consultorios'),
            loadJson('/api/doctor/schedules', 'los horarios')
        ]).then(([appointmentResult, patientResult, officeResult, scheduleResult]) => {
            if (cancelled) return;
            setAppointments(appointmentResult);
            setPatients(patientResult.filter((patient) => patient.activo));
            setOffices(officeResult);
            setSchedules(scheduleResult);
            setError('');
        }).catch((requestError) => {
            if (!cancelled) setError(requestError.message);
        }).finally(() => {
            if (!cancelled) setLoadedVersion(reloadVersion);
        });
        return () => { cancelled = true; };
    }, [onLogout, reloadVersion]);

    const officeSchedules = schedules.filter((schedule) =>
        String(schedule.consultorioId) === String(form.consultorioId));

    const openModal = (appointment = null) => {
        setError('');
        setMessage('');
        setModalAppointment(appointment?.id ?? 'new');
        setForm(appointment ? {
            pacienteId: String(appointment.pacienteId),
            consultorioId: String(appointment.consultorioId),
            horarioConsultorioId: String(appointment.horarioConsultorioId),
            fechaCita: dateValue(appointment.fechaCita),
            horaInicio: timeValue(appointment.horaInicio),
            estado: appointment.estado ?? 'pendiente',
            motivo: appointment.motivo ?? '',
            observaciones: appointment.observaciones ?? ''
        } : {
            ...emptyAppointment,
            consultorioId: offices.length === 1 ? String(offices[0].id) : ''
        });
    };

    const closeModal = () => setModalAppointment(null);

    const saveAppointment = async (event) => {
        event.preventDefault();
        setSaving(true);
        setError('');
        setMessage('');
        try {
            const id = typeof modalAppointment === 'number' ? modalAppointment : null;
            const response = await fetch(id ? `/api/doctor/appointments/${id}` : '/api/doctor/appointments', {
                method: id ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    pacienteId: Number(form.pacienteId),
                    horarioConsultorioId: Number(form.horarioConsultorioId),
                    fechaCita: form.fechaCita,
                    horaInicio: `${form.horaInicio}:00`,
                    estado: form.estado,
                    motivo: form.motivo,
                    observaciones: form.observaciones
                })
            });
            const body = await response.json().catch(() => null);
            if (response.status === 401) {
                onLogout();
                throw new Error('La sesión expiró. Inicia sesión de nuevo.');
            }
            if (!response.ok) throw new Error(body?.message ?? `No se pudo guardar la cita (HTTP ${response.status}).`);
            setModalAppointment(null);
            setMessage(id ? 'Cita actualizada correctamente.' : 'Cita creada correctamente.');
            setReloadVersion((version) => version + 1);
        } catch (saveError) {
            setError(saveError.message);
        } finally {
            setSaving(false);
        }
    };

    const deleteAppointment = async (appointment) => {
        if (!window.confirm(`¿Eliminar la cita de ${appointment.paciente} del ${appointment.fechaCita}?`)) return;
        setError('');
        setMessage('');
        try {
            const response = await fetch(`/api/doctor/appointments/${appointment.id}`, { method: 'DELETE' });
            if (response.status === 401) {
                onLogout();
                throw new Error('La sesión expiró. Inicia sesión de nuevo.');
            }
            if (!response.ok) {
                const body = await response.json().catch(() => null);
                throw new Error(body?.message ?? `No se pudo eliminar la cita (HTTP ${response.status}).`);
            }
            setMessage('Cita eliminada correctamente.');
            setReloadVersion((version) => version + 1);
        } catch (deleteError) {
            setError(deleteError.message);
        }
    };

    return <section className="medicina-page" aria-labelledby="appointments-title">
        <div className="medicina-heading">
            <div><span className="dashboard-caption">AGENDA MÉDICA</span><h2 id="appointments-title">Citas</h2><p>Programa, consulta y administra las citas de tus pacientes.</p></div>
            <button className="button button-primary" type="button" onClick={() => openModal()} disabled={patients.length === 0 || offices.length === 0 || schedules.length === 0}>+ Nueva cita</button>
        </div>
        {message && <p className="profile-success" role="status">{message}</p>}
        {error && <p className="dashboard-error" role="alert">{error}</p>}
        {loading && <p className="dashboard-status" role="status">Cargando citas...</p>}
        {!loading && !error && patients.length === 0 && <div className="profile-notice">Primero debes tener pacientes activos. <button type="button" onClick={onGoToPatients}>Ir a Pacientes</button></div>}
        {!loading && !error && offices.length === 0 && <div className="profile-notice">Primero debes crear un consultorio. <button type="button" onClick={onGoToOffices}>Ir a Consultorios</button></div>}
        {!loading && !error && schedules.length === 0 && offices.length > 0 && <div className="profile-notice">Primero debes crear un horario de atención. <button type="button" onClick={onGoToSchedules}>Ir a Horarios</button></div>}
        {!loading && !error && patients.length > 0 && offices.length > 0 && schedules.length > 0 && (
            appointments?.length === 0
                ? <div className="dashboard-empty">Todavía no hay citas registradas.</div>
                : <div className="dashboard-table-wrap"><table className="dashboard-table">
                    <thead><tr><th>Fecha</th><th>Hora</th><th>Paciente</th><th>Consultorio</th><th>Motivo</th><th>Estado</th><th>Acciones</th></tr></thead>
                    <tbody>{appointments.map((appointment) => <tr key={appointment.id}>
                        <td>{appointment.fechaCita}</td><td>{timeValue(appointment.horaInicio)} - {timeValue(appointment.horaFin)}</td>
                        <td>{appointment.paciente}</td><td>{appointment.consultorio}</td><td>{appointment.motivo || '—'}</td>
                        <td>{appointment.estado === 'completada' ? 'Atendida' : appointment.estado}</td>
                        <td className="medicine-actions"><button type="button" onClick={() => onAttendAppointment(appointment)}>Atender</button><button type="button" onClick={() => openModal(appointment)}>Editar</button><button type="button" className="delete-action" onClick={() => deleteAppointment(appointment)}>Eliminar</button></td>
                    </tr>)}</tbody>
                </table></div>
        )}
        {modalAppointment !== null && <div className="medicine-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && closeModal()}>
            <div className="medicine-modal patient-modal" role="dialog" aria-modal="true" aria-labelledby="appointment-modal-title">
                <button className="modal-close" type="button" aria-label="Cerrar" onClick={closeModal}>×</button>
                <h2 id="appointment-modal-title">{typeof modalAppointment === 'number' ? 'Editar cita' : 'Nueva cita'}</h2>
                <form onSubmit={saveAppointment}>
                    <div className="patient-form-grid">
                        <label>Paciente<select required value={form.pacienteId} onChange={(event) => setForm({ ...form, pacienteId: event.target.value })}><option value="" disabled>Selecciona un paciente</option>{patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.nombre} {patient.apellido}</option>)}</select></label>
                        <label>Consultorio<select required value={form.consultorioId} onChange={(event) => setForm({ ...form, consultorioId: event.target.value, horarioConsultorioId: '' })}><option value="" disabled>Selecciona un consultorio</option>{offices.map((office) => <option key={office.id} value={office.id}>{office.name}</option>)}</select></label>
                        <label>Horario<select required value={form.horarioConsultorioId} onChange={(event) => setForm({ ...form, horarioConsultorioId: event.target.value })}><option value="" disabled>Selecciona un horario</option>{officeSchedules.map((schedule) => <option key={schedule.id} value={schedule.id}>{schedule.diaSemana}: {timeValue(schedule.horaApertura)} - {timeValue(schedule.horaCierre)}</option>)}</select></label>
                        <label>Fecha<input type="date" required value={form.fechaCita} onChange={(event) => setForm({ ...form, fechaCita: event.target.value })} /></label>
                        <label>Hora de inicio<input type="time" required value={form.horaInicio} onChange={(event) => setForm({ ...form, horaInicio: event.target.value })} /></label>
                        <label>Estado<select required value={form.estado} onChange={(event) => setForm({ ...form, estado: event.target.value })}>{appointmentStates.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                        <label className="patient-field-wide">Motivo<input maxLength="500" value={form.motivo} onChange={(event) => setForm({ ...form, motivo: event.target.value })} /></label>
                        <label className="patient-field-wide">Observaciones<textarea maxLength="1000" rows="3" value={form.observaciones} onChange={(event) => setForm({ ...form, observaciones: event.target.value })} /></label>
                    </div>
                    <div className="medicine-modal-actions"><button type="button" className="medicine-cancel" onClick={closeModal}>Cancelar</button><button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Guardando...' : 'Guardar cita'}</button></div>
                </form>
            </div>
        </div>}
    </section>;
}
