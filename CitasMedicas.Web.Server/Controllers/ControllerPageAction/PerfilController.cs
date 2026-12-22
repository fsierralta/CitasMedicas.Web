using CitasMedicas.Web.Server.Controllers;
using CitasMedicas.Web.Server.Data;
using Microsoft.AspNetCore.Mvc;

namespace CitasMedicas.Web.Server.Controllers.ControllerPageAction;

public sealed class PerfilController(AppDbContext db, IWebHostEnvironment environment)
    : DoctorPageActionControllerBase(db, environment)
{
    [HttpGet("profile")]
    public Task<IActionResult> GetProfile(CancellationToken cancellationToken) => Operations.GetProfile(cancellationToken);

    [HttpPut("profile")]
    public Task<IActionResult> SaveProfile(ProfileRequest? request, CancellationToken cancellationToken)
        => Operations.SaveProfile(request, cancellationToken);

    [HttpPost("profile/photo")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(5 * 1024 * 1024)]
    public Task<IActionResult> UploadProfilePhoto(IFormFile file, CancellationToken cancellationToken)
        => Operations.UploadProfilePhoto(file, cancellationToken);
}
