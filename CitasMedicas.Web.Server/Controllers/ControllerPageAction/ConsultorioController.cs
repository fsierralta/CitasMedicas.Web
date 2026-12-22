using CitasMedicas.Web.Server.Controllers;
using CitasMedicas.Web.Server.Data;
using Microsoft.AspNetCore.Mvc;

namespace CitasMedicas.Web.Server.Controllers.ControllerPageAction;

public sealed class ConsultorioController(AppDbContext db, IWebHostEnvironment environment)
    : DoctorPageActionControllerBase(db, environment)
{
    [HttpGet("offices")]
    public Task<IActionResult> GetOffices(CancellationToken cancellationToken) => Operations.GetOffices(cancellationToken);

    [HttpPost("offices")]
    public Task<IActionResult> CreateOffice(OfficeRequest? request, CancellationToken cancellationToken)
        => Operations.CreateOffice(request, cancellationToken);

    [HttpPut("offices/{id:int}")]
    public Task<IActionResult> UpdateOffice(int id, OfficeRequest? request, CancellationToken cancellationToken)
        => Operations.UpdateOffice(id, request, cancellationToken);

    [HttpDelete("offices/{id:int}")]
    public Task<IActionResult> DeleteOffice(int id, CancellationToken cancellationToken)
        => Operations.DeleteOffice(id, cancellationToken);
}
