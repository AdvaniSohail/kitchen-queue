# Kitchen Queue

A small restaurant workflow app for handing orders from the counter to the kitchen. Staff can see the same queue while permissions match the work they do.

## Try the public demo

The home page offers two no-login workspaces that share fictional tickets in the current browser tab:

- **See counter-side demo** opens the service board for creating tickets with dishes, quantities, and kitchen notes.
- **See admin-side demo** opens the Kitchen Dashboard. It shows recent arrivals, order counts, a completed order value chart with weekly, monthly, and yearly views, and best-selling dishes. Open **Orders** to start preparing a ticket, mark it ready, or complete it.

Create a ticket at the counter, then use **Demo home** to enter the admin side and find it under **Recent arrivals**. Completing tickets for dishes from the sample menu updates the sales charts. These figures represent sample order value. The demo does not track payments or assign prices to custom dishes. **Reset demo** restores the fictional data. Preview actions stay in the browser. Both demo links can be opened in separate tabs, each with its own sample queue.

**Staff sign-in** opens the JWT-backed workspace when enabled. Kitchen staff can see current order counts and arrivals, with automatic refresh every ten seconds while the tab is active. Staff orders do not record prices or payments, so sales charts are available in the sample demo.

## Features

- Counter staff create orders. Kitchen staff move orders from Queued to Preparing, Ready, and Completed.
- Both roles can view the queue. The app rejects stale updates so two kitchen staff cannot accidentally advance the same order twice.
- The responsive web interface uses HTML, CSS, and JavaScript with an ASP.NET Core MVC controller API.

## Architecture

| Layer | Responsibility |
|---|---|
| **Web** | The interface, HTTP controllers, JWT configuration, and active-staff authorization filter. |
| **Application** | Order models, validation, transition rules, staff roles, and storage interfaces. It has no database or web dependency. |
| **Infrastructure** | Parameterized SQL Server queries, conditional updates, demo account verification, and an in-memory repository for the optional local review mode. |

A browser action reaches an API controller. The controller authorizes the request and calls the order service. The service applies the workflow rules and saves through the repository interface. The SQL Server repository uses Microsoft.Data.SqlClient.

## Authentication and security

- Sign-in exchanges application credentials for a signed JWT. The browser sends it in the `Authorization: Bearer` header and keeps it in memory until sign-out or reload.
- ASP.NET Core's JWT bearer handler validates the HS256 signature, issuer, audience, and 20-minute expiry. The role claim gates API actions, and an MVC authorization filter verifies the signed-in account is still active and its role still matches.
- Demo account passwords are hashed in memory with individually salted PBKDF2-SHA256. Login attempts are rate-limited per IP. Sign-out clears the browser's token. An issued token expires naturally after 20 minutes.
- SQL commands use parameters. Deploy behind HTTPS with a trusted certificate and use a separate, least-privilege database identity.

## Run with SQL Server

Requires the .NET 10 SDK and a SQL Server database created for this demo. Run [database/schema.sql](database/schema.sql) once as a database administrator. Give the app identity read, insert, and update permissions on the Orders table.

The configuration key is `ConnectionStrings:KitchenQueue`. Example for an account with SQL Server Windows authentication:

```text
Server=localhost;Database=KitchenQueueDemo;Integrated Security=True;Encrypt=True;TrustServerCertificate=False;
```

Use the real server name, trusted certificate, and locally authorized identity. For SQL authentication, set the full connection string at runtime with your own login details.

```powershell
$env:ConnectionStrings__KitchenQueue = Read-Host 'SQL Server connection string' -MaskInput
$env:Jwt__SigningKey = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
$env:Demo__CounterPassword = Read-Host 'Password for counter (at least 12 characters)' -MaskInput
$env:Demo__KitchenPassword = Read-Host 'Password for kitchen (at least 12 characters)' -MaskInput
dotnet run --no-launch-profile --urls http://localhost:5081
```

Open http://localhost:5081 and sign in as `counter` or `kitchen` with the corresponding local password. For deployment, provide secrets through your hosting provider and keep the signing key stable across app instances.

### Quick local review without SQL Server

In Visual Studio, select **Kitchen Queue (local review)** and press F5 to try both staff roles against the development-only, in-memory queue. The app generates a temporary JWT key at startup.

The **IIS Express** profile starts the client preview with `Demo__PreviewOnly=true`. It shows the interactive guest board and staff sign-in screen. Staff sign-in is unavailable in this mode, which needs no signing key, account passwords, or SQL Server connection. For full hosting, omit the preview flag and supply the runtime configuration above.


```powershell
$env:ASPNETCORE_ENVIRONMENT = 'Development'
$env:Demo__UseInMemory = 'true'
dotnet run --no-launch-profile --urls http://localhost:5081
```

Local review accounts are `counter` with `Counter!123`, and `kitchen` with `Kitchen!123`. They apply only when Development and the in-memory flag are both set. This mode resets orders on restart. The SQL Server version persists them. This is a portfolio demo with two configured staff accounts and no account-management screen.
