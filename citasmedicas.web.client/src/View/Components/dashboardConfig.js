export const dashboardSections = [
    { id: 'summary', label: 'Resumen', icon: '⌂' },
    { id: 'profile', label: 'Perfil', icon: '◉' },
    { id: 'patients', label: 'Pacientes', icon: '♧' },
    { id: 'medicalRecords', label: 'Historias clínicas', icon: '▤' },
    { id: 'appointments', label: 'Citas', icon: '▦' },
    { id: 'evaluations', label: 'Evaluación médica', icon: '＋' },
    { id: 'medicines', label: 'Medicinas', icon: '✚' },
    { id: 'offices', label: 'Consultorio', icon: '⌖' },
    { id: 'schedules', label: 'Horarios', icon: '◷' },
    { id: 'prices', label: 'Precios', icon: '$' },
    { id: 'invoices', label: 'Facturas', icon: '▧' }
];

export const dashboardEndpoints = {
    summary: 'summary',
    patients: 'patients',
    appointments: 'appointments',
    evaluations: 'evaluations',
    medicines: 'medicines',
    offices: 'offices',
    prices: 'prices'
};

export const tableColumns = {
    patients: [['nombre', 'Nombre'], ['apellido', 'Apellido'], ['cedula', 'Cédula'], ['email', 'Correo'], ['telefono', 'Teléfono'], ['activo', 'Estado']],
    appointments: [['fechaCita', 'Fecha'], ['horaInicio', 'Hora'], ['paciente', 'Paciente'], ['consultorio', 'Consultorio'], ['motivo', 'Motivo'], ['estado', 'Estado']],
    evaluations: [['fechaConsulta', 'Fecha'], ['paciente', 'Paciente'], ['motivoConsulta', 'Motivo'], ['diagnostico', 'Diagnóstico'], ['tratamiento', 'Tratamiento'], ['receta', 'Receta']],
    medicines: [['codprod', 'Código'], ['desprod', 'Medicamento'], ['tipo', 'Tipo'], ['codbarras', 'Código de barras']],
    offices: [['name', 'Consultorio'], ['ubicacion', 'Ubicación'], ['latitud', 'Latitud'], ['longitud', 'Longitud']],
    schedules: [['consultorio', 'Consultorio'], ['diaSemana', 'Día'], ['horaApertura', 'Desde'], ['horaCierre', 'Hasta'], ['cupoPorTurno', 'Cupo'], ['tiempoPorConsulta', 'Duración']],
    prices: [['descripcion', 'Servicio'], ['precio1', 'Precio'], ['fechaCreacion', 'Creado']]
};

export const profileFields = [
    ['name', 'Nombre', 'text', true], ['apellidos', 'Apellidos', 'text', true],
    ['cedula', 'Cédula', 'text', true], ['dniMedico', 'DNI médico', 'text', true],
    ['fechaNacimiento', 'Fecha de nacimiento', 'date', true], ['celular', 'Celular', 'tel'],
    ['especialidad', 'Especialidad', 'text'], ['estado', 'Estado / provincia', 'text'],
    ['ciudad', 'Ciudad', 'text'], ['direccion', 'Dirección', 'text'], ['bio', 'Biografía', 'text']
];
