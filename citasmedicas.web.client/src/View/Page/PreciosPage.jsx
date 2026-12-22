import { useEffect, useState } from 'react';
import '../../App.css';

const emptyPrice = { descripcion: '', precio: '' };
const currency = new Intl.NumberFormat('es', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function PreciosPage({ onLogout }) {
    const [prices, setPrices] = useState([]);
    const [loadedVersion, setLoadedVersion] = useState(-1);
    const [reloadVersion, setReloadVersion] = useState(0);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const [modalPrice, setModalPrice] = useState(null);
    const [form, setForm] = useState(emptyPrice);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState('');
    const loading = loadedVersion !== reloadVersion;
    //---------------------------------------------
    useEffect(() => {
        let cancelled = false;
        fetch('/api/doctor/prices')
            .then(async (response) => {
                if (response.status === 401) {
                    onLogout();
                    throw new Error('La sesión expiró. Inicia sesión de nuevo.');
                }
                if (!response.ok) {
                    const body = await response.json().catch(() => null);
                    throw new Error(body?.message ?? `No se pudieron cargar los precios (HTTP ${response.status}).`);
                }
                return response.json();
            })
            .then((result) => {
                if (cancelled) return;
                setPrices(result);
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

    const visiblePrices = prices.filter((price) => price.descripcion.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));

    const openModal = (price = null) => {
        setError('');
        setMessage('');
        setModalPrice(price?.id ?? 'new');
        setForm(price ? { descripcion: price.descripcion, precio: String(price.precio1) } : { ...emptyPrice });
    };

    const closeModal = () => setModalPrice(null);

    const savePrice = async (event) => {
        event.preventDefault();
        setSaving(true);
        setError('');
        setMessage('');
        try {
            const id = typeof modalPrice === 'number' ? modalPrice : null;
            const response = await fetch(id ? `/api/doctor/prices/${id}` : '/api/doctor/prices', {
                method: id ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ descripcion: form.descripcion, precio: Number(form.precio) })
            });
            const body = await response.json().catch(() => null);
            if (response.status === 401) {
                onLogout();
                throw new Error('La sesión expiró. Inicia sesión de nuevo.');
            }
            if (!response.ok) throw new Error(body?.message ?? `No se pudo guardar el precio (HTTP ${response.status}).`);
            setModalPrice(null);
            setMessage(id ? 'Precio actualizado correctamente.' : 'Precio creado correctamente.');
            setReloadVersion((version) => version + 1);
        } catch (saveError) {
            setError(saveError.message);
        } finally {
            setSaving(false);
        }
    };

    const deletePrice = async (price) => {
        if (!window.confirm(`¿Eliminar el precio "${price.descripcion}"?`)) return;
        setError('');
        setMessage('');
        try {
            const response = await fetch(`/api/doctor/prices/${price.id}`, { method: 'DELETE' });
            if (response.status === 401) {
                onLogout();
                throw new Error('La sesión expiró. Inicia sesión de nuevo.');
            }
            if (!response.ok) {
                const body = await response.json().catch(() => null);
                throw new Error(body?.message ?? `No se pudo eliminar el precio (HTTP ${response.status}).`);
            }
            setMessage('Precio eliminado correctamente.');
            setReloadVersion((version) => version + 1);
        } catch (deleteError) {
            setError(deleteError.message);
        }
    };

    return <section className="medicina-page" aria-labelledby="prices-title">
        <div className="medicina-heading"><div><span className="dashboard-caption">SERVICIOS PROFESIONALES</span><h2 id="prices-title">Precios</h2><p>Administra los servicios y tarifas de tu consulta.</p></div>
            <button className="button button-primary" type="button" onClick={() => openModal()}>+ Nuevo precio</button>
        </div>
        <div className="medicine-toolbar"><div className="medicine-search"><label htmlFor="price-search">Buscar servicio</label>
            <input id="price-search" type="search" value={search} maxLength="200" placeholder="Ej. Consulta general" onChange={(event) => setSearch(event.target.value)} />
        </div></div>
        {message && <p className="profile-success" role="status">{message}</p>}
        {error && <p className="dashboard-error" role="alert">{error}</p>}
        {loading && <p className="dashboard-status" role="status">Cargando precios...</p>}
        {!loading && !error && prices.length === 0 && <div className="dashboard-empty">Todavía no hay precios registrados.</div>}
        {!loading && !error && prices.length > 0 && visiblePrices.length === 0 && <div className="dashboard-empty">No se encontraron servicios para esta búsqueda.</div>}
        {!loading && !error && visiblePrices.length > 0 && <div className="dashboard-table-wrap">
            <table className="dashboard-table"><thead><tr><th>Servicio</th><th>Precio</th><th>Fecha de creación</th><th>Acciones</th></tr></thead>
                <tbody>{visiblePrices.map((price) => <tr key={price.id}>
                    <td>{price.descripcion}</td><td>{currency.format(price.precio1)}</td><td>{price.fechaCreacion ? new Date(price.fechaCreacion).toLocaleDateString() : '—'}</td>
                    <td className="medicine-actions"><button type="button" onClick={() => openModal(price)}>Editar</button><button type="button" className="delete-action" onClick={() => deletePrice(price)}>Eliminar</button></td>
                </tr>)}</tbody>
            </table>
        </div>}
        {modalPrice !== null && <div className="medicine-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && closeModal()}>
            <div className="medicine-modal" role="dialog" aria-modal="true" aria-labelledby="price-modal-title">
                <button className="modal-close" type="button" aria-label="Cerrar" onClick={closeModal}>×</button>
                <h2 id="price-modal-title">{typeof modalPrice === 'number' ? 'Editar precio' : 'Nuevo precio'}</h2>
                <form onSubmit={savePrice}>
                    <label>Descripción del servicio<input required maxLength="200" value={form.descripcion} onChange={(event) => setForm({ ...form, descripcion: event.target.value })} /></label>
                    <label>Precio<input type="number" required min="0" max="999999999999.99" step="0.01" value={form.precio} onChange={(event) => setForm({ ...form, precio: event.target.value })} /></label>
                    <div className="medicine-modal-actions"><button type="button" className="medicine-cancel" onClick={closeModal}>Cancelar</button><button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Guardando...' : 'Guardar precio'}</button></div>
                </form>
            </div>
        </div>}
    </section>;
}
