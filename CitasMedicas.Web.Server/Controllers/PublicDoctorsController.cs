using CitasMedicas.Web.Server.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CitasMedicas.Web.Server.Controllers;

[ApiController]
[AllowAnonymous]
[Route("api/public/doctors")]
public sealed class PublicDoctorsController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetDoctors([FromQuery] string? especialidad, CancellationToken cancellationToken)
    {
        var profiles = await db.Perfils.AsNoTracking()
            .Where(profile => profile.UserId != null && profile.User.Rol == "medico"
                && profile.Especialidad != null && profile.Especialidad.Trim() != "")
            .OrderBy(profile => profile.Name).ThenBy(profile => profile.Apellidos)
            .Select(profile => new DoctorProfile(
                profile.UserId!.Value,
                profile.Name,
                profile.Apellidos,
                profile.Especialidad!,
                profile.DniMedico,
                profile.Ciudad,
                profile.Estado))
            .ToListAsync(cancellationToken);

        var userIds = profiles.Select(profile => profile.UserId).Distinct().ToArray();
        var offices = await db.Consultorios.AsNoTracking()
            .Where(office => userIds.Contains(office.UserId))
            .OrderBy(office => office.Name)
            .Select(office => new DoctorOffice(office.UserId, office.Name, office.Ubicacion))
            .ToListAsync(cancellationToken);

        var officesByDoctor = offices.GroupBy(office => office.UserId)
            .ToDictionary(group => group.Key, group => group.Select(office => new
            {
                office.Name,
                office.Ubicacion
            }).ToArray());

        var doctors = profiles
            .Where(profile => string.IsNullOrWhiteSpace(especialidad)
                || string.Equals(profile.Especialidad.Trim(), especialidad.Trim(), StringComparison.OrdinalIgnoreCase))
            .Select(profile => new DoctorListing(
                $"{profile.Name} {profile.Apellidos}".Trim(),
                profile.Especialidad.Trim(),
                profile.DniMedico,
                profile.Ciudad,
                profile.Estado,
                officesByDoctor.TryGetValue(profile.UserId, out var doctorOffices)
                    ? doctorOffices.Select(office => new OfficeListing(office.Name, office.Ubicacion)).ToArray()
                    : Array.Empty<OfficeListing>()))
            .ToList();

        var specialties = profiles.Select(profile => profile.Especialidad.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .OrderBy(specialty => specialty)
            .ToArray();

        return Ok(new { specialties, doctors });
    }

    private sealed record DoctorProfile(
        int UserId, string Name, string Apellidos, string Especialidad, string DniMedico,
        string? Ciudad, string? Estado);

    private sealed record DoctorOffice(int UserId, string Name, string Ubicacion);
    private sealed record DoctorListing(
        string Nombre, string Especialidad, string Referencia, string? Ciudad, string? Estado,
        OfficeListing[] Consultorios);
    private sealed record OfficeListing(string Name, string Ubicacion);
}
