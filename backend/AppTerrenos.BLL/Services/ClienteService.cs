using AppTerrenos.BLL.Interfaces;
using AppTerrenos.BLL.Security;
using AppTerrenos.DAL.Interfaces;
using AppTerrenos.Entities;
using AppTerrenos.Entities.Common;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.BLL.Services;

public class ClienteService : IClienteService
{
    private readonly IClienteRepository _clienteRepository;

    public ClienteService(IClienteRepository clienteRepository)
    {
        _clienteRepository = clienteRepository;
    }

    public async Task<ApiResponse<IEnumerable<Cliente>>> ListarClientesAsync(string? asesorId = null, bool esAdmin = true)
    {
        try
        {
            // IDOR Defense: Si es asesor y no admin, restringir la consulta únicamente a sus clientes
            string? filtroAsesor = esAdmin ? null : asesorId;
            var clientes = await _clienteRepository.ListarTodosAsync(filtroAsesor);
            return ApiResponse<IEnumerable<Cliente>>.Ok(clientes, "Lista de clientes obtenida correctamente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<IEnumerable<Cliente>>.Fail($"Error al listar clientes: {ex.Message}");
        }
    }

    public async Task<ApiResponse<Cliente>> ObtenerClientePorIdAsync(string id, string? asesorId = null, bool esAdmin = true)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(id))
            {
                return ApiResponse<Cliente>.Fail("El ID del cliente es obligatorio.");
            }

            var cliente = await _clienteRepository.ObtenerPorIdAsync(id);
            if (cliente == null)
            {
                return ApiResponse<Cliente>.Fail($"Cliente con ID '{id}' no encontrado.");
            }

            // IDOR Defense: Validar pertenencia del cliente al asesor actual si no es administrador
            if (!esAdmin && !string.IsNullOrWhiteSpace(asesorId) && !string.IsNullOrWhiteSpace(cliente.AsesorId))
            {
                if (!string.Equals(cliente.AsesorId, asesorId, StringComparison.OrdinalIgnoreCase))
                {
                    return ApiResponse<Cliente>.Fail("No tiene autorización para acceder a los datos de este cliente.");
                }
            }

