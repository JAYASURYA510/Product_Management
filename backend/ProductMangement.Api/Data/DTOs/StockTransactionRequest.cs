using System.ComponentModel.DataAnnotations;

namespace ProductMangement.Api.Data.DTOs
{
    public class StockTransactionRequest
    {
        [Required]
        public int ProductId { get; set; }
        public decimal Qty { get; set; }
        public decimal Price { get; set; }

        [MaxLength(20)]
        public string? Unit { get; set; }

        public Guid DistributorId { get; set; }

        [MaxLength(250)]
        public string? Remarks { get; set; }

        public DateTime? TransactionDate { get; set; }
        public int? CreatedBy { get; set; }
        public DateTime? CreatedDate { get; set; }
        public int? UpdatedBy { get; set; }
        public DateTime? UpdatedDate { get; set; }
        public string UnitType { get; set; } = string.Empty;
    }

    public class AvailableStockResponse
    {
        public int ProductId { get; set; }
        public string ProductName { get; set; } = string.Empty;
        public decimal AvailableQty { get; set; }
        public decimal TotalQty { get; set; }
        public decimal Price { get; set; }
        public decimal Total { get; set; }
        public string Unit { get; set; } = string.Empty;
        public string UnitType { get; set; } = string.Empty;

    }
}
