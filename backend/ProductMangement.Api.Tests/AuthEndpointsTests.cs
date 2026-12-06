using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using ProductMangement.Api.Contracts;

namespace ProductMangement.Api.Tests;

public sealed class AuthEndpointsTests : IAsyncLifetime
{
    private readonly string _dbPath = Path.Combine(
        Path.GetTempPath(),
        $"pm-auth-test-{Guid.NewGuid():N}.db"
    );

    private WebApplicationFactory<Program> _factory = null!;
    private HttpClient _client = null!;

    public Task InitializeAsync()
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
            builder.ConfigureAppConfiguration((_, config) =>
            {
                config.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["ConnectionStrings:DefaultConnection"] = $"Data Source={_dbPath}",
                    ["Jwt:Issuer"] = "ProductMangement.Test",
                    ["Jwt:Audience"] = "ProductMangement.Frontend.Test",
                    ["Jwt:SecretKey"] = "TEST_ONLY_SECRET_KEY_THAT_IS_AT_LEAST_32_CHARS!",
                    ["Jwt:AccessTokenMinutes"] = "30",
                });
            });
        });

        _client = _factory.CreateClient();
        return Task.CompletedTask;
    }

    public async Task DisposeAsync()
    {
        _client.Dispose();
        await _factory.DisposeAsync();
        if (File.Exists(_dbPath))
        {
            try
            {
                File.Delete(_dbPath);
            }
            catch
            {
                // Ignore transient SQLite file lock on teardown.
            }
        }
    }

    [Fact]
    public async Task Login_WithSeededCredentials_ReturnsJwtAndUserProfile()
    {
        var response = await _client.PostAsJsonAsync(
            "/api/auth/login",
            new LoginRequest("admin", "Admin@123")
        );

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var auth = await response.Content.ReadFromJsonAsync<AuthResponse>();
        Assert.NotNull(auth);
        Assert.False(string.IsNullOrWhiteSpace(auth.AccessToken));
        Assert.Equal("Bearer", auth.TokenType);
        Assert.Equal("admin", auth.User.Username);
        Assert.Equal("Admin", auth.User.Role);
    }

    [Fact]
    public async Task Login_WithInvalidPassword_ReturnsUnauthorized()
    {
        var response = await _client.PostAsJsonAsync(
            "/api/auth/login",
            new LoginRequest("admin", "WrongPassword!")
        );

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Me_WithoutToken_ReturnsUnauthorized()
    {
        var response = await _client.GetAsync("/api/auth/me");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Me_WithValidJwtToken_ReturnsCurrentUserProfile()
    {
        var loginResponse = await _client.PostAsJsonAsync(
            "/api/auth/login",
            new LoginRequest("demo", "Demo@123")
        );
        loginResponse.EnsureSuccessStatusCode();
        var auth = (await loginResponse.Content.ReadFromJsonAsync<AuthResponse>())!;

        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/auth/me");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", auth.AccessToken);

        var meResponse = await _client.SendAsync(request);
        Assert.Equal(HttpStatusCode.OK, meResponse.StatusCode);

        var profile = await meResponse.Content.ReadFromJsonAsync<UserProfileDto>();
        Assert.NotNull(profile);
        Assert.Equal("demo", profile.Username);
        Assert.Equal("User", profile.Role);
    }

    [Fact]
    public async Task Register_CreatesUserAndRejectsDuplicateUsername()
    {
        var registerResponse = await _client.PostAsJsonAsync(
            "/api/auth/register",
            new RegisterRequest("alex_pm", "Secret@123", "alex@example.com")
        );

        Assert.Equal(HttpStatusCode.Created, registerResponse.StatusCode);

        var auth = await registerResponse.Content.ReadFromJsonAsync<AuthResponse>();
        Assert.NotNull(auth);
        Assert.Equal("alex_pm", auth.User.Username);
        Assert.False(string.IsNullOrWhiteSpace(auth.AccessToken));

        var duplicateResponse = await _client.PostAsJsonAsync(
            "/api/auth/register",
            new RegisterRequest("ALEX_PM", "Another@123", null)
        );

        Assert.Equal(HttpStatusCode.Conflict, duplicateResponse.StatusCode);
    }

    [Fact]
    public async Task Users_WithoutToken_ReturnsUnauthorized()
    {
        var response = await _client.GetAsync("/api/users");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Users_WithValidJwtToken_ReturnsSeededUsers()
    {
        var loginResponse = await _client.PostAsJsonAsync(
            "/api/auth/login",
            new LoginRequest("admin", "Admin@123")
        );
        loginResponse.EnsureSuccessStatusCode();
        var auth = (await loginResponse.Content.ReadFromJsonAsync<AuthResponse>())!;

        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/users");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", auth.AccessToken);

        var usersResponse = await _client.SendAsync(request);
        Assert.Equal(HttpStatusCode.OK, usersResponse.StatusCode);

        var users = await usersResponse.Content.ReadFromJsonAsync<List<UserListItemDto>>();
        Assert.NotNull(users);
        Assert.Contains(users, u => u.Username == "admin" && u.Role == "Admin");
        Assert.Contains(users, u => u.Username == "demo" && u.Role == "User");
    }
}
