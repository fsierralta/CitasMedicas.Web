using System;
using System.Collections.Generic;
using CitasMedicas.Web.Server.Models;
using Microsoft.EntityFrameworkCore;

namespace CitasMedicas.Web.Server.Data;

public partial class AppDbContext : DbContext
{
    public AppDbContext()
    {
    }

    public AppDbContext(DbContextOptions<AppDbContext> options)
        : base(options)
    {
    }

    public virtual DbSet<CitaFactura> CitaFacturas { get; set; }

    public virtual DbSet<CitapacientesDoctor> CitapacientesDoctors { get; set; }

    public virtual DbSet<Consultorio> Consultorios { get; set; }

    public virtual DbSet<EvolucionMedica> EvolucionMedicas { get; set; }

    public virtual DbSet<HistoriasClinica> HistoriasClinicas { get; set; }

    public virtual DbSet<HorarioConsultorio> HorarioConsultorios { get; set; }

    public virtual DbSet<Medicina> Medicinas { get; set; }

    public virtual DbSet<Paciente> Pacientes { get; set; }

    public virtual DbSet<PacienteCuenta> PacienteCuentas { get; set; }

    public virtual DbSet<Perfil> Perfils { get; set; }

    public virtual DbSet<Precio> Precios { get; set; }

    public virtual DbSet<User> Users { get; set; }

    protected override void OnConfiguring(DbContextOptionsBuilder optionsBuilder)
        => optionsBuilder.UseSqlServer("Name=ConnectionStrings:DefaultConnection");

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<CitaFactura>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.ToTable("citaFactura");

            entity.Property(e => e.CitaId).HasColumnName("cita_id");
            entity.Property(e => e.Fecha).HasColumnName("fecha");
            entity.Property(e => e.Id)
                .ValueGeneratedOnAdd()
                .HasColumnName("id");
            entity.Property(e => e.Monto)
                .HasColumnType("numeric(10, 2)")
                .HasColumnName("monto");
            entity.Property(e => e.PacienteId).HasColumnName("paciente_id");
            entity.Property(e => e.Referencia)
                .HasMaxLength(100)
                .HasColumnName("referencia");
            entity.Property(e => e.UserId).HasColumnName("user_id");

            entity.HasOne(d => d.Cita).WithMany()
                .HasForeignKey(d => d.CitaId)
                .HasConstraintName("Fk_CitaId_with_Cita");

