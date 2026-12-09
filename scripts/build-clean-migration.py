from pathlib import Path
import re
root=Path('backend/Database')
module=(root/'09_Fix_Database_Admin.sql').read_text(encoding='utf-8-sig')
module=re.search(r'CREATE OR ALTER PROCEDURE dbo.sp_Database_LimpiarModulo\b.*?(?=^GO\s*$)',module,re.M|re.S).group()
main=(root/'08_StoredProcedures_CompletarTodo.sql').read_text(encoding='utf-8-sig')
main=re.search(r'CREATE OR ALTER PROCEDURE dbo.sp_Database_LimpiarTablasPrincipales\b.*?(?=^GO\s*$)',main,re.M|re.S).group()
out=[]
for sql in [module,main]:
    sql=sql.replace("IF OBJECT_ID('dbo.Pagos', 'U') IS NOT NULL DELETE FROM dbo.Pagos;", "IF OBJECT_ID('dbo.PagoClientes', 'U') IS NOT NULL DELETE FROM dbo.PagoClientes;\n            IF OBJECT_ID('dbo.Pagos', 'U') IS NOT NULL DELETE FROM dbo.Pagos;")
    sql=sql.replace("IF OBJECT_ID('dbo.Lotes', 'U') IS NOT NULL DELETE FROM dbo.Lotes;", "IF OBJECT_ID('dbo.IngresosDiarios', 'U') IS NOT NULL DELETE FROM dbo.IngresosDiarios;\n            IF OBJECT_ID('dbo.DetallePrestamos', 'U') IS NOT NULL DELETE FROM dbo.DetallePrestamos;\n            IF OBJECT_ID('dbo.Prestamos', 'U') IS NOT NULL DELETE FROM dbo.Prestamos;\n            IF OBJECT_ID('dbo.Lotes', 'U') IS NOT NULL DELETE FROM dbo.Lotes;")
    sql=sql.replace("IF OBJECT_ID('dbo.Clientes', 'U') IS NOT NULL DELETE FROM dbo.Clientes;", "IF OBJECT_ID('dbo.IngresosDiarios', 'U') IS NOT NULL DELETE FROM dbo.IngresosDiarios;\n            IF OBJECT_ID('dbo.DetallePrestamos', 'U') IS NOT NULL DELETE FROM dbo.DetallePrestamos;\n            IF OBJECT_ID('dbo.Prestamos', 'U') IS NOT NULL DELETE FROM dbo.Prestamos;\n            IF OBJECT_ID('dbo.Clientes', 'U') IS NOT NULL DELETE FROM dbo.Clientes;")
    out.append(sql.strip()+'\nGO\n')
(root/'14_Fix_Limpieza_Integridad.sql').write_text('-- Limpieza respetando referencias de ingresos y propietarios.\n'+'\n'.join(out),encoding='utf-8')
