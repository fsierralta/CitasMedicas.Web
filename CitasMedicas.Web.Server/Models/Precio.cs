using System;
using System.Collections.Generic;

namespace CitasMedicas.Web.Server.Models;

public partial class Precio
{
    public int Id { get; set; }

    public string Descripcion { get; set; } = null!;

    public int UserId { get; set; }

    public decimal Precio1 { get; set; }

    public DateTime? FechaCreacion { get; set; }

    public virtual User User { get; set; } = null!;
}
