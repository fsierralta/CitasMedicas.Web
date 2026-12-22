using System;
using System.Collections.Generic;

namespace CitasMedicas.Web.Server.Models;

public partial class CitapacientesDoctor
{
    public int Id { get; set; }

    public int PacienteId { get; set; }

    public int DoctorUserId { get; set; }

    public int ConsultorioId { get; set; }

    public int HorarioConsultorioId { get; set; }

    public DateOnly FechaCita { get; set; }

    public TimeOnly HoraInicio { get; set; }

    public TimeOnly HoraFin { get; set; }

    public string Estado { get; set; } = null!;

    public string? Motivo { get; set; }

    public string? Observaciones { get; set; }

    public DateTime FechaCreacion { get; set; }

    public virtual Consultorio Consultorio { get; set; } = null!;

    public virtual User DoctorUser { get; set; } = null!;

    public virtual ICollection<EvolucionMedica> EvolucionMedicas { get; set; } = new List<EvolucionMedica>();

    public virtual HorarioConsultorio HorarioConsultorio { get; set; } = null!;

    public virtual Paciente Paciente { get; set; } = null!;
}
