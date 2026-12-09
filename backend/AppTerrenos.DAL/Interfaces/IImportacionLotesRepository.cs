using AppTerrenos.Entities.DTOs;

namespace AppTerrenos.DAL.Interfaces;

public interface IImportacionLotesRepository
{
    Task<ResultadoImportacionFinalDto> ImportarLotesTransaccionalAsync(
        ConfirmarImportacionRequestDto request, 
        string? archivoId = null);
}
