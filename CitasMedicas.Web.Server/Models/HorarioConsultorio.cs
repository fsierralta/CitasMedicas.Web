using System;
using System.Collections.Generic;

namespace CitasMedicas.Web.Server.Models;

public partial class HorarioConsultorio
{
    public int Id { get; set; }

    public int? DiaSemana { get; set; }

    public TimeOnly? HoraApertura { get; set; }

    public TimeOnly? HoraCierre { get; set; }

    public int UserId { get; set; }

    public int ConsultorioId { get; set; }

    public int CupoPorTurno { get; set; }

    public TimeOnly TiempoPorConsulta { get; set; }

    public virtual ICollection<CitapacientesDoctor> CitapacientesDoctors { get; set; } = new List<CitapacientesDoctor>();

    public virtual Consultorio Consultorio { get; set; } = null!;

    public virtual User User { get; set; } = null!;
}
