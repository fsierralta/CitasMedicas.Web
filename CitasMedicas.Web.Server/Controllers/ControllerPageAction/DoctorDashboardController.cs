using CitasMedicas.Web.Server.Data;
using Microsoft.AspNetCore.Mvc;

namespace CitasMedicas.Web.Server.Controllers.ControllerPageAction;

public sealed class DoctorDashboardController(AppDbContext db, IWebHostEnvironment environment)
    : DoctorPageActionControllerBase(db, environment)
{
    [HttpGet("summary")]
    public Task<IActionResult> GetSummary(CancellationToken cancellationToken) => Operations.GetSummary(cancellationToken);
}
