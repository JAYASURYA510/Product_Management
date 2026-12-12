using AutoMapper;
using Microsoft.EntityFrameworkCore;
using ProductMangement.Api.Data;
using ProductMangement.Api.Data.DTOs;
using ProductMangement.Api.IRepository;
using ProductMangement.Api.Models;

namespace ProductMangement.Api.Repository
{
    public class CompanyDetailsRepository : ICompanyDetailsRepository
    {
        private readonly AppDbContext context;
        private readonly IMapper mapper;

        public CompanyDetailsRepository(AppDbContext context, IMapper mapper)
        {
            this.context = context;
            this.mapper = mapper;
        }

        public async Task<IReadOnlyList<CompanyDetailsDto>> GetCompaniesAsync(Guid tenantId, CancellationToken cancellationToken = default)
        {
            var companies = await context.CompanyMst
                .AsNoTracking()
                .Where(c => c.TenantId == tenantId)
                .OrderBy(c => c.CompanyName)
                .ThenBy(c => c.Id)
                .ToListAsync(cancellationToken);

            return mapper.Map<List<CompanyDetailsDto>>(companies);
        }

        public async Task<CompanyDetailsDto?> GetCompanyByIdAsync(Guid tenantId, int id, CancellationToken cancellationToken = default)
        {
            var company = await context.CompanyMst
                .AsNoTracking()
                .FirstOrDefaultAsync(c => c.Id == id && c.TenantId == tenantId, cancellationToken);

            return company is null ? null : mapper.Map<CompanyDetailsDto>(company);
        }

        public Task<bool> CompanyExistsAsync(Guid tenantId, int id, CancellationToken cancellationToken = default)
        {
            return context.CompanyMst.AnyAsync(c => c.Id == id && c.TenantId == tenantId, cancellationToken);
        }

        public Task<bool> CompanyNameExistsAsync(Guid tenantId, string companyName, int? excludeId = null, CancellationToken cancellationToken = default)
        {
            var normalized = NormalizeKey(companyName);
            return context.CompanyMst.AnyAsync(
                c => c.TenantId == tenantId
                    && c.CompanyName.ToLower() == normalized
                    && (!excludeId.HasValue || c.Id != excludeId.Value),
                cancellationToken);
        }

        public async Task<CompanyDetailsDto> CreateCompanyAsync(Guid tenantId, CreateCompanyDetailsDto request, int? actorUserId = null, CancellationToken cancellationToken = default)
        {
            var company = new CompanyMst
            {
                CompanyName = request.CompanyName.Trim(),
                PhoneNo = NormalizeOptional(request.PhoneNo),
                Email = NormalizeOptional(request.Email),
                AddressLine1 = NormalizeOptional(request.AddressLine1),
                AddressLine2 = NormalizeOptional(request.AddressLine2),
                City = NormalizeOptional(request.City),
                State = NormalizeOptional(request.State),
                TenantId = tenantId,
                CreatedBy = request.CreatedBy ?? actorUserId,
                CreatedDate = DateTime.UtcNow
            };

            context.CompanyMst.Add(company);
            await context.SaveChangesAsync(cancellationToken);

            return mapper.Map<CompanyDetailsDto>(company);
        }

        public async Task<CompanyDetailsDto?> UpdateCompanyAsync(Guid tenantId, int id, UpdateCompanyDetailsDto request, int? actorUserId = null, CancellationToken cancellationToken = default)
        {
            var company = await context.CompanyMst
                .FirstOrDefaultAsync(c => c.Id == id && c.TenantId == tenantId, cancellationToken);

            if (company is null)
            {
                return null;
            }

            company.CompanyName = request.CompanyName.Trim();
            company.PhoneNo = NormalizeOptional(request.PhoneNo);
            company.Email = NormalizeOptional(request.Email);
            company.AddressLine1 = NormalizeOptional(request.AddressLine1);
            company.AddressLine2 = NormalizeOptional(request.AddressLine2);
            company.City = NormalizeOptional(request.City);
            company.State = NormalizeOptional(request.State);
            company.UpdatedBy = request.UpdatedBy ?? actorUserId;
            company.UpdatedDate = DateTime.UtcNow;

            await context.SaveChangesAsync(cancellationToken);

            return mapper.Map<CompanyDetailsDto>(company);
        }

        public async Task<bool> DeleteCompanyAsync(Guid tenantId, int id, CancellationToken cancellationToken = default)
        {
            var company = await context.CompanyMst
                .FirstOrDefaultAsync(c => c.Id == id && c.TenantId == tenantId, cancellationToken);

            if (company is null)
            {
                return false;
            }

            context.CompanyMst.Remove(company);
            await context.SaveChangesAsync(cancellationToken);
            return true;
        }

        private static string NormalizeKey(string value) => value.Trim().ToLowerInvariant();

        private static string? NormalizeOptional(string? value) =>
            string.IsNullOrWhiteSpace(value) ? null : value.Trim();
    }
}
