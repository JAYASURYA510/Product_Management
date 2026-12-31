using AutoMapper;
using Microsoft.EntityFrameworkCore;
using ProductMangement.Api.Data;
using ProductMangement.Api.IRepository;
using ProductMangement.Api.Models;

namespace ProductMangement.Api.Repository
{
    public class StickerGenerationRepository : IStickerGenerationRepository
    {
        private readonly AppDbContext context;
        private readonly IMapper mapper;

        public StickerGenerationRepository(AppDbContext context, IMapper mapper)
        {
            this.context = context;
            this.mapper = mapper;
        }

        public async Task<List<StickerGeneration>> GetAllAsync(Guid tenantId, CancellationToken cancellationToken = default)
        {
            return await context.StickerGenerations
                .AsNoTracking()
                .Where(x =>
                    x.TenantId == tenantId &&
                    x.IsActive)
                .OrderByDescending(x => x.GenerationDate)
                .ToListAsync(cancellationToken);
        }

        public async Task<StickerGeneration?> GetByIdAsync(Guid id, Guid tenantId, CancellationToken cancellationToken = default)
        {
            return await context.StickerGenerations
                .AsNoTracking()
                .FirstOrDefaultAsync(
                    x => x.StickerGenerationId == id
                         && x.TenantId == tenantId
                         && x.IsActive,
                    cancellationToken);
        }

        public async Task<bool> ValidateDistributorsAsync(Guid fromDistributorId, Guid toDistributorId, Guid tenantId, CancellationToken cancellationToken = default)
        {
            if (fromDistributorId == toDistributorId)
                return false;

            var distributorIds = await context.Distributor
                .Where(x =>
                    (x.DistributorId == fromDistributorId ||
                     x.DistributorId == toDistributorId) &&
                    x.TenantId == tenantId &&
                    x.IsActive)
                .Select(x => x.DistributorId)
                .Distinct()
                .ToListAsync(cancellationToken);

            return distributorIds.Count == 2;
        }

        public async Task<StickerGeneration> CreateAsync(StickerGeneration entity, CancellationToken cancellationToken = default)
        {
            entity.StickerGenerationId = Guid.NewGuid();
            entity.CreatedDate = DateTime.UtcNow;
            entity.IsActive = true;

            await context.StickerGenerations.AddAsync(entity, cancellationToken);

            await context.SaveChangesAsync(cancellationToken);

            return entity;
        }

         public async Task<bool> UpdateAsync(StickerGeneration entity, CancellationToken cancellationToken = default)
        {
            var existing = await context.StickerGenerations
                .FirstOrDefaultAsync(
                    x => x.StickerGenerationId ==
                         entity.StickerGenerationId &&
                         x.TenantId == entity.TenantId &&
                         x.IsActive,
                    cancellationToken);

            if (existing == null)
                return false;

            existing.FromDistributorId = entity.FromDistributorId;
            existing.ToDistributorId = entity.ToDistributorId;
            existing.StickerCount = entity.StickerCount;
            existing.GenerationDate = entity.GenerationDate;
            existing.courierServiceName = entity.courierServiceName;
            existing.UpdatedBy = entity.UpdatedBy;
            existing.UpdatedDate = DateTime.UtcNow;

            await context.SaveChangesAsync(cancellationToken);

            return true;
        }

        public async Task<bool> DeleteAsync(StickerGeneration entity,CancellationToken cancellationToken = default)
        {
            var existing = await context.StickerGenerations
                .FirstOrDefaultAsync(
                    x => x.StickerGenerationId ==
                         entity.StickerGenerationId &&
                         x.TenantId == entity.TenantId &&
                         x.IsActive,
                    cancellationToken);

            if (existing == null)
                return false;

            existing.IsActive = false;
            existing.UpdatedBy = entity.UpdatedBy;
            existing.UpdatedDate = DateTime.UtcNow;

            await context.SaveChangesAsync(cancellationToken);

            return true;
        }
    }
}
