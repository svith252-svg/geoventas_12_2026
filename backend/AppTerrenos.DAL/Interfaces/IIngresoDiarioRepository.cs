using System.Data.Common;
using AppTerrenos.Entities;
using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.DAL.Interfaces;

public interface IIngresoDiarioRepository
{
    Task EnsureTableExistsAsync(CancellationToken ct = default);

    Task<int> CrearAsync(IngresoDiario ingreso, DbTransaction? transaction = null, CancellationToken ct = default);

    Task<bool> ActualizarAsync(IngresoDiario ingreso, DbTransaction? transaction = null, CancellationToken ct = default);

    Task<bool> EliminarLogicoAsync(int id, string usuario, string motivo, DbTransaction? transaction = null, CancellationToken ct = default);

    Task<IngresoDiario?> ObtenerPorIdAsync(int id, CancellationToken ct = default);

    Task<(List<IngresoDiario> Items, int TotalRegistros, decimal TotalMonto)> ListarFiltradoAsync(IngresoDiarioFiltroDto filtro, CancellationToken ct = default);

    Task<IngresoDiarioTotalesDto> ObtenerTotalesAsync(DateTime fechaInicioUtc, DateTime fechaFinUtc, string? proyectoId = null, CancellationToken ct = default);

    Task<bool> ExisteOperacionDuplicadaAsync(string metodoPago, string numeroOperacion, DateTime fechaInicioUtc, DateTime fechaFinUtc, int? ignorarId = null, CancellationToken ct = default);
}
