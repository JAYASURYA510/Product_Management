# ProductMangement

Full-stack application with separate `frontend/` (Angular 21) and `backend/` (.NET 9 Web API with JWT authentication) folders.

## Project Structure

- `frontend/` — Angular 21 application (login UI, `AuthService`, JWT `authInterceptor`, and `/api` dev proxy).
- `backend/` — .NET 9 solution (`ProductMangement.sln`) containing:
  - `ProductMangement.Api/` — ASP.NET Core Web API with JWT Bearer authentication, EF Core SQLite, and `/api/auth/*` endpoints.
  - `ProductMangement.Api.Tests/` — xUnit integration tests using `WebApplicationFactory`.

## Backend (.NET 9 API)

Run the API from `backend/ProductMangement.Api`:

```powershell
cd backend/ProductMangement.Api
dotnet run
```

The API listens on `http://localhost:5050` (and `https://localhost:7144`) in Development.

### Auth Endpoints

- `POST /api/auth/login` — Authenticates username/password and returns a JWT `accessToken` and user profile.
- `POST /api/auth/register` — Registers a new user and returns a JWT `accessToken`.
- `GET /api/auth/me` — Requires `Authorization: Bearer <token>` and returns the authenticated user profile.

### Seeded Development Accounts

- `admin` / `Admin@123` (Role: `Admin`)
- `demo` / `Demo@123` (Role: `User`)

## Frontend (Angular 21)

Run the Angular dev server from `frontend`:

```powershell
cd frontend
npm start
```

The app runs on `http://localhost:4200` and proxies `/api/*` requests to `http://localhost:5050` via `frontend/proxy.conf.json`.
