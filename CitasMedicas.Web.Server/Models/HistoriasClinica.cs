using System;
using System.Collections.Generic;

namespace CitasMedicas.Web.Server.Models;

public partial class HistoriasClinica
{
    public int Id { get; set; }

    public int PacienteId { get; set; }

    public int UserId { get; set; }

    public int Correlativo { get; set; }

    public string? NumeroHistoria { get; set; }

    public string? GrupoSanguineo { get; set; }

    public string? Alergias { get; set; }

    public string? AntecedentesPersonales { get; set; }

    public string? AntecedentesFamiliares { get; set; }

    public string? Habitos { get; set; }

    public DateTime FechaCreacion { get; set; }

    public virtual Paciente Paciente { get; set; } = null!;

    public virtual User User { get; set; } = null!;
}
