using CitasMedicas.Web.Server.Controllers;
using CitasMedicas.Web.Server.Data;
using Microsoft.AspNetCore.Mvc;

namespace CitasMedicas.Web.Server.Controllers.ControllerPageAction;

public sealed class CitaFacturaController(AppDbContext db, IWebHostEnvironment environment)
    : DoctorPageActionControllerBase(db, environment)
{
    [HttpGet("invoices")]
    public Task<IActionResult> GetInvoices(CancellationToken cancellationToken)
        => Operations.GetInvoices(cancellationToken);

    [HttpPost("invoices")]
    public Task<IActionResult> CreateInvoice(InvoiceRequest? request, CancellationToken cancellationToken)
        => Operations.CreateInvoice(request, cancellationToken);

    [HttpPut("invoices/{id:int}")]
    public Task<IActionResult> UpdateInvoice(int id, InvoiceRequest? request, CancellationToken cancellationToken)
        => Operations.UpdateInvoice(id, request, cancellationToken);

    [HttpDelete("invoices/{id:int}")]
    public Task<IActionResult> DeleteInvoice(int id, CancellationToken cancellationToken)
        => Operations.DeleteInvoice(id, cancellationToken);
}
