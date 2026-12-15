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
    public class DistributorController : ControllerBase
    {
        private readonly IDistributorRepository distributorRepository;

        public DistributorController(IDistributorRepository distributorRepository)
        {
            this.distributorRepository = distributorRepository;
        }
        private static readonly string[] ValidTypes =
        {
            "SUPPLIER",
            "CUSTOMER",
            "BOTH"
        };

        private static bool IsValidDistributorType(string? type)
        {
            return !string.IsNullOrWhiteSpace(type) &&
                   ValidTypes.Contains(
                       type.Trim().ToUpperInvariant());
        }

        [HttpPost("CreateDistributor")]
        public async Task<IActionResult> Create([FromBody] DistributorCreateDto dto, Guid tenantId)
        {
            if (!IsValidDistributorType(dto.DistributorType))
            {
                return BadRequest(new
                {
                    success = false,
                    message = "Invalid distributor type. Allowed values: SUPPLIER, CUSTOMER, BOTH."
                });
            }

            var result = await distributorRepository.CreateAsync(dto, tenantId, dto.CreatedBy);

            return Ok(
                new
                {
                    success = true,
                    message = "Distributor created successfully.",
                    data = result
                });
        }

        [HttpGet("GetAllDistributors")]
        public async Task<IActionResult> GetAll(Guid tenantId)
        {
            var result = await distributorRepository.GetAllAsync(tenantId);

            return Ok(new
            {
                success = true,
                message = "Distributor list retrieved successfully.",
                data = result
            });
        }

        [HttpGet("GetDistributorById/{id:guid}")]
        public async Task<IActionResult> GetById(Guid id, Guid tenantId)
        {
            var result = await distributorRepository.GetByIdAsync(id, tenantId);

            if (result == null)
            {
                return NotFound(new
                {
                    success = false,
                    message = "Distributor not found."
                });
            }

            return Ok(new
            {
                success = true,
                data = result
            });
        }

        [HttpPut("UpdateDistributor/{id:guid}")]
        public async Task<IActionResult> Update(Guid id,[FromBody] DistributorUpdateDto dto, Guid tenantId)
        {
            if (!IsValidDistributorType(dto.DistributorType))
            {
                return BadRequest(new
                {
                    success = false,
                    message = "Invalid distributor type."
                });
            }

            var result = await distributorRepository.UpdateAsync(id, dto, tenantId, dto.UpdatedBy);

            if (!result)
            {
                return NotFound(new
                {
                    success = false,
                    message = "Distributor not found."
                });
            }

            return Ok(new
            {
                success = true,
                message = "Distributor updated successfully."
            });
        }

        [HttpDelete("DeactivateDistributor/{id:guid}/{userId:int}")]
        public async Task<IActionResult> Deactivate(Guid id, Guid tenantId, int userId)
        {
            var result = await distributorRepository.DeactivateAsync(id, tenantId, userId);

            if (!result)
            {
                return NotFound(new
                {
                    success = false,
                    message = "Distributor not found."
                });
            }

            return Ok(new
            {
                success = true,
                message = "Distributor deactivated successfully."
            });
        }

        [HttpGet("GetActiveDistributors")]
        public async Task<IActionResult> GetActive(Guid tenantId)
        {
            var result = await distributorRepository.GetActiveAsync(tenantId);

            return Ok(new
            {
                success = true,
                message = "Active distributors retrieved successfully.",
                data = result
            });
        }
    }
}
