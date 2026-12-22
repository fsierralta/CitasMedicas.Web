using System.Globalization;
using System.Security.Claims;
using CitasMedicas.Web.Server.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CitasMedicas.Web.Server.Controllers;

[ApiController]
[Authorize(Roles = "secretaria")]
[Route("api/secretary/appointments")]
public sealed class SecretaryPortalController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAppointments(CancellationToken cancellationToken)
    {
        var appointments = await db.CitapacientesDoctors.AsNoTracking()
            .Include(item => item.Paciente)
            .Include(item => item.DoctorUser)
            .Include(item => item.Consultorio)
            .OrderBy(item => item.FechaCita).ThenBy(item => item.HoraInicio)
            .Select(item => new
            {
                item.Id,
                item.FechaCita,
                item.HoraInicio,
                item.HoraFin,
                item.Estado,
                item.Motivo,
                Paciente = item.Paciente.Nombre + " " + item.Paciente.Apellido,
                Doctor = item.DoctorUser.Name,
                Consultorio = item.Consultorio.Name,
                Ubicacion = item.Consultorio.Ubicacion
            })
            .ToListAsync(cancellationToken);
        return Ok(appointments);
    }

    [HttpPut("{id:int}/status")]
    public async Task<IActionResult> UpdateStatus(int id, AppointmentStatusRequest? request, CancellationToken cancellationToken)
    {
        if (request is null) return BadRequest(new { message = "Selecciona el nuevo estado de la cita." });
        var status = request.Estado?.Trim().ToLowerInvariant();
        if (status is not ("confirmada" or "cancelada"))
            return BadRequest(new { message = "La secretaría solo puede confirmar o cancelar citas." });

        var appointment = await db.CitapacientesDoctors.FirstOrDefaultAsync(item => item.Id == id, cancellationToken);
        if (appointment is null) return NotFound(new { message = "La cita no existe." });
        if (appointment.Estado != "pendiente" && !(appointment.Estado == "confirmada" && status == "cancelada"))
            return Conflict(new { message = "Solo se pueden confirmar solicitudes pendientes o cancelar citas confirmadas." });

        appointment.Estado = status;
        await db.SaveChangesAsync(cancellationToken);
        return Ok(new { appointment.Id, appointment.Estado });
    }
}

public sealed record AppointmentStatusRequest(string? Estado);
