using AutoMapper;
using ProductMangement.Api.Data.DTOs;
using ProductMangement.Api.Models;

namespace ProductMangement.Api.Data;

public sealed class MappingProfile : Profile
{
    public MappingProfile()
    {
        CreateMap<MenuMst, MenuTypesDto>();
        CreateMap<CompanyMst, CompanyDetailsDto>();
        CreateMap<CategoryMst, CategoryDto>();
        CreateMap<SubCategoryMst, SubCategoryDto>()
            .ForMember(
                dest => dest.CategoryName,
                opt => opt.MapFrom(src => src.Category != null ? src.Category.CategoryName : null));
        CreateMap<ProductMst, ProductDto>()
            .ForMember(
                dest => dest.CategoryName,
                opt => opt.MapFrom(src => src.Category != null ? src.Category.CategoryName : null))
            .ForMember(
                dest => dest.SubCategoryName,
                opt => opt.MapFrom(src => src.SubCategory != null ? src.SubCategory.SubCategoryName : null));
        CreateMap<ProductStock, ProductStockDto>()
            .ForMember(
                dest => dest.ProductName,
                opt => opt.MapFrom(src => src.Product != null ? src.Product.ProductName : null))
            .ForMember(
                dest => dest.ProductCode,
                opt => opt.MapFrom(src => src.Product != null ? src.Product.ProductCode : null));
    }
}
