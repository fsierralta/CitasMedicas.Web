using System.Globalization;
using System.Security.Claims;
using CitasMedicas.Web.Server.Data;
using CitasMedicas.Web.Server.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CitasMedicas.Web.Server.Controllers;

[NonController]
internal sealed class DoctorPageActionOperations(AppDbContext db, IWebHostEnvironment environment) : ControllerBase
{
    [HttpGet("summary")]
    public async Task<IActionResult> GetSummary(CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();

        var summary = new
        {
            patients = await db.Pacientes.CountAsync(patient => patient.UserId == userId, cancellationToken),
            appointments = await db.CitapacientesDoctors.CountAsync(appointment => appointment.DoctorUserId == userId, cancellationToken),
            evaluations = await db.EvolucionMedicas.CountAsync(evaluation => evaluation.UserId == userId && evaluation.Activo, cancellationToken),
            offices = await db.Consultorios.CountAsync(office => office.UserId == userId, cancellationToken),
            prices = await db.Precios.CountAsync(price => price.UserId == userId, cancellationToken),
            invoices = await db.CitaFacturas.CountAsync(invoice => invoice.UserId == userId, cancellationToken)
        };

        return Ok(summary);
    }

    [HttpGet("profile")]
    public async Task<IActionResult> GetProfile(CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();

        var profile = await db.Perfils.AsNoTracking()
            .Where(item => item.UserId == userId)
            .Select(item => new ProfileResponse(
                item.Name, item.Apellidos, item.Cedula, item.DniMedico, item.Celular,
                item.Estado, item.Ciudad, item.Direccion, item.Especialidad,
                item.FechaNacimiento, item.Bio, item.FotoPerfil))
            .FirstOrDefaultAsync(cancellationToken);

        return profile is null ? Ok(new { exists = false }) : Ok(profile);
    }

    [HttpPut("profile")]
    public async Task<IActionResult> SaveProfile(ProfileRequest? request, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();
        if (request is null) return BadRequest(new { message = "Los datos del perfil son obligatorios." });

        var name = request.Name?.Trim();
        var lastName = request.Apellidos?.Trim();
        var cedula = request.Cedula?.Trim();
        var dniMedico = request.DniMedico?.Trim();
        if (string.IsNullOrWhiteSpace(name) || name.Length > 200
            || string.IsNullOrWhiteSpace(lastName) || lastName.Length > 200
            || string.IsNullOrWhiteSpace(cedula) || cedula.Length > 200
            || string.IsNullOrWhiteSpace(dniMedico) || dniMedico.Length > 200)
        {
            return BadRequest(new { message = "Nombre, apellidos, cédula y DNI médico son obligatorios." });
        }

        if (request.FechaNacimiento == default || request.FechaNacimiento > DateOnly.FromDateTime(DateTime.UtcNow))
        {
            return BadRequest(new { message = "Ingresa una fecha de nacimiento válida que no sea futura." });
        }

        if (TooLong(request.Celular, 100) || TooLong(request.Estado, 200)
            || TooLong(request.Ciudad, 200) || TooLong(request.Direccion, 200)
            || TooLong(request.Especialidad, 200) || TooLong(request.Bio, 500))
        {
            return BadRequest(new { message = "Uno o más campos opcionales superan el límite permitido." });
        }

        var duplicatedIdentity = await db.Perfils.AnyAsync(profile => profile.UserId != userId
            && (profile.Cedula == cedula || profile.DniMedico == dniMedico), cancellationToken);
        if (duplicatedIdentity)
        {
            return Conflict(new { message = "La cédula o el DNI médico ya están asociados a otro perfil." });
        }

        var profile = await db.Perfils.FirstOrDefaultAsync(item => item.UserId == userId, cancellationToken);
        if (profile is null)
        {
            profile = new Perfil { UserId = userId.Value };
            db.Perfils.Add(profile);
        }

        profile.Name = name;
        profile.Apellidos = lastName;
        profile.Cedula = cedula;
        profile.DniMedico = dniMedico;
        profile.FechaNacimiento = request.FechaNacimiento;
        profile.Celular = TrimOrNull(request.Celular);
        profile.Estado = TrimOrNull(request.Estado);
        profile.Ciudad = TrimOrNull(request.Ciudad);
        profile.Direccion = TrimOrNull(request.Direccion);
        profile.Especialidad = TrimOrNull(request.Especialidad);
        profile.Bio = TrimOrNull(request.Bio);
        await db.SaveChangesAsync(cancellationToken);

        return Ok(new ProfileResponse(profile.Name, profile.Apellidos, profile.Cedula, profile.DniMedico,
            profile.Celular, profile.Estado, profile.Ciudad, profile.Direccion, profile.Especialidad,
            profile.FechaNacimiento, profile.Bio, profile.FotoPerfil));
    }

    [HttpPost("profile/photo")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(5 * 1024 * 1024)]
    public async Task<IActionResult> UploadProfilePhoto(IFormFile file, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();
        if (file is null || file.Length == 0) return BadRequest(new { message = "Selecciona una foto." });
        if (file.Length > 5 * 1024 * 1024) return BadRequest(new { message = "La foto no puede superar 5 MB." });

        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        var allowedTypes = new HashSet<string> { ".jpg", ".jpeg", ".png", ".webp" };
        var allowedMimeTypes = new HashSet<string> { "image/jpeg", "image/png", "image/webp" };
        if (!allowedTypes.Contains(extension) || !allowedMimeTypes.Contains(file.ContentType.ToLowerInvariant()))
        {
            return BadRequest(new { message = "Solo se permiten imágenes JPG, PNG o WebP." });
        }

        var profile = await db.Perfils.FirstOrDefaultAsync(item => item.UserId == userId, cancellationToken);
        if (profile is null) return BadRequest(new { message = "Completa y guarda el perfil antes de cargar una foto." });

        var uploadDirectory = Path.Combine(environment.WebRootPath ?? Path.Combine(environment.ContentRootPath, "wwwroot"), "uploads", "profiles");
        Directory.CreateDirectory(uploadDirectory);

        var fileName = $"profile-{userId.Value}-{Guid.NewGuid():N}{extension}";
        var filePath = Path.Combine(uploadDirectory, fileName);
        await using (var stream = System.IO.File.Create(filePath))
        {
            await file.CopyToAsync(stream, cancellationToken);
        }

        if (!string.IsNullOrWhiteSpace(profile.FotoPerfil))
        {
            var oldRelativePath = profile.FotoPerfil.TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
            var oldFilePath = Path.Combine(environment.WebRootPath ?? Path.Combine(environment.ContentRootPath, "wwwroot"), oldRelativePath);
            if (System.IO.File.Exists(oldFilePath)) System.IO.File.Delete(oldFilePath);
        }

        profile.FotoPerfil = $"/uploads/profiles/{fileName}";
        await db.SaveChangesAsync(cancellationToken);

        return Ok(new { fotoPerfil = profile.FotoPerfil });
    }

    [HttpGet("patients")]
    public async Task<IActionResult> GetPatients([FromQuery] string? search, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();

        var query = db.Pacientes.AsNoTracking().Where(patient => patient.UserId == userId);
        var term = search?.Trim();
        if (!string.IsNullOrWhiteSpace(term))
        {
            query = query.Where(patient => patient.Nombre.Contains(term)
                || patient.Apellido.Contains(term) || patient.Cedula.Contains(term)
                || (patient.Email != null && patient.Email.Contains(term)));
        }

        var patients = await query
            .OrderBy(patient => patient.Nombre).ThenBy(patient => patient.Apellido)
            .ToListAsync(cancellationToken);

        return Ok(patients.Select(PatientResponse));
    }

