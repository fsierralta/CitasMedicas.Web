IF COL_LENGTH(N'dbo.evolucion_medicas', N'informe_medico') IS NULL
BEGIN
	ALTER TABLE [dbo].[evolucion_medicas]
	ADD [informe_medico] NVARCHAR(MAX) NULL;
END;
