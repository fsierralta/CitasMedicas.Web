using System;
using System.Collections.Generic;

namespace CitasMedicas.Web.Server.Models;

public partial class Consultorio
{
    public int Id { get; set; }

    public string Name { get; set; } = null!;

    public string Ubicacion { get; set; } = null!;

    public decimal? Latitud { get; set; }

    public decimal? Longitud { get; set; }

    public DateTime? Fechacreacion { get; set; }

    public int UserId { get; set; }

    public virtual ICollection<CitapacientesDoctor> CitapacientesDoctors { get; set; } = new List<CitapacientesDoctor>();

    public virtual ICollection<HorarioConsultorio> HorarioConsultorios { get; set; } = new List<HorarioConsultorio>();

    public virtual User User { get; set; } = null!;
}
