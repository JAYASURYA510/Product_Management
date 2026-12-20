using Microsoft.EntityFrameworkCore;
using ProductMangement.Api.Data;
using ProductMangement.Api.Data.DTOs.Reports;
using ProductMangement.Api.IRepository.Reports;
using ProductMangement.Api.Models;

namespace ProductMangement.Api.Repository.Reports
{
    public class StockReportRepository : IStockReportRepository
    {
        private readonly AppDbContext context;

        public StockReportRepository(AppDbContext context)
        {
            this.context = context;
        }

        public async Task<StockReportResponseDto> GetStockReportAsync(Guid tenantId, StockReportFilterDto filter, CancellationToken cancellationToken = default)
        {
            var baseQuery = BuildFilteredTransactionQuery(tenantId, filter);

            // DB-level count and aggregation via EF Core LINQ (translated to SQL COUNT/SUM).
            var transactionStats = await baseQuery
                .GroupBy(_ => 1)
                .Select(g => new
                {
                    TotalRecords = g.Count(),
                    TotalImportCount = g.Sum(x => x.Transaction.TransactionType.ToUpper() == "IMPORT" ? 1 : 0),
                    TotalExportCount = g.Sum(x => x.Transaction.TransactionType.ToUpper() == "EXPORT" ? 1 : 0),
                    TotalInwardQty = g.Sum(x => x.Transaction.TransactionType.ToUpper() == "IMPORT" ? x.Transaction.Qty : 0m),
                    TotalOutwardQty = g.Sum(x => x.Transaction.TransactionType.ToUpper() == "EXPORT" ? x.Transaction.Qty : 0m),
                    TotalInwardValue = g.Sum(x => x.Transaction.TransactionType.ToUpper() == "IMPORT" ? x.Transaction.Total : 0m),
                    TotalOutwardValue = g.Sum(x => x.Transaction.TransactionType.ToUpper() == "EXPORT" ? x.Transaction.Total : 0m)
                })
                .FirstOrDefaultAsync(cancellationToken);

            if (transactionStats is null || transactionStats.TotalRecords == 0)
            {
                return new StockReportResponseDto
                {
                    Summary = new StockReportSummaryDto(),
                    Records = Array.Empty<StockReportRecordDto>()
                };
            }

            var distinctProductIdsQuery = baseQuery
                .Select(x => x.Transaction.ProductId)
                .Distinct();

            var totalProducts = await distinctProductIdsQuery.CountAsync(cancellationToken);

            var stockTotals = await context.ProductStock
                .AsNoTracking()
                .Where(ps =>
                    ps.TenantId == tenantId &&
                    ps.IsActive &&
                    distinctProductIdsQuery.Contains(ps.ProductId))
                .GroupBy(_ => 1)
                .Select(g => new
                {
                    BalanceStock = g.Sum(ps => ps.Qty),
                    //TotalStockValue = g.Sum(ps => ps.Total)
                })
                .FirstOrDefaultAsync(cancellationToken);

            var summary = new StockReportSummaryDto
            {
                TotalProducts = totalProducts,
                TotalRecords = transactionStats.TotalRecords,
                TotalImportCount = transactionStats.TotalImportCount,
                TotalExportCount = transactionStats.TotalExportCount,
                TotalInwardQty = transactionStats.TotalInwardQty,
                TotalOutwardQty = transactionStats.TotalOutwardQty,
                TotalInwardValue = transactionStats.TotalInwardValue,
                TotalOutwardValue = transactionStats.TotalOutwardValue,
                BalanceStock = stockTotals?.BalanceStock ?? 0m,
                //TotalStockValue = stockTotals?.TotalStockValue ?? 0m
            };

            var productStockQuery = context.ProductStock
                .AsNoTracking()
                .Where(ps => ps.TenantId == tenantId && ps.IsActive)
                .GroupBy(ps => new { ps.ProductId, ps.TenantId })
                .Select(g => new
                {
                    g.Key.ProductId,
                    g.Key.TenantId,
                    BalanceQty = g.Sum(ps => ps.Qty),
                    //CurrentStockValue = g.Sum(ps => ps.Total)
                });

            var company = await context.CompanyMst
                .AsNoTracking()
                .Where(c => c.TenantId == tenantId)
                .OrderBy(c => c.Id)
                .Select(c => new
                {
                    c.AddressLine1,
                    c.AddressLine2,
                    c.City,
                    c.State
                })
                .FirstOrDefaultAsync(cancellationToken);

            var companyAddress = company is null
                ? null
                : FormatAddress(company.AddressLine1, company.AddressLine2, company.City, company.State);

            var rawRecords = await (
                from x in baseQuery
                join c in context.CategoryMst.AsNoTracking()
                    on new { x.Product.CategoryId, x.Product.TenantId }
                    equals new { CategoryId = (int?)c.Id, c.TenantId } into categoryGroup
                from c in categoryGroup.DefaultIfEmpty()
                join sc in context.SubCategoryMst.AsNoTracking()
                    on new { x.Product.SubCategoryId, x.Product.TenantId }
                    equals new { SubCategoryId = (int?)sc.Id, sc.TenantId } into subCategoryGroup
                from sc in subCategoryGroup.DefaultIfEmpty()
                join d in context.Distributor.AsNoTracking()
                    on new { x.Transaction.DistributorId, x.Transaction.TenantId }
                    equals new { DistributorId = (Guid?)d.DistributorId, d.TenantId } into distributorGroup
                from d in distributorGroup.DefaultIfEmpty()
                join ps in productStockQuery
                    on new { x.Transaction.ProductId, x.Transaction.TenantId }
                    equals new { ps.ProductId, ps.TenantId } into stockGroup
                from ps in stockGroup.DefaultIfEmpty()
                orderby x.Transaction.TransactionDate descending, x.Transaction.Id descending
                select new
                {
                    x.Transaction.Id,
                    x.Transaction.TransactionNo,
                    StockType = x.Transaction.TransactionType,
                    x.Transaction.TransactionDate,
                    ProductId = x.Product.Id,
                    x.Product.ProductCode,
                    x.Product.ProductName,
                    x.Product.BrandName,
                    x.Product.ProductType,
                    x.Product.CategoryId,
                    CategoryName = c != null ? c.CategoryName : null,
                    x.Product.SubCategoryId,
                    SubCategoryCode = sc != null ? sc.SubCategoryCode : null,
                    SubCategoryName = sc != null ? sc.SubCategoryName : null,
                    x.Transaction.DistributorId,
                    DistributorName = d != null ? d.DistributorName : null,
                    DistributorType = d != null ? d.DistributorType : null,
                    DistributorAddress = d != null ? d.Address : null,
                    DistributorCity = d != null ? d.City : null,
                    DistributorState = d != null ? d.State : null,
                    DistributorPincode = d != null ? d.Pincode : null,
                    x.Transaction.Qty,
                    x.Transaction.StockBefore,
                    x.Transaction.StockAfter,
                    x.Transaction.Unit,
                    x.Transaction.UnitType,
                    x.Transaction.Price,
                    x.Transaction.Total,
                    BalanceStock = ((decimal?)ps.BalanceQty) ?? 0m,
                    //StockValue = ((decimal?)ps.CurrentStockValue) ?? 0m,
                    x.Transaction.Remarks
                })
                .ToListAsync(cancellationToken);

            var records = rawRecords.Select(r =>
            {
                var distributorAddress = FormatAddress(
                    r.DistributorAddress,
                    r.DistributorCity,
                    r.DistributorState,
                    r.DistributorPincode);

                var (fromAddress, toAddress) = ResolveAddresses(
                    r.StockType,
                    companyAddress,
                    r.DistributorType,
                    distributorAddress);

                return new StockReportRecordDto
                {
                    Id = r.Id,
                    TransactionNo = r.TransactionNo,
                    StockType = r.StockType,
                    TransactionDate = r.TransactionDate,
                    ProductId = r.ProductId,
                    ProductCode = r.ProductCode,
                    ProductName = r.ProductName,
                    BrandName = r.BrandName,
                    ProductType = r.ProductType,
                    CategoryId = r.CategoryId,
                    CategoryName = r.CategoryName,
                    SubCategoryId = r.SubCategoryId,
                    SubCategoryCode = r.SubCategoryCode,
                    SubCategoryName = r.SubCategoryName,
                    DistributorId = r.DistributorId,
                    DistributorName = r.DistributorName,
                    DistributorType = r.DistributorType,
                    FromAddress = fromAddress,
                    ToAddress = toAddress,
                    Qty = r.Qty,
                    StockBefore = r.StockBefore,
                    StockAfter = r.StockAfter,
                    Unit = r.Unit,
                    UnitType = r.UnitType,
                    Price = r.Price,
                    Total = r.Total,
                    BalanceStock = r.BalanceStock,
                    //StockValue = r.StockValue,
                    Remarks = r.Remarks
                };
            }).ToList();

            return new StockReportResponseDto
            {
                Summary = summary,
                Records = records
            };
        }

