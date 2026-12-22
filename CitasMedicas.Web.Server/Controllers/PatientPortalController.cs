using System.Globalization;
using System.Security.Claims;
using CitasMedicas.Web.Server.Data;
using CitasMedicas.Web.Server.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CitasMedicas.Web.Server.Controllers;

[ApiController]
[Authorize(Roles = "paciente")]
[Route("api/patient")]
public sealed class PatientPortalController(AppDbContext db) : ControllerBase
{
    [HttpGet("profile")]
    public async Task<IActionResult> GetProfile(CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();
        var account = await db.PacienteCuentas.AsNoTracking().FirstOrDefaultAsync(item => item.UserId == userId, cancellationToken);
        if (account is null) return NotFound(new { message = "No se encontró el perfil de paciente." });
        return Ok(new
        {
            account.Nombre, account.Apellido, account.Cedula, account.Telefono,
            account.FechaNacimiento, account.Sexo, account.Direccion, account.Ciudad,
            Completo = !string.IsNullOrWhiteSpace(account.Nombre) && !string.IsNullOrWhiteSpace(account.Apellido)
                && !string.IsNullOrWhiteSpace(account.Cedula)
        });
    }

    [HttpPut("profile")]
    public async Task<IActionResult> SaveProfile(PatientProfileRequest? request, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();
        if (request is null) return BadRequest(new { message = "Los datos del perfil son obligatorios." });
        if (string.IsNullOrWhiteSpace(request.Nombre) || request.Nombre.Trim().Length > 200
            || string.IsNullOrWhiteSpace(request.Apellido) || request.Apellido.Trim().Length > 200
            || string.IsNullOrWhiteSpace(request.Cedula) || request.Cedula.Trim().Length > 50)
            return BadRequest(new { message = "Nombre, apellido y cédula son obligatorios." });
        if (TooLong(request.Telefono, 50) || TooLong(request.Direccion, 300) || TooLong(request.Ciudad, 100))
            return BadRequest(new { message = "Uno o más campos superan el límite permitido." });
        if (request.FechaNacimiento > DateOnly.FromDateTime(DateTime.UtcNow))
            return BadRequest(new { message = "La fecha de nacimiento no puede ser futura." });
        if (!string.IsNullOrWhiteSpace(request.Sexo) && request.Sexo.Trim() is not ("M" or "F" or "O"))
            return BadRequest(new { message = "El sexo debe ser M, F u O." });

        var cedula = request.Cedula.Trim();
        if (await db.PacienteCuentas.AnyAsync(item => item.UserId != userId && item.Cedula == cedula, cancellationToken))
            return Conflict(new { message = "Ya existe una cuenta con esa cédula." });

        var account = await db.PacienteCuentas.FirstOrDefaultAsync(item => item.UserId == userId, cancellationToken);
        if (account is null) return NotFound(new { message = "No se encontró el perfil de paciente." });
        account.Nombre = request.Nombre.Trim();
        account.Apellido = request.Apellido.Trim();
        account.Cedula = cedula;
        account.Telefono = TrimOrNull(request.Telefono);
        account.FechaNacimiento = request.FechaNacimiento;
        account.Sexo = TrimOrNull(request.Sexo)?.ToUpperInvariant();
        account.Direccion = TrimOrNull(request.Direccion);
        account.Ciudad = TrimOrNull(request.Ciudad);

        var user = await db.Users.FirstAsync(item => item.Id == userId, cancellationToken);
        user.Name = $"{account.Nombre} {account.Apellido}";
        var linkedPatients = await db.Pacientes.Where(item => item.CuentaUsuarioId == userId).ToListAsync(cancellationToken);
        foreach (var patient in linkedPatients) CopyAccountToPatient(account, user.Email, patient);
        await db.SaveChangesAsync(cancellationToken);
        return Ok(new
        {
            account.Nombre, account.Apellido, account.Cedula, account.Telefono,
            account.FechaNacimiento, account.Sexo, account.Direccion, account.Ciudad, Completo = true
        });
    }

