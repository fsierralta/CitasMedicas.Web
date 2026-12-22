using CitasMedicas.Web.Server.Controllers;
using CitasMedicas.Web.Server.Data;
using Microsoft.AspNetCore.Mvc;

namespace CitasMedicas.Web.Server.Controllers.ControllerPageAction;

public sealed class EvaluacionMedicaController(AppDbContext db, IWebHostEnvironment environment)
    : DoctorPageActionControllerBase(db, environment)
{
    [HttpGet("evaluations")]
    public Task<IActionResult> GetEvaluations(CancellationToken cancellationToken)
        => Operations.GetEvaluations(cancellationToken);

    [HttpPost("evaluations")]
    public Task<IActionResult> CreateEvaluation(EvaluationRequest? request, CancellationToken cancellationToken)
        => Operations.CreateEvaluation(request, cancellationToken);

    [HttpPut("evaluations/{id:int}")]
    public Task<IActionResult> UpdateEvaluation(int id, EvaluationRequest? request, CancellationToken cancellationToken)
        => Operations.UpdateEvaluation(id, request, cancellationToken);
}
