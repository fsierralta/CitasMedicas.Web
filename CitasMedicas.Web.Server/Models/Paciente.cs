using System;
using System.Collections.Generic;

namespace CitasMedicas.Web.Server.Models;

public partial class Paciente
{
    public int Id { get; set; }

    public string Nombre { get; set; } = null!;

    public string Apellido { get; set; } = null!;

    public string Cedula { get; set; } = null!;

    public string? Email { get; set; }

    public string? Telefono { get; set; }

    public DateOnly? FechaNacimiento { get; set; }

    public string? Sexo { get; set; }

    public string? Direccion { get; set; }

    public string? Ciudad { get; set; }

    public string? CodigoPostal { get; set; }

    public string? SeguroMedico { get; set; }

    public string? Alergias { get; set; }

    public string? HistorialMedico { get; set; }

    public DateTime FechaRegistro { get; set; }

    public bool Activo { get; set; }

    public int UserId { get; set; }

    public int? CuentaUsuarioId { get; set; }

    public virtual ICollection<CitapacientesDoctor> CitapacientesDoctors { get; set; } = new List<CitapacientesDoctor>();

    public virtual ICollection<EvolucionMedica> EvolucionMedicas { get; set; } = new List<EvolucionMedica>();

    public virtual HistoriasClinica? HistoriasClinica { get; set; }

    public virtual User User { get; set; } = null!;
}
