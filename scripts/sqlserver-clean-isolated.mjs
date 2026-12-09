import fs from 'node:fs';
import assert from 'node:assert/strict';
const s=JSON.parse(fs.readFileSync('artifacts/sqlserver/session.json','utf8'));
assert.match(s.stamp,/^[a-z0-9]+$/);
assert.ok(Number.isInteger(s.empresa.id));
const db=`AppTerrenosQA_${s.stamp}_${Date.now().toString(36)}`;
const quoted=x=>x.replaceAll("'","''");
const schema='backend/Database/AppTerrenos_Schema_SP.sql';
const original=fs.readFileSync(schema);
const modules=['tesoreria','pagos','prestamos','caja','lotes','clientes','planos','proyectos','planillas','asesores','all','main'];
let sql=`BEGIN TRY
IF DB_ID(N'${db}') IS NOT NULL THROW 51000, 'La base QA ya existe; no se modifica.', 1;
EXEC(N'CREATE DATABASE [${db}]');
UPDATE dbo.Empresa SET Direccion=N'QA:DB creada' WHERE Id=${s.empresa.id};
END TRY BEGIN CATCH
UPDATE dbo.Empresa SET Direccion=LEFT(CONCAT(N'QA:CREATE ',ERROR_MESSAGE()),250) WHERE Id=${s.empresa.id};
END CATCH;
GO
BEGIN TRY
EXEC sys.sp_executesql N'
DECLARE @sql NVARCHAR(MAX), @nombre SYSNAME;
DECLARE tablas CURSOR LOCAL FAST_FORWARD FOR SELECT name FROM sys.tables WHERE schema_id=SCHEMA_ID('dbo');
OPEN tablas; FETCH NEXT FROM tablas INTO @nombre;
WHILE @@FETCH_STATUS=0 BEGIN
 SET @sql=N'SELECT * INTO [${db}].dbo.'+QUOTENAME(@nombre)+N' FROM dbo.'+QUOTENAME(@nombre)+N';';
 EXEC sys.sp_executesql @sql;
 FETCH NEXT FROM tablas INTO @nombre;
END;
CLOSE tablas; DEALLOCATE tablas;
DECLARE indices CURSOR LOCAL FAST_FORWARD FOR
 SELECT N'CREATE UNIQUE INDEX '+QUOTENAME(i.name)+N' ON dbo.'+QUOTENAME(t.name)+N' ('+
 STRING_AGG(CAST(QUOTENAME(c.name) AS NVARCHAR(MAX)), ',') WITHIN GROUP (ORDER BY ic.key_ordinal)+N');'
 FROM sys.indexes i JOIN sys.tables t ON t.object_id=i.object_id
 JOIN sys.index_columns ic ON ic.object_id=i.object_id AND ic.index_id=i.index_id
 JOIN sys.columns c ON c.object_id=ic.object_id AND c.column_id=ic.column_id
 WHERE i.is_unique=1 AND ic.key_ordinal>0 AND i.has_filter=0 AND t.schema_id=SCHEMA_ID('dbo')
 GROUP BY i.name,t.name;
OPEN indices; FETCH NEXT FROM indices INTO @sql;
WHILE @@FETCH_STATUS=0 BEGIN EXEC [${db}].sys.sp_executesql @sql; FETCH NEXT FROM indices INTO @sql; END;
CLOSE indices; DEALLOCATE indices;
DECLARE fks CURSOR LOCAL FAST_FORWARD FOR
 SELECT N'ALTER TABLE dbo.'+QUOTENAME(OBJECT_NAME(f.parent_object_id))+N' WITH CHECK ADD CONSTRAINT '+QUOTENAME(f.name)+
 N' FOREIGN KEY ('+STRING_AGG(CAST(QUOTENAME(pc.name) AS NVARCHAR(MAX)), ',') WITHIN GROUP (ORDER BY fc.constraint_column_id)+
 N') REFERENCES dbo.'+QUOTENAME(OBJECT_NAME(f.referenced_object_id))+N' ('+
 STRING_AGG(CAST(QUOTENAME(rc.name) AS NVARCHAR(MAX)), ',') WITHIN GROUP (ORDER BY fc.constraint_column_id)+N')'+
 N' ON DELETE '+REPLACE(f.delete_referential_action_desc,'_',' ')+N' ON UPDATE '+REPLACE(f.update_referential_action_desc,'_',' ')+N';'
 FROM sys.foreign_keys f JOIN sys.foreign_key_columns fc ON fc.constraint_object_id=f.object_id
 JOIN sys.columns pc ON pc.object_id=fc.parent_object_id AND pc.column_id=fc.parent_column_id
 JOIN sys.columns rc ON rc.object_id=fc.referenced_object_id AND rc.column_id=fc.referenced_column_id
 GROUP BY f.name,f.parent_object_id,f.referenced_object_id,f.delete_referential_action_desc,f.update_referential_action_desc;
OPEN fks; FETCH NEXT FROM fks INTO @sql;
WHILE @@FETCH_STATUS=0 BEGIN EXEC [${db}].sys.sp_executesql @sql; FETCH NEXT FROM fks INTO @sql; END;
CLOSE fks; DEALLOCATE fks;
SET @sql=OBJECT_DEFINITION(OBJECT_ID('dbo.sp_Database_LimpiarModulo'));
EXEC [${db}].sys.sp_executesql @sql;
SET @sql=OBJECT_DEFINITION(OBJECT_ID('dbo.sp_Database_LimpiarTablasPrincipales'));
EXEC [${db}].sys.sp_executesql @sql;
GO
`;
// El bloque de clonación se ejecuta dinámicamente para capturar también errores
// de compilación, sin depender del mensaje genérico del inicializador antiguo.
const split=sql.indexOf('BEGIN TRY\nEXEC sys.sp_executesql N\'');
let clone=sql.slice(split).replace("BEGIN TRY\nEXEC sys.sp_executesql N'\n",'').replace(/GO\s*$/,'');
for (const expression of ['i.name','t.name','c.name','f.name','pc.name','rc.name','OBJECT_NAME(f.parent_object_id)','OBJECT_NAME(f.referenced_object_id)'])
 clone=clone.replaceAll(`QUOTENAME(${expression})`,`(QUOTENAME(${expression}) COLLATE DATABASE_DEFAULT)`);
