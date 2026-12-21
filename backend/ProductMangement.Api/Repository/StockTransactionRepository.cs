using System.Data;
using System.Security.Cryptography;
using AutoMapper;
using Microsoft.EntityFrameworkCore;
using ProductMangement.Api.Data;
using ProductMangement.Api.Data.DTOs;
using ProductMangement.Api.IRepository;
using ProductMangement.Api.Models;

namespace ProductMangement.Api.Repository
{
    public class StockTransactionRepository : IStockTransactionRepository
    {
        private readonly AppDbContext context;
        private readonly IMapper mapper;

        public StockTransactionRepository(AppDbContext context, IMapper mapper)
        {
            this.context = context;
            this.mapper = mapper;
        }

        public async Task<List<AvailableStockResponse>> GetAvailableStockAsync(Guid tenantId)
        {
            var stockData = await context.ProductStock
                .Where(s => s.TenantId == tenantId && s.IsActive)
                .Include(s => s.Product)
                .ToListAsync();

            return stockData.Select(s => new AvailableStockResponse
            {
                ProductId = s.ProductId,
                ProductName = s.Product?.ProductName ?? string.Empty,
                AvailableQty = s.Qty,
                TotalQty = s.TotalQty,
                // Price = s.Price,
                // Total = s.Total,
                Unit = s.Unit
            }).ToList();
        }

        public Task<(bool Success, string Message, StockTransaction? Data)>ImportStockAsync(StockTransactionRequest request, Guid tenantId, int userId)
        {
            return ProcessStockAsync(request, tenantId, userId, "IMPORT");
        }

        public Task<(bool Success, string Message, StockTransaction? Data)>ExportStockAsync(StockTransactionRequest request, Guid tenantId, int userId)
        {
           return ProcessStockAsync(request, tenantId, userId, "EXPORT");
        }

        private async Task<(bool Success, string Message, StockTransaction? Data)>ProcessStockAsync(StockTransactionRequest request, Guid tenantId, int userId, string transactionType)
        {
            if (request.Qty <= 0)
            {
               return (false, "Quantity must be greater than zero.", null);
            }

            if (request.Price < 0)
            {
               return (false, "Price cannot be negative.", null);
            }

            await using var dbTransaction =await context.Database.BeginTransactionAsync(IsolationLevel.Serializable);

           try
           {
               // Validate that the product belongs to this tenant.
               bool productExists = await context.ProductMst.AnyAsync(x =>
                    x.Id == request.ProductId &&
                    x.TenantId == tenantId);

                if (!productExists)
                {
                   await dbTransaction.RollbackAsync();

                   return (false, "Product not found.", null);
                }

                var stock = await context.ProductStock
                    .Where(s => s.ProductId == request.ProductId && s.TenantId == tenantId && s.IsActive)
                    .FirstOrDefaultAsync();

                decimal stockBefore = stock?.Qty ?? 0;
                decimal stockAfter;
                
                decimal totalQty = Math.Round(request.Qty * decimal.Parse(request.Unit),2,MidpointRounding.AwayFromZero);

                decimal totalAfterImport;

                if (transactionType == "IMPORT")
                {
                   stockAfter = stockBefore + totalQty;

                    if (stock == null)
                    {
                        // First import: create the stock row.
                        stock = new ProductStock
                        {
                          ProductId = request.ProductId,
                          Qty = stockAfter,
                          Unit = request.Unit,
                        //   Price = request.Price,
                        //   Total = stockAfter * request.Price,
                          IsActive = true,
                          TenantId = tenantId,
                          CreatedBy = userId,
                          CreatedDate = DateTime.UtcNow,
                          TotalQty = totalQty,
                          UnitType = request.UnitType
                        };

                    context.ProductStock.Add(stock);
                    }
                    else
                    {
                        // Existing row: update it, including zero/NULL stock.
                        totalAfterImport = totalQty + stock.TotalQty;
                        stock.Qty = stockAfter;

                        if (!string.IsNullOrWhiteSpace(request.Unit))
                        stock.Unit = request.Unit;

                        // Pricing assumption: use the latest import price.
                        // stock.Price = request.Price;
                       // stock.Total = stockAfter * stock.Price;
                        stock.TotalQty = totalAfterImport;

                        stock.UpdatedBy = userId;
                        stock.UpdatedDate = DateTime.UtcNow;
                    }
                }
            else
            {
                // Export cannot proceed without sufficient stock.
                if (stock == null || stockBefore < request.Qty)
                {
                    await dbTransaction.RollbackAsync();

                    return (
                        false,
                        $"Insufficient stock. Available stock: {stockBefore}",
                        null
                    );
                }

                stockAfter = stockBefore - request.Qty;

                // Keep the row active even when quantity reaches zero.
                stock.Qty = stockAfter;
                // stock.Total = stockAfter * stock.Price;

                stock.UpdatedBy = userId;
                stock.UpdatedDate = DateTime.UtcNow;
            }

            // Record every import/export in the history table.
            var history = new StockTransaction
            {
                TransactionNo = RandomNumberGenerator.GetInt32(1000, 10000).ToString(),
                ProductId = request.ProductId,
                TransactionType = transactionType,
                Qty = request.Qty,
                StockBefore = stockBefore,
                StockAfter = stockAfter,
                Unit = request.Unit ?? stock.Unit,
                Price = request.Price,
                Total = request.Qty * request.Price,
                DistributorId = request.DistributorId,
                Remarks = request.Remarks,
                TransactionDate =
                    request.TransactionDate ?? DateTime.UtcNow,
                CreatedBy = userId,
                CreatedDate = DateTime.UtcNow,
                TenantId = tenantId,
                UnitType = request.UnitType
            };

            context.StockTransaction.Add(history);

            await context.SaveChangesAsync();
            await dbTransaction.CommitAsync();

            return (
                true,
                $"{transactionType} completed successfully.",
                history
            );
        }
        catch
        {
            await dbTransaction.RollbackAsync();
            throw;
        }
    }
    }
}
