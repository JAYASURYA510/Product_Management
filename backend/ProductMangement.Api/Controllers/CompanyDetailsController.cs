using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ProductMangement.Api.Data.DTOs;
using ProductMangement.Api.IRepository;

namespace ProductMangement.Api.Controllers
{
    [Route("api/[controller]/{tenantId}")]
    [ApiController]
    [Authorize]
    public class CompanyDetailsController : ControllerBase
    {
        private readonly ICompanyDetailsRepository companyDetailsRepository;

        public CompanyDetailsController(ICompanyDetailsRepository companyDetailsRepository)
        {
            this.companyDetailsRepository = companyDetailsRepository;
        }

        [HttpGet("GetCompanies")]
        public async Task<ActionResult<IReadOnlyList<CompanyDetailsDto>>> GetCompanies(Guid tenantId, CancellationToken cancellationToken = default)
        {
            var companies = await companyDetailsRepository.GetCompaniesAsync(tenantId, cancellationToken);
            return Ok(companies);
        }

        [HttpGet("GetCompanyById/{id:int}")]
        public async Task<ActionResult<CompanyDetailsDto>> GetCompanyById(Guid tenantId, int id, CancellationToken cancellationToken = default)
        {
            var company = await companyDetailsRepository.GetCompanyByIdAsync(tenantId, id, cancellationToken);
            if (company is null)
            {
                return NotFound(new { message = $"Company with id {id} was not found." });
            }

            return Ok(company);
        }

        [HttpPost("SaveCompany")]
        public async Task<ActionResult<CompanyDetailsDto>> CreateCompany(Guid tenantId, [FromBody] CreateCompanyDetailsDto request, CancellationToken cancellationToken = default)
        {
            if (await companyDetailsRepository.CompanyNameExistsAsync(tenantId, request.CompanyName, null, cancellationToken))
            {
                return Conflict(new { message = "Company name already exists." });
            }

            var actorUserId = GetCurrentUserId();
            var created = await companyDetailsRepository.CreateCompanyAsync(tenantId, request, actorUserId, cancellationToken);

            return CreatedAtAction(nameof(GetCompanyById), new { tenantId, id = created.Id }, created);
        }

        [HttpPut("UpdateCompany/{id:int}")]
        public async Task<ActionResult<CompanyDetailsDto>> UpdateCompany(Guid tenantId, int id, [FromBody] UpdateCompanyDetailsDto request, CancellationToken cancellationToken = default)
        {
            if (!await companyDetailsRepository.CompanyExistsAsync(tenantId, id, cancellationToken))
            {
                return NotFound(new { message = $"Company with id {id} was not found." });
            }

            if (await companyDetailsRepository.CompanyNameExistsAsync(tenantId, request.CompanyName, id, cancellationToken))
            {
                return Conflict(new { message = "Company name already exists." });
            }

            var actorUserId = GetCurrentUserId();
            var updated = await companyDetailsRepository.UpdateCompanyAsync(tenantId, id, request, actorUserId, cancellationToken);
            if (updated is null)
            {
                return NotFound(new { message = $"Company with id {id} was not found." });
            }

            return Ok(updated);
        }

        [HttpDelete("DeleteCompany/{id:int}")]
        public async Task<IActionResult> DeleteCompany(Guid tenantId, int id, CancellationToken cancellationToken = default)
        {
            var deleted = await companyDetailsRepository.DeleteCompanyAsync(tenantId, id, cancellationToken);
            if (!deleted)
            {
                return NotFound(new { message = $"Company with id {id} was not found." });
            }

            return Ok(new { message = $"Company with id {id} deleted successfully." });
        }

        private int? GetCurrentUserId()
        {
            var claim = User.FindFirstValue(ClaimTypes.NameIdentifier)
                ?? User.FindFirstValue(JwtRegisteredClaimNames.Sub);

            return int.TryParse(claim, out var userId) ? userId : null;
        }
    }
}
