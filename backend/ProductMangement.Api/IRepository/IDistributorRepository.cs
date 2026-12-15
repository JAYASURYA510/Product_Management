using ProductMangement.Api.Data.DTOs;

namespace ProductMangement.Api.IRepository
{
    public interface IDistributorRepository
    {
        Task<DistributorResponseDto> CreateAsync(DistributorCreateDto dto, Guid tenantId, int? userId);
        Task<List<DistributorListDto>> GetAllAsync(Guid tenantId);
        Task<DistributorResponseDto?> GetByIdAsync(Guid distributorId, Guid tenantId);
        Task<bool> UpdateAsync(Guid distributorId, DistributorUpdateDto dto, Guid tenantId, int? userId);
        Task<bool> DeactivateAsync(Guid distributorId, Guid tenantId, int? userId);
        Task<List<DistributorListDto>> GetActiveAsync(Guid tenantId);
    }
}
