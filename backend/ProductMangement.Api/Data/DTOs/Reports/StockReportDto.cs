using System.ComponentModel.DataAnnotations;

namespace ProductMangement.Api.Data.DTOs.Reports
{
    public class StockReportFilterDto
    {
        [Required(ErrorMessage = "FromDate is required.")]
        public DateTime? FromDate { get; set; }

        [Required(ErrorMessage = "ToDate is required.")]
        public DateTime? ToDate { get; set; }

        [MaxLength(20)]
        public string? StockType { get; set; }

        public int? CategoryId { get; set; }

        public int? SubCategoryId { get; set; }

        public int? ProductId { get; set; }

        public Guid? DistributorId { get; set; }
    }

    public class StockReportSummaryDto
    {
        public int TotalProducts { get; set; }

        public int TotalRecords { get; set; }

        public int TotalImportCount { get; set; }

        public int TotalExportCount { get; set; }

        public decimal TotalInwardQty { get; set; }

        public decimal TotalOutwardQty { get; set; }

        public decimal TotalInwardValue { get; set; }

        public decimal TotalOutwardValue { get; set; }

        public decimal BalanceStock { get; set; }

        public decimal TotalStockValue { get; set; }
    }

    public class StockReportRecordDto
    {
        public int Id { get; set; }

        public string TransactionNo { get; set; } = string.Empty;

        public string StockType { get; set; } = string.Empty;

        public DateTime TransactionDate { get; set; }

        public int ProductId { get; set; }

        public string? ProductCode { get; set; }

        public string ProductName { get; set; } = string.Empty;

        public string? BrandName { get; set; }

        public string? ProductType { get; set; }

        public int? CategoryId { get; set; }

        public string? CategoryName { get; set; }

        public int? SubCategoryId { get; set; }

        public string? SubCategoryCode { get; set; }

        public string? SubCategoryName { get; set; }

        public Guid? DistributorId { get; set; }

        public string? DistributorName { get; set; }

        public string? DistributorType { get; set; }

        public string? FromAddress { get; set; }

        public string? ToAddress { get; set; }

        public decimal Qty { get; set; }

        public decimal StockBefore { get; set; }

        public decimal StockAfter { get; set; }

        public string? Unit { get; set; }

        public string UnitType { get; set; } = string.Empty;

        public decimal Price { get; set; }

        public decimal Total { get; set; }

        public decimal BalanceStock { get; set; }

        public decimal StockValue { get; set; }

        public string? Remarks { get; set; }
    }

    public class StockReportResponseDto
    {
        public StockReportSummaryDto Summary { get; set; } = new();

        public IReadOnlyList<StockReportRecordDto> Records { get; set; } = Array.Empty<StockReportRecordDto>();
    }
}
