-- La aplicación usa la base de datos citas. Ejecutar el script completo en SSMS.
USE [citas];
GO

-- Puede volver a ejecutarse sin recrear los cambios.
IF OBJECT_ID(N'dbo.users', N'U') IS NULL
    THROW 50001, 'No se encontró dbo.users en la base de datos citas. Verifica que sea la base correcta.', 1;
GO

SET XACT_ABORT ON;
BEGIN TRANSACTION;

IF COL_LENGTH('dbo.users', 'rol') IS NULL
BEGIN
	ALTER TABLE dbo.users
		ADD rol nvarchar(20) NOT NULL
			CONSTRAINT DF_users_rol DEFAULT N'medico' WITH VALUES;
END;

IF OBJECT_ID('dbo.paciente_cuenta', 'U') IS NULL
BEGIN
	CREATE TABLE dbo.paciente_cuenta
	(
		user_id int NOT NULL,
		nombre nvarchar(200) NOT NULL,
		apellido nvarchar(200) NOT NULL,
		cedula varchar(50) NOT NULL,
		telefono varchar(50) NULL,
		fecha_nacimiento date NULL,
		sexo char(1) NULL,
		direccion nvarchar(300) NULL,
		ciudad nvarchar(100) NULL,
		CONSTRAINT PK_paciente_cuenta PRIMARY KEY (user_id),
		CONSTRAINT FK_PacienteCuenta_Users FOREIGN KEY (user_id)
			REFERENCES dbo.users(id) ON DELETE CASCADE
	);
END;

IF COL_LENGTH('dbo.pacientes', 'cuenta_usuario_id') IS NULL
	ALTER TABLE dbo.pacientes ADD cuenta_usuario_id int NULL;

IF NOT EXISTS
(
	SELECT 1 FROM sys.foreign_keys
	WHERE name = 'FK_Paciente_CuentaUsuario'
	  AND parent_object_id = OBJECT_ID('dbo.pacientes')
)
	EXEC sys.sp_executesql N'ALTER TABLE dbo.pacientes
		ADD CONSTRAINT FK_Paciente_CuentaUsuario FOREIGN KEY (cuenta_usuario_id)
			REFERENCES dbo.users(id)';

IF EXISTS (SELECT 1 FROM sys.key_constraints WHERE name = 'UQ_unique_cedula' AND parent_object_id = OBJECT_ID('dbo.pacientes'))
	EXEC sys.sp_executesql N'ALTER TABLE dbo.pacientes DROP CONSTRAINT UQ_unique_cedula';
ELSE IF EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_unique_cedula' AND object_id = OBJECT_ID('dbo.pacientes'))
	EXEC sys.sp_executesql N'DROP INDEX UQ_unique_cedula ON dbo.pacientes';

IF EXISTS (SELECT 1 FROM sys.key_constraints WHERE name = 'UQ_unique_email' AND parent_object_id = OBJECT_ID('dbo.pacientes'))
	EXEC sys.sp_executesql N'ALTER TABLE dbo.pacientes DROP CONSTRAINT UQ_unique_email';
ELSE IF EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_unique_email' AND object_id = OBJECT_ID('dbo.pacientes'))
	EXEC sys.sp_executesql N'DROP INDEX UQ_unique_email ON dbo.pacientes';

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_pacientes_usuario_cedula' AND object_id = OBJECT_ID('dbo.pacientes'))
	EXEC sys.sp_executesql N'CREATE UNIQUE INDEX UX_pacientes_usuario_cedula ON dbo.pacientes(user_id, cedula)';
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_pacientes_usuario_email' AND object_id = OBJECT_ID('dbo.pacientes'))
	EXEC sys.sp_executesql N'CREATE UNIQUE INDEX UX_pacientes_usuario_email ON dbo.pacientes(user_id, email)
		WHERE email IS NOT NULL AND email <> ''''';
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_pacientes_cuenta_doctor' AND object_id = OBJECT_ID('dbo.pacientes'))
	EXEC sys.sp_executesql N'CREATE UNIQUE INDEX UX_pacientes_cuenta_doctor ON dbo.pacientes(cuenta_usuario_id, user_id)
		WHERE cuenta_usuario_id IS NOT NULL';
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_paciente_cuenta_cedula' AND object_id = OBJECT_ID('dbo.paciente_cuenta'))
	EXEC sys.sp_executesql N'CREATE UNIQUE INDEX UX_paciente_cuenta_cedula ON dbo.paciente_cuenta(cedula)
		WHERE cedula <> ''''';

COMMIT TRANSACTION;
