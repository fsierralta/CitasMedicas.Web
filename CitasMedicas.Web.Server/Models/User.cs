using System;
using System.Collections.Generic;

namespace CitasMedicas.Web.Server.Models;

public partial class User
{
    public int Id { get; set; }

    public string Email { get; set; } = null!;

    public string Name { get; set; } = null!;

    public string Password { get; set; } = null!;

    public string Rol { get; set; } = "medico";

    public DateTime? FechaRegistro { get; set; }

    public virtual PacienteCuenta? PacienteCuenta { get; set; }

    public virtual ICollection<CitapacientesDoctor> CitapacientesDoctors { get; set; } = new List<CitapacientesDoctor>();

    public virtual ICollection<Consultorio> Consultorios { get; set; } = new List<Consultorio>();

    public virtual ICollection<EvolucionMedica> EvolucionMedicas { get; set; } = new List<EvolucionMedica>();

    public virtual ICollection<HistoriasClinica> HistoriasClinicas { get; set; } = new List<HistoriasClinica>();

    public virtual ICollection<HorarioConsultorio> HorarioConsultorios { get; set; } = new List<HorarioConsultorio>();

    public virtual ICollection<Paciente> Pacientes { get; set; } = new List<Paciente>();

    public virtual ICollection<Perfil> Perfils { get; set; } = new List<Perfil>();

    public virtual ICollection<Precio> Precios { get; set; } = new List<Precio>();
}
