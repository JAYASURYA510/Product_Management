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

        var adminRole = await dbContext.Roles
            .FirstOrDefaultAsync(r => r.RoleName == "Admin", cancellationToken);
        if (adminRole is null)
        {
            adminRole = new RoleMst
            {
                RoleName = "Admin",
            };
            dbContext.Roles.Add(adminRole);
        }

        var userRole = await dbContext.Roles
            .FirstOrDefaultAsync(r => r.RoleName == "User", cancellationToken);
        if (userRole is null)
        {
            userRole = new RoleMst
            {
                RoleName = "User",
            };
            dbContext.Roles.Add(userRole);
        }

        if (dbContext.ChangeTracker.HasChanges())
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        if (await dbContext.UserMsts.AnyAsync(cancellationToken))
        {
            return;
        }

        var now = DateTime.UtcNow;

        var admin = new UserMst
        {
            Username = "admin",
            Password = BCrypt.Net.BCrypt.HashPassword("Admin@123"),
            FullName = "System Administrator",
            PhoneNo = "9999999999",
            EmailId = "admin@productmangement.local",
            Role = adminRole.Id,
            CreatedBy = null,
            CreatedDate = now,
        };

        dbContext.UserMsts.AddRange(admin);
        await dbContext.SaveChangesAsync(cancellationToken);
    }
}
