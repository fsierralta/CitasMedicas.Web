using System;
using System.Collections.Generic;

namespace CitasMedicas.Web.Server.Models;

public partial class Medicina
{
    public int Id { get; set; }

    public string Codprod { get; set; } = null!;

    public string Desprod { get; set; } = null!;

    public string Tipo { get; set; } = null!;

    public string? Codbarras { get; set; }
}