    [HttpPost("patients")]
    public async Task<IActionResult> CreatePatient(PatientRequest? request, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();
        var validationError = ValidatePatient(request);
        if (validationError is not null) return BadRequest(new { message = validationError });

        var cedula = request!.Cedula!.Trim();
        var email = TrimOrNull(request.Email);
        if (await db.Pacientes.AnyAsync(patient => patient.UserId == userId
            && (patient.Cedula == cedula || (email != null && patient.Email == email)), cancellationToken))
            return Conflict(new { message = "Ya existe un paciente con esa cédula o correo electrónico." });

        var patient = new Paciente
        {
            Nombre = request.Nombre!.Trim(),
            Apellido = request.Apellido!.Trim(),
            Cedula = cedula,
            Email = email,
            Telefono = TrimOrNull(request.Telefono),
            FechaNacimiento = request.FechaNacimiento,
            Sexo = TrimOrNull(request.Sexo),
            Direccion = TrimOrNull(request.Direccion),
            Ciudad = TrimOrNull(request.Ciudad),
            CodigoPostal = TrimOrNull(request.CodigoPostal),
            SeguroMedico = TrimOrNull(request.SeguroMedico),
            Alergias = TrimOrNull(request.Alergias),
            HistorialMedico = TrimOrNull(request.HistorialMedico),
            FechaRegistro = DateTime.UtcNow,
            Activo = true,
            UserId = userId.Value
        };

        db.Pacientes.Add(patient);
        await db.SaveChangesAsync(cancellationToken);
        return Created($"/api/doctor/patients/{patient.Id}", PatientResponse(patient));
    }

    [HttpPut("patients/{id:int}")]
    public async Task<IActionResult> UpdatePatient(int id, PatientRequest? request, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();
        var validationError = ValidatePatient(request);
        if (validationError is not null) return BadRequest(new { message = validationError });

        var patient = await db.Pacientes.FirstOrDefaultAsync(item => item.Id == id && item.UserId == userId, cancellationToken);
        if (patient is null) return NotFound(new { message = "El paciente no existe." });

        var cedula = request!.Cedula!.Trim();
        var email = TrimOrNull(request.Email);
        if (await db.Pacientes.AnyAsync(item => item.UserId == userId && item.Id != id
            && (item.Cedula == cedula || (email != null && item.Email == email)), cancellationToken))
            return Conflict(new { message = "Ya existe otro paciente con esa cédula o correo electrónico." });

        patient.Nombre = request.Nombre!.Trim();
        patient.Apellido = request.Apellido!.Trim();
        patient.Cedula = cedula;
        patient.Email = email;
        patient.Telefono = TrimOrNull(request.Telefono);
        patient.FechaNacimiento = request.FechaNacimiento;
        patient.Sexo = TrimOrNull(request.Sexo);
        patient.Direccion = TrimOrNull(request.Direccion);
        patient.Ciudad = TrimOrNull(request.Ciudad);
        patient.CodigoPostal = TrimOrNull(request.CodigoPostal);
        patient.SeguroMedico = TrimOrNull(request.SeguroMedico);
        patient.Alergias = TrimOrNull(request.Alergias);
        patient.HistorialMedico = TrimOrNull(request.HistorialMedico);
        if (request.Activo.HasValue) patient.Activo = request.Activo.Value;
        await db.SaveChangesAsync(cancellationToken);
        return Ok(PatientResponse(patient));
    }

