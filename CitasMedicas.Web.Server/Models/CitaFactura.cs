using System;
using System.Collections.Generic;

namespace CitasMedicas.Web.Server.Models;

public partial class CitaFactura
{
    public int Id { get; set; }

    public int UserId { get; set; }

    public int? CitaId { get; set; }

    public int PacienteId { get; set; }

    public decimal Monto { get; set; }

    public DateOnly Fecha { get; set; }

    public string? Referencia { get; set; }

    public virtual CitapacientesDoctor? Cita { get; set; }

    public virtual Paciente Paciente { get; set; } = null!;

    public virtual User User { get; set; } = null!;
}
