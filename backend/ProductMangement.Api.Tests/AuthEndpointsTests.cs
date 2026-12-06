using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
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

    [Fact]
    public async Task OpenApi_InDevelopment_IncludesBearerSecuritySchemeAndPaths()
    {
        var response = await _client.GetAsync("/openapi/v1.json");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var root = doc.RootElement;

        var paths = root.GetProperty("paths");
        var pathKeys = paths.EnumerateObject().Select(p => p.Name).ToList();
        Assert.Contains(pathKeys, p => string.Equals(p, "/api/auth/login", StringComparison.OrdinalIgnoreCase));
        Assert.Contains(pathKeys, p => string.Equals(p, "/api/auth/register", StringComparison.OrdinalIgnoreCase));
        Assert.Contains(pathKeys, p => string.Equals(p, "/api/auth/me", StringComparison.OrdinalIgnoreCase));
        Assert.Contains(pathKeys, p => string.Equals(p, "/api/users", StringComparison.OrdinalIgnoreCase));

        var bearerScheme = root
            .GetProperty("components")
            .GetProperty("securitySchemes")
            .GetProperty("Bearer");
        Assert.Equal("http", bearerScheme.GetProperty("type").GetString());
        Assert.Equal("bearer", bearerScheme.GetProperty("scheme").GetString());

        var mePath = paths.EnumerateObject()
            .First(p => string.Equals(p.Name, "/api/auth/me", StringComparison.OrdinalIgnoreCase))
            .Value;
        Assert.True(mePath.GetProperty("get").TryGetProperty("security", out _));

        var loginPath = paths.EnumerateObject()
            .First(p => string.Equals(p.Name, "/api/auth/login", StringComparison.OrdinalIgnoreCase))
            .Value;
        Assert.False(loginPath.GetProperty("post").TryGetProperty("security", out _));
    }

    [Fact]
    public async Task SwaggerUi_InDevelopment_ReturnsSwaggerHtmlAndConfig()
    {
        var htmlResponse = await _client.GetAsync("/swagger/index.html");

        Assert.Equal(HttpStatusCode.OK, htmlResponse.StatusCode);
        Assert.Equal("text/html", htmlResponse.Content.Headers.ContentType?.MediaType);

        var html = await htmlResponse.Content.ReadAsStringAsync();
        Assert.Contains("ProductMangement API - Swagger UI", html);
        Assert.Contains("swagger-ui", html);

        var indexJsResponse = await _client.GetAsync("/swagger/index.js");

        Assert.Equal(HttpStatusCode.OK, indexJsResponse.StatusCode);
        var indexJs = await indexJsResponse.Content.ReadAsStringAsync();
        Assert.Contains("/openapi/v1.json", indexJs);
        Assert.Contains("persistAuthorization", indexJs);
    }
}
