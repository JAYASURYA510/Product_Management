using ProductMangement.Api.Data.DTOs;

namespace ProductMangement.Api.IRepository
{
    public interface ICompanyDetailsRepository
    {
        Task<IReadOnlyList<CompanyDetailsDto>> GetCompaniesAsync(Guid tenantId, CancellationToken cancellationToken = default);
        Task<CompanyDetailsDto?> GetCompanyByIdAsync(Guid tenantId, int id, CancellationToken cancellationToken = default);
        Task<bool> CompanyExistsAsync(Guid tenantId, int id, CancellationToken cancellationToken = default);
        Task<bool> CompanyNameExistsAsync(Guid tenantId, string companyName, int? excludeId = null, CancellationToken cancellationToken = default);
        Task<CompanyDetailsDto> CreateCompanyAsync(Guid tenantId, CreateCompanyDetailsDto request, int? actorUserId = null, CancellationToken cancellationToken = default);
        Task<CompanyDetailsDto?> UpdateCompanyAsync(Guid tenantId, int id, UpdateCompanyDetailsDto request, int? actorUserId = null, CancellationToken cancellationToken = default);
        Task<bool> DeleteCompanyAsync(Guid tenantId, int id, CancellationToken cancellationToken = default);
    }
}
