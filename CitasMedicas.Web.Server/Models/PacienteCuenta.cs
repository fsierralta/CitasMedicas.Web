namespace CitasMedicas.Web.Server.Models;

public class PacienteCuenta
{
    public int UserId { get; set; }

    public string Nombre { get; set; } = null!;

    public string Apellido { get; set; } = null!;

    public string Cedula { get; set; } = null!;

    public string? Telefono { get; set; }

    public DateOnly? FechaNacimiento { get; set; }

    public string? Sexo { get; set; }

    public string? Direccion { get; set; }

    public string? Ciudad { get; set; }

    public virtual User User { get; set; } = null!;
}