    [HttpGet("booking-options")]
    public async Task<IActionResult> GetBookingOptions(CancellationToken cancellationToken)
    {
        var doctorProfiles = await db.Perfils.AsNoTracking()
            .Where(profile => profile.UserId != null && profile.User.Rol == "medico"
                && profile.Especialidad != null && profile.Especialidad.Trim() != "")
            .Select(profile => new
            {
                DoctorUserId = profile.UserId!.Value,
                Nombre = profile.Name + " " + profile.Apellidos,
                profile.Especialidad,
                profile.DniMedico,
                profile.Ciudad,
                profile.Estado
            })
            .OrderBy(profile => profile.Nombre)
            .ToListAsync(cancellationToken);

        var doctorIds = doctorProfiles.Select(profile => profile.DoctorUserId).ToArray();
        var schedules = await db.HorarioConsultorios.AsNoTracking()
            .Include(schedule => schedule.Consultorio)
            .Where(schedule => doctorIds.Contains(schedule.UserId)
                && schedule.HoraApertura != null && schedule.HoraCierre != null)
            .OrderBy(schedule => schedule.Consultorio.Name).ThenBy(schedule => schedule.DiaSemana)
            .Select(schedule => new
            {
                schedule.UserId,
                schedule.Id,
                schedule.ConsultorioId,
                Consultorio = schedule.Consultorio.Name,
                Ubicacion = schedule.Consultorio.Ubicacion,
                schedule.DiaSemana,
                schedule.HoraApertura,
                schedule.HoraCierre,
                schedule.TiempoPorConsulta,
                schedule.CupoPorTurno
            })
            .ToListAsync(cancellationToken);

        var doctors = doctorProfiles.Select(doctor => new
        {
            doctor.DoctorUserId,
            doctor.Nombre,
            doctor.Especialidad,
            Referencia = doctor.DniMedico,
            doctor.Ciudad,
            doctor.Estado,
            Horarios = schedules.Where(schedule => schedule.UserId == doctor.DoctorUserId).ToArray()
        }).ToArray();

        return Ok(doctors);
    }

    [HttpGet("appointments")]
    public async Task<IActionResult> GetAppointments(CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();
        var appointments = await db.CitapacientesDoctors.AsNoTracking()
            .Include(item => item.Paciente)
            .Include(item => item.DoctorUser)
            .Include(item => item.Consultorio)
            .Where(item => item.Paciente.CuentaUsuarioId == userId)
            .OrderByDescending(item => item.FechaCita).ThenByDescending(item => item.HoraInicio)
            .Select(item => new
            {
                item.Id,
                item.FechaCita,
                item.HoraInicio,
                item.HoraFin,
                item.Estado,
                item.Motivo,
                Doctor = item.DoctorUser.Name,
                Consultorio = item.Consultorio.Name,
                Ubicacion = item.Consultorio.Ubicacion
            })
            .ToListAsync(cancellationToken);
        return Ok(appointments);
    }

