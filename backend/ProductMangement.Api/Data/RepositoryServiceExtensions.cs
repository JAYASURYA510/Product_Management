using ProductMangement.Api.IRepository;
using ProductMangement.Api.IRepository.Reports;
using ProductMangement.Api.Repository;
using ProductMangement.Api.Repository.Reports;
using ProductMangement.Api.Services;

namespace ProductMangement.Api.Data
{
    public static class RepositoryServiceExtensions
    {
        public static IServiceCollection AddRepositoryServices(this IServiceCollection services)
        {
            services.AddScoped<IJwtTokenService, JwtTokenService>();
            services.AddScoped<IUserRepositroy, UserRepositroy>();
            services.AddScoped<IMenuRepository, MenuRepository>();
            services.AddScoped<IProductRepository, ProductRepository>();
            services.AddScoped<ICompanyDetailsRepository, CompanyDetailsRepository>();
            services.AddScoped<IStockTransactionRepository, StockTransactionRepository>();
            services.AddScoped<IDistributorRepository, DistributorRepository>();
            services.AddScoped<IStockReportRepository, StockReportRepository>();
            services.AddScoped<IStickerGenerationRepository, StickerGenerationRepository>();
            return services;
        }
    }
}