    [HttpDelete("patients/{id:int}")]
    public async Task<IActionResult> DeactivatePatient(int id, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();

        var patient = await db.Pacientes.FirstOrDefaultAsync(item => item.Id == id && item.UserId == userId, cancellationToken);
        if (patient is null) return NotFound(new { message = "El paciente no existe." });
        patient.Activo = false;
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    [HttpGet("medical-records")]
    public async Task<IActionResult> GetMedicalRecords(CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();

        var records = await db.HistoriasClinicas.AsNoTracking()
            .Include(record => record.Paciente)
            .Where(record => record.UserId == userId && record.Paciente.UserId == userId)
            .OrderBy(record => record.Paciente.Nombre).ThenBy(record => record.Paciente.Apellido)
            .ToListAsync(cancellationToken);

        return Ok(records.Select(MedicalRecordResponse));
    }

    [HttpPost("medical-records")]
    public async Task<IActionResult> CreateMedicalRecord(MedicalRecordRequest? request, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();
        var validationError = ValidateMedicalRecord(request);
        if (validationError is not null) return BadRequest(new { message = validationError });

        var patient = await db.Pacientes.FirstOrDefaultAsync(item => item.Id == request!.PacienteId && item.UserId == userId, cancellationToken);
        if (patient is null) return NotFound(new { message = "El paciente no existe en tu lista." });
        if (await db.HistoriasClinicas.AnyAsync(record => record.PacienteId == patient.Id, cancellationToken))
            return Conflict(new { message = "Este paciente ya tiene una historia clínica." });

        var record = new HistoriasClinica
        {
            PacienteId = patient.Id,
            UserId = userId.Value,
            GrupoSanguineo = TrimOrNull(request.GrupoSanguineo),
            Alergias = TrimOrNull(request.Alergias),
            AntecedentesPersonales = TrimOrNull(request.AntecedentesPersonales),
            AntecedentesFamiliares = TrimOrNull(request.AntecedentesFamiliares),
            Habitos = TrimOrNull(request.Habitos)
        };
        db.HistoriasClinicas.Add(record);
        await db.SaveChangesAsync(cancellationToken);
        record.Paciente = patient;
        return Created($"/api/doctor/medical-records/{record.Id}", MedicalRecordResponse(record));
    }

    [HttpPut("medical-records/{id:int}")]
    public async Task<IActionResult> UpdateMedicalRecord(int id, MedicalRecordRequest? request, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();
        var validationError = ValidateMedicalRecord(request);
        if (validationError is not null) return BadRequest(new { message = validationError });

        var record = await db.HistoriasClinicas.Include(item => item.Paciente)
            .FirstOrDefaultAsync(item => item.Id == id && item.UserId == userId && item.Paciente.UserId == userId, cancellationToken);
        if (record is null) return NotFound(new { message = "La historia clínica no existe." });
        if (record.PacienteId != request!.PacienteId
            && await db.HistoriasClinicas.AnyAsync(item => item.PacienteId == request.PacienteId, cancellationToken))
            return Conflict(new { message = "El paciente seleccionado ya tiene una historia clínica." });

        var patient = await db.Pacientes.FirstOrDefaultAsync(item => item.Id == request.PacienteId && item.UserId == userId, cancellationToken);
        if (patient is null) return NotFound(new { message = "El paciente no existe en tu lista." });

        record.PacienteId = patient.Id;
        record.Paciente = patient;
        record.GrupoSanguineo = TrimOrNull(request.GrupoSanguineo);
        record.Alergias = TrimOrNull(request.Alergias);
        record.AntecedentesPersonales = TrimOrNull(request.AntecedentesPersonales);
        record.AntecedentesFamiliares = TrimOrNull(request.AntecedentesFamiliares);
        record.Habitos = TrimOrNull(request.Habitos);
        await db.SaveChangesAsync(cancellationToken);
        return Ok(MedicalRecordResponse(record));
    }

    [HttpDelete("medical-records/{id:int}")]
    public async Task<IActionResult> DeleteMedicalRecord(int id, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();

        var record = await db.HistoriasClinicas
            .FirstOrDefaultAsync(item => item.Id == id && item.UserId == userId && item.Paciente.UserId == userId, cancellationToken);
        if (record is null) return NotFound(new { message = "La historia clínica no existe." });

        db.HistoriasClinicas.Remove(record);
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    [HttpGet("appointments")]
    public async Task<IActionResult> GetAppointments(CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();

        var appointments = await db.CitapacientesDoctors.AsNoTracking()
            .Include(appointment => appointment.Paciente)
            .Include(appointment => appointment.Consultorio)
            .Include(appointment => appointment.HorarioConsultorio)
            .Where(appointment => appointment.DoctorUserId == userId)
            .OrderByDescending(appointment => appointment.FechaCita).ThenBy(appointment => appointment.HoraInicio)
            .ToListAsync(cancellationToken);

        return Ok(appointments.Select(AppointmentResponse));
    }

    [HttpPost("appointments")]
    public async Task<IActionResult> CreateAppointment(AppointmentRequest? request, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();

        var validationError = await ValidateAppointment(request, null, userId.Value, cancellationToken);
        if (validationError is not null) return validationError;

        var schedule = await db.HorarioConsultorios
            .Include(item => item.Consultorio)
            .FirstAsync(item => item.Id == request!.HorarioConsultorioId && item.UserId == userId, cancellationToken);
        var patient = await db.Pacientes.FirstAsync(item => item.Id == request!.PacienteId && item.UserId == userId, cancellationToken);

        var appointment = new CitapacientesDoctor
        {
            PacienteId = patient.Id,
            DoctorUserId = userId.Value,
            ConsultorioId = schedule.ConsultorioId,
            HorarioConsultorioId = schedule.Id,
            FechaCita = request!.FechaCita!.Value,
            HoraInicio = request.HoraInicio!.Value,
            HoraFin = GetAppointmentEnd(request.HoraInicio.Value, schedule.TiempoPorConsulta),
            Estado = request.Estado!.Trim().ToLowerInvariant(),
            Motivo = TrimOrNull(request.Motivo),
            Observaciones = TrimOrNull(request.Observaciones),
            FechaCreacion = DateTime.UtcNow
        };

        db.CitapacientesDoctors.Add(appointment);
        await db.SaveChangesAsync(cancellationToken);
        appointment.Paciente = patient;
        appointment.Consultorio = schedule.Consultorio;
        appointment.HorarioConsultorio = schedule;
        return Created($"/api/doctor/appointments/{appointment.Id}", AppointmentResponse(appointment));
    }

    [HttpPut("appointments/{id:int}")]
    public async Task<IActionResult> UpdateAppointment(int id, AppointmentRequest? request, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();

        var appointment = await db.CitapacientesDoctors
            .Include(item => item.Paciente)
            .Include(item => item.Consultorio)
            .Include(item => item.HorarioConsultorio)
            .FirstOrDefaultAsync(item => item.Id == id && item.DoctorUserId == userId, cancellationToken);
        if (appointment is null) return NotFound(new { message = "La cita no existe." });

        var validationError = await ValidateAppointment(request, id, userId.Value, cancellationToken);
        if (validationError is not null) return validationError;

        var schedule = await db.HorarioConsultorios
            .Include(item => item.Consultorio)
            .FirstAsync(item => item.Id == request!.HorarioConsultorioId && item.UserId == userId, cancellationToken);
        var patient = await db.Pacientes.FirstAsync(item => item.Id == request!.PacienteId && item.UserId == userId, cancellationToken);

        appointment.PacienteId = patient.Id;
        appointment.Paciente = patient;
        appointment.ConsultorioId = schedule.ConsultorioId;
        appointment.Consultorio = schedule.Consultorio;
        appointment.HorarioConsultorioId = schedule.Id;
        appointment.HorarioConsultorio = schedule;
        appointment.FechaCita = request!.FechaCita!.Value;
        appointment.HoraInicio = request.HoraInicio!.Value;
        appointment.HoraFin = GetAppointmentEnd(request.HoraInicio.Value, schedule.TiempoPorConsulta);
        appointment.Estado = request.Estado!.Trim().ToLowerInvariant();
        appointment.Motivo = TrimOrNull(request.Motivo);
        appointment.Observaciones = TrimOrNull(request.Observaciones);

        await db.SaveChangesAsync(cancellationToken);
        return Ok(AppointmentResponse(appointment));
    }

    [HttpDelete("appointments/{id:int}")]
    public async Task<IActionResult> DeleteAppointment(int id, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();

        var appointment = await db.CitapacientesDoctors
            .FirstOrDefaultAsync(item => item.Id == id && item.DoctorUserId == userId, cancellationToken);
        if (appointment is null) return NotFound(new { message = "La cita no existe." });

        if (await db.EvolucionMedicas.AnyAsync(item => item.CitapacienteId == id, cancellationToken)
            || await db.CitaFacturas.AnyAsync(item => item.CitaId == id, cancellationToken))
        {
            return Conflict(new { message = "No se puede eliminar la cita porque tiene una evolución médica o factura asociada." });
        }

        db.CitapacientesDoctors.Remove(appointment);
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    [HttpGet("evaluations")]
    public async Task<IActionResult> GetEvaluations(CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();

        var evaluations = await db.EvolucionMedicas.AsNoTracking()
            .Include(evaluation => evaluation.Paciente)
            .Where(evaluation => evaluation.UserId == userId && evaluation.Activo)
            .OrderByDescending(evaluation => evaluation.FechaConsulta)
            .ThenByDescending(evaluation => evaluation.FechaCreacion)
            .Select(evaluation => new
            {
                evaluation.Id,
                evaluation.PacienteId,
                Paciente = evaluation.Paciente.Nombre + " " + evaluation.Paciente.Apellido,
                evaluation.CitapacienteId,
                evaluation.FechaConsulta,
                evaluation.MotivoConsulta,
                evaluation.Sintomas,
                evaluation.Diagnostico,
                evaluation.Tratamiento,
                evaluation.Observaciones,
                evaluation.InformeMedico,
                evaluation.Peso,
                evaluation.Altura,
                evaluation.Temperatura,
                evaluation.PresionArterial,
                evaluation.FrecuenciaCardiaca,
                evaluation.Receta,
                evaluation.FechaCreacion,
                evaluation.FechaModificacion
            })
            .ToListAsync(cancellationToken);

        return Ok(evaluations);
    }

    [HttpPost("evaluations")]
    public async Task<IActionResult> CreateEvaluation(EvaluationRequest? request, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();

        var validationError = ValidateEvaluation(request);
        if (validationError is not null) return BadRequest(new { message = validationError });

        var patient = await db.Pacientes.FirstOrDefaultAsync(item => item.Id == request!.PacienteId
            && item.UserId == userId && item.Activo, cancellationToken);
        if (patient is null) return BadRequest(new { message = "El paciente seleccionado no existe o está inactivo." });

        CitapacientesDoctor? appointment = null;
        if (request.CitapacienteId.HasValue)
        {
            appointment = await db.CitapacientesDoctors
                .FirstOrDefaultAsync(item => item.Id == request.CitapacienteId.Value
                    && item.DoctorUserId == userId && item.PacienteId == request.PacienteId, cancellationToken);
            if (appointment is null) return BadRequest(new { message = "La cita seleccionada no pertenece a este paciente." });
            if (await db.EvolucionMedicas.AnyAsync(item => item.CitapacienteId == appointment.Id && item.Activo, cancellationToken))
                return Conflict(new { message = "Esta cita ya tiene una evaluación médica registrada." });
        }

        var evaluation = new EvolucionMedica
        {
            UserId = userId.Value,
            PacienteId = patient.Id,
            CitapacienteId = appointment?.Id,
            FechaConsulta = request.FechaConsulta ?? DateTime.UtcNow,
            MotivoConsulta = TrimOrNull(request.MotivoConsulta),
            Sintomas = TrimOrNull(request.Sintomas),
            Diagnostico = TrimOrNull(request.Diagnostico),
            Tratamiento = TrimOrNull(request.Tratamiento),
            Observaciones = TrimOrNull(request.Observaciones),
            InformeMedico = TrimOrNull(request.InformeMedico),
            Peso = request.Peso,
            Altura = request.Altura,
            Temperatura = request.Temperatura,
            PresionArterial = TrimOrNull(request.PresionArterial),
            FrecuenciaCardiaca = request.FrecuenciaCardiaca,
            Receta = TrimOrNull(request.Receta),
            FechaCreacion = DateTime.UtcNow,
            Activo = true
        };

        db.EvolucionMedicas.Add(evaluation);
        if (appointment is not null)
        {
            appointment.Estado = "completada";
            appointment.Observaciones = string.IsNullOrWhiteSpace(appointment.Observaciones)
                ? "Atendida mediante evaluación médica."
                : appointment.Observaciones;
        }
        await db.SaveChangesAsync(cancellationToken);

        return Created($"/api/doctor/evaluations/{evaluation.Id}", new { evaluation.Id });
    }

    [HttpPut("evaluations/{id:int}")]
    public async Task<IActionResult> UpdateEvaluation(int id, EvaluationRequest? request, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();

        var validationError = ValidateEvaluation(request);
        if (validationError is not null) return BadRequest(new { message = validationError });

        var evaluation = await db.EvolucionMedicas
            .FirstOrDefaultAsync(item => item.Id == id && item.UserId == userId && item.Activo, cancellationToken);
        if (evaluation is null) return NotFound(new { message = "La evaluación médica no existe." });

        var patient = await db.Pacientes.FirstOrDefaultAsync(item => item.Id == request!.PacienteId
            && item.UserId == userId && item.Activo, cancellationToken);
        if (patient is null) return BadRequest(new { message = "El paciente seleccionado no existe o está inactivo." });

        if (request.CitapacienteId.HasValue)
        {
            var validAppointment = await db.CitapacientesDoctors
                .FirstOrDefaultAsync(item => item.Id == request.CitapacienteId.Value
                    && item.DoctorUserId == userId && item.PacienteId == request.PacienteId, cancellationToken);
            if (validAppointment is null) return BadRequest(new { message = "La cita seleccionada no pertenece a este paciente." });
        }

        evaluation.PacienteId = patient.Id;
        evaluation.CitapacienteId = request.CitapacienteId;
        evaluation.FechaConsulta = request.FechaConsulta ?? evaluation.FechaConsulta;
        evaluation.MotivoConsulta = TrimOrNull(request.MotivoConsulta);
        evaluation.Sintomas = TrimOrNull(request.Sintomas);
        evaluation.Diagnostico = TrimOrNull(request.Diagnostico);
        evaluation.Tratamiento = TrimOrNull(request.Tratamiento);
        evaluation.Observaciones = TrimOrNull(request.Observaciones);
        evaluation.InformeMedico = TrimOrNull(request.InformeMedico);
        evaluation.Peso = request.Peso;
        evaluation.Altura = request.Altura;
        evaluation.Temperatura = request.Temperatura;
        evaluation.PresionArterial = TrimOrNull(request.PresionArterial);
        evaluation.FrecuenciaCardiaca = request.FrecuenciaCardiaca;
        evaluation.Receta = TrimOrNull(request.Receta);
        evaluation.FechaModificacion = DateTime.UtcNow;

        await db.SaveChangesAsync(cancellationToken);
        return Ok(new { evaluation.Id });
    }

    [HttpGet("medicines")]
    public async Task<IActionResult> GetMedicines(
        [FromQuery] string? desprod,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        CancellationToken cancellationToken = default)
    {
        if (page < 1) return BadRequest(new { message = "La página debe ser mayor que cero." });
        if (pageSize is not (10 or 25 or 50))
        {
            return BadRequest(new { message = "El tamaño de página debe ser 10, 25 o 50." });
        }

        var search = desprod?.Trim();
        var query = db.Medicinas.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(search))
        {
            query = query.Where(medicine => medicine.Desprod.Contains(search));
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var totalPages = Math.Max(1, (int)Math.Ceiling(totalCount / (double)pageSize));
        page = Math.Min(page, totalPages);

        var items = await query
            .OrderBy(medicine => medicine.Desprod)
            .ThenBy(medicine => medicine.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(medicine => new { medicine.Id, medicine.Codprod, medicine.Desprod, medicine.Tipo, medicine.Codbarras })
            .ToListAsync(cancellationToken);

        return Ok(new { items, totalCount, page, pageSize, totalPages });
    }

    [HttpPost("medicines")]
    public async Task<IActionResult> CreateMedicine(MedicineRequest? request, CancellationToken cancellationToken)
    {
        var validationError = ValidateMedicine(request);
        if (validationError is not null) return BadRequest(new { message = validationError });

        var medicine = new Medicina
        {
            Codprod = request!.Codprod!.Trim(),
            Desprod = request.Desprod!.Trim(),
            Tipo = request.Tipo!.Trim(),
            Codbarras = TrimOrNull(request.Codbarras)
        };

        if (await db.Medicinas.AnyAsync(item => item.Codprod == medicine.Codprod, cancellationToken))
        {
            return Conflict(new { message = "Ya existe una medicina con ese código." });
        }

        db.Medicinas.Add(medicine);
        await db.SaveChangesAsync(cancellationToken);
        return Created($"/api/doctor/medicines/{medicine.Id}", MedicineResponse(medicine));
    }

    [HttpPut("medicines/{id:int}")]
    public async Task<IActionResult> UpdateMedicine(int id, MedicineRequest? request, CancellationToken cancellationToken)
    {
        var validationError = ValidateMedicine(request);
        if (validationError is not null) return BadRequest(new { message = validationError });

        var medicine = await db.Medicinas.FindAsync([id], cancellationToken);
        if (medicine is null) return NotFound(new { message = "La medicina no existe." });

        var codprod = request!.Codprod!.Trim();
        if (await db.Medicinas.AnyAsync(item => item.Id != id && item.Codprod == codprod, cancellationToken))
        {
            return Conflict(new { message = "Ya existe una medicina con ese código." });
        }

        medicine.Codprod = codprod;
        medicine.Desprod = request.Desprod!.Trim();
        medicine.Tipo = request.Tipo!.Trim();
        medicine.Codbarras = TrimOrNull(request.Codbarras);
        await db.SaveChangesAsync(cancellationToken);
        return Ok(MedicineResponse(medicine));
    }

    [HttpDelete("medicines/{id:int}")]
    public async Task<IActionResult> DeleteMedicine(int id, CancellationToken cancellationToken)
    {
        var medicine = await db.Medicinas.FindAsync([id], cancellationToken);
        if (medicine is null) return NotFound(new { message = "La medicina no existe." });

        db.Medicinas.Remove(medicine);
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    [HttpGet("offices")]
    public async Task<IActionResult> GetOffices(CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();

        var offices = await db.Consultorios.AsNoTracking()
            .Where(office => office.UserId == userId)
            .OrderBy(office => office.Name)
            .Select(office => new { office.Id, office.Name, office.Ubicacion, office.Latitud, office.Longitud })
            .ToListAsync(cancellationToken);

        return Ok(offices);
    }

    [HttpPost("offices")]
    public async Task<IActionResult> CreateOffice(OfficeRequest? request, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();
        var validationError = ValidateOffice(request);
        if (validationError is not null) return BadRequest(new { message = validationError });

        if (await db.Consultorios.AnyAsync(office => office.UserId == userId && office.Name == request!.Name!.Trim(), cancellationToken))
        {
            return Conflict(new { message = "Ya existe un consultorio con ese nombre." });
        }

        var office = new Consultorio
        {
            Name = request.Name!.Trim(),
            Ubicacion = request.Ubicacion!.Trim(),
            Latitud = request.Latitud,
            Longitud = request.Longitud,
            UserId = userId.Value,
            Fechacreacion = DateTime.UtcNow
        };
        db.Consultorios.Add(office);
        await db.SaveChangesAsync(cancellationToken);
        return Created($"/api/doctor/offices/{office.Id}", OfficeResponse(office));
    }

    [HttpPut("offices/{id:int}")]
    public async Task<IActionResult> UpdateOffice(int id, OfficeRequest? request, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();
        var validationError = ValidateOffice(request);
        if (validationError is not null) return BadRequest(new { message = validationError });

        var office = await db.Consultorios.FirstOrDefaultAsync(item => item.Id == id && item.UserId == userId, cancellationToken);
        if (office is null) return NotFound(new { message = "El consultorio no existe." });

        var name = request!.Name!.Trim();
        if (await db.Consultorios.AnyAsync(item => item.Id != id && item.UserId == userId && item.Name == name, cancellationToken))
        {
            return Conflict(new { message = "Ya existe un consultorio con ese nombre." });
        }

        office.Name = name;
        office.Ubicacion = request.Ubicacion!.Trim();
        office.Latitud = request.Latitud;
        office.Longitud = request.Longitud;
        await db.SaveChangesAsync(cancellationToken);
        return Ok(OfficeResponse(office));
    }

    [HttpDelete("offices/{id:int}")]
    public async Task<IActionResult> DeleteOffice(int id, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();

        var office = await db.Consultorios.FirstOrDefaultAsync(item => item.Id == id && item.UserId == userId, cancellationToken);
        if (office is null) return NotFound(new { message = "El consultorio no existe." });

        if (await db.HorarioConsultorios.AnyAsync(item => item.ConsultorioId == id, cancellationToken)
            || await db.CitapacientesDoctors.AnyAsync(item => item.ConsultorioId == id, cancellationToken))
        {
            return Conflict(new { message = "No se puede eliminar el consultorio porque tiene horarios o citas asociadas." });
        }

        db.Consultorios.Remove(office);
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    [HttpGet("schedules")]
    public async Task<IActionResult> GetSchedules(CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();

        var schedules = await db.HorarioConsultorios.AsNoTracking()
            .Include(item => item.Consultorio)
            .Where(item => item.UserId == userId)
            .OrderBy(item => item.Consultorio.Name)
            .ThenBy(item => item.DiaSemana)
            .ThenBy(item => item.HoraApertura)
            .ToListAsync(cancellationToken);

        return Ok(schedules.Select(ScheduleResponse));
    }

    [HttpPost("schedules")]
    public async Task<IActionResult> CreateSchedule(ScheduleRequest? request, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();
        var validationError = ValidateSchedule(request);
        if (validationError is not null) return BadRequest(new { message = validationError });

        if (!await db.Consultorios.AnyAsync(office => office.Id == request!.ConsultorioId && office.UserId == userId, cancellationToken))
            return BadRequest(new { message = "Selecciona un consultorio válido de tu perfil." });

        if (await HasOverlappingSchedule(request!, null, cancellationToken))
            return Conflict(new { message = "El horario se superpone con otro horario de este consultorio y día." });

        var schedule = new HorarioConsultorio
        {
            UserId = userId.Value,
            ConsultorioId = request!.ConsultorioId,
            DiaSemana = request.DiaSemana,
            HoraApertura = request.HoraApertura,
            HoraCierre = request.HoraCierre,
            CupoPorTurno = request.CupoPorTurno,
            TiempoPorConsulta = request.TiempoPorConsulta!.Value
        };
        db.HorarioConsultorios.Add(schedule);
        await db.SaveChangesAsync(cancellationToken);
        return Created($"/api/doctor/schedules/{schedule.Id}", ScheduleResponse(schedule));
    }

    [HttpPut("schedules/{id:int}")]
    public async Task<IActionResult> UpdateSchedule(int id, ScheduleRequest? request, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();
        var validationError = ValidateSchedule(request);
        if (validationError is not null) return BadRequest(new { message = validationError });

        var schedule = await db.HorarioConsultorios
            .FirstOrDefaultAsync(item => item.Id == id && item.UserId == userId, cancellationToken);
        if (schedule is null) return NotFound(new { message = "El horario no existe." });

        if (await db.CitapacientesDoctors.AnyAsync(appointment => appointment.HorarioConsultorioId == id, cancellationToken))
            return Conflict(new { message = "No se puede modificar un horario con citas asociadas." });

        if (!await db.Consultorios.AnyAsync(office => office.Id == request!.ConsultorioId && office.UserId == userId, cancellationToken))
            return BadRequest(new { message = "Selecciona un consultorio válido de tu perfil." });

        if (await HasOverlappingSchedule(request!, id, cancellationToken))
            return Conflict(new { message = "El horario se superpone con otro horario de este consultorio y día." });

        schedule.ConsultorioId = request!.ConsultorioId;
        schedule.DiaSemana = request.DiaSemana;
        schedule.HoraApertura = request.HoraApertura;
        schedule.HoraCierre = request.HoraCierre;
        schedule.CupoPorTurno = request.CupoPorTurno;
        schedule.TiempoPorConsulta = request.TiempoPorConsulta!.Value;
        await db.SaveChangesAsync(cancellationToken);
        return Ok(ScheduleResponse(schedule));
    }

    [HttpDelete("schedules/{id:int}")]
    public async Task<IActionResult> DeleteSchedule(int id, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();

        var schedule = await db.HorarioConsultorios
            .FirstOrDefaultAsync(item => item.Id == id && item.UserId == userId, cancellationToken);
        if (schedule is null) return NotFound(new { message = "El horario no existe." });

        if (await db.CitapacientesDoctors.AnyAsync(appointment => appointment.HorarioConsultorioId == id, cancellationToken))
            return Conflict(new { message = "No se puede eliminar un horario con citas asociadas." });

        db.HorarioConsultorios.Remove(schedule);
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    [HttpGet("prices")]
    public async Task<IActionResult> GetPrices(CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();

        var prices = await db.Precios.AsNoTracking()
            .Where(price => price.UserId == userId)
            .OrderBy(price => price.Descripcion)
            .Select(price => new { price.Id, price.Descripcion, price.Precio1, price.FechaCreacion })
            .ToListAsync(cancellationToken);

        return Ok(prices);
    }

    [HttpPost("prices")]
    public async Task<IActionResult> CreatePrice(PriceRequest? request, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();
        var validationError = ValidatePrice(request);
        if (validationError is not null) return BadRequest(new { message = validationError });

        var description = request!.Descripcion!.Trim();
        if (await db.Precios.AnyAsync(price => price.UserId == userId && price.Descripcion == description, cancellationToken))
            return Conflict(new { message = "Ya existe un precio con esa descripción." });

        var price = new Precio
        {
            Descripcion = description,
            Precio1 = request.Precio,
            UserId = userId.Value,
            FechaCreacion = DateTime.UtcNow
        };
        db.Precios.Add(price);
        await db.SaveChangesAsync(cancellationToken);
        return Created($"/api/doctor/prices/{price.Id}", PriceResponse(price));
    }

    [HttpPut("prices/{id:int}")]
    public async Task<IActionResult> UpdatePrice(int id, PriceRequest? request, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();
        var validationError = ValidatePrice(request);
        if (validationError is not null) return BadRequest(new { message = validationError });

        var price = await db.Precios.FirstOrDefaultAsync(item => item.Id == id && item.UserId == userId, cancellationToken);
        if (price is null) return NotFound(new { message = "El precio no existe." });

        var description = request!.Descripcion!.Trim();
        if (await db.Precios.AnyAsync(item => item.Id != id && item.UserId == userId && item.Descripcion == description, cancellationToken))
            return Conflict(new { message = "Ya tienes otro precio con esa descripción." });

        price.Descripcion = description;
        price.Precio1 = request.Precio;
        await db.SaveChangesAsync(cancellationToken);
        return Ok(PriceResponse(price));
    }

    [HttpDelete("prices/{id:int}")]
    public async Task<IActionResult> DeletePrice(int id, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();

        var price = await db.Precios.FirstOrDefaultAsync(item => item.Id == id && item.UserId == userId, cancellationToken);
        if (price is null) return NotFound(new { message = "El precio no existe." });

        db.Precios.Remove(price);
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    [HttpGet("invoices")]
    public async Task<IActionResult> GetInvoices(CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();

        var invoices = await db.CitaFacturas.AsNoTracking()
            .Where(invoice => invoice.UserId == userId)
            .OrderByDescending(invoice => invoice.Fecha).ThenByDescending(invoice => invoice.Id)
            .Select(invoice => new
            {
                invoice.Id,
                invoice.PacienteId,
                Paciente = invoice.Paciente.Nombre + " " + invoice.Paciente.Apellido,
                invoice.CitaId,
                FechaCita = invoice.Cita == null ? (DateOnly?)null : invoice.Cita.FechaCita,
                invoice.Monto,
                invoice.Fecha,
                invoice.Referencia
            })
            .ToListAsync(cancellationToken);

        return Ok(invoices);
    }

    [HttpPost("invoices")]
    public async Task<IActionResult> CreateInvoice(InvoiceRequest? request, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();
        var validationError = ValidateInvoice(request);
        if (validationError is not null) return BadRequest(new { message = validationError });

        var patient = await db.Pacientes.FirstOrDefaultAsync(item => item.Id == request!.PacienteId && item.UserId == userId, cancellationToken);
        if (patient is null) return NotFound(new { message = "El paciente no existe en tu lista." });

        Precio? selectedPrice = null;
        if (request.PrecioId.HasValue)
        {
            selectedPrice = await db.Precios.FirstOrDefaultAsync(item => item.Id == request.PrecioId && item.UserId == userId, cancellationToken);
            if (selectedPrice is null) return NotFound(new { message = "El precio seleccionado no existe." });
        }

        CitapacientesDoctor? appointment = null;
        if (request.CitaId.HasValue)
        {
            appointment = await db.CitapacientesDoctors.FirstOrDefaultAsync(item => item.Id == request.CitaId
                && item.DoctorUserId == userId && item.PacienteId == patient.Id, cancellationToken);
            if (appointment is null) return NotFound(new { message = "La cita no existe para el paciente seleccionado." });
        }

        var invoice = new CitaFactura
        {
            UserId = userId.Value,
            PacienteId = patient.Id,
            Paciente = patient,
            CitaId = appointment?.Id,
            Cita = appointment,
            Monto = selectedPrice?.Precio1 ?? request.Monto,
            Fecha = request.Fecha!.Value,
            Referencia = TrimOrNull(request.Referencia)
        };
        db.CitaFacturas.Add(invoice);
        await db.SaveChangesAsync(cancellationToken);
        return Created($"/api/doctor/invoices/{invoice.Id}", InvoiceResponse(invoice, patient, appointment));
    }

    [HttpPut("invoices/{id:int}")]
    public async Task<IActionResult> UpdateInvoice(int id, InvoiceRequest? request, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();
        var validationError = ValidateInvoice(request);
        if (validationError is not null) return BadRequest(new { message = validationError });

        var invoice = await db.CitaFacturas.FirstOrDefaultAsync(item => item.Id == id && item.UserId == userId, cancellationToken);
        if (invoice is null) return NotFound(new { message = "La factura no existe." });

        var patient = await db.Pacientes.FirstOrDefaultAsync(item => item.Id == request!.PacienteId && item.UserId == userId, cancellationToken);
        if (patient is null) return NotFound(new { message = "El paciente no existe en tu lista." });

        Precio? selectedPrice = null;
        if (request.PrecioId.HasValue)
        {
            selectedPrice = await db.Precios.FirstOrDefaultAsync(item => item.Id == request.PrecioId && item.UserId == userId, cancellationToken);
            if (selectedPrice is null) return NotFound(new { message = "El precio seleccionado no existe." });
        }

        CitapacientesDoctor? appointment = null;
        if (request.CitaId.HasValue)
        {
            appointment = await db.CitapacientesDoctors.FirstOrDefaultAsync(item => item.Id == request.CitaId
                && item.DoctorUserId == userId && item.PacienteId == patient.Id, cancellationToken);
            if (appointment is null) return NotFound(new { message = "La cita no existe para el paciente seleccionado." });
        }

        invoice.PacienteId = patient.Id;
        invoice.Paciente = patient;
        invoice.CitaId = appointment?.Id;
        invoice.Cita = appointment;
        invoice.Monto = selectedPrice?.Precio1 ?? request.Monto;
        invoice.Fecha = request.Fecha!.Value;
        invoice.Referencia = TrimOrNull(request.Referencia);
        await db.SaveChangesAsync(cancellationToken);
        return Ok(InvoiceResponse(invoice, patient, appointment));
    }

    [HttpDelete("invoices/{id:int}")]
    public async Task<IActionResult> DeleteInvoice(int id, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();

        var invoice = await db.CitaFacturas.FirstOrDefaultAsync(item => item.Id == id && item.UserId == userId, cancellationToken);
        if (invoice is null) return NotFound(new { message = "La factura no existe." });

        db.CitaFacturas.Remove(invoice);
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    private int? GetUserId()
    {
        return int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), NumberStyles.None,
            CultureInfo.InvariantCulture, out var userId) ? userId : null;
    }

    private static bool TooLong(string? value, int maxLength) => value is not null && value.Trim().Length > maxLength;

    private static string? TrimOrNull(string? value)
    {
        var trimmed = value?.Trim();
        return string.IsNullOrEmpty(trimmed) ? null : trimmed;
    }

    private static string? ValidateMedicine(MedicineRequest? request)
    {
        if (request is null) return "Los datos de la medicina son obligatorios.";
        if (string.IsNullOrWhiteSpace(request.Codprod) || request.Codprod.Trim().Length > 50)
            return "El código es obligatorio y no puede superar 50 caracteres.";
        if (string.IsNullOrWhiteSpace(request.Desprod) || request.Desprod.Trim().Length > 200)
            return "La descripción es obligatoria y no puede superar 200 caracteres.";
        if (string.IsNullOrWhiteSpace(request.Tipo) || request.Tipo.Trim().Length > 10)
            return "El tipo es obligatorio y no puede superar 10 caracteres.";
        if (TooLong(request.Codbarras, 100)) return "El código de barras no puede superar 100 caracteres.";
        return null;
    }

    private static object MedicineResponse(Medicina medicine) => new
    {
        medicine.Id,
        medicine.Codprod,
        medicine.Desprod,
        medicine.Tipo,
        medicine.Codbarras
    };

    private static object OfficeResponse(Consultorio office) => new
    {
        office.Id,
        office.Name,
        office.Ubicacion,
        office.Latitud,
        office.Longitud
    };

    private static object MedicalRecordResponse(HistoriasClinica record) => new
    {
        record.Id,
        record.PacienteId,
        Paciente = $"{record.Paciente.Nombre} {record.Paciente.Apellido}",
        record.NumeroHistoria,
        record.GrupoSanguineo,
        record.Alergias,
        record.AntecedentesPersonales,
        record.AntecedentesFamiliares,
        record.Habitos,
        record.FechaCreacion
    };

    private static string? ValidateMedicalRecord(MedicalRecordRequest? request)
    {
        if (request is null) return "Los datos de la historia clínica son obligatorios.";
        if (request.PacienteId <= 0) return "Selecciona un paciente válido.";
        if (TooLong(request.GrupoSanguineo, 5)) return "El grupo sanguíneo no puede superar 5 caracteres.";
        var bloodType = request.GrupoSanguineo?.Trim().ToUpperInvariant();
        if (!string.IsNullOrEmpty(bloodType) && bloodType is not ("A+" or "A-" or "B+" or "B-" or "AB+" or "AB-" or "O+" or "O-"))
            return "Selecciona un grupo sanguíneo válido.";
        return null;
    }

    private static object PatientResponse(Paciente patient) => new
    {
        patient.Id,
        patient.Nombre,
        patient.Apellido,
        patient.Cedula,
        patient.Email,
        patient.Telefono,
        patient.FechaNacimiento,
        patient.Sexo,
        patient.Direccion,
        patient.Ciudad,
        patient.CodigoPostal,
        patient.SeguroMedico,
        patient.Alergias,
        patient.HistorialMedico,
        patient.FechaRegistro,
        patient.Activo
    };

    private static string? ValidatePatient(PatientRequest? request)
    {
        if (request is null) return "Los datos del paciente son obligatorios.";
        if (string.IsNullOrWhiteSpace(request.Nombre) || request.Nombre.Trim().Length > 200)
            return "El nombre es obligatorio y no puede superar 200 caracteres.";
        if (string.IsNullOrWhiteSpace(request.Apellido) || request.Apellido.Trim().Length > 200)
            return "El apellido es obligatorio y no puede superar 200 caracteres.";
        if (string.IsNullOrWhiteSpace(request.Cedula) || request.Cedula.Trim().Length > 50)
            return "La cédula es obligatoria y no puede superar 50 caracteres.";
        if (TooLong(request.Email, 200) || (!string.IsNullOrWhiteSpace(request.Email)
            && !new System.ComponentModel.DataAnnotations.EmailAddressAttribute().IsValid(request.Email.Trim())))
            return "Ingresa un correo electrónico válido de hasta 200 caracteres.";
        if (TooLong(request.Telefono, 50) || TooLong(request.Direccion, 300)
            || TooLong(request.Ciudad, 100) || TooLong(request.CodigoPostal, 20)
            || TooLong(request.SeguroMedico, 200) || TooLong(request.Alergias, 500)
            || TooLong(request.HistorialMedico, 500))
            return "Uno o más campos superan el límite permitido.";
        if (request.FechaNacimiento > DateOnly.FromDateTime(DateTime.UtcNow))
            return "La fecha de nacimiento no puede ser futura.";
        if (!string.IsNullOrWhiteSpace(request.Sexo) && request.Sexo.Trim() is not ("M" or "F" or "O"))
            return "El sexo debe ser M, F u O.";
        return null;
    }

    private static object PriceResponse(Precio price) => new
    {
        price.Id,
        price.Descripcion,
        Precio1 = price.Precio1,
        price.FechaCreacion
    };

    private static object InvoiceResponse(CitaFactura invoice, Paciente patient, CitapacientesDoctor? appointment) => new
    {
        invoice.Id,
        invoice.PacienteId,
        Paciente = $"{patient.Nombre} {patient.Apellido}",
        invoice.CitaId,
        FechaCita = appointment?.FechaCita,
        invoice.Monto,
        invoice.Fecha,
        invoice.Referencia
    };

    private static string? ValidateInvoice(InvoiceRequest? request)
    {
        if (request is null) return "Los datos de la factura son obligatorios.";
        if (request.PacienteId <= 0) return "Selecciona un paciente válido.";
        if (request.Fecha is null || request.Fecha.Value == DateOnly.MinValue
            || request.Fecha.Value > DateOnly.FromDateTime(DateTime.UtcNow))
            return "Ingresa una fecha válida que no sea futura.";
        if (request.Monto <= 0 || request.Monto > 99999999.99m || decimal.Round(request.Monto, 2) != request.Monto)
            return "El monto debe ser mayor que cero, tener como máximo dos decimales y no superar 99,999,999.99.";
        if (TooLong(request.Referencia, 100)) return "La referencia no puede superar 100 caracteres.";
        if (request.CitaId is <= 0) return "Selecciona una cita válida.";
        if (request.PrecioId is <= 0) return "Selecciona un precio válido.";
        return null;
    }

    private static string? ValidatePrice(PriceRequest? request)
    {
        if (request is null) return "Los datos del precio son obligatorios.";
        if (string.IsNullOrWhiteSpace(request.Descripcion) || request.Descripcion.Trim().Length > 200)
            return "La descripción es obligatoria y no puede superar 200 caracteres.";
        if (request.Precio < 0 || request.Precio > 999999999999.99m)
            return "El precio debe ser mayor o igual a cero y no superar el límite permitido.";
        if (decimal.Round(request.Precio, 2) != request.Precio)
            return "El precio puede tener como máximo dos decimales.";
        return null;
    }

    private static object ScheduleResponse(HorarioConsultorio schedule) => new
    {
        schedule.Id,
        DiaSemanaId = schedule.DiaSemana,
        DiaSemana = schedule.DiaSemana is >= 0 and <= 6
            ? new[] { "Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado" }[schedule.DiaSemana.Value]
            : "Sin especificar",
        schedule.HoraApertura,
        schedule.HoraCierre,
        schedule.CupoPorTurno,
        schedule.TiempoPorConsulta,
        schedule.ConsultorioId,
        Consultorio = schedule.Consultorio?.Name
    };

    private async Task<bool> HasOverlappingSchedule(ScheduleRequest request, int? excludedId, CancellationToken cancellationToken)
    {
        var opening = request.HoraApertura!.Value;
        var closing = request.HoraCierre!.Value;
        return await db.HorarioConsultorios.AnyAsync(item => item.ConsultorioId == request.ConsultorioId
            && item.DiaSemana == request.DiaSemana
            && (!excludedId.HasValue || item.Id != excludedId.Value)
            && item.HoraApertura.HasValue && item.HoraCierre.HasValue
            && item.HoraApertura.Value < closing && item.HoraCierre.Value > opening, cancellationToken);
    }

    private static string? ValidateSchedule(ScheduleRequest? request)
    {
        if (request is null) return "Los datos del horario son obligatorios.";
        if (request.ConsultorioId <= 0) return "Selecciona un consultorio.";
        if (request.DiaSemana is < 0 or > 6) return "Selecciona un día de la semana válido.";
        if (request.HoraApertura is null || request.HoraCierre is null || request.HoraApertura >= request.HoraCierre)
            return "La hora de apertura debe ser anterior a la hora de cierre.";
        if (request.CupoPorTurno < 1) return "El cupo por turno debe ser al menos 1.";
        if (request.TiempoPorConsulta is null || request.TiempoPorConsulta <= TimeOnly.MinValue)
            return "El tiempo por consulta debe ser mayor que cero.";
        return null;
    }

    private static object AppointmentResponse(CitapacientesDoctor appointment) => new
    {
        appointment.Id,
        appointment.PacienteId,
        Paciente = $"{appointment.Paciente.Nombre} {appointment.Paciente.Apellido}",
        appointment.ConsultorioId,
        Consultorio = appointment.Consultorio.Name,
        appointment.HorarioConsultorioId,
        appointment.FechaCita,
        appointment.HoraInicio,
        appointment.HoraFin,
        appointment.Estado,
        appointment.Motivo,
        appointment.Observaciones,
        appointment.FechaCreacion
    };

    private static TimeOnly GetAppointmentEnd(TimeOnly start, TimeOnly duration)
    {
        var durationSpan = TimeSpan.FromMinutes((duration.Hour * 60) + duration.Minute);
        return TimeOnly.FromTimeSpan(start.ToTimeSpan().Add(durationSpan));
    }

    private async Task<IActionResult?> ValidateAppointment(AppointmentRequest? request, int? excludedId, int userId, CancellationToken cancellationToken)
    {
        if (request is null) return new BadRequestObjectResult(new { message = "Los datos de la cita son obligatorios." });
        if (request.PacienteId <= 0) return new BadRequestObjectResult(new { message = "Selecciona un paciente válido." });
        if (request.HorarioConsultorioId <= 0) return new BadRequestObjectResult(new { message = "Selecciona un horario válido." });
        if (request.FechaCita is null) return new BadRequestObjectResult(new { message = "Selecciona la fecha de la cita." });
        if (request.FechaCita < DateOnly.FromDateTime(DateTime.UtcNow))
            return new BadRequestObjectResult(new { message = "La fecha de la cita no puede ser anterior a hoy." });
        if (request.HoraInicio is null) return new BadRequestObjectResult(new { message = "Selecciona la hora de inicio." });
        if (TooLong(request.Motivo, 500) || TooLong(request.Observaciones, 1000))
            return new BadRequestObjectResult(new { message = "El motivo o las observaciones superan el límite permitido." });

        var allowedStates = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            { "pendiente", "confirmada", "cancelada", "completada", "atendida" };
        var state = request.Estado?.Trim();
        if (string.IsNullOrWhiteSpace(state) || !allowedStates.Contains(state))
            return new BadRequestObjectResult(new { message = "Selecciona un estado de cita válido." });

        var patient = await db.Pacientes.FirstOrDefaultAsync(item => item.Id == request.PacienteId
            && item.UserId == userId && item.Activo, cancellationToken);
        if (patient is null) return new BadRequestObjectResult(new { message = "El paciente seleccionado no existe o está inactivo." });

        var schedule = await db.HorarioConsultorios.FirstOrDefaultAsync(item => item.Id == request.HorarioConsultorioId
            && item.UserId == userId, cancellationToken);
        if (schedule is null) return new BadRequestObjectResult(new { message = "El horario seleccionado no pertenece a tus consultorios." });

        var date = request.FechaCita.Value;
        var weekday = (int)date.DayOfWeek;
        if (schedule.DiaSemana != weekday)
            return new BadRequestObjectResult(new { message = "La fecha seleccionada no corresponde al día de este horario." });

        var start = request.HoraInicio.Value;
        var end = GetAppointmentEnd(start, schedule.TiempoPorConsulta);
        if (schedule.HoraApertura is null || schedule.HoraCierre is null
            || start < schedule.HoraApertura.Value || end > schedule.HoraCierre.Value)
            return new BadRequestObjectResult(new { message = "La cita debe estar dentro del horario de atención del consultorio." });

        var overlapsDoctor = await db.CitapacientesDoctors.AnyAsync(item => item.DoctorUserId == userId
            && item.FechaCita == date && item.Estado != "cancelada"
            && (!excludedId.HasValue || item.Id != excludedId.Value)
            && item.HoraInicio < end && item.HoraFin > start, cancellationToken);
        if (overlapsDoctor)
            return new ConflictObjectResult(new { message = "Ya existe una cita que se superpone con ese horario." });

        var overlapsPatient = await db.CitapacientesDoctors.AnyAsync(item => item.PacienteId == request.PacienteId
            && item.FechaCita == date && item.Estado != "cancelada"
            && (!excludedId.HasValue || item.Id != excludedId.Value)
            && item.HoraInicio == start, cancellationToken);
        if (overlapsPatient)
            return new ConflictObjectResult(new { message = "El paciente ya tiene una cita a esa hora." });

        return null;
    }

    private static string? ValidateEvaluation(EvaluationRequest? request)
    {
        if (request is null) return "Los datos de la evaluación son obligatorios.";
        if (request.PacienteId <= 0) return "Selecciona un paciente válido.";
        if (request.FechaConsulta.HasValue && request.FechaConsulta.Value > DateTime.UtcNow.AddMinutes(5))
            return "La fecha de consulta no puede ser futura.";
        if (TooLong(request.MotivoConsulta, 500) || TooLong(request.Sintomas, 2000)
            || TooLong(request.Diagnostico, 1000) || TooLong(request.Tratamiento, 2000)
            || TooLong(request.Observaciones, 2000) || TooLong(request.InformeMedico, 20000)
            || TooLong(request.PresionArterial, 30)
            || TooLong(request.Receta, 2000))
            return "Uno o más campos superan el límite permitido.";
        if (request.Peso is < 0 or > 500 || request.Altura is < 0 or > 300
            || request.Temperatura is < 20 or > 45 || request.FrecuenciaCardiaca is < 0 or > 300)
            return "Los signos vitales contienen valores fuera de rango.";
        return null;
    }

    private static string? ValidateOffice(OfficeRequest? request)
    {
        if (request is null) return "Los datos del consultorio son obligatorios.";
        if (string.IsNullOrWhiteSpace(request.Name) || request.Name.Trim().Length > 200)
            return "El nombre es obligatorio y no puede superar 200 caracteres.";
        if (string.IsNullOrWhiteSpace(request.Ubicacion))
            return "La ubicación es obligatoria.";
        if (request.Latitud is < -90 or > 90)
            return "La latitud debe estar entre -90 y 90.";
        if (request.Longitud is < -180 or > 180)
            return "La longitud debe estar entre -180 y 180.";
        return null;
    }
}

public sealed record MedicineRequest(
    string? Codprod, string? Desprod, string? Tipo, string? Codbarras);

public sealed record OfficeRequest(
    string? Name, string? Ubicacion, decimal? Latitud, decimal? Longitud);

public sealed record ScheduleRequest(
    int ConsultorioId, int? DiaSemana, TimeOnly? HoraApertura, TimeOnly? HoraCierre,
    int CupoPorTurno, TimeOnly? TiempoPorConsulta);

public sealed record AppointmentRequest(
    int PacienteId, int HorarioConsultorioId, DateOnly? FechaCita, TimeOnly? HoraInicio,
    string? Estado, string? Motivo, string? Observaciones);

public sealed record EvaluationRequest(
    int PacienteId, int? CitapacienteId, DateTime? FechaConsulta, string? MotivoConsulta,
    string? Sintomas, string? Diagnostico, string? Tratamiento, string? Observaciones,
    string? InformeMedico, decimal? Peso, decimal? Altura, decimal? Temperatura, string? PresionArterial,
    int? FrecuenciaCardiaca, string? Receta);

public sealed record PriceRequest(string? Descripcion, decimal Precio);

public sealed record InvoiceRequest(int PacienteId, int? CitaId, int? PrecioId, decimal Monto, DateOnly? Fecha, string? Referencia);

public sealed record PatientRequest(
    string? Nombre, string? Apellido, string? Cedula, string? Email, string? Telefono,
    DateOnly? FechaNacimiento, string? Sexo, string? Direccion, string? Ciudad,
    string? CodigoPostal, string? SeguroMedico, string? Alergias, string? HistorialMedico,
    bool? Activo = null);

public sealed record MedicalRecordRequest(
    int PacienteId, string? GrupoSanguineo, string? Alergias, string? AntecedentesPersonales,
    string? AntecedentesFamiliares, string? Habitos);

public sealed record ProfileRequest(
    string? Name, string? Apellidos, string? Cedula, string? DniMedico, DateOnly FechaNacimiento,
    string? Celular, string? Estado, string? Ciudad, string? Direccion, string? Especialidad, string? Bio);

public sealed record ProfileResponse(
    string Name, string Apellidos, string Cedula, string DniMedico, string? Celular,
    string? Estado, string? Ciudad, string? Direccion, string? Especialidad,
    DateOnly FechaNacimiento, string? Bio, string? FotoPerfil);
