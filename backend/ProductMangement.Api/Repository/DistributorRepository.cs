using AutoMapper;
using Microsoft.EntityFrameworkCore;
using ProductMangement.Api.Data;
using ProductMangement.Api.Data.DTOs;
using ProductMangement.Api.IRepository;
using ProductMangement.Api.Models;

namespace ProductMangement.Api.Repository
{
    public class DistributorRepository : IDistributorRepository
    {
        private readonly AppDbContext context;
        private readonly IMapper mapper;

        public DistributorRepository(AppDbContext context, IMapper mapper)
        {
            this.context = context;
            this.mapper = mapper;
        }

        public async Task<DistributorResponseDto> CreateAsync(DistributorCreateDto dto, Guid tenantId, int? userId)
        {
            var distributor = new Distributor
            {
                DistributorId = Guid.NewGuid(),
                DistributorName = dto.DistributorName.Trim(),
                MobileNumber = dto.MobileNumber.Trim(),
                Email = dto.Email?.Trim(),
                Address = dto.Address?.Trim(),
                City = dto.City?.Trim(),
                State = dto.State?.Trim(),
                Pincode = dto.Pincode?.Trim(),
                DistributorType = dto.DistributorType.Trim().ToUpperInvariant(),
                IsActive = true,
                TenantId = tenantId,
                CreatedBy = userId,
                CreatedDate = DateTime.UtcNow
            };

            await context.Set<Distributor>().AddAsync(distributor);
            await context.SaveChangesAsync();

            return MapResponse(distributor);
        }

        public async Task<List<DistributorListDto>> GetAllAsync(Guid tenantId)
        {
            return await context.Set<Distributor>()
                .AsNoTracking()
                .Where(x => x.TenantId == tenantId)
                .OrderByDescending(x => x.CreatedDate)
                .Select(x => new DistributorListDto
                {
                    DistributorId = x.DistributorId,
                    DistributorName = x.DistributorName,
                    MobileNumber = x.MobileNumber,
                    Email = x.Email,
                    City = x.City,
                    State = x.State,
                    DistributorType = x.DistributorType,
                    IsActive = x.IsActive
                })
                .ToListAsync();
        }

        public async Task<DistributorResponseDto?> GetByIdAsync(Guid distributorId, Guid tenantId)
        {
            var distributor = await context.Set<Distributor>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x =>
                    x.DistributorId == distributorId &&
                    x.TenantId == tenantId);

            if (distributor == null)
                return null;

            return MapResponse(distributor);
        }

        public async Task<bool> UpdateAsync(Guid distributorId, DistributorUpdateDto dto, Guid tenantId, int? userId)
        {
            var distributor = await context.Set<Distributor>()
                .FirstOrDefaultAsync(x =>
                    x.DistributorId == distributorId &&
                    x.TenantId == tenantId);

            if (distributor == null)
                return false;

            distributor.DistributorName = dto.DistributorName.Trim();
            distributor.MobileNumber = dto.MobileNumber.Trim();
            distributor.Email = dto.Email?.Trim();
            distributor.Address = dto.Address?.Trim();
            distributor.City = dto.City?.Trim();
            distributor.State = dto.State?.Trim();
            distributor.Pincode = dto.Pincode?.Trim();
            distributor.DistributorType =
                dto.DistributorType.Trim().ToUpperInvariant();

            distributor.IsActive = dto.IsActive;
            distributor.UpdateBy = userId;
            distributor.UpdateDate = DateTime.UtcNow;

            await context.SaveChangesAsync();

            return true;
        }

        public async Task<bool> DeactivateAsync(Guid distributorId, Guid tenantId, int? userId)
        {
            var distributor = await context.Set<Distributor>()
                .FirstOrDefaultAsync(x =>
                    x.DistributorId == distributorId &&
                    x.TenantId == tenantId);

            if (distributor == null)
                return false;

            if (!distributor.IsActive)
                return true;

            distributor.IsActive = false;
            distributor.UpdateBy = userId;
            distributor.UpdateDate = DateTime.UtcNow;

            await context.SaveChangesAsync();

            return true;
        }

        public async Task<List<DistributorListDto>> GetActiveAsync(Guid tenantId)
        {
            var query = context.Set<Distributor>()
                .AsNoTracking()
                .Where(x =>
                    x.TenantId == tenantId &&
                    x.IsActive);

            return await query
                .OrderBy(x => x.DistributorName)
                .Select(x => new DistributorListDto
                {
                    DistributorId = x.DistributorId,
                    DistributorName = x.DistributorName,
                    DistributorType = x.DistributorType,
                })
                .ToListAsync();
        }

        private static DistributorResponseDto MapResponse(Distributor distributor)
        {
            return new DistributorResponseDto
            {
                DistributorId = distributor.DistributorId,
                DistributorName = distributor.DistributorName,
                MobileNumber = distributor.MobileNumber,
                Email = distributor.Email,
                Address = distributor.Address,
                City = distributor.City,
                State = distributor.State,
                Pincode = distributor.Pincode,
                DistributorType = distributor.DistributorType,
                IsActive = distributor.IsActive,
                CreatedDate = distributor.CreatedDate,
                UpdateDate = distributor.UpdateDate
            };
        }
    }
}
