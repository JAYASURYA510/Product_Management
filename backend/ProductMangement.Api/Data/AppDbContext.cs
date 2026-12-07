using Microsoft.EntityFrameworkCore;
using ProductMangement.Api.Models;

namespace ProductMangement.Api.Data;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<RoleMst> Roles => Set<RoleMst>();
    public DbSet<UserMst> UserMsts => Set<UserMst>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<RoleMst>(entity =>
        {
            entity.ToTable("role_mst");
            entity.HasKey(r => r.Id);
            entity.Property(r => r.RoleName).IsRequired().HasMaxLength(50);
            entity.HasIndex(r => r.RoleName).IsUnique();
        });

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
            entity.HasIndex(u => u.Username).IsUnique();

            entity.HasOne(u => u.RoleNavigation)
                .WithMany(r => r.Users)
                .HasForeignKey(u => u.Role)
                .OnDelete(DeleteBehavior.Restrict);
        });
    }
}
