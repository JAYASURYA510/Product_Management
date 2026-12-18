using ProductMangement.Api.Data.DTOs;
using ProductMangement.Api.Models;

namespace ProductMangement.Api.IRepository
{
    public interface IStockTransactionRepository
    {
        Task<List<AvailableStockResponse>> GetAvailableStockAsync(Guid tenantId);
        Task<(bool Success, string Message, StockTransaction? Data)>ImportStockAsync(StockTransactionRequest request, Guid tenantId, int userId);
        Task<(bool Success, string Message, StockTransaction? Data)>ExportStockAsync(StockTransactionRequest request, Guid tenantId, int userId);
    }
}