    [HttpPost("appointments")]
    public async Task<IActionResult> RequestAppointment(PatientAppointmentRequest? request, CancellationToken cancellationToken)
    {
        var userId = GetUserId();
        if (userId is null) return Unauthorized();
        if (request is null || request.DoctorUserId <= 0 || request.HorarioConsultorioId <= 0
            || request.FechaCita is null || request.HoraInicio is null)
            return BadRequest(new { message = "Selecciona médico, horario, fecha y hora para la cita." });
        if (request.FechaCita.Value < DateOnly.FromDateTime(DateTime.UtcNow))
            return BadRequest(new { message = "La fecha de la cita no puede ser anterior a hoy." });
        if (TooLong(request.Motivo, 500)) return BadRequest(new { message = "El motivo no puede superar 500 caracteres." });

        var account = await db.PacienteCuentas.FirstOrDefaultAsync(item => item.UserId == userId, cancellationToken);
        if (account is null || string.IsNullOrWhiteSpace(account.Nombre) || string.IsNullOrWhiteSpace(account.Apellido)
            || string.IsNullOrWhiteSpace(account.Cedula))
            return BadRequest(new { message = "Completa tu perfil básico antes de solicitar una cita." });

        var doctor = await db.Users.FirstOrDefaultAsync(item => item.Id == request.DoctorUserId && item.Rol == "medico", cancellationToken);
        if (doctor is null) return NotFound(new { message = "El médico seleccionado no está disponible." });
        var schedule = await db.HorarioConsultorios.Include(item => item.Consultorio)
            .FirstOrDefaultAsync(item => item.Id == request.HorarioConsultorioId
                && item.UserId == doctor.Id && item.Consultorio.UserId == doctor.Id, cancellationToken);
        if (schedule?.HoraApertura is null || schedule.HoraCierre is null || schedule.DiaSemana is null)
            return NotFound(new { message = "El horario seleccionado no está disponible." });

        var date = request.FechaCita.Value;
        if ((int)date.DayOfWeek != schedule.DiaSemana.Value)
            return BadRequest(new { message = "La fecha seleccionada no corresponde al día de atención." });
        var start = request.HoraInicio.Value;
        var slotMinutes = schedule.TiempoPorConsulta.Hour * 60 + schedule.TiempoPorConsulta.Minute;
        if (slotMinutes <= 0 || start < schedule.HoraApertura.Value || start >= schedule.HoraCierre.Value
            || (start.ToTimeSpan() - schedule.HoraApertura.Value.ToTimeSpan()).TotalMinutes % slotMinutes != 0)
            return BadRequest(new { message = "Selecciona una hora disponible dentro del horario del consultorio." });
        var endTime = start.ToTimeSpan().Add(TimeSpan.FromMinutes(slotMinutes));
        if (endTime >= TimeSpan.FromDays(1))
            return BadRequest(new { message = "La cita excede el horario de cierre del consultorio." });
        var end = TimeOnly.FromTimeSpan(endTime);
        if (end > schedule.HoraCierre.Value)
            return BadRequest(new { message = "La cita excede el horario de cierre del consultorio." });

        var slotAppointments = await db.CitapacientesDoctors.CountAsync(item => item.HorarioConsultorioId == schedule.Id
            && item.FechaCita == date && item.HoraInicio == start && item.Estado != "cancelada", cancellationToken);
        if (slotAppointments >= schedule.CupoPorTurno)
            return Conflict(new { message = "Ese horario ya no tiene cupos disponibles." });
        if (await db.CitapacientesDoctors.AnyAsync(item => item.DoctorUserId == doctor.Id
            && item.FechaCita == date && item.Estado != "cancelada"
            && item.HoraInicio < end && item.HoraFin > start, cancellationToken))
            return Conflict(new { message = "El médico ya tiene una cita asignada en ese horario." });
        if (await db.CitapacientesDoctors.AnyAsync(item => item.Paciente.CuentaUsuarioId == userId
            && item.FechaCita == date && item.HoraInicio == start && item.Estado != "cancelada", cancellationToken))
            return Conflict(new { message = "Ya tienes una cita a esa hora." });

        var patientEmail = User.FindFirstValue(ClaimTypes.Email) ?? string.Empty;
        var patient = await db.Pacientes.FirstOrDefaultAsync(item => item.UserId == doctor.Id
            && item.CuentaUsuarioId == userId, cancellationToken);
        if (patient is null)
        {
            patient = new Paciente
            {
                Nombre = account.Nombre,
                Apellido = account.Apellido,
                Cedula = account.Cedula,
                Email = patientEmail,
                FechaNacimiento = account.FechaNacimiento,
                Sexo = account.Sexo,
                Direccion = account.Direccion,
                Ciudad = account.Ciudad,
                FechaRegistro = DateTime.UtcNow,
                Activo = true,
                UserId = doctor.Id,
                CuentaUsuarioId = userId.Value
            };
            db.Pacientes.Add(patient);
        }
        else
        {
            CopyAccountToPatient(account, patientEmail, patient);
        }

        var appointment = new CitapacientesDoctor
        {
            Paciente = patient,
            DoctorUserId = doctor.Id,
            ConsultorioId = schedule.ConsultorioId,
            HorarioConsultorioId = schedule.Id,
            FechaCita = date,
            HoraInicio = start,
            HoraFin = end,
            Estado = "pendiente",
            Motivo = TrimOrNull(request.Motivo),
            FechaCreacion = DateTime.UtcNow
        };
        db.CitapacientesDoctors.Add(appointment);
        await db.SaveChangesAsync(cancellationToken);
        return Created("/api/patient/appointments", new { appointment.Id, appointment.FechaCita, appointment.HoraInicio, appointment.HoraFin, appointment.Estado });
    }

    private int? GetUserId() => int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), NumberStyles.None,
        CultureInfo.InvariantCulture, out var userId) ? userId : null;

    private static void CopyAccountToPatient(PacienteCuenta account, string email, Paciente patient)
    {
        patient.Nombre = account.Nombre;
        patient.Apellido = account.Apellido;
        patient.Cedula = account.Cedula;
        patient.Email = email;
        patient.Telefono = account.Telefono;
        patient.FechaNacimiento = account.FechaNacimiento;
        patient.Sexo = account.Sexo;
        patient.Direccion = account.Direccion;
        patient.Ciudad = account.Ciudad;
        patient.Activo = true;
    }

    private static bool TooLong(string? value, int maxLength) => value is not null && value.Trim().Length > maxLength;
    private static string? TrimOrNull(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}

public sealed record PatientProfileRequest(
    string? Nombre, string? Apellido, string? Cedula, string? Telefono, DateOnly? FechaNacimiento,
    string? Sexo, string? Direccion, string? Ciudad);

public sealed record PatientAppointmentRequest(
    int DoctorUserId, int HorarioConsultorioId, DateOnly? FechaCita, TimeOnly? HoraInicio, string? Motivo);
