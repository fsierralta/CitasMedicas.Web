using CitasMedicas.Web.Server.Controllers;
using CitasMedicas.Web.Server.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CitasMedicas.Web.Server.Controllers.ControllerPageAction;

[ApiController]
[Authorize(Roles = "medico,Doctor")]
[Route("api/doctor")]
public abstract class DoctorPageActionControllerBase(AppDbContext db, IWebHostEnvironment environment) : ControllerBase
{
    private protected DoctorPageActionOperations Operations => new(db, environment)
    {
        ControllerContext = ControllerContext
    };
}
