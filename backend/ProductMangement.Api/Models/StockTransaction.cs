using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ProductMangement.Api.Models
{
    [Table("stock_transaction")]
    public class StockTransaction
    {
        [Key]
        [Column("id")]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int Id { get; set; }

        [Required]
        [MaxLength(50)]
        [Column("transaction_no")]
        public string TransactionNo { get; set; } = string.Empty;

        [Column("product_id")]
        public int ProductId { get; set; }

        [ForeignKey(nameof(ProductId))]
        public ProductMst? Product { get; set; }

        [Required]
        [MaxLength(10)]
        [Column("transaction_type")]
        public string TransactionType { get; set; } = string.Empty;

        [Column("qty", TypeName = "numeric(18,3)")]
        public decimal Qty { get; set; }

        [Column("stock_before", TypeName = "numeric(18,3)")]
        public decimal StockBefore { get; set; }

        [Column("stock_after", TypeName = "numeric(18,3)")]
        public decimal StockAfter { get; set; }

        [MaxLength(20)]
        [Column("unit")]
        public string? Unit { get; set; }

        [Column("price", TypeName = "numeric(18,2)")]
        public decimal Price { get; set; }

        [Column("total", TypeName = "numeric(18,2)")]
        public decimal Total { get; set; }

        [Column("distributor_id")]
        public Guid? DistributorId { get; set; }

        [MaxLength(250)]
        [Column("remarks")]
        public string? Remarks { get; set; }

        [Column("transaction_date")]
        public DateTime TransactionDate { get; set; }

        [Column("tenant_id")]
        public Guid TenantId { get; set; }

        [Column("created_by")]
        public int? CreatedBy { get; set; }

        [Column("created_date")]
        public DateTime? CreatedDate { get; set; }

        [Column("updated_by")]
        public int? UpdatedBy { get; set; }

        [Column("updated_date")]
        public DateTime UpdatedDate { get; set; }

        [Column("unit_type")]
        public string UnitType { get; set; } = string.Empty;

    }
}
