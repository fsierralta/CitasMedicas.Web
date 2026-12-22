using CitasMedicas.Web.Server.Controllers;
using CitasMedicas.Web.Server.Data;
using Microsoft.AspNetCore.Mvc;

namespace CitasMedicas.Web.Server.Controllers.ControllerPageAction;

public sealed class PacienteController(AppDbContext db, IWebHostEnvironment environment)
    : DoctorPageActionControllerBase(db, environment)
{
    [HttpGet("patients")]
    public Task<IActionResult> GetPatients([FromQuery] string? search, CancellationToken cancellationToken)
        => Operations.GetPatients(search, cancellationToken);

    [HttpPost("patients")]
    public Task<IActionResult> CreatePatient(PatientRequest? request, CancellationToken cancellationToken)
        => Operations.CreatePatient(request, cancellationToken);

    [HttpPut("patients/{id:int}")]
    public Task<IActionResult> UpdatePatient(int id, PatientRequest? request, CancellationToken cancellationToken)
        => Operations.UpdatePatient(id, request, cancellationToken);

    [HttpDelete("patients/{id:int}")]
    public Task<IActionResult> DeactivatePatient(int id, CancellationToken cancellationToken)
        => Operations.DeactivatePatient(id, cancellationToken);
}
