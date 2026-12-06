using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using ProductMangement.Api.Models;

namespace ProductMangement.Api.Data;

public static class DatabaseInitializer
{
    public static async Task InitializeAsync(IServiceProvider services, CancellationToken cancellationToken = default)
    {
        using var scope = services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var passwordHasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher<AppUser>>();

        await dbContext.Database.EnsureCreatedAsync(cancellationToken);

        if (await dbContext.Users.AnyAsync(cancellationToken))
        {
            return;
        }

        var admin = new AppUser
        {
            Username = "admin",
            UsernameNormalized = "ADMIN",
            Email = "admin@productmangement.local",
            Role = "Admin",
        };
        admin.PasswordHash = passwordHasher.HashPassword(admin, "Admin@123");

        var demo = new AppUser
        {
            Username = "demo",
            UsernameNormalized = "DEMO",
            Email = "demo@productmangement.local",
            Role = "User",
        };
        demo.PasswordHash = passwordHasher.HashPassword(demo, "Demo@123");

        dbContext.Users.AddRange(admin, demo);
        await dbContext.SaveChangesAsync(cancellationToken);
    }
}
