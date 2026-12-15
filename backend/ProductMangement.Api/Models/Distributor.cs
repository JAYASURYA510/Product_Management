using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ProductMangement.Api.Models
{
    [Table("distributor_mst")]
    public class Distributor
    {
        [Key]
        [Column("distributor_id")]
        public Guid DistributorId { get; set; }

        [Required]
        [MaxLength(150)]
        [Column("distributor_name")]
        public string DistributorName { get; set; } = string.Empty;

        [Required]
        [MaxLength(15)]
        [Column("mobile_number")]
        public string MobileNumber { get; set; } = string.Empty;

        [MaxLength(150)]
        [Column("email")]
        public string? Email { get; set; }

        [MaxLength(500)]
        [Column("address")]
        public string? Address { get; set; }

        [MaxLength(100)]
        [Column("city")]
        public string? City { get; set; }

        [MaxLength(100)]
        [Column("state")]
        public string? State { get; set; }

        [MaxLength(10)]
        [Column("pincode")]
        public string? Pincode { get; set; }

        [Required]
        [MaxLength(20)]
        [Column("distributor_type")]
        public string DistributorType { get; set; } = string.Empty;

        [Column("is_active")]
        public bool IsActive { get; set; } = true;

        [Column("tenant_id")]
        public Guid TenantId { get; set; }

        [Column("created_by")]
        public int? CreatedBy { get; set; }

        [Column("created_date")]
        public DateTime? CreatedDate { get; set; }

        [Column("update_by")]
        public int? UpdateBy { get; set; }

        [Column("update_date")]
        public DateTime? UpdateDate { get; set; }
    }
}