clone=clone.replaceAll("REPLACE(f.delete_referential_action_desc,'_',' ')","(REPLACE(f.delete_referential_action_desc,'_',' ') COLLATE DATABASE_DEFAULT)")
 .replaceAll("REPLACE(f.update_referential_action_desc,'_',' ')","(REPLACE(f.update_referential_action_desc,'_',' ') COLLATE DATABASE_DEFAULT)");
sql=sql.slice(0,split)+`BEGIN TRY EXEC sys.sp_executesql N'${quoted(clone)}';
UPDATE dbo.Empresa SET Direccion=N'QA:clonada' WHERE Id=${s.empresa.id};
END TRY BEGIN CATCH UPDATE dbo.Empresa SET Direccion=LEFT(CONCAT(N'QA:CLONE ',ERROR_MESSAGE()),250) WHERE Id=${s.empresa.id}; END CATCH;\nGO\n`;
for(const module of modules){
 const command=module==='main'?'EXEC dbo.sp_Database_LimpiarTablasPrincipales @IncluirProyectos=1;':`EXEC dbo.sp_Database_LimpiarModulo @Modulo=N'${module}';`;
 const test=`DECLARE @u INT=(SELECT COUNT(*) FROM dbo.Usuarios), @e INT=(SELECT COUNT(*) FROM dbo.Empresa);
 BEGIN TRY
 BEGIN TRANSACTION;
 ${command}
 IF (SELECT COUNT(*) FROM dbo.Usuarios)<>@u OR (SELECT COUNT(*) FROM dbo.Empresa)<>@e THROW 51001,'Se alteraron tablas protegidas',1;
 IF @@TRANCOUNT>0 ROLLBACK TRANSACTION;
 UPDATE AppTerrenosDB.dbo.Empresa SET Direccion=CASE WHEN Direccion LIKE N'FALLO%' THEN Direccion ELSE CONCAT(Direccion,N'|${module}:OK') END WHERE Id=${s.empresa.id};
 END TRY BEGIN CATCH
 IF @@TRANCOUNT>0 ROLLBACK TRANSACTION;
 UPDATE AppTerrenosDB.dbo.Empresa SET Direccion=CASE WHEN Direccion LIKE N'FALLO%' THEN Direccion ELSE LEFT(CONCAT(N'FALLO ${module}: ',ERROR_MESSAGE()),180) END WHERE Id=${s.empresa.id};
 END CATCH;`;
 sql+=`EXEC [${db}].sys.sp_executesql N'${quoted(test)}';\nGO\n`;
}
sql+=`DROP DATABASE [${db}];\nGO\n`;
fs.writeFileSync('artifacts/sqlserver/clean-isolated.sql',sql);
const headers={'Content-Type':'application/json',Authorization:`Bearer ${s.token}`};
const empresa={...s.empresa,direccion:'QA',activo:true};
const update=await fetch(s.base+`/empresa/${empresa.id}`,{method:'PUT',headers,body:JSON.stringify(empresa)}).then(r=>r.json());
assert.ok(update.success,JSON.stringify(update));
try{
 fs.writeFileSync(schema,sql);
 const r=await fetch(s.base+'/database/init',{method:'POST'}).then(r=>r.json());
 assert.ok(r.success,JSON.stringify(r));
}finally{fs.writeFileSync(schema,original);}
const result=await fetch(s.base+`/empresa/${empresa.id}`,{headers}).then(r=>r.json());
console.log(result.data.direccion);
fs.writeFileSync('artifacts/sqlserver/clean-result.json',JSON.stringify(result.data.direccion));
assert.ok(modules.every(m=>result.data.direccion.includes(`|${m}:OK`)),'No pasaron todas las pruebas aisladas');
