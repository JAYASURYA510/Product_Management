using AutoMapper;
using ProductMangement.Api.Data.DTOs;
using ProductMangement.Api.Models;

namespace ProductMangement.Api.Data.AutoMapper
{
    public class AutoMapping : Profile
    {
        public AutoMapping()
        {
            CreateMap<MenuTypesDto, MenuMst>().ReverseMap();
        }
    }
}
