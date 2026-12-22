using CitasMedicas.Web.Server.Controllers;
using CitasMedicas.Web.Server.Data;
using Microsoft.AspNetCore.Mvc;

namespace CitasMedicas.Web.Server.Controllers.ControllerPageAction;

public sealed class CitaController(AppDbContext db, IWebHostEnvironment environment)
    : DoctorPageActionControllerBase(db, environment)
{
    [HttpGet("appointments")]
    public Task<IActionResult> GetAppointments(CancellationToken cancellationToken)
        => Operations.GetAppointments(cancellationToken);

    [HttpPost("appointments")]
    public Task<IActionResult> CreateAppointment(AppointmentRequest? request, CancellationToken cancellationToken)
        => Operations.CreateAppointment(request, cancellationToken);

    [HttpPut("appointments/{id:int}")]
    public Task<IActionResult> UpdateAppointment(int id, AppointmentRequest? request, CancellationToken cancellationToken)
        => Operations.UpdateAppointment(id, request, cancellationToken);

    [HttpDelete("appointments/{id:int}")]
    public Task<IActionResult> DeleteAppointment(int id, CancellationToken cancellationToken)
        => Operations.DeleteAppointment(id, cancellationToken);
}
