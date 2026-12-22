import { useEffect, useState } from 'react';
import '../../App.css';
import './FacturasPage.css';

const emptyInvoice = { pacienteId: '', citaId: '', precioId: '', monto: '', fecha: localDateValue(), referencia: '' };
const amountFormat = new Intl.NumberFormat('es', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function localDateValue() {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function displayDate(value) {
    return value ? new Date(`${value}T00:00:00`).toLocaleDateString() : '—';
}

export default function FacturasPage({ onLogout }) {
    const [invoices, setInvoices] = useState([]);
    const [patients, setPatients] = useState([]);
    const [appointments, setAppointments] = useState([]);
    const [prices, setPrices] = useState([]);
    const [doctorProfile, setDoctorProfile] = useState(null);
    const [receiptInvoice, setReceiptInvoice] = useState(null);
    const [loadedVersion, setLoadedVersion] = useState(-1);
    const [reloadVersion, setReloadVersion] = useState(0);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [search, setSearch] = useState('');
    const [modalInvoice, setModalInvoice] = useState(null);
    const [form, setForm] = useState(emptyInvoice);
    const [saving, setSaving] = useState(false);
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

        Promise.all([
            getJson('/api/doctor/invoices', 'las facturas'),
            getJson('/api/doctor/patients', 'los pacientes'),
            getJson('/api/doctor/appointments', 'las citas'),
            getJson('/api/doctor/prices', 'los precios'),
            getJson('/api/doctor/profile', 'el perfil del médico')
        ]).then(([invoiceResult, patientResult, appointmentResult, priceResult, profileResult]) => {
            if (cancelled) return;
            setInvoices(invoiceResult);
            setPatients(patientResult);
            setAppointments(appointmentResult);
            setPrices(priceResult);
            setDoctorProfile(profileResult?.exists === false ? null : profileResult);
            setError('');
        }).catch((requestError) => {
            if (!cancelled) setError(requestError.message);
        }).finally(() => {
            if (!cancelled) setLoadedVersion(reloadVersion);
        });
        return () => { cancelled = true; };
    }, [onLogout, reloadVersion]);

    const visibleInvoices = invoices.filter((invoice) => {
        const term = search.trim().toLocaleLowerCase();
        return !term || [invoice.paciente, invoice.referencia, String(invoice.id), String(invoice.monto)]
            .some((value) => value?.toLocaleLowerCase().includes(term));
    });
    const patientAppointments = appointments.filter((appointment) => String(appointment.pacienteId) === String(form.pacienteId));

    const openModal = (invoice = null) => {
        setError('');
        setMessage('');
        setModalInvoice(invoice?.id ?? 'new');
        setForm(invoice ? {
            pacienteId: String(invoice.pacienteId),
            citaId: invoice.citaId ? String(invoice.citaId) : '',
            precioId: String(prices.find((price) => Number(price.precio1) === Number(invoice.monto))?.id ?? ''),
            monto: String(invoice.monto),
            fecha: invoice.fecha,
            referencia: invoice.referencia ?? ''
        } : {
            ...emptyInvoice,
            fecha: localDateValue(),
            pacienteId: patients.length === 1 ? String(patients[0].id) : ''
        });
    };

    const closeModal = () => setModalInvoice(null);

    const saveInvoice = async (event) => {
        event.preventDefault();
        setSaving(true);
        setError('');
        setMessage('');
        try {
            const id = typeof modalInvoice === 'number' ? modalInvoice : null;
            const response = await fetch(id ? `/api/doctor/invoices/${id}` : '/api/doctor/invoices', {
                method: id ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    pacienteId: Number(form.pacienteId),
                    citaId: form.citaId ? Number(form.citaId) : null,
                    precioId: form.precioId ? Number(form.precioId) : null,
                    monto: Number(form.monto),
                    fecha: form.fecha,
                    referencia: form.referencia
                })
            });
            const body = await response.json().catch(() => null);
            if (response.status === 401) {
                onLogout();
                throw new Error('La sesión expiró. Inicia sesión de nuevo.');
            }
            if (!response.ok) throw new Error(body?.message ?? `No se pudo guardar la factura (HTTP ${response.status}).`);
            setModalInvoice(null);
            setMessage(id ? 'Factura actualizada correctamente.' : 'Factura creada correctamente.');
            setReloadVersion((version) => version + 1);
        } catch (saveError) {
            setError(saveError.message);
        } finally {
            setSaving(false);
        }
    };

    const deleteInvoice = async (invoice) => {
        if (!window.confirm(`¿Eliminar la factura #${invoice.id} de ${invoice.paciente}?`)) return;
        setError('');
        setMessage('');
        try {
            const response = await fetch(`/api/doctor/invoices/${invoice.id}`, { method: 'DELETE' });
            if (response.status === 401) {
                onLogout();
                throw new Error('La sesión expiró. Inicia sesión de nuevo.');
            }
            if (!response.ok) {
                const body = await response.json().catch(() => null);
                throw new Error(body?.message ?? `No se pudo eliminar la factura (HTTP ${response.status}).`);
            }
            setMessage('Factura eliminada correctamente.');
            setReloadVersion((version) => version + 1);
        } catch (deleteError) {
            setError(deleteError.message);
        }
    };

    return <section className="medicina-page" aria-labelledby="invoices-title">
        <div className="medicina-heading"><div><span className="dashboard-caption">GESTIÓN DE COBROS</span><h2 id="invoices-title">Facturas</h2><p>Registra y administra los cobros asociados a tus pacientes y citas.</p></div>
            <button className="button button-primary" type="button" onClick={() => openModal()} disabled={patients.length === 0}>+ Nueva factura</button>
        </div>
        <div className="medicine-toolbar"><div className="medicine-search"><label htmlFor="invoice-search">Buscar factura</label>
            <input id="invoice-search" type="search" value={search} maxLength="200" placeholder="Paciente, referencia o número" onChange={(event) => setSearch(event.target.value)} />
        </div></div>
        {message && <p className="profile-success" role="status">{message}</p>}
        {error && <p className="dashboard-error" role="alert">{error}</p>}
        {loading && <p className="dashboard-status" role="status">Cargando facturas...</p>}
        {!loading && !error && patients.length === 0 && <div className="profile-notice">Primero debes registrar pacientes para emitir facturas.</div>}
        {!loading && !error && patients.length > 0 && invoices.length === 0 && <div className="dashboard-empty">Todavía no hay facturas registradas.</div>}
        {!loading && !error && invoices.length > 0 && visibleInvoices.length === 0 && <div className="dashboard-empty">No se encontraron facturas para esta búsqueda.</div>}
        {!loading && !error && visibleInvoices.length > 0 && <div className="dashboard-table-wrap">
            <table className="dashboard-table"><thead><tr><th>Número</th><th>Paciente</th><th>Cita</th><th>Monto</th><th>Fecha</th><th>Referencia</th><th>Acciones</th></tr></thead>
                <tbody>{visibleInvoices.map((invoice) => <tr key={invoice.id}>
                    <td>#{invoice.id}</td><td>{invoice.paciente}</td><td>{displayDate(invoice.fechaCita)}</td><td>{amountFormat.format(invoice.monto)}</td>
                    <td>{displayDate(invoice.fecha)}</td><td>{invoice.referencia || '—'}</td>
                    <td className="medicine-actions"><button type="button" onClick={() => setReceiptInvoice(invoice)}>Recibo PDF</button><button type="button" onClick={() => openModal(invoice)}>Editar</button><button type="button" className="delete-action" onClick={() => deleteInvoice(invoice)}>Eliminar</button></td>
                </tr>)}</tbody>
            </table>
        </div>}
        {receiptInvoice && <div className="receipt-preview-backdrop" role="dialog" aria-modal="true" aria-label={`Vista previa del recibo de pago número ${receiptInvoice.id}`} onMouseDown={(event) => event.target === event.currentTarget && setReceiptInvoice(null)}>
            <div className="receipt-preview-actions">
                <button type="button" onClick={() => setReceiptInvoice(null)}>Cerrar vista previa</button>
                <button type="button" className="receipt-print-button" onClick={() => window.print()}>Imprimir / Guardar PDF</button>
            </div>
            <article className="payment-receipt">
                <header className="payment-receipt-header">
                    <div className="payment-receipt-brand"><span className="payment-receipt-mark" aria-hidden="true">＋</span><div><h1>CitaMédica</h1><p>Comprobante de pago</p></div></div>
                    <div className="payment-receipt-number"><span>RECIBO</span><strong>#{receiptInvoice.id}</strong></div>
                </header>
                <div className="payment-receipt-status">PAGO REGISTRADO</div>
                <section className="payment-receipt-amount"><span>Monto recibido</span><strong>{amountFormat.format(receiptInvoice.monto)}</strong></section>
                <div className="payment-receipt-details">
                    <div><span>Paciente</span><strong>{receiptInvoice.paciente}</strong></div>
                    <div><span>Fecha de pago</span><strong>{displayDate(receiptInvoice.fecha)}</strong></div>
                    <div><span>Servicio / concepto</span><strong>Servicios médicos</strong></div>
                    <div><span>Cita asociada</span><strong>{receiptInvoice.fechaCita ? displayDate(receiptInvoice.fechaCita) : 'Sin cita asociada'}</strong></div>
                    <div className="payment-receipt-reference"><span>Referencia</span><strong>{receiptInvoice.referencia || '—'}</strong></div>
                </div>
                {doctorProfile && <footer className="payment-receipt-footer">
                    <strong>{[doctorProfile.name, doctorProfile.apellidos].filter(Boolean).join(' ')}</strong>
                    {doctorProfile.especialidad && <span>{doctorProfile.especialidad}</span>}
                    {doctorProfile.dniMedico && <span>DNI médico: {doctorProfile.dniMedico}</span>}
                    {doctorProfile.celular && <span>Tel. {doctorProfile.celular}</span>}
                    {(doctorProfile.ciudad || doctorProfile.estado) && <span>{[doctorProfile.ciudad, doctorProfile.estado].filter(Boolean).join(', ')}</span>}
                </footer>}
                <p className="payment-receipt-note">Gracias por confiar en nuestros servicios.</p>
            </article>
        </div>}

        {modalInvoice !== null && <div className="medicine-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && closeModal()}>
            <div className="medicine-modal patient-modal" role="dialog" aria-modal="true" aria-labelledby="invoice-modal-title">
                <button className="modal-close" type="button" aria-label="Cerrar" onClick={closeModal}>×</button>
                <h2 id="invoice-modal-title">{typeof modalInvoice === 'number' ? 'Editar factura' : 'Nueva factura'}</h2>
                <form onSubmit={saveInvoice}>
                    <div className="patient-form-grid">
                        <label className="patient-field-wide">Paciente<select required value={form.pacienteId} onChange={(event) => setForm({ ...form, pacienteId: event.target.value, citaId: '' })}>
                            <option value="" disabled>Selecciona un paciente</option>{patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.nombre} {patient.apellido} · {patient.cedula}</option>)}
                        </select></label>
                        <label className="patient-field-wide">Cita asociada (opcional)<select value={form.citaId} onChange={(event) => setForm({ ...form, citaId: event.target.value })}>
                            <option value="">Sin cita asociada</option>{patientAppointments.map((appointment) => <option key={appointment.id} value={appointment.id}>{displayDate(appointment.fechaCita)} · {appointment.estado}</option>)}
                        </select></label>
                        <label className="patient-field-wide">Precio (opcional)<select value={form.precioId} onChange={(event) => {
                            const price = prices.find((item) => String(item.id) === event.target.value);
                            setForm({ ...form, precioId: event.target.value, monto: price ? String(price.precio1) : form.monto });
                        }}>
                            <option value="">Monto personalizado</option>{prices.map((price) => <option key={price.id} value={price.id}>{price.descripcion} · {amountFormat.format(price.precio1)}</option>)}
                        </select></label>
                        <label>Monto<input type="number" required min="0.01" max="99999999.99" step="0.01" value={form.monto} onChange={(event) => setForm({ ...form, precioId: '', monto: event.target.value })} /></label>
                        <label>Fecha<input type="date" required max={localDateValue()} value={form.fecha} onChange={(event) => setForm({ ...form, fecha: event.target.value })} /></label>
                        <label className="patient-field-wide">Referencia<input maxLength="100" value={form.referencia} onChange={(event) => setForm({ ...form, referencia: event.target.value })} /></label>
                    </div>
                    <div className="medicine-modal-actions"><button type="button" className="medicine-cancel" onClick={closeModal}>Cancelar</button><button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Guardando...' : 'Guardar factura'}</button></div>
                </form>
            </div>
        </div>}
    </section>;
}
