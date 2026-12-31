namespace ProductMangement.Api.Data.DTOs
{
    public class StickerGenerationDto
    {
    }

    public class StickerGenerationRequest
    {
        public Guid FromDistributorId { get; set; }

        public Guid ToDistributorId { get; set; }

        public int StickerCount { get; set; }

        public DateTime? GenerationDate { get; set; }

        public int CreatedBy { get; set; }

        public string? CourierServiceName { get; set; }
    }

    public class StickerGenerationResponse
    {
        public Guid StickerGenerationId { get; set; }

        public Guid FromDistributorId { get; set; }

        public string? FromDistributorName { get; set; }

        public Guid ToDistributorId { get; set; }

        public string? ToDistributorName { get; set; }

        public int StickerCount { get; set; }

        public DateTime GenerationDate { get; set; }

        public bool IsActive { get; set; }

        public DateTime? CreatedDate { get; set; }

        public string? CourierServiceName { get; set; }
    }
}
