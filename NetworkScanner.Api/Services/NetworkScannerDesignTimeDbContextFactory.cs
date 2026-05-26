using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace NetworkScanner.Api.Services;

public sealed class NetworkScannerDesignTimeDbContextFactory : IDesignTimeDbContextFactory<NetworkScannerDbContext>
{
    public NetworkScannerDbContext CreateDbContext(string[] args)
    {
        var optionsBuilder = new DbContextOptionsBuilder<NetworkScannerDbContext>();
        optionsBuilder.UseSqlite("Data Source=networkscanner.design.db;Mode=ReadWriteCreate;Cache=Shared");
        return new NetworkScannerDbContext(optionsBuilder.Options);
    }
}
