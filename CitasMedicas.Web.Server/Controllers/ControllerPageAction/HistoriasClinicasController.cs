using CitasMedicas.Web.Server.Controllers;
using CitasMedicas.Web.Server.Data;
using Microsoft.AspNetCore.Mvc;

namespace CitasMedicas.Web.Server.Controllers.ControllerPageAction;

public sealed class HistoriasClinicasController(AppDbContext db, IWebHostEnvironment environment)
    : DoctorPageActionControllerBase(db, environment)
{
    [HttpGet("medical-records")]
    public Task<IActionResult> GetMedicalRecords(CancellationToken cancellationToken)
        => Operations.GetMedicalRecords(cancellationToken);

    [HttpPost("medical-records")]
    public Task<IActionResult> CreateMedicalRecord(MedicalRecordRequest? request, CancellationToken cancellationToken)
        => Operations.CreateMedicalRecord(request, cancellationToken);

    [HttpPut("medical-records/{id:int}")]
    public Task<IActionResult> UpdateMedicalRecord(int id, MedicalRecordRequest? request, CancellationToken cancellationToken)
        => Operations.UpdateMedicalRecord(id, request, cancellationToken);

    [HttpDelete("medical-records/{id:int}")]
    public Task<IActionResult> DeleteMedicalRecord(int id, CancellationToken cancellationToken)
        => Operations.DeleteMedicalRecord(id, cancellationToken);
}
