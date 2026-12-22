import { useEffect, useState } from 'react';
import DataTable from '../Components/DataTable.jsx';
import '../../App.css';

const emptyOffice = { name: '', ubicacion: '', latitud: '', longitud: '' };

export default function ConsultorioPage({ onLogout }) {
    const [offices, setOffices] = useState(null);
    const [loadedVersion, setLoadedVersion] = useState(-1);
    const [error, setError] = useState('');
    const [reloadVersion, setReloadVersion] = useState(0);
    const [modalOffice, setModalOffice] = useState(null);
    const [form, setForm] = useState(emptyOffice);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState('');
    const loading = loadedVersion !== reloadVersion;

    useEffect(() => {
        let cancelled = false;
        fetch('/api/doctor/offices')
            .then(async (response) => {
                if (response.status === 401) {
                    onLogout();
                    throw new Error('La sesión expiró. Inicia sesión de nuevo.');
                }
                if (!response.ok) {
                    const body = await response.json().catch(() => null);
                    throw new Error(body?.message ?? `No se pudieron cargar los consultorios (HTTP ${response.status}).`);
                }
                return response.json();
            })
            .then((result) => {
                if (!cancelled) setOffices(result);
            })
            .catch((requestError) => {
                if (!cancelled) setError(requestError.message);
            })
            .finally(() => {
                if (!cancelled) setLoadedVersion(reloadVersion);
            });
        return () => { cancelled = true; };
    }, [onLogout, reloadVersion]);

    const openModal = (office = null) => {
        setError('');
        setMessage('');
        setModalOffice(office?.id ?? 'new');
        setForm(office ? {
            name: office.name ?? '',
            ubicacion: office.ubicacion ?? '',
            latitud: office.latitud?.toString() ?? '',
            longitud: office.longitud?.toString() ?? ''
        } : { ...emptyOffice });
    };

    const closeModal = () => setModalOffice(null);

    const saveOffice = async (event) => {
        event.preventDefault();
        setSaving(true);
        setError('');
        setMessage('');
        try {
            const id = typeof modalOffice === 'number' ? modalOffice : null;
            const response = await fetch(id ? `/api/doctor/offices/${id}` : '/api/doctor/offices', {
                method: id ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: form.name,
                    ubicacion: form.ubicacion,
                    latitud: form.latitud === '' ? null : Number(form.latitud),
                    longitud: form.longitud === '' ? null : Number(form.longitud)
                })
            });
            const body = await response.json().catch(() => null);
            if (!response.ok) throw new Error(body?.message ?? `No se pudo guardar el consultorio (HTTP ${response.status}).`);
            setModalOffice(null);
            setMessage(id ? 'Consultorio actualizado correctamente.' : 'Consultorio creado correctamente.');
            setReloadVersion((version) => version + 1);
        } catch (saveError) {
            setError(saveError.message);
        } finally {
            setSaving(false);
        }
    };

    const deleteOffice = async (office) => {
        if (!window.confirm(`¿Eliminar el consultorio "${office.name}"?`)) return;
        setError('');
        setMessage('');
        try {
            const response = await fetch(`/api/doctor/offices/${office.id}`, { method: 'DELETE' });
            if (!response.ok) {
                const body = await response.json().catch(() => null);
                throw new Error(body?.message ?? `No se pudo eliminar el consultorio (HTTP ${response.status}).`);
            }
            setMessage('Consultorio eliminado correctamente.');
            setReloadVersion((version) => version + 1);
        } catch (deleteError) {
            setError(deleteError.message);
        }
    };

    return <section className="medicina-page" aria-labelledby="consultorio-title">
        <div className="medicina-heading"><div><span className="dashboard-caption">ESPACIOS DE ATENCIÓN</span><h2 id="consultorio-title">Consultorios</h2><p>Administra los consultorios asociados a tu perfil médico.</p></div>
            <button className="button button-primary" type="button" onClick={() => openModal()}>+ Nuevo consultorio</button>
        </div>
        {message && <p className="profile-success" role="status">{message}</p>}
        {error && <p className="dashboard-error" role="alert">{error}</p>}
        {loading && <p className="dashboard-status" role="status">Cargando consultorios...</p>}
        {!loading && !error && <DataTable section="offices" data={offices} onEdit={openModal} onDelete={deleteOffice} />}
        {modalOffice !== null && <div className="medicine-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && closeModal()}>
            <div className="medicine-modal" role="dialog" aria-modal="true" aria-labelledby="office-modal-title">
                <button className="modal-close" type="button" aria-label="Cerrar" onClick={closeModal}>×</button>
                <h2 id="office-modal-title">{typeof modalOffice === 'number' ? 'Editar consultorio' : 'Nuevo consultorio'}</h2>
                <form onSubmit={saveOffice}>
                    <label>Nombre<input required maxLength="200" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
                    <label>Ubicación<input required value={form.ubicacion} onChange={(event) => setForm({ ...form, ubicacion: event.target.value })} /></label>
                    <label>Latitud<input type="number" step="0.000001" min="-90" max="90" value={form.latitud} onChange={(event) => setForm({ ...form, latitud: event.target.value })} /></label>
                    <label>Longitud<input type="number" step="0.000001" min="-180" max="180" value={form.longitud} onChange={(event) => setForm({ ...form, longitud: event.target.value })} /></label>
                    <div className="medicine-modal-actions"><button type="button" className="medicine-cancel" onClick={closeModal}>Cancelar</button><button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Guardando...' : 'Guardar'}</button></div>
                </form>
            </div>
        </div>}
    </section>;
}
