using System.Data;
using System.Data.Common;
using Microsoft.Extensions.Configuration;
using AppTerrenos.DAL.ApplicationBlocks;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.DAL.Providers;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.DAL.Repositories;

public class ImportacionLotesRepository : IImportacionLotesRepository
{
    private readonly string _connectionString;
    private readonly IEmpresaContext _empresaContext;

    public ImportacionLotesRepository(IConfiguration configuration, IEmpresaContext empresaContext)
    {
        _empresaContext = empresaContext;
        _connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Cadena de conexión 'DefaultConnection' no encontrada.");
    }

    public async Task<ResultadoImportacionFinalDto> ImportarLotesTransaccionalAsync(
        ConfirmarImportacionRequestDto request, 
        string? archivoId = null)
    {
        var provider = SqlHelper.ActiveProvider;
        var isPg = provider.Engine == DatabaseEngine.PostgreSql;

        var tablaProyectos = isPg ? "proyectos" : "dbo.Proyectos";
        var tablaManzanas = isPg ? "manzanas" : "dbo.Manzanas";
        var tablaLotes = isPg ? "lotes" : "dbo.Lotes";
        var tablaArchivos = isPg ? "archivos_planos" : "dbo.ArchivosPlanos";

        int totalManzanasCreadas = 0;
        int totalLotesCreados = 0;
        int totalLotesActualizados = 0;
        int totalLotesOmitidos = 0;

        await using var connection = provider.CreateConnection(_connectionString);
        await connection.OpenAsync();
        await using var transaction = await connection.BeginTransactionAsync();

        try
        {
            if (!isPg)
            {
                // Las consultas de esta importacion usan comandos directos; inicializar
                // la sesion con el mismo contexto que usan los repositorios comunes.
                await using var session = connection.CreateCommand();
                provider.PrepareCommand(session, connection, transaction, CommandType.Text, "SELECT 1", null);
                await session.ExecuteScalarAsync();
            }
            await GeometriaLotesPlano.PrepararAsync(connection, transaction, isPg);
            // 1. Determinar o crear el Proyecto
            string proyectoId = (request.ProyectoId ?? string.Empty).Trim();
            bool proyectoExiste = false;

            if (!string.IsNullOrEmpty(proyectoId))
            {
                var queryExisteProy = $"SELECT COUNT(1) FROM {tablaProyectos} WHERE {(isPg ? "id" : "Id")} = @id";
                await using var cmdExiste = connection.CreateCommand();
                cmdExiste.Transaction = transaction;
                cmdExiste.CommandText = queryExisteProy;
                AgregarParametro(cmdExiste, "@id", proyectoId);
                var count = Convert.ToInt32(await cmdExiste.ExecuteScalarAsync());
                proyectoExiste = count > 0;
                if (!isPg && proyectoExiste)
                {
                    await using var checkCompany = connection.CreateCommand();
                    checkCompany.Transaction = transaction;
                    checkCompany.CommandText = "SELECT EmpresaId FROM dbo.Proyectos WHERE Id=@id";
                    AgregarParametro(checkCompany, "@id", proyectoId);
                    if (Convert.ToInt32(await checkCompany.ExecuteScalarAsync()) != _empresaContext.EmpresaId)
                        throw new UnauthorizedAccessException("El proyecto pertenece a otra empresa.");
                }
            }

            if (!proyectoExiste)
            {
                proyectoId = string.IsNullOrEmpty(proyectoId) 
                    ? $"p{Guid.NewGuid():N}"[..16]
                    : proyectoId;

                var queryInsertProy = $@"
                    INSERT INTO {tablaProyectos} 
                    ({(isPg ? "id, titulo, ubicacion, descripcion, total_lotes, lotes_vendidos, lotes_reservados, lotes_disponibles, rango_precio, area_total, activo, fecha_registro" 
                           : "Id, Titulo, Ubicacion, Descripcion, TotalLotes, LotesVendidos, LotesReservados, LotesDisponibles, RangoPrecio, AreaTotal, Activo, FechaRegistro")})
                    VALUES 
                    (@id, @titulo, @ubicacion, @descripcion, @total_lotes, 0, 0, @total_lotes, @rango_precio, @area_total, {(isPg ? "TRUE" : "1")}, {(isPg ? "NOW()" : "GETDATE()")})";

                await using var cmdInsertProy = connection.CreateCommand();
                cmdInsertProy.Transaction = transaction;
                cmdInsertProy.CommandText = queryInsertProy;
                if (!isPg)
                {
                    cmdInsertProy.CommandText = cmdInsertProy.CommandText.Replace("(Id, Titulo", "(EmpresaId, Id, Titulo")
                        .Replace("(@id, @titulo", "(@empresa_id, @id, @titulo");
                    AgregarParametro(cmdInsertProy, "@empresa_id", _empresaContext.EmpresaId);
                }
                AgregarParametro(cmdInsertProy, "@id", proyectoId);
                AgregarParametro(cmdInsertProy, "@titulo", request.TituloProyecto.Trim());
                AgregarParametro(cmdInsertProy, "@ubicacion", request.UbicacionProyecto.Trim());
                AgregarParametro(cmdInsertProy, "@descripcion", request.DescripcionProyecto?.Trim());
                AgregarParametro(cmdInsertProy, "@total_lotes", request.Lotes.Count);
                AgregarParametro(cmdInsertProy, "@rango_precio", request.RangoPrecioProyecto?.Trim());
                AgregarParametro(cmdInsertProy, "@area_total", $"{request.Lotes.Sum(l => l.AreaM2):N2} m²");

                await cmdInsertProy.ExecuteNonQueryAsync();
            }

            // 2. Cargar Manzanas existentes del Proyecto
            var mapaManzanas = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            var queryGetMz = $"SELECT {(isPg ? "id, nombre" : "Id, Nombre")} FROM {tablaManzanas} WHERE {(isPg ? "proyecto_id" : "ProyectoId")} = @proyecto_id";

            await using (var cmdGetMz = connection.CreateCommand())
            {
                cmdGetMz.Transaction = transaction;
                cmdGetMz.CommandText = queryGetMz;
                AgregarParametro(cmdGetMz, "@proyecto_id", proyectoId);

                await using var readerMz = await cmdGetMz.ExecuteReaderAsync();
                while (await readerMz.ReadAsync())
                {
                    var id = readerMz[0].ToString() ?? string.Empty;
                    var nom = readerMz[1].ToString() ?? string.Empty;
                    mapaManzanas[nom] = id;
                }
            }

            // Insertar manzanas nuevas si no existen
            foreach (var mz in request.Manzanas)
            {
                var nombreMz = mz.Nombre.Trim();
                if (!mapaManzanas.ContainsKey(nombreMz))
                {
                    var nuevaMzId = $"m-{Guid.NewGuid():N}"[..12];
                    var queryInsertMz = $@"
                        INSERT INTO {tablaManzanas} ({(isPg ? "id, proyecto_id, nombre, total_lotes" : "Id, ProyectoId, Nombre, TotalLotes")})
                        VALUES (@id, @proyecto_id, @nombre, @total_lotes)";

                    await using var cmdInsertMz = connection.CreateCommand();
                    cmdInsertMz.Transaction = transaction;
                    cmdInsertMz.CommandText = queryInsertMz;
                    AgregarParametro(cmdInsertMz, "@id", nuevaMzId);
                    AgregarParametro(cmdInsertMz, "@proyecto_id", proyectoId);
                    AgregarParametro(cmdInsertMz, "@nombre", nombreMz);
                    AgregarParametro(cmdInsertMz, "@total_lotes", mz.TotalLotes);

                    await cmdInsertMz.ExecuteNonQueryAsync();
                    mapaManzanas[nombreMz] = nuevaMzId;
                    totalManzanasCreadas++;
                }
            }

            // 3. Cargar Lotes existentes del Proyecto
            // Clave: $"{manzanaId}_{numeroLote}" -> (Id, Estado)
            var mapaLotesExistentes = new Dictionary<string, (string Id, string Estado)>(StringComparer.OrdinalIgnoreCase);
            var queryGetLotes = $"SELECT {(isPg ? "id, manzana_id, numero, estado" : "Id, ManzanaId, Numero, Estado")} FROM {tablaLotes} WHERE {(isPg ? "proyecto_id" : "ProyectoId")} = @proyecto_id";

            await using (var cmdGetLotes = connection.CreateCommand())
            {
                cmdGetLotes.Transaction = transaction;
                cmdGetLotes.CommandText = queryGetLotes;
                AgregarParametro(cmdGetLotes, "@proyecto_id", proyectoId);

                await using var readerLotes = await cmdGetLotes.ExecuteReaderAsync();
                while (await readerLotes.ReadAsync())
                {
                    var idLote = readerLotes[0].ToString() ?? string.Empty;
                    var mzId = readerLotes[1].ToString() ?? string.Empty;
                    var num = readerLotes[2].ToString() ?? string.Empty;
                    var estado = readerLotes[3].ToString() ?? "Disponible";
                    mapaLotesExistentes[$"{mzId}_{num}"] = (idLote, estado);
                }
            }

            // 4. Procesar Lotes
            var politica = (request.PoliticaColision ?? "actualizar_disponibles").ToLowerInvariant();
            decimal precioBaseProyecto = ExtraerPrecioBase(request.RangoPrecioProyecto);
            if (precioBaseProyecto <= 0 && !string.IsNullOrEmpty(proyectoId))
            {
                var queryRango = $"SELECT {(isPg ? "rango_precio" : "RangoPrecio")} FROM {tablaProyectos} WHERE {(isPg ? "id" : "Id")} = @id";
                await using var cmdRango = connection.CreateCommand();
                cmdRango.Transaction = transaction;
                cmdRango.CommandText = queryRango;
                AgregarParametro(cmdRango, "@id", proyectoId);
                var objRango = await cmdRango.ExecuteScalarAsync();
                if (objRango != null && objRango != DBNull.Value)
                {
                    precioBaseProyecto = ExtraerPrecioBase(objRango.ToString());
                }
            }

            foreach (var loteDto in request.Lotes)
            {
                decimal precioLoteEfectivo = (loteDto.PrecioSoles > 0) ? loteDto.PrecioSoles : precioBaseProyecto;
                var nomMz = loteDto.ManzanaNombre.Trim();
                if (!mapaManzanas.TryGetValue(nomMz, out var mzId))
                {
                    // Si por algún motivo la manzana no estaba en la lista, crearla al vuelo
                    mzId = $"m-{Guid.NewGuid():N}"[..12];
                    var queryInsertMz = $@"
                        INSERT INTO {tablaManzanas} ({(isPg ? "id, proyecto_id, nombre, total_lotes" : "Id, ProyectoId, Nombre, TotalLotes")})
                        VALUES (@id, @proyecto_id, @nombre, @total_lotes)";

                    await using var cmdInsertMz = connection.CreateCommand();
                    cmdInsertMz.Transaction = transaction;
                    cmdInsertMz.CommandText = queryInsertMz;
                    AgregarParametro(cmdInsertMz, "@id", mzId);
                    AgregarParametro(cmdInsertMz, "@proyecto_id", proyectoId);
                    AgregarParametro(cmdInsertMz, "@nombre", nomMz);
                    AgregarParametro(cmdInsertMz, "@total_lotes", 1);
                    await cmdInsertMz.ExecuteNonQueryAsync();

                    mapaManzanas[nomMz] = mzId;
                    totalManzanasCreadas++;
                }

                var claveLote = $"{mzId}_{loteDto.Numero.Trim()}";

                if (mapaLotesExistentes.TryGetValue(claveLote, out var loteExistente))
                {
                    // Choque de códigos detectado
                    var esVendidoOReservado = loteExistente.Estado.Equals("Vendido", StringComparison.OrdinalIgnoreCase) 
                                           || loteExistente.Estado.Equals("Reservado", StringComparison.OrdinalIgnoreCase);

                    if (esVendidoOReservado)
                    {
                        // Regla estricta: NUNCA sobrescribir lote vendido o reservado
                        totalLotesOmitidos++;
                        continue;
                    }

                    if (politica == "error")
                    {
                        throw new InvalidOperationException($"El lote {loteDto.Numero} de la manzana '{nomMz}' ya existe en el proyecto y la política seleccionada no permite colisiones.");
                    }

                    if (politica == "omitir")
                    {
                        totalLotesOmitidos++;
                        continue;
                    }

                    // politica == 'actualizar_disponibles'
                    var queryUpdateLote = $@"
                        UPDATE {tablaLotes}
                        SET {(isPg ? "area" : "Area")} = @area,
                            {(isPg ? "precio" : "Precio")} = CASE WHEN @precio > 0 AND ({(isPg ? "precio" : "Precio")} IS NULL OR {(isPg ? "precio" : "Precio")} = 0) THEN @precio ELSE {(isPg ? "precio" : "Precio")} END,
                            {(isPg ? "coord_x" : "CoordX")} = @coord_x,
                            {(isPg ? "coord_y" : "CoordY")} = @coord_y
                        WHERE {(isPg ? "id" : "Id")} = @id";

                    await using var cmdUpdateLote = connection.CreateCommand();
                    cmdUpdateLote.Transaction = transaction;
                    cmdUpdateLote.CommandText = queryUpdateLote;
                    AgregarParametro(cmdUpdateLote, "@id", loteExistente.Id);
                    AgregarParametro(cmdUpdateLote, "@area", loteDto.AreaM2);
                    AgregarParametro(cmdUpdateLote, "@precio", precioLoteEfectivo);
                    AgregarParametro(cmdUpdateLote, "@coord_x", CoordenadaCompatibilidad(loteDto.CoordX));
                    AgregarParametro(cmdUpdateLote, "@coord_y", CoordenadaCompatibilidad(loteDto.CoordY));

                    await cmdUpdateLote.ExecuteNonQueryAsync();
                    await GeometriaLotesPlano.GuardarAsync(connection, transaction, isPg, loteExistente.Id, loteDto.ArchivoId ?? archivoId ?? "", loteDto);
                    totalLotesActualizados++;
                }
                else
                {
                    // Lote nuevo
                    var nuevoLoteId = $"l{Guid.NewGuid():N}"[..12];
                    var queryInsertLote = $@"
                        INSERT INTO {tablaLotes} 
                        ({(isPg ? "id, proyecto_id, manzana_id, numero, area, precio, estado, coord_x, coord_y, agua, luz, desague, internet, fecha_registro" 
                               : "Id, ProyectoId, ManzanaId, Numero, Area, Precio, Estado, CoordX, CoordY, Agua, Luz, Desague, Internet, FechaRegistro, EmpresaId, Empresa")})
                        VALUES 
                        (@id, @proyecto_id, @manzana_id, @numero, @area, @precio, @estado, @coord_x, @coord_y, {(isPg ? "TRUE, TRUE, TRUE, TRUE, NOW()" : "1, 1, 1, 1, GETDATE(), @empresa_id, @empresa")})";

                    await using var cmdInsertLote = connection.CreateCommand();
                    cmdInsertLote.Transaction = transaction;
                    cmdInsertLote.CommandText = queryInsertLote;
                    AgregarParametro(cmdInsertLote, "@id", nuevoLoteId);
                    AgregarParametro(cmdInsertLote, "@proyecto_id", proyectoId);
                    AgregarParametro(cmdInsertLote, "@manzana_id", mzId);
                    AgregarParametro(cmdInsertLote, "@numero", loteDto.Numero.Trim());
                    AgregarParametro(cmdInsertLote, "@area", loteDto.AreaM2);
                    AgregarParametro(cmdInsertLote, "@precio", precioLoteEfectivo);
                    AgregarParametro(cmdInsertLote, "@estado", loteDto.Estado);
                    AgregarParametro(cmdInsertLote, "@coord_x", CoordenadaCompatibilidad(loteDto.CoordX));
                    AgregarParametro(cmdInsertLote, "@coord_y", CoordenadaCompatibilidad(loteDto.CoordY));
                    if (!isPg)
                    {
                        AgregarParametro(cmdInsertLote, "@empresa_id", _empresaContext.EmpresaId);
                        AgregarParametro(cmdInsertLote, "@empresa", (object)DBNull.Value);
                    }

                    await cmdInsertLote.ExecuteNonQueryAsync();
                    await GeometriaLotesPlano.GuardarAsync(connection, transaction, isPg, nuevoLoteId, loteDto.ArchivoId ?? archivoId ?? "", loteDto);
                    mapaLotesExistentes[claveLote] = (nuevoLoteId, loteDto.Estado);
                    totalLotesCreados++;
                }
            }

            // 5. Actualizar contadores del Proyecto
            var queryUpdateKpis = $@"
                UPDATE {tablaProyectos}
                SET {(isPg ? "total_lotes" : "TotalLotes")} = (SELECT COUNT(1) FROM {tablaLotes} WHERE {(isPg ? "proyecto_id" : "ProyectoId")} = @proyecto_id),
                    {(isPg ? "lotes_disponibles" : "LotesDisponibles")} = (SELECT COUNT(1) FROM {tablaLotes} WHERE {(isPg ? "proyecto_id" : "ProyectoId")} = @proyecto_id AND {(isPg ? "estado" : "Estado")} = 'Disponible'),
                    {(isPg ? "lotes_reservados" : "LotesReservados")} = (SELECT COUNT(1) FROM {tablaLotes} WHERE {(isPg ? "proyecto_id" : "ProyectoId")} = @proyecto_id AND {(isPg ? "estado" : "Estado")} = 'Reservado'),
                    {(isPg ? "lotes_vendidos" : "LotesVendidos")} = (SELECT COUNT(1) FROM {tablaLotes} WHERE {(isPg ? "proyecto_id" : "ProyectoId")} = @proyecto_id AND {(isPg ? "estado" : "Estado")} = 'Vendido')
                WHERE {(isPg ? "id" : "Id")} = @proyecto_id";

            await using (var cmdUpdateKpis = connection.CreateCommand())
            {
                cmdUpdateKpis.Transaction = transaction;
                cmdUpdateKpis.CommandText = queryUpdateKpis;
                AgregarParametro(cmdUpdateKpis, "@proyecto_id", proyectoId);
                await cmdUpdateKpis.ExecuteNonQueryAsync();
            }

            // 6. Si se especificó un archivoId, vincularlo y marcarlo como 'Listo'
            foreach (var idArchivo in request.ArchivoIds.Concat(string.IsNullOrEmpty(archivoId) ? Array.Empty<string>() : new[] { archivoId }).Distinct())
            {
                var queryUpdateArchivo = $@"
                    UPDATE {tablaArchivos}
                    SET {(isPg ? "proyecto_id" : "ProyectoId")} = @proyecto_id,
                        {(isPg ? "estado" : "Estado")} = 'Listo',
                        {(isPg ? "mensaje_error" : "MensajeError")} = NULL
                    WHERE {(isPg ? "id" : "Id")} = @archivo_id";

                await using var cmdUpdateArchivo = connection.CreateCommand();
                cmdUpdateArchivo.Transaction = transaction;
                cmdUpdateArchivo.CommandText = queryUpdateArchivo;
                AgregarParametro(cmdUpdateArchivo, "@proyecto_id", proyectoId);
                AgregarParametro(cmdUpdateArchivo, "@archivo_id", idArchivo);
                await cmdUpdateArchivo.ExecuteNonQueryAsync();
            }

            // 7. Confirmar Transacción (COMMIT)
            await transaction.CommitAsync();

            return new ResultadoImportacionFinalDto
            {
                ProyectoId = proyectoId,
                TituloProyecto = request.TituloProyecto,
                TotalManzanasCreadas = totalManzanasCreadas,
                TotalLotesCreados = totalLotesCreados,
                TotalLotesActualizados = totalLotesActualizados,
                TotalLotesOmitidos = totalLotesOmitidos,
                AreaTotalM2 = (double)request.Lotes.Sum(l => l.AreaM2),
                Mensaje = $"Importación completada con éxito. Se crearon {totalManzanasCreadas} manzanas y {totalLotesCreados} lotes ({totalLotesActualizados} actualizados, {totalLotesOmitidos} omitidos)."
            };
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    /// <summary>
    /// Crea y agrega un parámetro directamente al comando asegurando que el nombre del parámetro
    /// coincida exactamente con la variable declarada en la consulta SQL (sin mutaciones de snake_case a PascalCase).
    /// </summary>
    private static void AgregarParametro(DbCommand cmd, string nombre, object? valor)
    {
        var parametro = cmd.CreateParameter();
        parametro.ParameterName = nombre.StartsWith("@") ? nombre : $"@{nombre}";
        parametro.Value = valor ?? DBNull.Value;
        cmd.Parameters.Add(parametro);
    }

    private static int CoordenadaCompatibilidad(double value) => (int)Math.Clamp(Math.Round(value), int.MinValue, int.MaxValue);

    private static decimal ExtraerPrecioBase(string? textoRango)
    {
        if (string.IsNullOrWhiteSpace(textoRango)) return 0m;
        var limpio = textoRango.Replace("S/", "", StringComparison.OrdinalIgnoreCase).Replace("$", "");
        var match = System.Text.RegularExpressions.Regex.Match(limpio, @"\d+(?:[.,]\d+)?");
        if (!match.Success) return 0m;
        var numStr = match.Value.Replace(",", "");
        if (decimal.TryParse(numStr, System.Globalization.NumberStyles.Any, System.Globalization.CultureInfo.InvariantCulture, out var val) && val > 0)
        {
            return val;
        }
        return 0m;
    }
}

