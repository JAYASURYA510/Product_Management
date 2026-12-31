using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ProductMangement.Api.Models
{
    [Table("sticker_generation_mst")]
    public class StickerGeneration
    {
        [Key]
        [Column("sticker_generation_id")]
        public Guid StickerGenerationId { get; set; }

        [Required]
        [Column("from_distributor_id")]
        public Guid FromDistributorId { get; set; }

        [Required]
        [Column("to_distributor_id")]
        public Guid ToDistributorId { get; set; }

        [Required]
        [Column("sticker_count")]
        public int StickerCount { get; set; }

        [Column("generation_date")]
        public DateTime GenerationDate { get; set; }

        [Required]
        [Column("tenant_id")]
        public Guid TenantId { get; set; }

        [Column("is_active")]
        public bool IsActive { get; set; } = true;

        [Column("created_by")]
        public int? CreatedBy { get; set; }

        [Column("created_date")]
        public DateTime? CreatedDate { get; set; }

        [Column("updated_by")]
        public int? UpdatedBy { get; set; }

        [Column("updated_date")]
        public DateTime? UpdatedDate { get; set; }

        [Column("courier_service_name")]
        public string? courierServiceName { get; set; }
    }
}
