import { useEffect, useState } from 'react';
import '../../App.css';

const emptyRecord = {
    pacienteId: '', grupoSanguineo: '', alergias: '', antecedentesPersonales: '', antecedentesFamiliares: '', habitos: ''
};
const bloodTypes = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export default function HistoriasClinicasPage({ onLogout }) {
    const [records, setRecords] = useState([]);
    const [patients, setPatients] = useState([]);
    const [loadedVersion, setLoadedVersion] = useState(-1);
    const [reloadVersion, setReloadVersion] = useState(0);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const [modalRecord, setModalRecord] = useState(null);
    const [form, setForm] = useState(emptyRecord);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState('');
    const loading = loadedVersion !== reloadVersion;

    useEffect(() => {
        let cancelled = false;
        const getJson = async (url, label) => {
            const response = await fetch(url);
            if (response.status === 401) {
                onLogout();
                throw new Error('La sesión expiró. Inicia sesión de nuevo.');
            }
            if (!response.ok) throw new Error(`No se pudieron cargar ${label} (HTTP ${response.status}).`);
            return response.json();
        };
        Promise.all([getJson('/api/doctor/medical-records', 'las historias clínicas'), getJson('/api/doctor/patients', 'los pacientes')])
            .then(([recordResult, patientResult]) => {
                if (cancelled) return;
                setRecords(recordResult);
                setPatients(patientResult);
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

    const patientsWithoutRecord = patients.filter((patient) => patient.activo && !records.some((record) => record.pacienteId === patient.id));
    const visibleRecords = records.filter((record) => {
        const value = search.trim().toLocaleLowerCase();
        return !value || [record.paciente, record.numeroHistoria, record.grupoSanguineo]
            .some((field) => field?.toLocaleLowerCase().includes(value));
    });

    const openModal = (record = null) => {
        setError('');
        setMessage('');
        setModalRecord(record?.id ?? 'new');
        setForm(record ? {
            pacienteId: String(record.pacienteId),
            grupoSanguineo: record.grupoSanguineo ?? '',
            alergias: record.alergias ?? '',
            antecedentesPersonales: record.antecedentesPersonales ?? '',
            antecedentesFamiliares: record.antecedentesFamiliares ?? '',
            habitos: record.habitos ?? ''
        } : { ...emptyRecord, pacienteId: patientsWithoutRecord.length === 1 ? String(patientsWithoutRecord[0].id) : '' });
    };

    const closeModal = () => setModalRecord(null);

    const saveRecord = async (event) => {
        event.preventDefault();
        setSaving(true);
        setError('');
        setMessage('');
        try {
            const id = typeof modalRecord === 'number' ? modalRecord : null;
            const response = await fetch(id ? `/api/doctor/medical-records/${id}` : '/api/doctor/medical-records', {
                method: id ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    pacienteId: Number(form.pacienteId),
                    grupoSanguineo: form.grupoSanguineo,
                    alergias: form.alergias,
                    antecedentesPersonales: form.antecedentesPersonales,
                    antecedentesFamiliares: form.antecedentesFamiliares,
                    habitos: form.habitos
                })
            });
            const body = await response.json().catch(() => null);
            if (response.status === 401) {
                onLogout();
                throw new Error('La sesión expiró. Inicia sesión de nuevo.');
            }
            if (!response.ok) throw new Error(body?.message ?? `No se pudo guardar la historia clínica (HTTP ${response.status}).`);
            setModalRecord(null);
            setMessage(id ? 'Historia clínica actualizada correctamente.' : 'Historia clínica creada correctamente.');
            setReloadVersion((version) => version + 1);
        } catch (saveError) {
            setError(saveError.message);
        } finally {
            setSaving(false);
        }
    };

    const deleteRecord = async (record) => {
        if (!window.confirm(`¿Eliminar permanentemente la historia clínica ${record.numeroHistoria} de ${record.paciente}? Esta acción no elimina al paciente.`)) return;
        setError('');
        setMessage('');
        try {
            const response = await fetch(`/api/doctor/medical-records/${record.id}`, { method: 'DELETE' });
            if (response.status === 401) {
                onLogout();
                throw new Error('La sesión expiró. Inicia sesión de nuevo.');
            }
            if (!response.ok) {
                const body = await response.json().catch(() => null);
                throw new Error(body?.message ?? `No se pudo eliminar la historia clínica (HTTP ${response.status}).`);
            }
            setMessage('Historia clínica eliminada correctamente.');
            setReloadVersion((version) => version + 1);
        } catch (deleteError) {
            setError(deleteError.message);
        }
    };

    return <section className="medicina-page" aria-labelledby="medical-records-title">
        <div className="medicina-heading"><div><span className="dashboard-caption">REGISTRO MÉDICO CONFIDENCIAL</span><h2 id="medical-records-title">Historias clínicas</h2><p>Consulta y administra antecedentes médicos de tus pacientes.</p></div>
            <button className="button button-primary" type="button" onClick={() => openModal()} disabled={patientsWithoutRecord.length === 0}>+ Nueva historia</button>
        </div>
        <div className="medicine-toolbar"><div className="medicine-search"><label htmlFor="medical-record-search">Buscar historia</label>
            <input id="medical-record-search" type="search" value={search} maxLength="200" placeholder="Paciente, número de historia o grupo sanguíneo" onChange={(event) => setSearch(event.target.value)} />
        </div></div>
        {message && <p className="profile-success" role="status">{message}</p>}
        {error && <p className="dashboard-error" role="alert">{error}</p>}
        {loading && <p className="dashboard-status" role="status">Cargando historias clínicas...</p>}
        {!loading && !error && records.length === 0 && <div className="dashboard-empty">Todavía no hay historias clínicas registradas.</div>}
        {!loading && !error && records.length > 0 && visibleRecords.length === 0 && <div className="dashboard-empty">No se encontraron historias para esta búsqueda.</div>}
        {!loading && !error && visibleRecords.length > 0 && <div className="dashboard-table-wrap">
            <table className="dashboard-table"><thead><tr><th>Número</th><th>Paciente</th><th>Grupo sanguíneo</th><th>Alergias</th><th>Fecha de creación</th><th>Acciones</th></tr></thead>
                <tbody>{visibleRecords.map((record) => <tr key={record.id}>
                    <td>{record.numeroHistoria}</td><td>{record.paciente}</td><td>{record.grupoSanguineo || '—'}</td><td>{record.alergias || '—'}</td><td>{record.fechaCreacion ? new Date(record.fechaCreacion).toLocaleDateString() : '—'}</td>
                    <td className="medicine-actions"><button type="button" onClick={() => openModal(record)}>Editar</button><button type="button" className="delete-action" onClick={() => deleteRecord(record)}>Eliminar</button></td>
                </tr>)}</tbody>
            </table>
        </div>}
        {modalRecord !== null && <div className="medicine-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && closeModal()}>
            <div className="medicine-modal patient-modal" role="dialog" aria-modal="true" aria-labelledby="medical-record-modal-title">
                <button className="modal-close" type="button" aria-label="Cerrar" onClick={closeModal}>×</button>
                <h2 id="medical-record-modal-title">{typeof modalRecord === 'number' ? 'Editar historia clínica' : 'Nueva historia clínica'}</h2>
                <form onSubmit={saveRecord}>
                    <div className="patient-form-grid">
                        <label className="patient-field-wide">Paciente<select required value={form.pacienteId} disabled={typeof modalRecord === 'number'} onChange={(event) => setForm({ ...form, pacienteId: event.target.value })}>
                            <option value="" disabled>Selecciona un paciente</option>
                            {(typeof modalRecord === 'number' ? patients.filter((patient) => patient.id === Number(form.pacienteId)) : patientsWithoutRecord).map((patient) => <option key={patient.id} value={patient.id}>{patient.nombre} {patient.apellido} · {patient.cedula}</option>)}
                        </select></label>
                        <label>Grupo sanguíneo<select value={form.grupoSanguineo} onChange={(event) => setForm({ ...form, grupoSanguineo: event.target.value })}>
                            <option value="">Sin especificar</option>{bloodTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                        </select></label>
                        <label className="patient-field-wide">Alergias<textarea maxLength="500" rows="2" value={form.alergias} onChange={(event) => setForm({ ...form, alergias: event.target.value })} /></label>
                        <label className="patient-field-wide">Antecedentes personales<textarea rows="3" value={form.antecedentesPersonales} onChange={(event) => setForm({ ...form, antecedentesPersonales: event.target.value })} /></label>
                        <label className="patient-field-wide">Antecedentes familiares<textarea rows="3" value={form.antecedentesFamiliares} onChange={(event) => setForm({ ...form, antecedentesFamiliares: event.target.value })} /></label>
                        <label className="patient-field-wide">Hábitos<textarea rows="3" value={form.habitos} onChange={(event) => setForm({ ...form, habitos: event.target.value })} /></label>
                    </div>
                    <div className="medicine-modal-actions"><button type="button" className="medicine-cancel" onClick={closeModal}>Cancelar</button><button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Guardando...' : 'Guardar historia'}</button></div>
                </form>
            </div>
        </div>}
    </section>;
}
