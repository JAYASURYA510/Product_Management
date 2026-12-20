using ProductMangement.Api.Data.DTOs.Reports;

namespace ProductMangement.Api.IRepository.Reports
{
    public interface IStockReportRepository
    {
        Task<StockReportResponseDto> GetStockReportAsync(Guid tenantId, StockReportFilterDto filter, CancellationToken cancellationToken = default);
    }
}
