using System;
using System.Collections.Generic;

namespace CitasMedicas.Web.Server.Models;

public partial class EvolucionMedica
{
    public int Id { get; set; }

    public int UserId { get; set; }

    public int PacienteId { get; set; }

    public DateTime FechaConsulta { get; set; }

    public string? MotivoConsulta { get; set; }

    public string? Sintomas { get; set; }

    public string? Diagnostico { get; set; }

    public string? Tratamiento { get; set; }

    public string? Observaciones { get; set; }

    public string? InformeMedico { get; set; }

    public decimal? Peso { get; set; }

    public decimal? Altura { get; set; }

    public decimal? Temperatura { get; set; }

    public string? PresionArterial { get; set; }

    public int? FrecuenciaCardiaca { get; set; }

    public string? Receta { get; set; }

    public DateTime FechaCreacion { get; set; }

    public DateTime? FechaModificacion { get; set; }

    public bool Activo { get; set; }

    public int? CitapacienteId { get; set; }

    public virtual CitapacientesDoctor? Citapaciente { get; set; }

    public virtual Paciente Paciente { get; set; } = null!;

    public virtual User User { get; set; } = null!;
}
