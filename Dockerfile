FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY NetworkScanner.Api/NetworkScanner.Api.csproj NetworkScanner.Api/
RUN dotnet restore NetworkScanner.Api/NetworkScanner.Api.csproj
COPY . .
RUN dotnet publish NetworkScanner.Api/NetworkScanner.Api.csproj -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app/publish .
RUN mkdir -p /app/data && chown -R $APP_UID:$APP_UID /app
USER $APP_UID
ENV ASPNETCORE_URLS=http://0.0.0.0:8080
ENV ASPNETCORE_ENVIRONMENT=Production
EXPOSE 8080
ENTRYPOINT ["dotnet", "NetworkScanner.Api.dll"]
