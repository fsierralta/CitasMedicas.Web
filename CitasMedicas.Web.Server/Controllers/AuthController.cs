using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Security.Claims;
using System.Security.Cryptography;
using CitasMedicas.Web.Server.Data;
using CitasMedicas.Web.Server.Models;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CitasMedicas.Web.Server.Controllers;

[ApiController]
[Route("api/auth")]
public sealed class AuthController(AppDbContext db) : ControllerBase
{
    [Microsoft.AspNetCore.Authorization.Authorize]
    [HttpGet("me")]
    public IActionResult GetCurrentUser()
    {
        var role = User.FindFirstValue(ClaimTypes.Role);
        return Ok(new
        {
            id = User.FindFirstValue(ClaimTypes.NameIdentifier),
            name = User.FindFirstValue(ClaimTypes.Name),
            email = User.FindFirstValue(ClaimTypes.Email),
            rol = role == "Doctor" ? "medico" : role
        });
    }

    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return NoContent();
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginRequest? request, CancellationToken cancellationToken)
    {
        var email = request?.Email?.Trim().ToLowerInvariant();
        var password = request?.Password;

        if (string.IsNullOrWhiteSpace(email) || email.Length > 100 || string.IsNullOrEmpty(password) || password.Length > 128)
        {
            return Unauthorized(new { message = "El correo electrónico o la contraseña no son válidos." });
        }

        var user = await db.Users.SingleOrDefaultAsync(existingUser => existingUser.Email == email, cancellationToken);
        if (user is null || !PasswordHash.Verify(password, user.Password))
        {
            return Unauthorized(new { message = "El correo electrónico o la contraseña no son válidos." });
        }

        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString(CultureInfo.InvariantCulture)),
            new Claim(ClaimTypes.Name, user.Name),
            new Claim(ClaimTypes.Email, user.Email),
            new Claim(ClaimTypes.Role, user.Rol)
        };
        var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
        await HttpContext.SignInAsync(
            CookieAuthenticationDefaults.AuthenticationScheme,
            new ClaimsPrincipal(identity),
            new AuthenticationProperties { IsPersistent = true, ExpiresUtc = DateTimeOffset.UtcNow.AddHours(8) });

        return Ok(new { user.Id, user.Name, user.Email, rol = user.Rol });
    }

    [HttpPost("register")]
    public async Task<IActionResult> Register(RegisterRequest? request, CancellationToken cancellationToken)
    {
        if (request is null)
        {
            return BadRequest(new { message = "Los datos de registro son obligatorios." });
        }

        var email = request.Email?.Trim().ToLowerInvariant();
        var name = request.Name?.Trim();
        var password = request.Password;

        if (string.IsNullOrWhiteSpace(name) || name.Length > 200)
        {
            return BadRequest(new { message = "El nombre es obligatorio y no puede superar 200 caracteres." });
        }

        if (string.IsNullOrWhiteSpace(email) || email.Length > 100 || !new EmailAddressAttribute().IsValid(email))
        {
            return BadRequest(new { message = "Ingresa un correo electrónico válido de hasta 100 caracteres." });
        }

        if (string.IsNullOrEmpty(password) || password.Length < 6 || password.Length > 128)
        {
            return BadRequest(new { message = "La contraseña debe tener entre 6 y 128 caracteres." });
        }

        var role = request.Rol?.Trim().ToLowerInvariant();
        if (role is not ("medico" or "paciente" or "secretaria"))
        {
            return BadRequest(new { message = "Selecciona un rol válido: médico, paciente o secretaria." });
        }

        if (await db.Users.AnyAsync(user => user.Email == email, cancellationToken))
        {
            return Conflict(new { message = "Ya existe una cuenta con ese correo electrónico." });
        }

        var user = new User
        {
            Name = name,
            Email = email,
            Password = PasswordHash.Create(password),
            Rol = role,
            FechaRegistro = DateTime.UtcNow
        };

        if (role == "paciente")
        {
            var nameParts = name.Split(' ', 2, StringSplitOptions.RemoveEmptyEntries);
            user.PacienteCuenta = new PacienteCuenta
            {
                Nombre = nameParts[0],
                Apellido = nameParts.Length > 1 ? nameParts[1] : string.Empty,
                Cedula = string.Empty
            };
        }

        db.Users.Add(user);
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            if (await db.Users.AnyAsync(existingUser => existingUser.Email == email, cancellationToken))
            {
                return Conflict(new { message = "Ya existe una cuenta con ese correo electrónico." });
            }

            throw;
        }

        return Created($"/api/users/{user.Id}", new
        {
            user.Id,
            user.Name,
            user.Email,
            rol = user.Rol,
            user.FechaRegistro
        });
    }
}

public sealed record LoginRequest(string? Email, string? Password);
public sealed record RegisterRequest(string? Name, string? Email, string? Password, string? Rol);

internal static class PasswordHash
{
    private const int Iterations = 100_000;
    private const int SaltSize = 16;
    private const int KeySize = 32;

    public static string Create(string password)
    {
        var salt = RandomNumberGenerator.GetBytes(SaltSize);
        var key = Rfc2898DeriveBytes.Pbkdf2(password, salt, Iterations, HashAlgorithmName.SHA256, KeySize);
        return $"PBKDF2-SHA256${Iterations}${Convert.ToBase64String(salt)}${Convert.ToBase64String(key)}";
    }

    public static bool Verify(string password, string encodedHash)
    {
        var parts = encodedHash.Split('$');
        if (parts.Length != 4 || parts[0] != "PBKDF2-SHA256"
            || !int.TryParse(parts[1], NumberStyles.None, CultureInfo.InvariantCulture, out var iterations)
            || iterations is < 10_000 or > 1_000_000)
        {
            return false;
        }

        byte[] salt;
        byte[] expectedKey;
        try
        {
            salt = Convert.FromBase64String(parts[2]);
            expectedKey = Convert.FromBase64String(parts[3]);
        }
        catch (FormatException)
        {
            return false;
        }

        if (salt.Length != SaltSize || expectedKey.Length != KeySize)
        {
            return false;
        }

        var actualKey = Rfc2898DeriveBytes.Pbkdf2(password, salt, iterations, HashAlgorithmName.SHA256, KeySize);
        return CryptographicOperations.FixedTimeEquals(actualKey, expectedKey);
    }
}