        private IQueryable<FilteredTransactionPair> BuildFilteredTransactionQuery(Guid tenantId, StockReportFilterDto filter)
        {
            if (!filter.FromDate.HasValue || !filter.ToDate.HasValue)
            {
                throw new ArgumentException("FromDate and ToDate are required.");
            }

           var fromUtc = DateTime.SpecifyKind(filter.FromDate.Value.Date, DateTimeKind.Utc);
            var toExclusiveUtc = DateTime.SpecifyKind(filter.ToDate.Value.Date, DateTimeKind.Utc);

            var query = context.StockTransaction
                .AsNoTracking()
                .Join(
                    context.ProductMst.AsNoTracking(),
                    st => new { st.ProductId, st.TenantId },
                    p => new { ProductId = p.Id, p.TenantId },
                    (st, p) => new FilteredTransactionPair
                    {
                        Transaction = st,
                        Product = p
                    })
                .Where(x =>
                    x.Transaction.TenantId == tenantId &&
                    x.Transaction.TransactionDate >= fromUtc &&
                    x.Transaction.TransactionDate < toExclusiveUtc);

            var normalizedStockType = NormalizeStockType(filter.StockType);
            if (!string.IsNullOrEmpty(normalizedStockType))
            {
                query = query.Where(x => x.Transaction.TransactionType.ToUpper() == normalizedStockType);
            }

            if (filter.CategoryId.HasValue)
            {
                var categoryId = filter.CategoryId.Value;
                query = query.Where(x => x.Product.CategoryId == categoryId);
            }

            if (filter.SubCategoryId.HasValue)
            {
                var subCategoryId = filter.SubCategoryId.Value;
                query = query.Where(x => x.Product.SubCategoryId == subCategoryId);
            }

            if (filter.ProductId.HasValue)
            {
                var productId = filter.ProductId.Value;
                query = query.Where(x => x.Transaction.ProductId == productId);
            }

            if (filter.DistributorId.HasValue)
            {
                var distributorId = filter.DistributorId.Value;
                query = query.Where(x => x.Transaction.DistributorId == distributorId);
            }

            return query;
        }