            entity.HasOne(d => d.Paciente).WithMany()
                .HasForeignKey(d => d.PacienteId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("Fk_PacienteId_with_Paciente");

            entity.HasOne(d => d.User).WithMany()
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("Fk_UseId_with_User");
        });

        modelBuilder.Entity<CitapacientesDoctor>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__citapaci__3213E83F05B9B274");

            entity.ToTable("citapacientes_doctors");

            entity.HasIndex(e => new { e.ConsultorioId, e.FechaCita, e.HoraInicio }, "IX_CitaPacienteDoctor_Consultorio_Fecha");

            entity.HasIndex(e => new { e.DoctorUserId, e.FechaCita, e.HoraInicio }, "IX_CitaPacienteDoctor_Doctor_Fecha");

            entity.HasIndex(e => new { e.PacienteId, e.FechaCita, e.HoraInicio }, "IX_CitaPacienteDoctor_Paciente_Fecha");

            entity.HasIndex(e => new { e.PacienteId, e.FechaCita, e.HoraInicio }, "UX_CitaPacienteDoctor_Paciente_FechaHora")
                .IsUnique()
                .HasFilter("([estado]<>N'cancelada')");

            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.ConsultorioId).HasColumnName("consultorio_id");
            entity.Property(e => e.DoctorUserId).HasColumnName("doctor_user_id");
            entity.Property(e => e.Estado)
                .HasMaxLength(30)
                .HasDefaultValue("pendiente", "DF_CitaPacienteDoctor_Estado")
                .HasColumnName("estado");
            entity.Property(e => e.FechaCita).HasColumnName("fecha_cita");
            entity.Property(e => e.FechaCreacion)
                .HasPrecision(0)
                .HasDefaultValueSql("(sysdatetime())", "DF_CitaPacienteDoctor_FechaCreacion")
                .HasColumnName("fecha_creacion");
            entity.Property(e => e.HoraFin)
                .HasPrecision(0)
                .HasColumnName("hora_fin");
            entity.Property(e => e.HoraInicio)
                .HasPrecision(0)
                .HasColumnName("hora_inicio");
            entity.Property(e => e.HorarioConsultorioId).HasColumnName("horario_consultorio_id");
            entity.Property(e => e.Motivo)
                .HasMaxLength(500)
                .HasColumnName("motivo");
            entity.Property(e => e.Observaciones)
                .HasMaxLength(1000)
                .HasColumnName("observaciones");
            entity.Property(e => e.PacienteId).HasColumnName("paciente_id");

            entity.HasOne(d => d.Consultorio).WithMany(p => p.CitapacientesDoctors)
                .HasForeignKey(d => d.ConsultorioId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_CitaPacienteDoctor_Consultorio");

            entity.HasOne(d => d.DoctorUser).WithMany(p => p.CitapacientesDoctors)
                .HasForeignKey(d => d.DoctorUserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_CitaPacienteDoctor_Doctor");

            entity.HasOne(d => d.HorarioConsultorio).WithMany(p => p.CitapacientesDoctors)
                .HasForeignKey(d => d.HorarioConsultorioId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_CitaPacienteDoctor_Horario");

            entity.HasOne(d => d.Paciente).WithMany(p => p.CitapacientesDoctors)
                .HasForeignKey(d => d.PacienteId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_CitaPacienteDoctor_Paciente");
        });

        modelBuilder.Entity<Consultorio>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__consulto__3213E83FBF041710");

            entity.ToTable("consultorios");

            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.Fechacreacion)
                .HasDefaultValueSql("(getdate())")
                .HasColumnType("datetime")
                .HasColumnName("fechacreacion");
            entity.Property(e => e.Latitud)
                .HasColumnType("decimal(9, 6)")
                .HasColumnName("latitud");
            entity.Property(e => e.Longitud)
                .HasColumnType("decimal(9, 6)")
                .HasColumnName("longitud");
            entity.Property(e => e.Name)
                .HasMaxLength(200)
                .IsUnicode(false)
                .HasColumnName("name");
            entity.Property(e => e.Ubicacion)
                .IsUnicode(false)
                .HasColumnName("ubicacion");
            entity.Property(e => e.UserId).HasColumnName("user_id");

            entity.HasOne(d => d.User).WithMany(p => p.Consultorios)
                .HasForeignKey(d => d.UserId)
                .HasConstraintName("FK_consultorios_users");
        });

        modelBuilder.Entity<EvolucionMedica>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__evolucio__3213E83F7717EA16");

            entity.ToTable("evolucion_medicas");

            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.Activo)
                .HasDefaultValue(true, "DF__evolucion__activ__6E8B6712")
                .HasColumnName("activo");
            entity.Property(e => e.Altura)
                .HasColumnType("decimal(5, 2)")
                .HasColumnName("altura");
            entity.Property(e => e.CitapacienteId).HasColumnName("citapaciente_id");
            entity.Property(e => e.Diagnostico)
                .HasMaxLength(1000)
                .IsUnicode(false)
                .HasColumnName("diagnostico");
            entity.Property(e => e.FechaConsulta)
                .HasDefaultValueSql("(sysdatetime())", "DF__evolucion__fecha__6CA31EA0")
                .HasColumnType("datetime")
                .HasColumnName("fecha_consulta");
            entity.Property(e => e.FechaCreacion)
                .HasDefaultValueSql("(sysdatetime())", "DF__evolucion__fecha__6D9742D9")
                .HasColumnType("datetime")
                .HasColumnName("fecha_creacion");
            entity.Property(e => e.FechaModificacion)
                .HasColumnType("datetime")
                .HasColumnName("fecha_modificacion");
            entity.Property(e => e.FrecuenciaCardiaca).HasColumnName("frecuencia_cardiaca");
            entity.Property(e => e.InformeMedico)
                .HasColumnType("nvarchar(max)")
                .HasColumnName("informe_medico");
            entity.Property(e => e.MotivoConsulta)
                .HasMaxLength(500)
                .IsUnicode(false)
                .HasColumnName("motivo_consulta");
            entity.Property(e => e.Observaciones)
                .HasMaxLength(2000)
                .IsUnicode(false)
                .HasColumnName("observaciones");
            entity.Property(e => e.PacienteId).HasColumnName("paciente_id");
            entity.Property(e => e.Peso)
                .HasColumnType("decimal(5, 2)")
                .HasColumnName("peso");
            entity.Property(e => e.PresionArterial)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("presion_arterial");
            entity.Property(e => e.Receta)
                .HasMaxLength(2000)
                .IsUnicode(false)
                .HasColumnName("receta");
            entity.Property(e => e.Sintomas)
                .HasMaxLength(1000)
                .IsUnicode(false)
                .HasColumnName("sintomas");
            entity.Property(e => e.Temperatura)
                .HasColumnType("decimal(4, 1)")
                .HasColumnName("temperatura");
            entity.Property(e => e.Tratamiento)
                .HasMaxLength(1000)
                .IsUnicode(false)
                .HasColumnName("tratamiento");
            entity.Property(e => e.UserId).HasColumnName("user_id");

            entity.HasOne(d => d.Citapaciente).WithMany(p => p.EvolucionMedicas)
                .HasForeignKey(d => d.CitapacienteId)
                .HasConstraintName("FK_evolucion_medicas_citapacientes_doctors");

            entity.HasOne(d => d.Paciente).WithMany(p => p.EvolucionMedicas)
                .HasForeignKey(d => d.PacienteId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_evolucion_medicas_pacientes");

            entity.HasOne(d => d.User).WithMany(p => p.EvolucionMedicas)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_evolucion_medicas_users");
        });

        modelBuilder.Entity<HistoriasClinica>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__historia__3213E83F8CF448AA");

            entity.ToTable("historias_clinicas");

            entity.HasIndex(e => e.PacienteId, "UQ__historia__46FEF657A341DE40").IsUnique();

            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.Alergias).HasColumnName("alergias");
            entity.Property(e => e.AntecedentesFamiliares).HasColumnName("antecedentes_familiares");
            entity.Property(e => e.AntecedentesPersonales).HasColumnName("antecedentes_personales");
            entity.Property(e => e.Correlativo)
                .HasDefaultValueSql("(NEXT VALUE FOR [dbo].[NumeroHistoria])", "DF_Historias_Correlativo")
                .HasColumnName("correlativo");
            entity.Property(e => e.FechaCreacion)
                .HasPrecision(0)
                .HasDefaultValueSql("(sysdatetime())", "DF_Historias_Fecha")
                .HasColumnName("fecha_creacion");
            entity.Property(e => e.GrupoSanguineo)
                .HasMaxLength(5)
                .HasColumnName("grupo_sanguineo");
            entity.Property(e => e.Habitos).HasColumnName("habitos");
            entity.Property(e => e.NumeroHistoria)
                .HasMaxLength(9)
                .HasComputedColumnSql("(N'HC-'+right(N'000000'+CONVERT([nvarchar](10),[correlativo]),(6)))", true)
                .HasColumnName("numero_historia");
            entity.Property(e => e.PacienteId).HasColumnName("paciente_id");
            entity.Property(e => e.UserId).HasColumnName("user_id");

            entity.HasOne(d => d.Paciente).WithOne(p => p.HistoriasClinica)
                .HasForeignKey<HistoriasClinica>(d => d.PacienteId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_HistoriaClinica_Paciente");

            entity.HasOne(d => d.User).WithMany(p => p.HistoriasClinicas)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("Fk_User_ID");
        });

        modelBuilder.Entity<HorarioConsultorio>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__horario___3213E83FEDDC8329");

            entity.ToTable("horario_consultorios");

            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.ConsultorioId).HasColumnName("consultorio_id");
            entity.Property(e => e.CupoPorTurno)
                .HasDefaultValue(5)
                .HasColumnName("cupo_por_turno");
            entity.Property(e => e.DiaSemana).HasColumnName("dia_semana");
            entity.Property(e => e.HoraApertura).HasColumnName("hora_apertura");
            entity.Property(e => e.HoraCierre).HasColumnName("hora_cierre");
            entity.Property(e => e.TiempoPorConsulta)
                .HasDefaultValue(new TimeOnly(0, 30, 0))
                .HasColumnName("tiempo_por_consulta");
            entity.Property(e => e.UserId).HasColumnName("user_id");

            entity.HasOne(d => d.Consultorio).WithMany(p => p.HorarioConsultorios)
                .HasForeignKey(d => d.ConsultorioId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_consultorio_horario");

            entity.HasOne(d => d.User).WithMany(p => p.HorarioConsultorios)
                .HasForeignKey(d => d.UserId)
                .HasConstraintName("FK_HorarioConsultorio");
        });

        modelBuilder.Entity<Medicina>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__medicina__3213E83FB66D073B");

            entity.ToTable("medicinas");

            entity.HasIndex(e => e.Desprod, "IX_Desprod");

            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.Codbarras)
                .HasMaxLength(100)
                .IsUnicode(false)
                .HasColumnName("codbarras");
            entity.Property(e => e.Codprod)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("codprod");
            entity.Property(e => e.Desprod)
                .HasMaxLength(200)
                .IsUnicode(false)
                .HasColumnName("desprod");
            entity.Property(e => e.Tipo)
                .HasMaxLength(10)
                .IsUnicode(false)
                .HasColumnName("tipo");
        });

        modelBuilder.Entity<Paciente>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__paciente__3213E83F2F1E9424");

            entity.ToTable("pacientes");

            entity.HasIndex(e => new { e.Nombre, e.Apellido }, "IX_Paciente_nombre_apellidos");

            entity.HasIndex(e => new { e.UserId, e.Cedula }, "UX_pacientes_usuario_cedula").IsUnique();

            entity.HasIndex(e => new { e.UserId, e.Email }, "UX_pacientes_usuario_email")
                .IsUnique()
                .HasFilter("([email] IS NOT NULL AND [email]<>N'')");

            entity.HasIndex(e => new { e.CuentaUsuarioId, e.UserId }, "UX_pacientes_cuenta_doctor")
                .IsUnique()
                .HasFilter("([cuenta_usuario_id] IS NOT NULL)");

            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.Activo)
                .HasDefaultValue(true, "DF__paciente__activo__1F98B2C1")
                .HasColumnName("activo");
            entity.Property(e => e.Alergias)
                .HasMaxLength(500)
                .HasColumnName("alergias");
            entity.Property(e => e.Apellido)
                .HasMaxLength(200)
                .HasColumnName("apellido");
            entity.Property(e => e.Cedula)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("cedula");
            entity.Property(e => e.Ciudad)
                .HasMaxLength(100)
                .HasColumnName("ciudad");
            entity.Property(e => e.CodigoPostal)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("codigo_postal");
            entity.Property(e => e.Direccion)
                .HasMaxLength(300)
                .HasColumnName("direccion");
            entity.Property(e => e.Email)
                .HasMaxLength(200)
                .HasColumnName("email");
            entity.Property(e => e.FechaNacimiento).HasColumnName("fecha_nacimiento");
            entity.Property(e => e.FechaRegistro)
                .HasDefaultValueSql("(getdate())", "DF__paciente__fecha___1EA48E88")
                .HasColumnType("datetime")
                .HasColumnName("fecha_registro");
            entity.Property(e => e.HistorialMedico)
                .HasMaxLength(500)
                .HasColumnName("historial_medico");
            entity.Property(e => e.Nombre)
                .HasMaxLength(200)
                .HasColumnName("nombre");
            entity.Property(e => e.SeguroMedico)
                .HasMaxLength(200)
                .HasColumnName("seguro_medico");
            entity.Property(e => e.Sexo)
                .HasMaxLength(1)
                .IsUnicode(false)
                .IsFixedLength()
                .HasColumnName("sexo");
            entity.Property(e => e.Telefono)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("telefono");
            entity.Property(e => e.UserId).HasColumnName("user_id");
            entity.Property(e => e.CuentaUsuarioId).HasColumnName("cuenta_usuario_id");

            entity.HasOne(d => d.User).WithMany(p => p.Pacientes)
                .HasForeignKey(d => d.UserId)
                .HasConstraintName("Fk_Paciente_User");

            entity.HasOne<User>()
                .WithMany()
                .HasForeignKey(d => d.CuentaUsuarioId)
                .OnDelete(DeleteBehavior.NoAction)
                .HasConstraintName("FK_Paciente_CuentaUsuario");
        });

        modelBuilder.Entity<PacienteCuenta>(entity =>
        {
            entity.HasKey(item => item.UserId);
            entity.ToTable("paciente_cuenta");
            entity.Property(item => item.UserId).HasColumnName("user_id");
            entity.Property(item => item.Nombre).HasMaxLength(200).HasColumnName("nombre");
            entity.Property(item => item.Apellido).HasMaxLength(200).HasColumnName("apellido");
            entity.Property(item => item.Cedula).HasMaxLength(50).IsUnicode(false).HasColumnName("cedula");
            entity.Property(item => item.Telefono).HasMaxLength(50).IsUnicode(false).HasColumnName("telefono");
            entity.Property(item => item.FechaNacimiento).HasColumnName("fecha_nacimiento");
            entity.Property(item => item.Sexo).HasMaxLength(1).IsUnicode(false).IsFixedLength().HasColumnName("sexo");
            entity.Property(item => item.Direccion).HasMaxLength(300).HasColumnName("direccion");
            entity.Property(item => item.Ciudad).HasMaxLength(100).HasColumnName("ciudad");
            entity.HasIndex(item => item.Cedula, "UX_paciente_cuenta_cedula")
                .IsUnique()
                .HasFilter("([cedula]<>N'')");
            entity.HasOne(item => item.User).WithOne(item => item.PacienteCuenta)
                .HasForeignKey<PacienteCuenta>(item => item.UserId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK_PacienteCuenta_Users");
        });

        modelBuilder.Entity<Perfil>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__perfil__3213E83F27FF8BE5");

            entity.ToTable("perfil");

            entity.HasIndex(e => e.Cedula, "UQ__perfil__415B7BE5F845526B").IsUnique();

            entity.HasIndex(e => e.DniMedico, "UQ__perfil__4361617EDFA45E98").IsUnique();

            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.Apellidos)
                .HasMaxLength(200)
                .HasColumnName("apellidos");
            entity.Property(e => e.Bio)
                .HasMaxLength(500)
                .HasColumnName("bio");
            entity.Property(e => e.Cedula)
                .HasMaxLength(200)
                .IsUnicode(false)
                .HasColumnName("cedula");
            entity.Property(e => e.Celular)
                .HasMaxLength(100)
                .IsUnicode(false)
                .HasColumnName("celular");
            entity.Property(e => e.Ciudad)
                .HasMaxLength(200)
                .HasColumnName("ciudad");
            entity.Property(e => e.Direccion)
                .HasMaxLength(200)
                .HasColumnName("direccion");
            entity.Property(e => e.DniMedico)
                .HasMaxLength(200)
                .IsUnicode(false)
                .HasColumnName("dni_medico");
            entity.Property(e => e.Especialidad)
                .HasMaxLength(200)
                .HasColumnName("especialidad");
            entity.Property(e => e.Estado)
                .HasMaxLength(200)
                .HasColumnName("estado");
            entity.Property(e => e.FechaCreacion)
                .HasDefaultValueSql("(getdate())")
                .HasColumnType("datetime")
                .HasColumnName("fecha_creacion");
            entity.Property(e => e.FechaNacimiento).HasColumnName("fecha_nacimiento");
            entity.Property(e => e.FotoPerfil)
                .HasMaxLength(255)
                .HasColumnName("foto_perfil");
            entity.Property(e => e.Name)
                .HasMaxLength(200)
                .HasColumnName("name");
            entity.Property(e => e.UserId).HasColumnName("user_id");

            entity.HasOne(d => d.User).WithMany(p => p.Perfils)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK_Perfil_Users");
        });

        modelBuilder.Entity<Precio>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__precios__3213E83FB40ABCA6");

            entity.ToTable("precios");

            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.Descripcion)
                .HasMaxLength(100)
                .IsUnicode(false)
                .HasColumnName("descripcion");
            entity.Property(e => e.FechaCreacion)
                .HasDefaultValueSql("(getdate())")
                .HasColumnType("datetime")
                .HasColumnName("fecha_creacion");
            entity.Property(e => e.Precio1)
                .HasColumnType("decimal(10, 2)")
                .HasColumnName("precio");
            entity.Property(e => e.UserId).HasColumnName("user_id");

            entity.HasOne(d => d.User).WithMany(p => p.Precios)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("Fk_user_precios");
        });

        modelBuilder.Entity<User>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__users__3213E83F39C5D993");

            entity.ToTable("users");

            entity.HasIndex(e => e.Email, "UQ__users__AB6E6164C76E08B7").IsUnique();

            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.Email)
                .HasMaxLength(100)
                .HasColumnName("email");
            entity.Property(e => e.FechaRegistro)
                .HasDefaultValueSql("(getdate())", "DF__users__fecha_reg__4AB81AF0")
                .HasColumnType("datetime")
                .HasColumnName("fecha_registro");
            entity.Property(e => e.Name)
                .IsUnicode(false)
                .HasColumnName("name");
            entity.Property(e => e.Password)
                .HasMaxLength(255)
                .HasColumnName("password");
            entity.Property(e => e.Rol)
                .HasMaxLength(20)
                .HasDefaultValue("medico")
                .HasColumnName("rol");
        });
        modelBuilder.HasSequence<int>("NumeroHistoria");

        OnModelCreatingPartial(modelBuilder);
    }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);
}
