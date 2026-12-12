using Microsoft.EntityFrameworkCore;
using ProductMangement.Api.Models;

namespace ProductMangement.Api.Data;

public static class DatabaseInitializer
{
    public static async Task InitializeAsync(IServiceProvider services, CancellationToken cancellationToken = default)
    {
        using var scope = services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        await dbContext.Database.EnsureCreatedAsync(cancellationToken);

        if (!await dbContext.Roles.AnyAsync(cancellationToken))
        {
            dbContext.Roles.AddRange(
                new RoleMst { RoleName = "IT Admin" },
                new RoleMst { RoleName = "Admin" },
                new RoleMst { RoleName = "User" }
            );
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        if (await dbContext.UserMsts.AnyAsync(cancellationToken))
        {
            return;
        }

        var itAdminRoleId = await dbContext.Roles
            .OrderBy(r => r.Id)
            .Select(r => (int?)r.Id)
            .FirstOrDefaultAsync(r => r == RoleIds.ItAdmin, cancellationToken)
            ?? await dbContext.Roles.OrderBy(r => r.Id).Select(r => r.Id).FirstAsync(cancellationToken);

        var admin = new UserMst
        {
            Username = "admin",
            Password = BCrypt.Net.BCrypt.HashPassword("Admin@123"),
            FullName = "System Administrator",
            PhoneNo = "9999999999",
            EmailId = "admin@productmangement.local",
            Role = itAdminRoleId,
            TenantId = Guid.Empty,
            IsActive = true,
            CreatedBy = null,
            CreatedDate = DateTime.UtcNow,
        };

        dbContext.UserMsts.Add(admin);
        await dbContext.SaveChangesAsync(cancellationToken);
    }
}
