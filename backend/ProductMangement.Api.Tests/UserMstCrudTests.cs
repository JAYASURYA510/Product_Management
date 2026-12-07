using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using ProductMangement.Api.Contracts;

namespace ProductMangement.Api.Tests;

public sealed class UserMstCrudTests : IAsyncLifetime
{
    private readonly string _dbPath = Path.Combine(
        Path.GetTempPath(),
        $"pm-user-crud-test-{Guid.NewGuid():N}.db"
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
    public async Task FullCrud_CreatesUpdatesDeletesUser_AndLoginVerifiesAgainstUserMst()
    {
        var token = await LoginAsAdminAsync();
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        // Create
        var createRequest = new CreateUserRequest(
            Username: "john_doe",
            Password: "John@1234",
            FullName: "John Doe",
            PhoneNo: "9876543210",
            EmailId: "john@example.com",
            Role: 2
        );
        var createResponse = await _client.PostAsJsonAsync("/api/user", createRequest);
        Assert.Equal(HttpStatusCode.Created, createResponse.StatusCode);

        var created = await createResponse.Content.ReadFromJsonAsync<UserResponseDto>();
        Assert.NotNull(created);
        Assert.True(created.Id > 0);
        Assert.Equal("john_doe", created.Username);
        Assert.Equal("John Doe", created.FullName);
        Assert.Equal("9876543210", created.PhoneNo);
        Assert.Equal("john@example.com", created.EmailId);
        Assert.Equal(2, created.Role);
        Assert.Equal("User", created.RoleName);
        Assert.NotNull(created.CreatedBy);

        // Verify login with newly created user_mst record
        var unauthenticatedClient = _factory.CreateClient();
        var userLoginResponse = await unauthenticatedClient.PostAsJsonAsync(
            "/api/auth/login",
            new LoginRequest("john_doe", "John@1234")
        );
        Assert.Equal(HttpStatusCode.OK, userLoginResponse.StatusCode);
        var userAuth = await userLoginResponse.Content.ReadFromJsonAsync<AuthResponse>();
        Assert.NotNull(userAuth);
        Assert.Equal("john_doe", userAuth.User.Username);
        Assert.Equal("User", userAuth.User.Role);

        // Read all & Read by id
        var getAllResponse = await _client.GetAsync("/api/user");
        Assert.Equal(HttpStatusCode.OK, getAllResponse.StatusCode);
        var allUsers = await getAllResponse.Content.ReadFromJsonAsync<List<UserResponseDto>>();
        Assert.NotNull(allUsers);
        Assert.Contains(allUsers, u => u.Id == created.Id && u.Username == "john_doe");

        var getByIdResponse = await _client.GetAsync($"/api/user/{created.Id}");
        Assert.Equal(HttpStatusCode.OK, getByIdResponse.StatusCode);

        // Update (including new password)
        var updateRequest = new UpdateUserRequest(
            Username: "john_doe_updated",
            FullName: "Johnathan Doe",
            Password: "NewJohn@1234",
            PhoneNo: "9123456780",
            EmailId: "john.updated@example.com",
            Role: 1
        );
        var updateResponse = await _client.PutAsJsonAsync($"/api/user/{created.Id}", updateRequest);
        Assert.Equal(HttpStatusCode.OK, updateResponse.StatusCode);

        var updated = await updateResponse.Content.ReadFromJsonAsync<UserResponseDto>();
        Assert.NotNull(updated);
        Assert.Equal("john_doe_updated", updated.Username);
        Assert.Equal("Johnathan Doe", updated.FullName);
        Assert.Equal(1, updated.Role);
        Assert.Equal("Admin", updated.RoleName);
        Assert.NotNull(updated.UpdatedBy);
        Assert.NotNull(updated.UpdatedDate);

        // Login with updated password succeeds; old password fails
        var oldLogin = await unauthenticatedClient.PostAsJsonAsync(
            "/api/auth/login",
            new LoginRequest("john_doe_updated", "John@1234")
        );
        Assert.Equal(HttpStatusCode.Unauthorized, oldLogin.StatusCode);

        var newLogin = await unauthenticatedClient.PostAsJsonAsync(
            "/api/auth/login",
            new LoginRequest("john_doe_updated", "NewJohn@1234")
        );
        Assert.Equal(HttpStatusCode.OK, newLogin.StatusCode);

        // Delete
        var deleteResponse = await _client.DeleteAsync($"/api/user/{created.Id}");
        Assert.Equal(HttpStatusCode.NoContent, deleteResponse.StatusCode);

        var afterDeleteGet = await _client.GetAsync($"/api/user/{created.Id}");
        Assert.Equal(HttpStatusCode.NotFound, afterDeleteGet.StatusCode);
    }

    [Fact]
    public async Task Create_WithNonExistentRole_ReturnsBadRequest()
    {
        var token = await LoginAsAdminAsync();
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var response = await _client.PostAsJsonAsync(
            "/api/user",
            new CreateUserRequest("invalid_role_user", "Secret@123", "Invalid Role", Role: 999)
        );

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    private async Task<string> LoginAsAdminAsync()
    {
        var response = await _client.PostAsJsonAsync(
            "/api/auth/login",
            new LoginRequest("admin", "Admin@123")
        );
        response.EnsureSuccessStatusCode();
        var auth = await response.Content.ReadFromJsonAsync<AuthResponse>();
        return auth!.AccessToken;
    }
}
