using AppTerrenos.BLL.Interfaces;
using AppTerrenos.BLL.Security;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Services;

public class PagoService : IPagoService
{
    private readonly IPagoRepository _pagoRepository;
    private readonly ILoteRepository _loteRepository;
    private readonly IClienteRepository _clienteRepository;
    private readonly IAuditoriaService _auditoriaService;
    private readonly IPlanillaComisionRepository _planillaComisionRepository;
    private readonly ITramoComisionRepository _tramoComisionRepository;

    public PagoService(
        IPagoRepository pagoRepository, 
        ILoteRepository loteRepository,
        IClienteRepository clienteRepository,
        IAuditoriaService auditoriaService,
        IPlanillaComisionRepository planillaComisionRepository,
        ITramoComisionRepository tramoComisionRepository)
    {
        _pagoRepository = pagoRepository;
        _loteRepository = loteRepository;
        _clienteRepository = clienteRepository;
        _auditoriaService = auditoriaService;
        _planillaComisionRepository = planillaComisionRepository;
        _tramoComisionRepository = tramoComisionRepository;
    }

    public async Task<ApiResponse<IEnumerable<Pago>>> ListarPagosAsync()
    {
        try
        {
            var pagos = await _pagoRepository.ListarTodosAsync();
            return ApiResponse<IEnumerable<Pago>>.Ok(pagos, "Historial de pagos obtenido correctamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<IEnumerable<Pago>>.Fail($"Error al obtener pagos: {ex.Message}");
        }
    }

    public async Task<ApiResponse<Pago>> RegistrarPagoAsync(
        RegistrarPagoDto dto, 
        string? usuarioOperador = null, 
        string? rol = null, 
        string? ipAddress = null)
    {
        try
        {
            // Validaciones de negocio y seguridad
            if (string.IsNullOrWhiteSpace(dto.ClienteId))
            {
                return ApiResponse<Pago>.Fail("El ID del cliente es obligatorio.");
            }

            if (string.IsNullOrWhiteSpace(dto.NumeroLote))
            {
                return ApiResponse<Pago>.Fail("El número de lote es obligatorio.");
            }

            if (dto.Monto <= 0)
            {
                return ApiResponse<Pago>.Fail("El monto del pago debe ser mayor a cero.");
            }

            if (dto.Monto > 100_000_000m)
            {
                return ApiResponse<Pago>.Fail("El monto excede el límite máximo razonable permitido (100,000,000).");
            }

            if (string.IsNullOrWhiteSpace(dto.MetodoPago))
            {
                return ApiResponse<Pago>.Fail("El método de pago es obligatorio.");
            }

            if (string.IsNullOrWhiteSpace(dto.Concepto))
            {
                return ApiResponse<Pago>.Fail("El concepto del pago es obligatorio.");
            }

            var primaryClienteId = !string.IsNullOrWhiteSpace(dto.ClienteId)
                ? dto.ClienteId
                : (dto.ClienteIds != null && dto.ClienteIds.Count > 0 ? dto.ClienteIds[0] : string.Empty);

            if (string.IsNullOrWhiteSpace(primaryClienteId))
            {
                return ApiResponse<Pago>.Fail("Debe seleccionar al menos un cliente.");
            }

            var id = string.IsNullOrWhiteSpace(dto.Id) ? ("pay" + Guid.NewGuid().ToString("N")[..17]) : dto.Id;

            var clientesIdsStr = dto.ClienteIds != null && dto.ClienteIds.Count > 0
                ? string.Join(",", dto.ClienteIds.Distinct())
                : primaryClienteId;

            var nuevoPago = new Pago
            {
                Id = id,
                ClienteId = InputSanitizer.StripHtml(primaryClienteId) ?? primaryClienteId,
                ClientesIds = InputSanitizer.StripHtml(clientesIdsStr),
                ClientesNombres = InputSanitizer.SanitizeText(dto.ClientesNombres?.Trim()),
                AsesorId = InputSanitizer.StripHtml(dto.AsesorId?.Trim()),
                AsesorNombre = InputSanitizer.SanitizeText(dto.AsesorNombre?.Trim()),
                ProyectoId = InputSanitizer.StripHtml(dto.ProyectoId?.Trim()),
                ProyectoNombre = InputSanitizer.SanitizeText(dto.ProyectoNombre?.Trim()),
                ManzanaNombre = InputSanitizer.SanitizeText(dto.ManzanaNombre?.Trim()),
                NumeroLote = InputSanitizer.StripHtml(dto.NumeroLote.Trim()) ?? string.Empty,
                Monto = dto.Monto,
                FechaPago = DateTime.UtcNow,
                MetodoPago = InputSanitizer.StripHtml(dto.MetodoPago.Trim()) ?? "Efectivo",
                Concepto = InputSanitizer.SanitizeText(dto.Concepto.Trim()) ?? "Pago",
                NroOperacion = InputSanitizer.StripHtml(dto.NroOperacion?.Trim())
            };

            // Validar si el lote ya tiene una inicial o pagos registrados a nombre de otro cliente
            var pagosPrevios = await _pagoRepository.ListarTodosAsync();
            var pagoOtroCliente = pagosPrevios.FirstOrDefault(p =>
                p.Activo &&
                (string.Equals(p.ProyectoId?.Trim(), nuevoPago.ProyectoId?.Trim(), StringComparison.OrdinalIgnoreCase) ||
                 (!string.IsNullOrWhiteSpace(p.ProyectoNombre) && !string.IsNullOrWhiteSpace(nuevoPago.ProyectoNombre) &&
                  string.Equals(p.ProyectoNombre.Trim(), nuevoPago.ProyectoNombre.Trim(), StringComparison.OrdinalIgnoreCase))) &&
                string.Equals(p.NumeroLote?.Trim(), nuevoPago.NumeroLote?.Trim(), StringComparison.OrdinalIgnoreCase) &&
                (string.IsNullOrWhiteSpace(nuevoPago.ManzanaNombre) || string.IsNullOrWhiteSpace(p.ManzanaNombre) ||
                 string.Equals(p.ManzanaNombre.Replace("Mz.", "").Replace("Manzana", "").Trim(), nuevoPago.ManzanaNombre.Replace("Mz.", "").Replace("Manzana", "").Trim(), StringComparison.OrdinalIgnoreCase)) &&
                !string.Equals(p.ClienteId?.Trim(), primaryClienteId.Trim(), StringComparison.OrdinalIgnoreCase) &&
                !(dto.ClienteIds != null && p.ClienteId != null && dto.ClienteIds.Contains(p.ClienteId))
            );

            if (pagoOtroCliente != null)
            {
                return ApiResponse<Pago>.Fail($"Operación bloqueada: El lote {nuevoPago.NumeroLote} ya cuenta con una separación o venta registrada para el cliente {pagoOtroCliente.ClientesNombres ?? pagoOtroCliente.ClienteId}. No se puede registrar pagos a nombre de un cliente diferente.");
            }

            bool registrado = await _pagoRepository.RegistrarAsync(nuevoPago);
            if (!registrado)
            {
                return ApiResponse<Pago>.Fail("No se pudo registrar el pago en la base de datos.");
            }

            // Deducir o aplicar nuevo estado del lote ('Vendido', 'Reservado', 'Disponible')
            var estadoLoteObjetivo = !string.IsNullOrWhiteSpace(dto.NuevoEstadoLote)
                ? (string.Equals(dto.NuevoEstadoLote.Trim(), "Libre", StringComparison.OrdinalIgnoreCase) ? "Disponible" : dto.NuevoEstadoLote.Trim())
                : (dto.Concepto != null && (
                    dto.Concepto.Contains("Cancelación", StringComparison.OrdinalIgnoreCase) ||
                    dto.Concepto.Contains("Cancelacion", StringComparison.OrdinalIgnoreCase) ||
                    dto.Concepto.Contains("Total", StringComparison.OrdinalIgnoreCase) ||
                    dto.Concepto.Contains("Venta", StringComparison.OrdinalIgnoreCase) ||
                    dto.Concepto.Contains("Liquidación", StringComparison.OrdinalIgnoreCase) ||
                    dto.Concepto.Contains("Liquidacion", StringComparison.OrdinalIgnoreCase) ||
                    dto.Concepto.Contains("Contado", StringComparison.OrdinalIgnoreCase)
                  ) ? "Vendido" : "Reservado");

            // Si se envió un LoteIdParaActualizar, se actualiza el estado del lote en cascada
            if (!string.IsNullOrWhiteSpace(dto.LoteIdParaActualizar))
            {
                await _loteRepository.ActualizarEstadoAsync(dto.LoteIdParaActualizar, estadoLoteObjetivo);
            }

            // Actualizar datos del cliente comprador / reservante vinculado al lote
            var idsAActualizar = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            if (!string.IsNullOrWhiteSpace(primaryClienteId)) idsAActualizar.Add(primaryClienteId);
            if (dto.ClienteIds != null)
            {
                foreach (var cid in dto.ClienteIds.Where(c => !string.IsNullOrWhiteSpace(c)))
                {
                    idsAActualizar.Add(cid);
                }
            }

            var estadoClienteObjetivo = string.Equals(estadoLoteObjetivo, "Vendido", StringComparison.OrdinalIgnoreCase)
                ? "Activo"
                : "Nuevo";

            foreach (var cid in idsAActualizar)
            {
                try
                {
                    var cliente = await _clienteRepository.ObtenerPorIdAsync(cid);
                    if (cliente != null)
                    {
                        var identificadorLote = !string.IsNullOrWhiteSpace(dto.ManzanaNombre)
                            ? $"{dto.ManzanaNombre} · Lote {dto.NumeroLote}"
                            : $"Lote {dto.NumeroLote}";

                        cliente.LoteInteresado = identificadorLote;
                        if (!string.IsNullOrWhiteSpace(dto.ProyectoId))
                        {
                            cliente.ProyectoInteresadoId = dto.ProyectoId;
                        }
                        cliente.Estado = estadoClienteObjetivo;

                        await _clienteRepository.ActualizarAsync(cliente);
                    }
                }
                catch (Exception exCliente)
                {
                    Console.WriteLine($"[Aviso Actualización Cliente]: {exCliente.Message}");
                }
            }

            // =========================================================================
            // REGLA DE NEGOCIO: AUTO-COMISIÓN DEL ASESOR AL ALCANZAR EL 10% DEL VALOR DEL LOTE
            // =========================================================================
            try
            {
                if (!string.IsNullOrWhiteSpace(nuevoPago.AsesorId) && (!string.IsNullOrWhiteSpace(dto.LoteIdParaActualizar) || !string.IsNullOrWhiteSpace(dto.NumeroLote)))
                {
                    // 1. Obtener datos del lote para conocer su precio oficial
                    Lote? loteInfo = null;
                    if (!string.IsNullOrWhiteSpace(dto.LoteIdParaActualizar))
                    {
                        loteInfo = await _loteRepository.ObtenerPorIdAsync(dto.LoteIdParaActualizar);
                    }
                    if (loteInfo == null && !string.IsNullOrWhiteSpace(dto.ProyectoId) && !string.IsNullOrWhiteSpace(dto.NumeroLote))
                    {
                        var lotesProy = await _loteRepository.ListarPorProyectoAsync(dto.ProyectoId);
                        loteInfo = lotesProy?.FirstOrDefault(l => string.Equals(l.Numero?.Trim(), dto.NumeroLote.Trim(), StringComparison.OrdinalIgnoreCase));
                    }

                    decimal precioLote = loteInfo?.Precio ?? 0m;
                    if (precioLote > 0)
                    {
                        decimal meta10 = precioLote * 0.10m;

                        // 2. Calcular el total acumulado pagado para este lote (previo + actual)
                        var todosLosPagos = await _pagoRepository.ListarTodosAsync();
                        decimal totalPagadoPrevio = todosLosPagos
                            .Where(p => string.Equals(p.ProyectoId?.Trim(), nuevoPago.ProyectoId?.Trim(), StringComparison.OrdinalIgnoreCase) &&
                                        string.Equals(p.NumeroLote?.Trim(), nuevoPago.NumeroLote?.Trim(), StringComparison.OrdinalIgnoreCase) &&
                                        p.Id != nuevoPago.Id)
                            .Sum(p => p.Monto);

                        decimal totalAcumulado = totalPagadoPrevio + nuevoPago.Monto;

                        // 3. La comisión del vendedor solo le corresponde hasta el 10% del valor del lote
                        // Se genera única y exclusivamente cuando se alcanza la meta del 10% por primera vez
                        if (totalPagadoPrevio < (meta10 - 0.01m) && totalAcumulado >= (meta10 - 0.01m))
                        {
                            // 4. Verificar si ya existe una comisión registrada para este lote y asesor
                            var comisionesExistentes = await _planillaComisionRepository.ListarTodosAsync(proyectoId: nuevoPago.ProyectoId, asesorId: nuevoPago.AsesorId);
                            bool yaComisiono = comisionesExistentes.Any(c => 
                                c.Activo && 
                                (
                                    (!string.IsNullOrWhiteSpace(c.LoteId) && !string.IsNullOrWhiteSpace(loteInfo?.Id) && c.LoteId == loteInfo.Id) ||
                                    (string.Equals(c.NumeroLote?.Trim(), nuevoPago.NumeroLote?.Trim(), StringComparison.OrdinalIgnoreCase) &&
                                     string.Equals(c.ManzanaNombre?.Trim(), nuevoPago.ManzanaNombre?.Trim(), StringComparison.OrdinalIgnoreCase))
                                )
                            );

                            if (!yaComisiono)
                            {
                                // 5. Calcular porcentaje de comisión según tramos configurados o 10% estándar
                                decimal pctComision = 10.0m;
                                try
                                {
                                    var tramos = await _tramoComisionRepository.ListarTodosAsync();
                                    var tramoAplicable = tramos?.FirstOrDefault(t => 
                                        t.Activo &&
                                        precioLote >= t.MontoMinimo && 
                                        (t.MontoMaximo == null || precioLote <= t.MontoMaximo.Value) &&
                                        (string.IsNullOrWhiteSpace(t.ProyectoId) || t.ProyectoId == nuevoPago.ProyectoId));

                                    if (tramoAplicable != null && tramoAplicable.Porcentaje > 0)
                                    {
                                        pctComision = tramoAplicable.Porcentaje;
                                    }
                                }
                                catch
                                {
                                    pctComision = 10.0m;
                                }

                                decimal montoComision = Math.Round((precioLote * pctComision) / 100m, 2);

                                var nuevaComision = new PlanillaComision
                                {
                                    ProyectoId = nuevoPago.ProyectoId ?? string.Empty,
                                    ProyectoNombre = nuevoPago.ProyectoNombre ?? (loteInfo?.ProyectoId ?? "Proyecto"),
                                    AsesorId = nuevoPago.AsesorId,
                                    AsesorNombre = nuevoPago.AsesorNombre ?? "Asesor",
                                    ClienteId = nuevoPago.ClienteId,
                                    ClienteNombre = nuevoPago.ClientesNombres ?? nuevoPago.ClienteNombre ?? "Cliente Comercial",
                                    ManzanaNombre = nuevoPago.ManzanaNombre ?? loteInfo?.NombreManzana,
                                    LoteId = loteInfo?.Id,
                                    NumeroLote = nuevoPago.NumeroLote,
                                    MontoLote = precioLote,
                                    PorcentajeComision = pctComision,
                                    MontoComision = montoComision,
                                    FechaVenta = nuevoPago.FechaPago,
                                    FechaPago = nuevoPago.FechaPago,
                                    MetodoPago = nuevoPago.MetodoPago ?? "Transferencia",
                                    NroOperacion = nuevoPago.NroOperacion ?? $"COM-AUTO-{DateTime.UtcNow:yyyyMMddHHmmss}",
                                    Estado = "Pagado",
                                    Observaciones = $"Comisión automática del {pctComision}% generada al alcanzar el 10% de cuota inicial del lote (S/ {totalAcumulado:N2} acumulado de S/ {precioLote:N2}).",
                                    UsuarioRegistro = usuarioOperador ?? "Sistema (AutoComisión 10%)",
                                    FechaRegistro = DateTime.UtcNow,
                                    Activo = true,
                                    EmpresaId = nuevoPago.EmpresaId > 0 ? nuevoPago.EmpresaId : (loteInfo?.EmpresaId ?? 1),
                                    EmpresaNombre = loteInfo?.EmpresaNombre ?? "Inmobiliaria Geoventas"
                                };

                                await _planillaComisionRepository.InsertarAsync(nuevaComision);
                                Console.WriteLine($"[AUTO-COMISIÓN 10% GENERADA]: Asesor {nuevaComision.AsesorNombre} comisionó S/ {montoComision} por lote {nuevaComision.NumeroLote}");
                            }
                        }
                    }
                }
            }
            catch (Exception exComision)
            {
                Console.WriteLine($"[Aviso Auto-Comisión 10%]: {exComision.Message}");
            }

            // Bitácora de auditoría financiera
            if (AppTerrenos.DAL.ApplicationBlocks.SqlHelper.ActiveProvider.Engine != AppTerrenos.DAL.Providers.DatabaseEngine.SqlServer)
                await _auditoriaService.RegistrarOperacionFinancieraAsync(
                "Pago",
                nuevoPago.Id,
                "REGISTRAR",
                usuarioOperador ?? "Asesor",
                rol ?? "Asesor",
                ipAddress,
                null,
                nuevoPago);

            return ApiResponse<Pago>.Ok(nuevoPago, "Pago registrado exitosamente con trazabilidad financiera.");
        }
        catch (Exception ex)
        {
            return ApiResponse<Pago>.Fail($"Error al registrar el pago: {ex.Message}");
        }
    }

    public async Task<ApiResponse<Pago>> ObtenerPagoPorIdAsync(string id)
    {
        try
        {
            var pago = await _pagoRepository.ObtenerPorIdAsync(id);
            if (pago == null)
            {
                return ApiResponse<Pago>.Fail("Pago no encontrado.");
            }
            return ApiResponse<Pago>.Ok(pago, "Pago obtenido correctamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<Pago>.Fail($"Error al obtener el pago: {ex.Message}");
        }
    }

    public async Task<ApiResponse<Pago>> ActualizarPagoAsync(
        string id, 
        RegistrarPagoDto dto, 
        string? usuarioOperador = null, 
        string? rol = null, 
        string? ipAddress = null)
    {
        try
        {
            var existente = await _pagoRepository.ObtenerPorIdAsync(id);
            if (existente == null)
            {
                return ApiResponse<Pago>.Fail("No se encontró el pago que desea modificar.");
            }

            if (dto.Monto <= 0)
            {
                return ApiResponse<Pago>.Fail("El monto debe ser mayor a cero.");
            }

            existente.Monto = dto.Monto;
            if (!string.IsNullOrWhiteSpace(dto.MetodoPago)) existente.MetodoPago = InputSanitizer.StripHtml(dto.MetodoPago.Trim()) ?? "Efectivo";
            if (!string.IsNullOrWhiteSpace(dto.Concepto)) existente.Concepto = InputSanitizer.SanitizeText(dto.Concepto.Trim()) ?? existente.Concepto;
            existente.NroOperacion = InputSanitizer.StripHtml(dto.NroOperacion?.Trim());
            if (!string.IsNullOrWhiteSpace(dto.ClienteId)) existente.ClienteId = InputSanitizer.StripHtml(dto.ClienteId.Trim()) ?? existente.ClienteId;
            var nombresCliente = !string.IsNullOrWhiteSpace(dto.ClientesNombres) ? dto.ClientesNombres : dto.ClienteNombre;
            if (!string.IsNullOrWhiteSpace(nombresCliente))
            {
                existente.ClientesNombres = InputSanitizer.SanitizeText(nombresCliente.Trim());
                existente.ClienteNombre = existente.ClientesNombres;
            }
            if (!string.IsNullOrWhiteSpace(dto.AsesorId)) existente.AsesorId = InputSanitizer.StripHtml(dto.AsesorId.Trim());
            if (!string.IsNullOrWhiteSpace(dto.AsesorNombre)) existente.AsesorNombre = InputSanitizer.SanitizeText(dto.AsesorNombre.Trim());
            if (!string.IsNullOrWhiteSpace(dto.ProyectoId)) existente.ProyectoId = InputSanitizer.StripHtml(dto.ProyectoId.Trim());
            if (!string.IsNullOrWhiteSpace(dto.ProyectoNombre)) existente.ProyectoNombre = InputSanitizer.SanitizeText(dto.ProyectoNombre.Trim());
            if (!string.IsNullOrWhiteSpace(dto.ManzanaNombre)) existente.ManzanaNombre = InputSanitizer.SanitizeText(dto.ManzanaNombre.Trim());
            if (!string.IsNullOrWhiteSpace(dto.NumeroLote)) existente.NumeroLote = InputSanitizer.StripHtml(dto.NumeroLote.Trim()) ?? existente.NumeroLote;

            var actualizado = await _pagoRepository.ActualizarAsync(existente);
            if (!actualizado)
            {
                return ApiResponse<Pago>.Fail("No se pudo actualizar el pago en la base de datos.");
            }

            return ApiResponse<Pago>.Ok(existente, "Ingreso / Pago modificado correctamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<Pago>.Fail($"Error al actualizar el pago: {ex.Message}");
        }
    }
}
