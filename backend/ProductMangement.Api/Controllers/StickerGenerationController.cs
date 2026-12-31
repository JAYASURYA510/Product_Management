using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using ProductMangement.Api.Data.DTOs;
using ProductMangement.Api.IRepository;
using ProductMangement.Api.Models;

namespace ProductMangement.Api.Controllers
{
    [Route("api/[controller]/{tenantId}")]
    [ApiController]
    public class StickerGenerationController : ControllerBase
    {
        private readonly IStickerGenerationRepository stickerGenerationRepository;

        public StickerGenerationController(IStickerGenerationRepository stickerGenerationRepository)
        {
            this.stickerGenerationRepository = stickerGenerationRepository;
        }

        [HttpGet("GetStickerGeneration")]
        public async Task<IActionResult> GetAll(Guid tenantId, CancellationToken cancellationToken)
        {

            var result = await stickerGenerationRepository.GetAllAsync(tenantId, cancellationToken);

            return Ok(new
            {
                success = true,
                message = "Sticker generation records retrieved successfully.",
                data = result
            });
        }

        [HttpGet("GetStickerGenerationById/{id:guid}")]
        public async Task<IActionResult> GetById(Guid id, Guid tenantId, CancellationToken cancellationToken)
        {

            var result = await stickerGenerationRepository.GetByIdAsync(id, tenantId, cancellationToken);

            if (result == null)
            {
                return NotFound(new
                {
                    success = false,
                    message = "Sticker generation record not found."
                });
            }

            return Ok(new
            {
                success = true,
                data = result
            });
        }

        [HttpPost("SaveStickerGeneration")]
        public async Task<IActionResult> Create([FromBody] StickerGenerationRequest request, Guid tenantId, CancellationToken cancellationToken)
        {
            if (request.StickerCount <= 0)
            {
                return BadRequest(new
                {
                    success = false,
                    message = "Sticker count must be greater than zero."
                });
            }

            if (request.FromDistributorId ==
                request.ToDistributorId)
            {
                return BadRequest(new
                {
                    success = false,
                    message = "From and To distributors cannot be the same."
                });
            }

            var valid = await stickerGenerationRepository.ValidateDistributorsAsync(request.FromDistributorId, request.ToDistributorId,
                tenantId, cancellationToken);

            if (!valid)
            {
                return BadRequest(new
                {
                    success = false,
                    message = "Invalid, inactive, or unauthorized distributor selection."
                });
            }

            var entity = new StickerGeneration
            {
                FromDistributorId = request.FromDistributorId,
                ToDistributorId = request.ToDistributorId,
                StickerCount = request.StickerCount,
                GenerationDate = request.GenerationDate
                    ?? DateTime.UtcNow,
                TenantId = tenantId,
                CreatedBy = request.CreatedBy,
                courierServiceName = request.CourierServiceName?.Trim()
            };

            var result = await stickerGenerationRepository.CreateAsync(entity, cancellationToken);

            return Ok(new
            {
                success = true,
                message = "Stickers generated successfully.",
                data = result
            });
        }

        [HttpPut("UpdateStickerGenerationById/{id:guid}")]
        public async Task<IActionResult> Update(Guid id, Guid tenantId, [FromBody] StickerGenerationRequest request, CancellationToken cancellationToken)
        {
            if (request.StickerCount <= 0)
            {
                return BadRequest(new
                {
                    success = false,
                    message = "Sticker count must be greater than zero."
                });
            }

            if (request.FromDistributorId ==
                request.ToDistributorId)
            {
                return BadRequest(new
                {
                    success = false,
                    message = "From and To distributors cannot be the same."
                });
            }

            var existing = await stickerGenerationRepository.GetByIdAsync(
                id, tenantId, cancellationToken);

            if (existing == null)
            {
                return NotFound(new
                {
                    success = false,
                    message = "Sticker generation record not found."
                });
            }

            var valid = await stickerGenerationRepository.ValidateDistributorsAsync(
                request.FromDistributorId,
                request.ToDistributorId,
                tenantId,
                cancellationToken);

            if (!valid)
            {
                return BadRequest(new
                {
                    success = false,
                    message = "Invalid or inactive distributor selection."
                });
            }

            existing.FromDistributorId = request.FromDistributorId;
            existing.ToDistributorId = request.ToDistributorId;
            existing.StickerCount = request.StickerCount;
            existing.GenerationDate = request.GenerationDate ?? existing.GenerationDate;
            existing.TenantId = tenantId;
            existing.UpdatedBy = request.CreatedBy;
            existing.courierServiceName = request.CourierServiceName?.Trim();

            var result = await stickerGenerationRepository.UpdateAsync(existing, cancellationToken);

            if (!result)
                return NotFound();

            return Ok(new
            {
                success = true,
                message = "Sticker generation record updated successfully."
            });
        }

        [HttpDelete("DeleteStickerGenerationById/{id:guid}/{userId:int}")]
        public async Task<IActionResult> Delete(Guid id, Guid tenantId, int userId, CancellationToken cancellationToken)
        {

            var existing = await stickerGenerationRepository.GetByIdAsync(id, tenantId, cancellationToken);

            if (existing == null)
            {
                return NotFound(new
                {
                    success = false,
                    message = "Sticker generation record not found."
                });
            }

            existing.UpdatedBy = userId;

            var result = await stickerGenerationRepository.DeleteAsync(existing, cancellationToken);

            if (!result)
                return NotFound();

            return Ok(new
            {
                success = true,
                message = "Sticker generation record deleted successfully."
            });
        }

    }
}
