using System;
using System.Collections.Generic;

namespace CitasMedicas.Web.Server.Models;

public partial class Perfil
{
    public int Id { get; set; }

    public string Name { get; set; } = null!;

    public string Apellidos { get; set; } = null!;

    public string Cedula { get; set; } = null!;

    public string DniMedico { get; set; } = null!;

    public string? Celular { get; set; }

    public string? Estado { get; set; }

    public string? Ciudad { get; set; }

    public string? Direccion { get; set; }

    public string? Especialidad { get; set; }

    public DateOnly FechaNacimiento { get; set; }

    public string? FotoPerfil { get; set; }

    public DateTime? FechaCreacion { get; set; }

    public string? Bio { get; set; }

    public int? UserId { get; set; }

    public virtual User? User { get; set; }
}
