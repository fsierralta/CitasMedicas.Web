using CitasMedicas.Web.Server.Controllers;
using CitasMedicas.Web.Server.Data;
using Microsoft.AspNetCore.Mvc;

namespace CitasMedicas.Web.Server.Controllers.ControllerPageAction;

public sealed class MedicinaController(AppDbContext db, IWebHostEnvironment environment)
    : DoctorPageActionControllerBase(db, environment)
{
    [HttpGet("medicines")]
    public Task<IActionResult> GetMedicines(
        [FromQuery] string? desprod,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        CancellationToken cancellationToken = default)
        => Operations.GetMedicines(desprod, page, pageSize, cancellationToken);

    [HttpPost("medicines")]
    public Task<IActionResult> CreateMedicine(MedicineRequest? request, CancellationToken cancellationToken)
        => Operations.CreateMedicine(request, cancellationToken);

    [HttpPut("medicines/{id:int}")]
    public Task<IActionResult> UpdateMedicine(int id, MedicineRequest? request, CancellationToken cancellationToken)
        => Operations.UpdateMedicine(id, request, cancellationToken);

    [HttpDelete("medicines/{id:int}")]
    public Task<IActionResult> DeleteMedicine(int id, CancellationToken cancellationToken)
        => Operations.DeleteMedicine(id, cancellationToken);
}
