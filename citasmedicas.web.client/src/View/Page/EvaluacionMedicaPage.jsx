import { useEffect, useState } from 'react';
import '../../App.css';
import './EvaluacionMedicaPage.css';
import './EvaluacionMedicaPrint.css';

const emptyEvaluation = {
    pacienteId: '', citapacienteId: '', fechaConsulta: '', motivoConsulta: '', sintomas: '',
    diagnostico: '', tratamiento: '', observaciones: '', informeMedico: '', peso: '', altura: '', temperatura: '',
    presionArterial: '', frecuenciaCardiaca: '', receta: ''
};

function toLocalDateTime(value) {
    if (!value) return '';
    const date = new Date(value);
    const offset = date.getTimezoneOffset() * 60000;
    return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export default function EvaluacionMedicaPage({ onLogout, initialContext = null, onContextConsumed }) {
    const [evaluations, setEvaluations] = useState([]);
    const [patients, setPatients] = useState([]);
    const [appointments, setAppointments] = useState([]);
    const [medicines, setMedicines] = useState([]);
    const [doctorProfile, setDoctorProfile] = useState(null);
    const [printDocument, setPrintDocument] = useState(null);
    const [activeTab, setActiveTab] = useState('diagnosis');
    const [treatmentMedicineSearch, setTreatmentMedicineSearch] = useState('');
    const [recipeMedicineSearch, setRecipeMedicineSearch] = useState('');
    const [loadedVersion, setLoadedVersion] = useState(-1);
    const [reloadVersion, setReloadVersion] = useState(0);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [search, setSearch] = useState('');
    const [modalEvaluation, setModalEvaluation] = useState(null);
    const [form, setForm] = useState(emptyEvaluation);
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
        const getMedicines = async () => {
            const allMedicines = [];
            let page = 1;
            let totalPages;
            do {
                const response = await fetch(`/api/doctor/medicines?page=${page}&pageSize=50`);
                if (response.status === 401) {
                    onLogout();
                    throw new Error('La sesión expiró. Inicia sesión de nuevo.');
                }
                if (!response.ok) throw new Error(`No se pudieron cargar las medicinas (HTTP ${response.status}).`);
                const result = await response.json();
                allMedicines.push(...(result.items ?? []));
                totalPages = result.totalPages ?? 1;
                page += 1;
            } while (page <= totalPages);
            return allMedicines;
        };

        Promise.all([
            getJson('/api/doctor/evaluations', 'las evaluaciones'),
            getJson('/api/doctor/patients', 'los pacientes'),
            getJson('/api/doctor/appointments', 'las citas'),
            getJson('/api/doctor/profile', 'el perfil del médico'),
            getMedicines()
        ]).then(([evaluationResult, patientResult, appointmentResult, profileResult, medicineResult]) => {
            if (cancelled) return;
            setEvaluations(evaluationResult);
            setPatients(patientResult.filter((patient) => patient.activo));
            setAppointments(appointmentResult);
            setMedicines(medicineResult);
            setDoctorProfile(profileResult?.exists === false ? null : profileResult);
            setError('');
        }).catch((requestError) => {
            if (!cancelled) setError(requestError.message);
        }).finally(() => {
            if (!cancelled) setLoadedVersion(reloadVersion);
        });
        return () => { cancelled = true; };
    }, [onLogout, reloadVersion]);

    useEffect(() => {
        if (!initialContext || loading) return;
        openEvaluation({ ...initialContext, isAppointmentContext: true, citapacienteId: initialContext.id });
        onContextConsumed?.();
    }, [initialContext, loading, onContextConsumed]);

    function openEvaluation(evaluation = null) {
        setError('');
        setMessage('');
        setActiveTab('diagnosis');
        setTreatmentMedicineSearch('');
        setRecipeMedicineSearch('');
        setModalEvaluation(evaluation?.id ?? 'new');
        if (evaluation?.isAppointmentContext) {
            setForm({
                ...emptyEvaluation,
                pacienteId: String(evaluation.pacienteId),
                citapacienteId: String(evaluation.id),
                fechaConsulta: toLocalDateTime(new Date()),
                motivoConsulta: evaluation.motivo ?? ''
            });
        } else if (evaluation && typeof evaluation === 'object' && evaluation.pacienteId) {
            setForm({
                pacienteId: String(evaluation.pacienteId), citapacienteId: evaluation.citapacienteId ? String(evaluation.citapacienteId) : '',
                fechaConsulta: toLocalDateTime(evaluation.fechaConsulta), motivoConsulta: evaluation.motivoConsulta ?? '', sintomas: evaluation.sintomas ?? '',
                diagnostico: evaluation.diagnostico ?? '', tratamiento: evaluation.tratamiento ?? '', observaciones: evaluation.observaciones ?? '',
                informeMedico: evaluation.informeMedico ?? '',
                peso: evaluation.peso?.toString() ?? '', altura: evaluation.altura?.toString() ?? '', temperatura: evaluation.temperatura?.toString() ?? '',
                presionArterial: evaluation.presionArterial ?? '', frecuenciaCardiaca: evaluation.frecuenciaCardiaca?.toString() ?? '', receta: evaluation.receta ?? ''
            });
        } else if (evaluation && typeof evaluation === 'object') {
            setForm({
                ...emptyEvaluation,
                pacienteId: String(evaluation.pacienteId),
                citapacienteId: evaluation.id ? String(evaluation.id) : '',
                fechaConsulta: toLocalDateTime(new Date()),
                motivoConsulta: evaluation.motivo ?? ''
            });
        } else {
            setForm({ ...emptyEvaluation, fechaConsulta: toLocalDateTime(new Date()) });
        }
    }

    const closeModal = () => setModalEvaluation(null);

    const appendMedicine = (field, medicine) => {
        const name = medicine.desprod?.trim();
        if (!name) return;
        setForm((current) => {
            const currentValue = current[field]?.trim() ?? '';
            if (currentValue.includes(name)) return current;
            return { ...current, [field]: currentValue ? `${currentValue}\n${name}` : name };
        });
    };

    const visibleMedicines = (searchValue) => medicines.filter((medicine) => {
        const term = searchValue.trim().toLocaleLowerCase();
        return !term || [medicine.desprod, medicine.codprod, medicine.tipo]
            .some((value) => value?.toLocaleLowerCase().includes(term));
    });

    const saveEvaluation = async (event) => {
        event.preventDefault();
        if (!form.pacienteId || !form.fechaConsulta) {
            setActiveTab('diagnosis');
            setError('Selecciona un paciente e indica la fecha y hora de consulta antes de guardar.');
            return;
        }
        setSaving(true);
        setError('');
        setMessage('');
        try {
            const id = typeof modalEvaluation === 'number' ? modalEvaluation : null;
            const response = await fetch(id ? `/api/doctor/evaluations/${id}` : '/api/doctor/evaluations', {
                method: id ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    pacienteId: Number(form.pacienteId), citapacienteId: form.citapacienteId ? Number(form.citapacienteId) : null,
                    fechaConsulta: form.fechaConsulta ? new Date(form.fechaConsulta).toISOString() : null,
                    motivoConsulta: form.motivoConsulta, sintomas: form.sintomas, diagnostico: form.diagnostico,
                    tratamiento: form.tratamiento, observaciones: form.observaciones, informeMedico: form.informeMedico,
                    peso: form.peso ? Number(form.peso) : null, altura: form.altura ? Number(form.altura) : null,
                    temperatura: form.temperatura ? Number(form.temperatura) : null, presionArterial: form.presionArterial,
                    frecuenciaCardiaca: form.frecuenciaCardiaca ? Number(form.frecuenciaCardiaca) : null, receta: form.receta
                })
            });
            const body = await response.json().catch(() => null);
            if (response.status === 401) {
                onLogout();
                throw new Error('La sesión expiró. Inicia sesión de nuevo.');
            }
            if (!response.ok) throw new Error(body?.message ?? `No se pudo guardar la evaluación (HTTP ${response.status}).`);
            setModalEvaluation(null);
            setMessage(id ? 'Evaluación actualizada correctamente.' : 'Evaluación registrada y cita atendida correctamente.');
            setReloadVersion((version) => version + 1);
        } catch (saveError) {
            setError(saveError.message);
        } finally {
            setSaving(false);
        }
    };

    const visibleEvaluations = evaluations.filter((evaluation) => {
        const value = search.trim().toLocaleLowerCase();
        return !value || [evaluation.paciente, evaluation.motivoConsulta, evaluation.diagnostico, evaluation.tratamiento, evaluation.informeMedico]
            .some((field) => field?.toLocaleLowerCase().includes(value));
    });

    const patientAppointments = appointments.filter((appointment) =>
        String(appointment.pacienteId) === String(form.pacienteId)
        && appointment.estado !== 'cancelada'
        && !evaluations.some((evaluation) => evaluation.citapacienteId === appointment.id));

    const openPrintPreview = (evaluation, type) => setPrintDocument({ evaluation, type });
    const printPatient = printDocument
        ? patients.find((patient) => patient.id === printDocument.evaluation.pacienteId)
        : null;
    const printDoctorName = [doctorProfile?.name, doctorProfile?.apellidos].filter(Boolean).join(' ') || 'Profesional médico';
    const printTitle = printDocument?.type === 'recipe' ? 'RECETA MÉDICA'
        : printDocument?.type === 'treatment' ? 'PLAN DE TRATAMIENTO' : 'INFORME MÉDICO';

    return <section className="medicina-page" aria-labelledby="evaluations-title">
        <div className="medicina-heading">
            <div><span className="dashboard-caption">CONSULTA MÉDICA</span><h2 id="evaluations-title">Evaluación médica</h2><p>Atiende de forma directa o desde una cita y conserva el historial clínico.</p></div>
            <button className="button button-primary" type="button" onClick={() => openEvaluation()} disabled={patients.length === 0}>+ Nueva evaluación</button>
        </div>
        <div className="medicine-toolbar"><div className="medicine-search"><label htmlFor="evaluation-search">Buscar evaluación</label>
            <input id="evaluation-search" type="search" value={search} maxLength="200" placeholder="Paciente, motivo o diagnóstico" onChange={(event) => setSearch(event.target.value)} />
        </div></div>
        {message && <p className="profile-success" role="status">{message}</p>}
        {error && <p className="dashboard-error" role="alert">{error}</p>}
        {loading && <p className="dashboard-status" role="status">Cargando evaluaciones...</p>}
        {!loading && !error && visibleEvaluations.length === 0 && <div className="dashboard-empty">No hay evaluaciones médicas para mostrar.</div>}
        {!loading && !error && visibleEvaluations.length > 0 && <div className="dashboard-table-wrap"><table className="dashboard-table">
            <thead><tr><th>Fecha</th><th>Paciente</th><th>Motivo</th><th>Diagnóstico</th><th>Tratamiento</th><th>Informe médico</th><th>Origen</th><th>Acciones</th></tr></thead>
            <tbody>{visibleEvaluations.map((evaluation) => <tr key={evaluation.id}>
                <td>{evaluation.fechaConsulta ? new Date(evaluation.fechaConsulta).toLocaleString() : '—'}</td>
                <td>{evaluation.paciente}</td><td>{evaluation.motivoConsulta || '—'}</td><td>{evaluation.diagnostico || '—'}</td><td>{evaluation.tratamiento || '—'}</td>
                <td>{evaluation.informeMedico ? <details><summary>Ver informe</summary><p>{evaluation.informeMedico}</p></details> : '—'}</td>
                <td>{evaluation.citapacienteId ? 'Cita' : 'Atención directa'}</td>
                <td><div className="evaluation-actions">
                    <button type="button" disabled={!evaluation.receta?.trim()} onClick={() => openPrintPreview(evaluation, 'recipe')}>Receta PDF</button>
                    <button type="button" disabled={!evaluation.tratamiento?.trim()} onClick={() => openPrintPreview(evaluation, 'treatment')}>Tratamiento PDF</button>
                    {evaluation.informeMedico?.trim() && <button type="button" onClick={() => openPrintPreview(evaluation, 'report')}>Informe PDF</button>}
                    <button type="button" onClick={() => openEvaluation(evaluation)}>Editar</button>
                </div></td>
            </tr>)}</tbody>
        </table></div>}

        {printDocument && <div className="medical-print-backdrop" role="dialog" aria-modal="true" aria-label={`Vista previa de ${printTitle}`} onMouseDown={(event) => event.target === event.currentTarget && setPrintDocument(null)}>
            <div className="medical-print-actions">
                <button type="button" onClick={() => setPrintDocument(null)}>Cerrar vista previa</button>
                <button type="button" className="medical-print-primary" onClick={() => window.print()}>Imprimir / Guardar PDF</button>
            </div>
            <article className="medical-print-paper">
                <header className="medical-print-header">
                    <span className="medical-print-brand-mark" aria-hidden="true">＋</span>
                    <div><h1>CitaMédica</h1><p>{doctorProfile?.especialidad || 'Atención médica profesional'}</p></div>
                    <div className="medical-print-doctor"><strong>{printDoctorName}</strong>
                        {doctorProfile?.dniMedico && <span>DNI médico: {doctorProfile.dniMedico}</span>}
                        {(doctorProfile?.ciudad || doctorProfile?.estado) && <span>{[doctorProfile.ciudad, doctorProfile.estado].filter(Boolean).join(', ')}</span>}
                        {doctorProfile?.celular && <span>Tel. {doctorProfile.celular}</span>}
                    </div>
                </header>
                <h2 className="medical-print-title">{printTitle}</h2>
                <div className="medical-print-patient">
                    <span>Paciente: <strong>{printDocument.evaluation.paciente}</strong></span>
                    {printPatient?.cedula && <span>Cédula: <strong>{printPatient.cedula}</strong></span>}
                    <span>Fecha: <strong>{printDocument.evaluation.fechaConsulta ? new Date(printDocument.evaluation.fechaConsulta).toLocaleDateString('es') : '—'}</strong></span>
                    {printDocument.evaluation.motivoConsulta && <span>Motivo: <strong>{printDocument.evaluation.motivoConsulta}</strong></span>}
                </div>
                {printDocument.type === 'recipe' && <>
                   
                    <section className="medical-print-section"><h2>Prescripción</h2><p className="medical-print-prescription">{printDocument.evaluation.receta}</p></section>
                </>}
                {printDocument.type === 'treatment' && <>
                   

                    <section className="medical-print-section"><h2>Tratamiento e indicaciones</h2><p className="medical-print-prescription">{printDocument.evaluation.tratamiento}</p></section>
                   

                </>}
                {printDocument.type === 'report' && <>
                   
                    <section className="medical-print-section"><h2>Informe médico</h2><p>{printDocument.evaluation.informeMedico}</p></section>
                   
                </>}
               
                <footer className="medical-print-signature">
                    <strong>{printDoctorName}</strong>
                    {doctorProfile?.especialidad && <span>{doctorProfile.especialidad}</span>}
                    {doctorProfile?.dniMedico && <span>DNI médico: {doctorProfile.dniMedico}</span>}
                    <div className="medical-print-signature-line" />
                   
                    <span className="medical-print-signature-label">Firma y Sello</span>
                </footer>
            </article>
        </div>}

        {modalEvaluation !== null && <div className="medicine-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && closeModal()}>
            <div className="medicine-modal patient-modal evaluation-modal" role="dialog" aria-modal="true" aria-labelledby="evaluation-modal-title">
                <button className="modal-close" type="button" aria-label="Cerrar" onClick={closeModal}>×</button>
                <header className="evaluation-modal-header">
                    <span className="dashboard-caption">REGISTRO CLÍNICO</span>
                    <h2 id="evaluation-modal-title">{typeof modalEvaluation === 'number' ? 'Editar evaluación médica' : 'Nueva evaluación médica'}</h2>
                    <p>Completa cada sección y guarda la evaluación cuando esté lista.</p>
                </header>
                <form onSubmit={saveEvaluation}>
                    {error && <p className="dashboard-error" role="alert">{error}</p>}
                    <div className="evaluation-stepper" role="tablist" aria-label="Secciones de la evaluación médica">
                        {[
                            ['diagnosis', 'Diagnóstico', 'Paciente, consulta y signos vitales'],
                            ['treatment', 'Tratamiento', 'Plan e indicaciones'],
                            ['medication', 'Medicación', 'Medicamentos y receta'],
                            ['report', 'Informe', 'Resumen clínico']
                        ].map(([id, label], index) => <button key={id} id={`evaluation-tab-${id}`} type="button" role="tab"
                            aria-selected={activeTab === id} aria-controls={`evaluation-panel-${id}`}
                            className={activeTab === id ? 'evaluation-step active' : 'evaluation-step'} onClick={() => setActiveTab(id)}
                            onKeyDown={(event) => {
                                if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
                                event.preventDefault();
                                const nextIndex = (index + (event.key === 'ArrowRight' ? 1 : 3)) % 4;
                                const nextTab = ['diagnosis', 'treatment', 'medication', 'report'][nextIndex];
                                setActiveTab(nextTab);
                                document.getElementById(`evaluation-tab-${nextTab}`)?.focus();
                            }}>
                            <span className="evaluation-step-number">{index + 1}</span><span className="evaluation-step-copy"><strong>{label}</strong><small>{activeTab === id ? 'Sección actual' : `Paso ${index + 1} de 4`}</small></span>
                        </button>)}
                    </div>

                    {activeTab === 'diagnosis' && <section id="evaluation-panel-diagnosis" className="evaluation-panel" role="tabpanel" aria-labelledby="evaluation-tab-diagnosis">
                        <div className="evaluation-panel-heading"><h3>Datos de la consulta</h3><p>Identifica al paciente y registra el motivo de atención.</p></div>
                        <div className="patient-form-grid">
                            <label>Paciente<select required value={form.pacienteId} disabled={typeof modalEvaluation === 'number'} onChange={(event) => setForm({ ...form, pacienteId: event.target.value, citapacienteId: '' })}><option value="" disabled>Selecciona un paciente</option>{patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.nombre} {patient.apellido} · {patient.cedula}</option>)}</select></label>
                            <label>Cita relacionada<select value={form.citapacienteId} disabled={typeof modalEvaluation === 'number'} onChange={(event) => setForm({ ...form, citapacienteId: event.target.value })}><option value="">Atención directa / emergencia</option>{patientAppointments.map((appointment) => <option key={appointment.id} value={appointment.id}>{appointment.fechaCita} · {appointment.horaInicio?.slice(0, 5)} · {appointment.estado}</option>)}</select></label>
                            <label className="patient-field-wide">Fecha y hora<input type="datetime-local" required value={form.fechaConsulta} onChange={(event) => setForm({ ...form, fechaConsulta: event.target.value })} /></label>
                            <label className="patient-field-wide">Motivo de consulta<input maxLength="500" value={form.motivoConsulta} onChange={(event) => setForm({ ...form, motivoConsulta: event.target.value })} /></label>
                            <label className="patient-field-wide">Síntomas<textarea maxLength="2000" rows="3" value={form.sintomas} onChange={(event) => setForm({ ...form, sintomas: event.target.value })} /></label>
                            <label className="patient-field-wide">Diagnóstico<input maxLength="1000" value={form.diagnostico} onChange={(event) => setForm({ ...form, diagnostico: event.target.value })} /></label>
                        </div>
                        <div className="evaluation-panel-heading evaluation-subheading"><h3>Signos vitales</h3><p>Registra las mediciones disponibles durante la consulta.</p></div>
                        <div className="patient-form-grid">
                            <label>Peso (kg)<input type="number" min="0" max="500" step="0.01" value={form.peso} onChange={(event) => setForm({ ...form, peso: event.target.value })} /></label>
                            <label>Altura (cm)<input type="number" min="0" max="300" step="0.01" value={form.altura} onChange={(event) => setForm({ ...form, altura: event.target.value })} /></label>
                            <label>Temperatura (°C)<input type="number" min="20" max="45" step="0.1" value={form.temperatura} onChange={(event) => setForm({ ...form, temperatura: event.target.value })} /></label>
                            <label>Presión arterial<input maxLength="30" placeholder="120/80" value={form.presionArterial} onChange={(event) => setForm({ ...form, presionArterial: event.target.value })} /></label>
                            <label>Frecuencia cardíaca (lpm)<input type="number" min="0" max="300" value={form.frecuenciaCardiaca} onChange={(event) => setForm({ ...form, frecuenciaCardiaca: event.target.value })} /></label>
                            <label className="patient-field-wide">Observaciones<textarea maxLength="2000" rows="3" value={form.observaciones} onChange={(event) => setForm({ ...form, observaciones: event.target.value })} /></label>
                        </div>
                    </section>}

                    {activeTab === 'treatment' && <section id="evaluation-panel-treatment" className="evaluation-panel" role="tabpanel" aria-labelledby="evaluation-tab-treatment">
                        <div className="evaluation-panel-heading"><h3>Plan de tratamiento</h3><p>Describe las indicaciones y agrega medicamentos del catálogo si aplica.</p></div>
                        <label className="evaluation-field-label">Indicaciones<textarea maxLength="2000" rows="5" value={form.tratamiento} onChange={(event) => setForm({ ...form, tratamiento: event.target.value })} placeholder="Describe el plan de tratamiento e indicaciones." /></label>
                        <div className="evaluation-medicine-picker">
                            <div className="evaluation-picker-heading"><div><h4>Catálogo de medicamentos</h4><p>Selecciona un medicamento para agregarlo al tratamiento.</p></div><span>{medicines.length} disponibles</span></div>
                            <input id="treatment-medicine-search" className="evaluation-medicine-search" type="search" value={treatmentMedicineSearch} placeholder="Buscar por nombre, código o tipo" onChange={(event) => setTreatmentMedicineSearch(event.target.value)} aria-label="Buscar medicamentos para el tratamiento" />
                            <div className="evaluation-medicine-list">
                                {visibleMedicines(treatmentMedicineSearch).slice(0, 30).map((medicine) => <button key={medicine.id} type="button" className="evaluation-medicine-option" onClick={() => appendMedicine('tratamiento', medicine)}>
                                    <span><strong>{medicine.desprod}</strong><small>{medicine.tipo} · Código {medicine.codprod}</small></span><span className="evaluation-add-medicine" aria-hidden="true">+</span>
                                </button>)}
                                {visibleMedicines(treatmentMedicineSearch).length === 0 && <p className="evaluation-medicine-empty">No hay medicamentos que coincidan con la búsqueda.</p>}
                            </div>
                        </div>
                    </section>}

                    {activeTab === 'medication' && <section id="evaluation-panel-medication" className="evaluation-panel" role="tabpanel" aria-labelledby="evaluation-tab-medication">
                        <div className="evaluation-panel-heading"><h3>Receta médica</h3><p>Agrega los medicamentos indicados y completa sus dosis, frecuencia y duración.</p></div>
                        <label className="evaluation-field-label">Prescripción<textarea maxLength="2000" rows="5" value={form.receta} onChange={(event) => setForm({ ...form, receta: event.target.value })} placeholder="Dosis, frecuencia y duración de la medicación." /></label>
                        <div className="evaluation-medicine-picker">
                            <div className="evaluation-picker-heading"><div><h4>Catálogo de medicamentos</h4><p>Selecciona un medicamento para agregarlo a la receta.</p></div><span>{medicines.length} disponibles</span></div>
                            <input id="recipe-medicine-search" className="evaluation-medicine-search" type="search" value={recipeMedicineSearch} placeholder="Buscar por nombre, código o tipo" onChange={(event) => setRecipeMedicineSearch(event.target.value)} aria-label="Buscar medicamentos para la receta" />
                            <div className="evaluation-medicine-list">
                                {visibleMedicines(recipeMedicineSearch).slice(0, 30).map((medicine) => <button key={medicine.id} type="button" className="evaluation-medicine-option" onClick={() => appendMedicine('receta', medicine)}>
                                    <span><strong>{medicine.desprod}</strong><small>{medicine.tipo} · Código {medicine.codprod}</small></span><span className="evaluation-add-medicine" aria-hidden="true">+</span>
                                </button>)}
                                {visibleMedicines(recipeMedicineSearch).length === 0 && <p className="evaluation-medicine-empty">No hay medicamentos que coincidan con la búsqueda.</p>}
                            </div>
                        </div>
                    </section>}

                    {activeTab === 'report' && <section id="evaluation-panel-report" className="evaluation-panel" role="tabpanel" aria-labelledby="evaluation-tab-report">
                        <div className="evaluation-panel-heading"><h3>Informe médico</h3><p>Redacta el resumen clínico para dejar constancia de la atención.</p></div>
                        <label className="evaluation-field-label">Informe<textarea maxLength="20000" rows="12" value={form.informeMedico} onChange={(event) => setForm({ ...form, informeMedico: event.target.value })} placeholder="Redacta el informe médico cuando sea necesario." /></label>
                    </section>}

                    <footer className="evaluation-form-footer">
                        <button type="button" className="medicine-cancel" onClick={closeModal}>Cancelar</button>
                        <div className="evaluation-navigation">
                            {activeTab !== 'diagnosis' && <button type="button" className="medicine-cancel" onClick={() => setActiveTab(({ treatment: 'diagnosis', medication: 'treatment', report: 'medication' })[activeTab])}>Anterior</button>}
                            {activeTab !== 'report' && <button type="button" className="button evaluation-next" onClick={() => setActiveTab(({ diagnosis: 'treatment', treatment: 'medication', medication: 'report' })[activeTab])}>Siguiente</button>}
                            <button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Guardando...' : 'Guardar evaluación'}</button>
                        </div>
                    </footer>
                </form>
            </div>
        </div>}
    </section>;
}
