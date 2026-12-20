using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ProductMangement.Api.Data.DTOs.Reports;
using ProductMangement.Api.IRepository.Reports;

namespace ProductMangement.Api.Controllers.Reports
{
    [Route("api/[controller]/{tenantId}")]
    [ApiController]
    [Authorize]
    public class StockReportController : ControllerBase
    {

        private readonly IStockReportRepository stockReportRepository;

        public StockReportController(IStockReportRepository stockReportRepository)
        {
            this.stockReportRepository = stockReportRepository;
        }

        [HttpGet("GetStockReport")]
        public async Task<IActionResult> GetStockReport(Guid tenantId, [FromQuery] StockReportFilterDto filter, CancellationToken cancellationToken = default)
        {
            var validationError = ValidateFilter(filter);
            if (validationError is not null)
            {
                return validationError;
            }

            var result = await stockReportRepository.GetStockReportAsync(tenantId, filter, cancellationToken);
            return Ok(new
            {
                success = true,
                message = "Stock report retrieved successfully.",
                data = result
            });
        }

        private ActionResult? ValidateFilter(StockReportFilterDto filter)
        {
            if (!filter.FromDate.HasValue || !filter.ToDate.HasValue)
            {
                return BadRequest(new
                {
                    success = false,
                    message = "FromDate and ToDate are required."
                });
            }

            if (filter.FromDate.Value.Date > filter.ToDate.Value.Date)
            {
                return BadRequest(new
                {
                    success = false,
                    message = "FromDate cannot be greater than ToDate."
                });
            }

            return null;
        }
    }
}
