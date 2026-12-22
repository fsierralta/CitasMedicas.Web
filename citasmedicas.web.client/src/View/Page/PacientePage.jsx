import { useEffect, useState } from 'react';
import '../../App.css';

const emptyPatient = {
    nombre: '', apellido: '', cedula: '', email: '', telefono: '', fechaNacimiento: '',
    sexo: '', direccion: '', ciudad: '', codigoPostal: '', seguroMedico: '', alergias: '', historialMedico: ''
};

function patientRequest(patient) {
    return {
        nombre: patient.nombre,
        apellido: patient.apellido,
        cedula: patient.cedula,
        email: patient.email,
        telefono: patient.telefono,
        fechaNacimiento: patient.fechaNacimiento || null,
        sexo: patient.sexo,
        direccion: patient.direccion,
        ciudad: patient.ciudad,
        codigoPostal: patient.codigoPostal,
        seguroMedico: patient.seguroMedico,
        alergias: patient.alergias,
        historialMedico: patient.historialMedico,
        activo: patient.activo
    };
}

export default function PacientePage({ onLogout }) {
    const [search, setSearch] = useState('');
    const [patients, setPatients] = useState(null);
    const [loadedKey, setLoadedKey] = useState('');
    const [reloadVersion, setReloadVersion] = useState(0);
    const [error, setError] = useState('');
    const [modalPatient, setModalPatient] = useState(null);
    const [form, setForm] = useState(emptyPatient);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState('');

    const queryKey = `${search.trim()}|${reloadVersion}`;
    const loading = loadedKey !== queryKey;

    useEffect(() => {
        let cancelled = false;
        const params = new URLSearchParams();
        if (search.trim()) params.set('search', search.trim());
        fetch(`/api/doctor/patients?${params}`)
            .then(async (response) => {
                if (response.status === 401) {
                    onLogout();
                    throw new Error('La sesión expiró. Inicia sesión de nuevo.');
                }
                if (!response.ok) {
                    const body = await response.json().catch(() => null);
                    throw new Error(body?.message ?? `No se pudieron cargar los pacientes (HTTP ${response.status}).`);
                }
                return response.json();
            })
            .then((result) => {
                if (!cancelled) {
                    setPatients(result);
                    setError('');
                }
            })
            .catch((requestError) => {
                if (!cancelled) setError(requestError.message);
            })
            .finally(() => {
                if (!cancelled) setLoadedKey(queryKey);
            });
        return () => { cancelled = true; };
    }, [onLogout, queryKey, search]);

    const openModal = (patient = null) => {
        setError('');
        setMessage('');
        setModalPatient(patient?.id ?? 'new');
        setForm(patient ? {
            nombre: patient.nombre ?? '',
            apellido: patient.apellido ?? '',
            cedula: patient.cedula ?? '',
            email: patient.email ?? '',
            telefono: patient.telefono ?? '',
            fechaNacimiento: patient.fechaNacimiento ?? '',
            sexo: patient.sexo ?? '',
            direccion: patient.direccion ?? '',
            ciudad: patient.ciudad ?? '',
            codigoPostal: patient.codigoPostal ?? '',
            seguroMedico: patient.seguroMedico ?? '',
            alergias: patient.alergias ?? '',
            historialMedico: patient.historialMedico ?? ''
        } : { ...emptyPatient });
    };

    const closeModal = () => setModalPatient(null);

    const savePatient = async (event) => {
        event.preventDefault();
        setSaving(true);
        setError('');
        setMessage('');
        try {
            const id = typeof modalPatient === 'number' ? modalPatient : null;
            const response = await fetch(id ? `/api/doctor/patients/${id}` : '/api/doctor/patients', {
                method: id ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(patientRequest(form))
            });
            const body = await response.json().catch(() => null);
            if (response.status === 401) {
                onLogout();
                throw new Error('La sesión expiró. Inicia sesión de nuevo.');
            }
            if (!response.ok) throw new Error(body?.message ?? `No se pudo guardar el paciente (HTTP ${response.status}).`);
            setModalPatient(null);
            setMessage(id ? 'Paciente actualizado correctamente.' : 'Paciente creado correctamente.');
            setReloadVersion((version) => version + 1);
        } catch (saveError) {
            setError(saveError.message);
        } finally {
            setSaving(false);
        }
    };

    const togglePatient = async (patient) => {
        const action = patient.activo ? 'desactivar' : 'reactivar';
        if (!window.confirm(`¿Deseas ${action} al paciente ${patient.nombre} ${patient.apellido}?`)) return;
        setError('');
        setMessage('');
        try {
            const response = patient.activo
                ? await fetch(`/api/doctor/patients/${patient.id}`, { method: 'DELETE' })
                : await fetch(`/api/doctor/patients/${patient.id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ...patientRequest(patient), activo: true })
                });
            if (response.status === 401) {
                onLogout();
                throw new Error('La sesión expiró. Inicia sesión de nuevo.');
            }
            if (!response.ok) {
                const body = await response.json().catch(() => null);
                throw new Error(body?.message ?? `No se pudo ${action} al paciente (HTTP ${response.status}).`);
            }
            setMessage(patient.activo ? 'Paciente desactivado; su historial clínico se conservó.' : 'Paciente reactivado correctamente.');
            setReloadVersion((version) => version + 1);
        } catch (toggleError) {
            setError(toggleError.message);
        }
    };

    return <section className="medicina-page" aria-labelledby="patients-title">
        <div className="medicina-heading"><div><span className="dashboard-caption">REGISTROS CLÍNICOS</span><h2 id="patients-title">Pacientes</h2><p>Administra los datos y el estado de tus pacientes.</p></div>
            <button className="button button-primary" type="button" onClick={() => openModal()}>+ Nuevo paciente</button>
        </div>
        <div className="medicine-toolbar"><div className="medicine-search"><label htmlFor="patient-search">Buscar paciente</label>
            <input id="patient-search" type="search" value={search} maxLength="200" placeholder="Nombre, apellido, cédula o correo" onChange={(event) => { setSearch(event.target.value); setMessage(''); }} />
        </div></div>
        {message && <p className="profile-success" role="status">{message}</p>}
        {error && <p className="dashboard-error" role="alert">{error}</p>}
        {loading && <p className="dashboard-status" role="status">Cargando pacientes...</p>}
        {!loading && !error && patients?.length === 0 && <div className="dashboard-empty">No se encontraron pacientes.</div>}
        {!loading && !error && patients?.length > 0 && <div className="dashboard-table-wrap">
            <table className="dashboard-table"><thead><tr><th>Nombre</th><th>Apellido</th><th>Cédula</th><th>Correo</th><th>Teléfono</th><th>Estado</th><th>Acciones</th></tr></thead>
                <tbody>{patients.map((patient) => <tr key={patient.id}>
                    <td>{patient.nombre}</td><td>{patient.apellido}</td><td>{patient.cedula}</td><td>{patient.email || '—'}</td><td>{patient.telefono || '—'}</td><td>{patient.activo ? 'Activo' : 'Inactivo'}</td>
                    <td className="medicine-actions"><button type="button" onClick={() => openModal(patient)}>Editar</button><button type="button" className={patient.activo ? 'delete-action' : ''} onClick={() => togglePatient(patient)}>{patient.activo ? 'Desactivar' : 'Reactivar'}</button></td>
                </tr>)}</tbody>
            </table>
        </div>}
        {modalPatient !== null && <div className="medicine-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && closeModal()}>
            <div className="medicine-modal patient-modal" role="dialog" aria-modal="true" aria-labelledby="patient-modal-title">
                <button className="modal-close" type="button" aria-label="Cerrar" onClick={closeModal}>×</button>
                <h2 id="patient-modal-title">{typeof modalPatient === 'number' ? 'Editar paciente' : 'Nuevo paciente'}</h2>
                <form onSubmit={savePatient}>
                    <div className="patient-form-grid">
                        <label>Nombre<input required maxLength="200" value={form.nombre} onChange={(event) => setForm({ ...form, nombre: event.target.value })} /></label>
                        <label>Apellido<input required maxLength="200" value={form.apellido} onChange={(event) => setForm({ ...form, apellido: event.target.value })} /></label>
                        <label>Cédula<input required maxLength="50" value={form.cedula} onChange={(event) => setForm({ ...form, cedula: event.target.value })} /></label>
                        <label>Correo electrónico<input type="email" maxLength="200" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
                        <label>Teléfono<input type="tel" maxLength="50" value={form.telefono} onChange={(event) => setForm({ ...form, telefono: event.target.value })} /></label>
                        <label>Fecha de nacimiento<input type="date" value={form.fechaNacimiento} onChange={(event) => setForm({ ...form, fechaNacimiento: event.target.value })} /></label>
                        <label>Sexo<select value={form.sexo} onChange={(event) => setForm({ ...form, sexo: event.target.value })}><option value="">Sin especificar</option><option value="F">Femenino</option><option value="M">Masculino</option><option value="O">Otro</option></select></label>
                        <label>Ciudad<input maxLength="100" value={form.ciudad} onChange={(event) => setForm({ ...form, ciudad: event.target.value })} /></label>
                        <label>Código postal<input maxLength="20" value={form.codigoPostal} onChange={(event) => setForm({ ...form, codigoPostal: event.target.value })} /></label>
                        <label>Seguro médico<input maxLength="200" value={form.seguroMedico} onChange={(event) => setForm({ ...form, seguroMedico: event.target.value })} /></label>
                        <label className="patient-field-wide">Dirección<input maxLength="300" value={form.direccion} onChange={(event) => setForm({ ...form, direccion: event.target.value })} /></label>
                        <label className="patient-field-wide">Alergias<textarea maxLength="500" rows="2" value={form.alergias} onChange={(event) => setForm({ ...form, alergias: event.target.value })} /></label>
                        <label className="patient-field-wide">Historial médico<textarea maxLength="500" rows="3" value={form.historialMedico} onChange={(event) => setForm({ ...form, historialMedico: event.target.value })} /></label>
                    </div>
                    <div className="medicine-modal-actions"><button type="button" className="medicine-cancel" onClick={closeModal}>Cancelar</button><button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Guardando...' : 'Guardar paciente'}</button></div>
                </form>
            </div>
        </div>}
    </section>;
}
