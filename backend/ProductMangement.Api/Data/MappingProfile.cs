using AutoMapper;
using ProductMangement.Api.Data.DTOs;
using ProductMangement.Api.Models;

namespace ProductMangement.Api.Data;

public sealed class MappingProfile : Profile
{
    public MappingProfile()
    {
        CreateMap<MenuMst, MenuTypesDto>();
    }
}
