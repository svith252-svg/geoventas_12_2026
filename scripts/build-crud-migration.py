"""Build a DDL-only repair from the repository's canonical SQL procedures."""
from pathlib import Path
import re

root = Path('backend/Database')
sources = '\n'.join((root / f).read_text(encoding='utf-8-sig') for f in [
    '06_Fix_Empresa_Eliminar.sql', '05_Fix_Cajas.sql', '03_StoredProcedures_SistemaCompleto.sql', '04_StoredProcedures_FaseFinal.sql'])
names = [
    'TramoComision_Listar', 'TramoComision_Insertar', 'TramoComision_Actualizar',
    'TramoComision_Eliminar', 'Empresa_Insertar', 'Empresa_Actualizar',
    'Egreso_Insertar', 'Egreso_Listar', 'Egreso_ObtenerPorId', 'Egreso_Eliminar',
    'IngresoDiario_Actualizar', 'IngresoDiario_EliminarLogico',
    'Usuario_Actualizar', 'Usuario_Eliminar', 'Caja_Cerrar', 'Caja_Eliminar',
    'Empresa_Eliminar', 'Provincia_Eliminar', 'Distrito_Eliminar', 'Ciudad_Eliminar',
    'IngresoDiario_ObtenerPorId']
out = ["-- Reparación CRUD: solo definiciones; no elimina ni actualiza registros existentes.\n"
       "IF COL_LENGTH('dbo.Egresos', 'ComprobanteUrl') IS NULL\n"
       "    ALTER TABLE dbo.Egresos ADD ComprobanteUrl NVARCHAR(500) NULL;\nGO\n"]
for name in names:
    pattern = rf'CREATE OR ALTER PROCEDURE dbo\.sp_{name}\b.*?(?=^GO\s*$)'
    sql = re.search(pattern, sources, re.M | re.S).group().strip()
    if name.startswith(('TramoComision_', 'Empresa_')) and not name.endswith('Eliminar'):
        sql = re.sub(r'\nAS\n', ',\n    @Activo BIT = 1\nAS\n', sql, count=1)
        if name == 'TramoComision_Listar':
            sql = sql.replace('WHERE Activo = 1', 'WHERE Activo = @Activo')
        elif name.endswith('Insertar'):
            sql = sql.replace('@Descripcion, @Orden, 1, GETDATE()', '@Descripcion, @Orden, @Activo, GETDATE()')
            sql = sql.replace('@Email, 1, GETDATE()', '@Email, @Activo, GETDATE()')
        elif name == 'Empresa_Actualizar':
            sql = sql.replace('Email = @Email', 'Email = @Email,\n        Activo = @Activo')
        elif name == 'TramoComision_Actualizar':
            sql = sql.replace('Orden = @Orden', 'Orden = @Orden,\n        Activo = @Activo')
    if name == 'Egreso_Insertar':
        sql = sql.replace('\nAS\n', ',\n    @ComprobanteUrl NVARCHAR(500) = NULL,\n    @Activo BIT = 1\nAS\n', 1)
        sql = sql.replace('CelularReceptor, FechaRegistro)', 'CelularReceptor, ComprobanteUrl, FechaRegistro)')
        sql = sql.replace('@CelularReceptor, GETDATE())', '@CelularReceptor, @ComprobanteUrl, GETDATE())')
    if name in ['Egreso_Listar', 'Egreso_ObtenerPorId']:
        sql = sql.replace('CelularReceptor, FechaRegistro', 'CelularReceptor, ComprobanteUrl, FechaRegistro')
    if name == 'IngresoDiario_ObtenerPorId':
        sql = sql.replace('WHERE i.Id = @Id;', 'WHERE i.Id = @Id AND i.EsEliminado = 0;')
        sql = sql.replace('p.Titulo AS ProyectoNombre', 'p.Titulo AS ProyectoTitulo').replace('l.Numero AS LoteNumero', 'l.Numero AS NumeroLote')
    if name.endswith(('Actualizar', 'Eliminar', 'EliminarLogico', 'Cerrar')):
        sql = sql.replace('SET NOCOUNT ON;', 'SET NOCOUNT OFF;')
    out.append(sql + '\nGO\n')
(root / '12_Fix_Crud_Demo_SQLServer.sql').write_text('\n'.join(out), encoding='utf-8')
print(f'Migración DDL generada: {len(names)} procedimientos')
