import { useEffect, useState } from 'react';
import '../../App.css';

const emptyMedicine = { codprod: '', desprod: '', tipo: '', codbarras: '' };
const pageSizes = [10, 25, 50];

export default function MedicinaPage({ onLogout }) {
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [reloadVersion, setReloadVersion] = useState(0);
    const [result, setResult] = useState(null);
    const [resultKey, setResultKey] = useState('');
    const [error, setError] = useState('');
    const [errorKey, setErrorKey] = useState('');
    const [modalMedicine, setModalMedicine] = useState(null);
    const [form, setForm] = useState(emptyMedicine);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState('');

    const queryKey = `${search.trim()}|${page}|${pageSize}`;
    const loading = resultKey !== queryKey && errorKey !== queryKey;
    const visibleError = errorKey === queryKey ? error : '';

    useEffect(() => {
        let cancelled = false;
        const params = new URLSearchParams({ desprod: search.trim(), page: String(page), pageSize: String(pageSize) });
        fetch(`/api/doctor/medicines?${params}`)
            .then(async (response) => {
                if (response.status === 401) {
                    onLogout();
                    throw new Error('La sesión expiró. Inicia sesión de nuevo.');
                }
                if (!response.ok) {
                    const body = await response.json().catch(() => null);
                    throw new Error(body?.message ?? `No se pudieron cargar las medicinas (HTTP ${response.status}).`);
                }
                return response.json();
            })
            .then((data) => {
                if (cancelled) return;
                setResult(data);
                setResultKey(queryKey);
                setError('');
                setErrorKey('');
                if (data.page !== page) setPage(data.page);
            })
            .catch((requestError) => {
                if (cancelled) return;
                setError(requestError.message);
                setErrorKey(queryKey);
            });
        return () => { cancelled = true; };
    }, [queryKey, reloadVersion, onLogout, search, page, pageSize]);

    const openModal = (medicine = null) => {
        setError('');
        setMessage('');
        setModalMedicine(medicine?.id ?? 'new');
        setForm(medicine ? {
            codprod: medicine.codprod ?? '',
            desprod: medicine.desprod ?? '',
            tipo: medicine.tipo ?? '',
            codbarras: medicine.codbarras ?? ''
        } : { ...emptyMedicine });
    };

    const closeModal = () => setModalMedicine(null);

    const saveMedicine = async (event) => {
        event.preventDefault();
        setSaving(true);
        setError('');
        setMessage('');
        try {
            const id = typeof modalMedicine === 'number' ? modalMedicine : null;
            const response = await fetch(id ? `/api/doctor/medicines/${id}` : '/api/doctor/medicines', {
                method: id ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(form)
            });
            const body = await response.json().catch(() => null);
            if (!response.ok) throw new Error(body?.message ?? `No se pudo guardar la medicina (HTTP ${response.status}).`);
            setModalMedicine(null);
            setMessage(id ? 'Medicina actualizada correctamente.' : 'Medicina creada correctamente.');
            setReloadVersion((version) => version + 1);
        } catch (saveError) {
            setError(saveError.message);
            setErrorKey(queryKey);
        } finally {
            setSaving(false);
        }
    };

    const deleteMedicine = async (medicine) => {
        if (!window.confirm(`¿Eliminar la medicina "${medicine.desprod}"?`)) return;
        setError('');
        setMessage('');
        try {
            const response = await fetch(`/api/doctor/medicines/${medicine.id}`, { method: 'DELETE' });
            if (!response.ok) {
                const body = await response.json().catch(() => null);
                throw new Error(body?.message ?? `No se pudo eliminar la medicina (HTTP ${response.status}).`);
            }
            setMessage('Medicina eliminada correctamente.');
            setReloadVersion((version) => version + 1);
        } catch (deleteError) {
            setError(deleteError.message);
            setErrorKey(queryKey);
        }
    };

    return <section className="medicina-page" aria-labelledby="medicina-title">
        <div className="medicina-heading"><div><span className="dashboard-caption">CATÁLOGO</span><h2 id="medicina-title">Medicinas</h2><p>Busca y administra el catálogo de medicamentos.</p></div>
            <button className="button button-primary" type="button" onClick={() => openModal()}>+ Nueva medicina</button>
        </div>
        <div className="medicine-toolbar"><div className="medicine-search"><label htmlFor="medicine-desprod">Buscar por descripción</label>
            <input id="medicine-desprod" type="search" value={search} maxLength="200" placeholder="Ej. PARACETAMOL"
                onChange={(event) => { setPage(1); setSearch(event.target.value); setMessage(''); setError(''); }} />
        </div></div>
        {message && <p className="profile-success" role="status">{message}</p>}
        {visibleError && <p className="dashboard-error" role="alert">{visibleError}</p>}
        {loading && <p className="dashboard-status" role="status">Cargando medicinas...</p>}
        {!loading && !visibleError && result && <>
            {result.items.length === 0 ? <div className="dashboard-empty">No se encontraron medicinas para esta búsqueda.</div> : <div className="dashboard-table-wrap">
                <table className="dashboard-table"><thead><tr><th>Código</th><th>Medicamento</th><th>Tipo</th><th>Código de barras</th><th>Acciones</th></tr></thead>
                    <tbody>{result.items.map((medicine) => <tr key={medicine.id}>
                        <td>{medicine.codprod}</td><td>{medicine.desprod}</td><td>{medicine.tipo}</td><td>{medicine.codbarras || '—'}</td>
                        <td className="medicine-actions"><button type="button" onClick={() => openModal(medicine)}>Editar</button><button type="button" className="delete-action" onClick={() => deleteMedicine(medicine)}>Eliminar</button></td>
                    </tr>)}</tbody>
                </table>
            </div>}
            <div className="medicine-pagination"><span>{result.totalCount} resultados · Página {result.page} de {result.totalPages}</span>
                <div className="medicine-pagination-controls"><label>Por página<select value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1); }}>
                    {pageSizes.map((size) => <option key={size} value={size}>{size}</option>)}
                </select></label>
                    <button type="button" onClick={() => setPage(result.page - 1)} disabled={result.page <= 1}>Anterior</button>
                    <button type="button" onClick={() => setPage(result.page + 1)} disabled={result.page >= result.totalPages}>Siguiente</button>
                </div>
            </div>
        </>}
        {modalMedicine !== null && <div className="medicine-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && closeModal()}>
            <div className="medicine-modal" role="dialog" aria-modal="true" aria-labelledby="medicine-modal-title">
                <button className="modal-close" type="button" aria-label="Cerrar" onClick={closeModal}>×</button>
                <h2 id="medicine-modal-title">{typeof modalMedicine === 'number' ? 'Editar medicina' : 'Nueva medicina'}</h2>
                <form onSubmit={saveMedicine}>
                    <label>Código<input required maxLength="50" value={form.codprod} onChange={(event) => setForm({ ...form, codprod: event.target.value })} /></label>
                    <label>Descripción<input required maxLength="200" value={form.desprod} onChange={(event) => setForm({ ...form, desprod: event.target.value })} /></label>
                    <label>Tipo<input required maxLength="10" value={form.tipo} onChange={(event) => setForm({ ...form, tipo: event.target.value })} /></label>
                    <label>Código de barras<input maxLength="100" value={form.codbarras} onChange={(event) => setForm({ ...form, codbarras: event.target.value })} /></label>
                    <div className="medicine-modal-actions"><button type="button" className="medicine-cancel" onClick={closeModal}>Cancelar</button><button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Guardando...' : 'Guardar'}</button></div>
                </form>
            </div>
        </div>}
    </section>;
}
