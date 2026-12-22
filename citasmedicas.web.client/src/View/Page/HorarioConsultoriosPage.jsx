import { useEffect, useState } from 'react';
import DataTable from '../Components/DataTable.jsx';
import '../../App.css';

const weekdays = [
    ['0', 'Domingo'], ['1', 'Lunes'], ['2', 'Martes'], ['3', 'Miércoles'],
    ['4', 'Jueves'], ['5', 'Viernes'], ['6', 'Sábado']
];
const emptySchedule = {
    consultorioId: '', diaSemana: '1', horaApertura: '09:00', horaCierre: '17:00',
    cupoPorTurno: '5', tiempoPorConsulta: '00:30'
};

function timeValue(value) {
    return value ? value.slice(0, 5) : '';
}

export default function HorarioConsultoriosPage({ onLogout, onGoToOffices }) {
    const [schedules, setSchedules] = useState(null);
    const [offices, setOffices] = useState([]);
    const [loadedVersion, setLoadedVersion] = useState(-1);
    const [reloadVersion, setReloadVersion] = useState(0);
    const [error, setError] = useState('');
    const [modalSchedule, setModalSchedule] = useState(null);
    const [form, setForm] = useState(emptySchedule);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState('');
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
        Promise.all([loadJson('/api/doctor/schedules', 'los horarios'), loadJson('/api/doctor/offices', 'los consultorios')])
            .then(([scheduleResult, officeResult]) => {
                if (cancelled) return;
                setSchedules(scheduleResult);
                setOffices(officeResult);
                setError('');
            })
            .catch((requestError) => {
                if (!cancelled) setError(requestError.message);
            })
            .finally(() => {
                if (!cancelled) setLoadedVersion(reloadVersion);
            });
        return () => { cancelled = true; };
    }, [onLogout, reloadVersion]);

    const openModal = (schedule = null) => {
        setError('');
        setMessage('');
        setModalSchedule(schedule?.id ?? 'new');
        setForm(schedule ? {
            consultorioId: String(schedule.consultorioId),
            diaSemana: String(schedule.diaSemanaId),
            horaApertura: timeValue(schedule.horaApertura),
            horaCierre: timeValue(schedule.horaCierre),
            cupoPorTurno: String(schedule.cupoPorTurno),
            tiempoPorConsulta: timeValue(schedule.tiempoPorConsulta)
        } : { ...emptySchedule, consultorioId: offices.length === 1 ? String(offices[0].id) : '' });
    };

    const closeModal = () => setModalSchedule(null);

    const saveSchedule = async (event) => {
        event.preventDefault();
        setSaving(true);
        setError('');
        setMessage('');
        try {
            const id = typeof modalSchedule === 'number' ? modalSchedule : null;
            const response = await fetch(id ? `/api/doctor/schedules/${id}` : '/api/doctor/schedules', {
                method: id ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    consultorioId: Number(form.consultorioId),
                    diaSemana: Number(form.diaSemana),
                    horaApertura: `${form.horaApertura}:00`,
                    horaCierre: `${form.horaCierre}:00`,
                    cupoPorTurno: Number(form.cupoPorTurno),
                    tiempoPorConsulta: `${form.tiempoPorConsulta}:00`
                })
            });
            const body = await response.json().catch(() => null);
            if (response.status === 401) {
                onLogout();
                throw new Error('La sesión expiró. Inicia sesión de nuevo.');
            }
            if (!response.ok) throw new Error(body?.message ?? `No se pudo guardar el horario (HTTP ${response.status}).`);
            setModalSchedule(null);
            setMessage(id ? 'Horario actualizado correctamente.' : 'Horario creado correctamente.');
            setReloadVersion((version) => version + 1);
        } catch (saveError) {
            setError(saveError.message);
        } finally {
            setSaving(false);
        }
    };

    const deleteSchedule = async (schedule) => {
        if (!window.confirm(`¿Eliminar el horario de ${schedule.diaSemana} en "${schedule.consultorio}"?`)) return;
        setError('');
        setMessage('');
        try {
            const response = await fetch(`/api/doctor/schedules/${schedule.id}`, { method: 'DELETE' });
            if (response.status === 401) {
                onLogout();
                throw new Error('La sesión expiró. Inicia sesión de nuevo.');
            }
            if (!response.ok) {
                const body = await response.json().catch(() => null);
                throw new Error(body?.message ?? `No se pudo eliminar el horario (HTTP ${response.status}).`);
            }
            setMessage('Horario eliminado correctamente.');
            setReloadVersion((version) => version + 1);
        } catch (deleteError) {
            setError(deleteError.message);
        }
    };

    return <section className="medicina-page" aria-labelledby="schedules-title">
        <div className="medicina-heading"><div><span className="dashboard-caption">AGENDA MÉDICA</span><h2 id="schedules-title">Horarios de consultorio</h2><p>Define los días y horas de atención de cada consultorio.</p></div>
            <button className="button button-primary" type="button" onClick={() => openModal()} disabled={offices.length === 0}>+ Nuevo horario</button>
        </div>
        {message && <p className="profile-success" role="status">{message}</p>}
        {error && <p className="dashboard-error" role="alert">{error}</p>}
        {loading && <p className="dashboard-status" role="status">Cargando horarios...</p>}
        {!loading && !error && offices.length === 0 && <div className="profile-notice">Primero debes crear un consultorio para poder asignarle horarios. <button type="button" onClick={onGoToOffices}>Ir a Consultorios</button></div>}
        {!loading && !error && offices.length > 0 && <DataTable section="schedules" data={schedules} onEdit={openModal} onDelete={deleteSchedule} />}
        {modalSchedule !== null && <div className="medicine-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && closeModal()}>
            <div className="medicine-modal" role="dialog" aria-modal="true" aria-labelledby="schedule-modal-title">
                <button className="modal-close" type="button" aria-label="Cerrar" onClick={closeModal}>×</button>
                <h2 id="schedule-modal-title">{typeof modalSchedule === 'number' ? 'Editar horario' : 'Nuevo horario'}</h2>
                <form onSubmit={saveSchedule}>
                    <label>Consultorio<select required value={form.consultorioId} onChange={(event) => setForm({ ...form, consultorioId: event.target.value })}>
                        <option value="" disabled>Selecciona un consultorio</option>
                        {offices.map((office) => <option key={office.id} value={office.id}>{office.name}</option>)}
                    </select></label>
                    <label>Día de la semana<select required value={form.diaSemana} onChange={(event) => setForm({ ...form, diaSemana: event.target.value })}>
                        {weekdays.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select></label>
                    <label>Hora de apertura<input type="time" required value={form.horaApertura} onChange={(event) => setForm({ ...form, horaApertura: event.target.value })} /></label>
                    <label>Hora de cierre<input type="time" required value={form.horaCierre} onChange={(event) => setForm({ ...form, horaCierre: event.target.value })} /></label>
                    <label>Cupo por turno<input type="number" required min="1" step="1" value={form.cupoPorTurno} onChange={(event) => setForm({ ...form, cupoPorTurno: event.target.value })} /></label>
                    <label>Duración por consulta<input type="time" required min="00:01" value={form.tiempoPorConsulta} onChange={(event) => setForm({ ...form, tiempoPorConsulta: event.target.value })} /></label>
                    <div className="medicine-modal-actions"><button type="button" className="medicine-cancel" onClick={closeModal}>Cancelar</button><button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Guardando...' : 'Guardar'}</button></div>
                </form>
            </div>
        </div>}
    </section>;
}
