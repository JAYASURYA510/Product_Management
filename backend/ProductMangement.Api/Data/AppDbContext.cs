using Microsoft.EntityFrameworkCore;
using ProductMangement.Api.Models;

namespace ProductMangement.Api.Data;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<RoleMst> Roles => Set<RoleMst>();
    public DbSet<UserMst> UserMsts => Set<UserMst>();
    public DbSet<MenuMst> MenuMsts { get; set; }
    public DbSet<RoleMst> RoleMsts { get; set; }
    public DbSet<RoleMenu> RoleMenus { get; set; }
    public DbSet<CategoryMst> CategoryMst { get; set; }
    public DbSet<ProductMst> ProductMst { get; set; }
    public DbSet<SubCategoryMst> SubCategoryMst { get; set; }
    public DbSet<ProductStock> ProductStock { get; set; }
    public DbSet<CompanyMst> CompanyMst { get; set; }
    public DbSet<StockTransaction> StockTransaction { get; set; }
    public DbSet<Distributor> Distributor { get; set; }
    public DbSet<StickerGeneration> StickerGenerations { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<UserMst>(entity =>
        {
            entity.ToTable("user_mst");
            entity.HasKey(u => u.Id);
            entity.Property(u => u.Username).IsRequired().HasMaxLength(64);
            entity.Property(u => u.Password).IsRequired().HasMaxLength(255);
            entity.Property(u => u.FullName).IsRequired().HasMaxLength(150);
            entity.Property(u => u.PhoneNo).HasMaxLength(20);
            entity.Property(u => u.EmailId).HasMaxLength(256);
            entity.Property(u => u.Role).IsRequired();
            entity.Property(u => u.TenantId).HasDefaultValue(Guid.Empty);
            entity.Property(u => u.IsActive).HasDefaultValue(true);
            entity.HasIndex(u => u.Username).IsUnique();
            entity.HasIndex(u => u.TenantId);

            entity.HasOne(u => u.RoleNavigation)
                .WithMany(r => r.Users)
                .HasForeignKey(u => u.Role)
                .OnDelete(DeleteBehavior.Restrict);
        });
    }
}
