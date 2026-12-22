using CitasMedicas.Web.Server.Controllers;
using CitasMedicas.Web.Server.Data;
using Microsoft.AspNetCore.Mvc;

namespace CitasMedicas.Web.Server.Controllers.ControllerPageAction;

public sealed class PreciosController(AppDbContext db, IWebHostEnvironment environment)
    : DoctorPageActionControllerBase(db, environment)
{
    [HttpGet("prices")]
    public Task<IActionResult> GetPrices(CancellationToken cancellationToken) => Operations.GetPrices(cancellationToken);

    [HttpPost("prices")]
    public Task<IActionResult> CreatePrice(PriceRequest? request, CancellationToken cancellationToken)
        => Operations.CreatePrice(request, cancellationToken);

    [HttpPut("prices/{id:int}")]
    public Task<IActionResult> UpdatePrice(int id, PriceRequest? request, CancellationToken cancellationToken)
        => Operations.UpdatePrice(id, request, cancellationToken);

    [HttpDelete("prices/{id:int}")]
    public Task<IActionResult> DeletePrice(int id, CancellationToken cancellationToken)
        => Operations.DeletePrice(id, cancellationToken);
}
