using ProductMangement.Api.Models;

namespace ProductMangement.Api.IRepository
{
    public interface IStickerGenerationRepository
    {
        Task<List<StickerGeneration>> GetAllAsync(Guid tenantId, CancellationToken cancellationToken = default);

        Task<StickerGeneration?> GetByIdAsync(Guid id, Guid tenantId, CancellationToken cancellationToken = default);

        Task<StickerGeneration> CreateAsync(StickerGeneration entity, CancellationToken cancellationToken = default);

        Task<bool> UpdateAsync(StickerGeneration entity, CancellationToken cancellationToken = default);

        Task<bool> DeleteAsync(StickerGeneration entity, CancellationToken cancellationToken = default);

        Task<bool> ValidateDistributorsAsync(Guid fromDistributorId, Guid toDistributorId, Guid tenantId, CancellationToken cancellationToken = default);
    }
}
