using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ProductMangement.Api.Data.DTOs;
using ProductMangement.Api.IRepository;

namespace ProductMangement.Api.Controllers
{
    [Route("api/[controller]")]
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
        public async Task<ActionResult<IReadOnlyList<CompanyDetailsDto>>> GetCompanies(CancellationToken cancellationToken = default)
        {
            var companies = await companyDetailsRepository.GetCompaniesAsync(cancellationToken);
            return Ok(companies);
        }

        [HttpGet("GetCompanyById/{id:int}")]
        public async Task<ActionResult<CompanyDetailsDto>> GetCompanyById(int id, CancellationToken cancellationToken = default)
        {
            var company = await companyDetailsRepository.GetCompanyByIdAsync(id, cancellationToken);
            if (company is null)
            {
                return NotFound(new { message = $"Company with id {id} was not found." });
            }

            return Ok(company);
        }

        [HttpPost("SaveCompany")]
        public async Task<ActionResult<CompanyDetailsDto>> CreateCompany([FromBody] CreateCompanyDetailsDto request, CancellationToken cancellationToken = default)
        {
            if (await companyDetailsRepository.CompanyNameExistsAsync(request.CompanyName, null, cancellationToken))
            {
                return Conflict(new { message = "Company name already exists." });
            }

            var actorUserId = GetCurrentUserId();
            var created = await companyDetailsRepository.CreateCompanyAsync(request, actorUserId, cancellationToken);

            return CreatedAtAction(nameof(GetCompanyById), new { id = created.Id }, created);
        }

        [HttpPut("UpdateCompany/{id:int}")]
        public async Task<ActionResult<CompanyDetailsDto>> UpdateCompany(int id, [FromBody] UpdateCompanyDetailsDto request, CancellationToken cancellationToken = default)
        {
            if (!await companyDetailsRepository.CompanyExistsAsync(id, cancellationToken))
            {
                return NotFound(new { message = $"Company with id {id} was not found." });
            }

            if (await companyDetailsRepository.CompanyNameExistsAsync(request.CompanyName, id, cancellationToken))
            {
                return Conflict(new { message = "Company name already exists." });
            }

            var actorUserId = GetCurrentUserId();
            var updated = await companyDetailsRepository.UpdateCompanyAsync(id, request, actorUserId, cancellationToken);
            if (updated is null)
            {
                return NotFound(new { message = $"Company with id {id} was not found." });
            }

            return Ok(updated);
        }

        [HttpDelete("DeleteCompany/{id:int}")]
        public async Task<IActionResult> DeleteCompany(int id, CancellationToken cancellationToken = default)
        {
            var deleted = await companyDetailsRepository.DeleteCompanyAsync(id, cancellationToken);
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
