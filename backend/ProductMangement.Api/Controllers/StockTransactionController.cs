using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using ProductMangement.Api.Data.DTOs;
using ProductMangement.Api.IRepository;

namespace ProductMangement.Api.Controllers
{
    [Route("api/[controller]/{tenantId}")]
    [ApiController]
    [Authorize]
    public class StockTransactionController : ControllerBase
    {
        private readonly IStockTransactionRepository stockTransactionRepository;

        public StockTransactionController(IStockTransactionRepository stockTransactionRepository)
        {
            this.stockTransactionRepository = stockTransactionRepository;
        }

        [HttpGet("GetAvailableStock")]
        public async Task<IActionResult> GetAvailableStock(Guid tenantId)
        {
            var result = await stockTransactionRepository.GetAvailableStockAsync(tenantId);
            return Ok(result);
        }

        [HttpPost("Import")]
        public async Task<IActionResult> Import(Guid tenantId, [FromBody] StockTransactionRequest request)
        {
            return await ProcessAsync(tenantId, request, "IMPORT");
        }

        [HttpPost("Export")]
        public async Task<IActionResult> Export(Guid tenantId, [FromBody] StockTransactionRequest request)
        {
            return await ProcessAsync(tenantId, request, "EXPORT");
        }

        private async Task<IActionResult> ProcessAsync(Guid tenantId, StockTransactionRequest request, string type)
        {
            var userId = request.CreatedBy ?? throw new ArgumentException("CreatedBy is required in the request.");
        
            var result = type == "IMPORT" ? await stockTransactionRepository.ImportStockAsync(request, tenantId, userId)
                         : await stockTransactionRepository.ExportStockAsync(request, tenantId, userId);

            if (!result.Success)
            {
               return BadRequest(new
               {
                success = false,
                message = result.Message
               }); 
            }

            return Ok(new{
                success = true,
                message = result.Message,
                data = result.Data
            });
        }
    }
}