            return ApiResponse<Cliente>.Ok(cliente, "Cliente encontrado.");
        }
        catch (Exception ex)
        {
            return ApiResponse<Cliente>.Fail($"Error al obtener cliente: {ex.Message}");
        }
    }

    public async Task<ApiResponse<Cliente>> RegistrarClienteAsync(RegistrarClienteDto dto, string? asesorId = null)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(dto.Nombre))
            {
                return ApiResponse<Cliente>.Fail("El nombre del cliente es obligatorio.");
            }

            // Sanitización preventiva contra Stored XSS
            var nombreSanitizado = InputSanitizer.Sanitize(dto.Nombre.Trim());
            var direccionSanitizada = InputSanitizer.Sanitize(dto.Direccion?.Trim());
            var emailLimpio = dto.Email?.Trim().ToLowerInvariant();
            var telefonoLimpio = dto.Telefono?.Trim();
            var dniLimpio = dto.Dni?.Trim();

            var id = string.IsNullOrWhiteSpace(dto.Id) ? $"c{Guid.NewGuid().ToString("N")[..8]}" : dto.Id;

            // Asignar el asesor autenticado para garantizar propiedad y control de acceso
            var asesorAsignado = !string.IsNullOrWhiteSpace(asesorId) ? asesorId : dto.AsesorId;

            var empresaIdFinal = dto.EmpresaId ?? 1;
            var empresaFinal = !string.IsNullOrWhiteSpace(dto.Empresa) ? dto.Empresa : "Inmobiliaria Geoventas";

            var nuevoCliente = new Cliente
            {
                Id = id,
                Nombre = nombreSanitizado,
                Telefono = telefonoLimpio,
                Email = emailLimpio,
                Dni = dniLimpio,
                Direccion = direccionSanitizada,
                ProyectoInteresadoId = dto.ProyectoInteresadoId,
                LoteInteresado = dto.LoteInteresado,
                AsesorId = asesorAsignado,
                Estado = string.IsNullOrWhiteSpace(dto.Estado) ? "Interesado" : dto.Estado,
                FechaRegistro = DateTime.UtcNow,
                EmpresaId = empresaIdFinal,
                EmpresaNombre = empresaFinal,
                Empresa = empresaFinal
            };

            bool insertado = await _clienteRepository.InsertarAsync(nuevoCliente);
            return insertado 
                ? ApiResponse<Cliente>.Ok(nuevoCliente, "Cliente registrado exitosamente.") 
                : ApiResponse<Cliente>.Fail("No se pudo registrar el cliente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<Cliente>.Fail($"Error al registrar cliente: {ex.Message}");
        }
    }

    public async Task<ApiResponse<bool>> ActualizarClienteAsync(string id, ActualizarClienteDto dto, string? asesorId = null, bool esAdmin = true)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(id))
            {
                return ApiResponse<bool>.Fail("El ID del cliente es obligatorio.");
            }

            if (string.IsNullOrWhiteSpace(dto.Nombre))
            {
                return ApiResponse<bool>.Fail("El nombre del cliente no puede estar vacío.");
            }

            var clienteExistente = await _clienteRepository.ObtenerPorIdAsync(id);
            if (clienteExistente == null)
            {
                return ApiResponse<bool>.Fail($"No se encontró el cliente con ID '{id}'.");
            }

            // IDOR Defense: Validar pertenencia antes de permitir modificaciones
            if (!esAdmin && !string.IsNullOrWhiteSpace(asesorId) && !string.IsNullOrWhiteSpace(clienteExistente.AsesorId))
            {
                if (!string.Equals(clienteExistente.AsesorId, asesorId, StringComparison.OrdinalIgnoreCase))
                {
                    return ApiResponse<bool>.Fail("No tiene permisos para modificar la información de este cliente.");
                }
            }

            var cliente = new Cliente
            {
                Id = id,
                Nombre = InputSanitizer.Sanitize(dto.Nombre.Trim()),
                Telefono = dto.Telefono?.Trim(),
                Email = dto.Email?.Trim().ToLowerInvariant(),
                Dni = dto.Dni?.Trim(),
                Direccion = InputSanitizer.Sanitize(dto.Direccion?.Trim()),
                ProyectoInteresadoId = dto.ProyectoInteresadoId,
                LoteInteresado = dto.LoteInteresado,
                AsesorId = clienteExistente.AsesorId, // Prevenir escalamiento de propiedad
                Estado = dto.Estado,
                EmpresaId = dto.EmpresaId ?? clienteExistente.EmpresaId ?? 1,
                EmpresaNombre = !string.IsNullOrWhiteSpace(dto.Empresa) ? dto.Empresa : (clienteExistente.EmpresaNombre ?? "Inmobiliaria Geoventas"),
                Empresa = !string.IsNullOrWhiteSpace(dto.Empresa) ? dto.Empresa : (clienteExistente.Empresa ?? "Inmobiliaria Geoventas")
            };

            bool actualizado = await _clienteRepository.ActualizarAsync(cliente);
            return actualizado 
                ? ApiResponse<bool>.Ok(true, "Cliente actualizado exitosamente.") 
                : ApiResponse<bool>.Fail("No se pudo actualizar el cliente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<bool>.Fail($"Error al actualizar cliente: {ex.Message}");
        }
    }

    public async Task<ApiResponse<bool>> EliminarClienteAsync(string id, string? asesorId = null, bool esAdmin = true)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(id))
            {
                return ApiResponse<bool>.Fail("El ID del cliente es obligatorio.");
            }

            var clienteExistente = await _clienteRepository.ObtenerPorIdAsync(id);
            if (clienteExistente == null)
            {
                return ApiResponse<bool>.Fail($"No se encontró el cliente con ID '{id}'.");
            }

            // IDOR Defense: Solo el administrador o el asesor dueño pueden eliminar
            if (!esAdmin && !string.IsNullOrWhiteSpace(asesorId) && !string.IsNullOrWhiteSpace(clienteExistente.AsesorId))
            {
                if (!string.Equals(clienteExistente.AsesorId, asesorId, StringComparison.OrdinalIgnoreCase))
                {
                    return ApiResponse<bool>.Fail("No tiene permisos para eliminar este cliente.");
                }
            }

            bool eliminado = await _clienteRepository.EliminarAsync(id);
            return eliminado 
                ? ApiResponse<bool>.Ok(true, "Cliente eliminado exitosamente.") 
                : ApiResponse<bool>.Fail("No se pudo eliminar el cliente.");
        }
        catch (Exception ex)
        {
            return ApiResponse<bool>.Fail($"Error al eliminar cliente: {ex.Message}");
        }
    }
}
