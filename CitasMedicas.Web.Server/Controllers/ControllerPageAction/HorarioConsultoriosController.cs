using CitasMedicas.Web.Server.Controllers;
using CitasMedicas.Web.Server.Data;
using Microsoft.AspNetCore.Mvc;

namespace CitasMedicas.Web.Server.Controllers.ControllerPageAction;

public sealed class HorarioConsultoriosController(AppDbContext db, IWebHostEnvironment environment)
    : DoctorPageActionControllerBase(db, environment)
{
    [HttpGet("schedules")]
    public Task<IActionResult> GetSchedules(CancellationToken cancellationToken) => Operations.GetSchedules(cancellationToken);

    [HttpPost("schedules")]
    public Task<IActionResult> CreateSchedule(ScheduleRequest? request, CancellationToken cancellationToken)
        => Operations.CreateSchedule(request, cancellationToken);

    [HttpPut("schedules/{id:int}")]
    public Task<IActionResult> UpdateSchedule(int id, ScheduleRequest? request, CancellationToken cancellationToken)
        => Operations.UpdateSchedule(id, request, cancellationToken);

    [HttpDelete("schedules/{id:int}")]
    public Task<IActionResult> DeleteSchedule(int id, CancellationToken cancellationToken)
        => Operations.DeleteSchedule(id, cancellationToken);
}