        private static string? NormalizeStockType(string? stockType)
        {
            if (string.IsNullOrWhiteSpace(stockType))
            {
                return null;
            }

            var normalized = stockType.Trim().ToUpperInvariant();
            return normalized == "ALL" ? null : normalized;
        }

        private static (string? FromAddress, string? ToAddress) ResolveAddresses(
            string stockType,
            string? companyAddress,
            string? distributorType,
            string? distributorAddress)
        {
            var normalizedStockType = stockType.Trim().ToUpperInvariant();
            var normalizedDistributorType = distributorType?.Trim().ToUpperInvariant();

            if (normalizedStockType == "EXPORT")
            {
                var isCustomerOrBoth = normalizedDistributorType is "CUSTOMER" or "BOTH";
                return (companyAddress, isCustomerOrBoth ? distributorAddress : null);
            }

            if (normalizedStockType == "IMPORT")
            {
                var isSupplierOrBoth = normalizedDistributorType is "SUPPLIER" or "BOTH";
                return (isSupplierOrBoth ? distributorAddress : null, companyAddress);
            }

            return (null, null);
        }

        private static string? FormatAddress(params string?[] parts)
        {
            var nonEmptyParts = parts
                .Where(p => !string.IsNullOrWhiteSpace(p))
                .Select(p => p!.Trim())
                .ToArray();

            return nonEmptyParts.Length == 0 ? null : string.Join(", ", nonEmptyParts);
        }

        private sealed class FilteredTransactionPair
        {
            public StockTransaction Transaction { get; set; } = null!;

            public ProductMst Product { get; set; } = null!;
        }
    }
}
