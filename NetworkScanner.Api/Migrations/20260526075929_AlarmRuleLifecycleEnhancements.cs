using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace NetworkScanner.Api.Migrations
{
    /// <inheritdoc />
    public partial class AlarmRuleLifecycleEnhancements : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "AcknowledgedBy",
                table: "AlarmEvents",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Note",
                table: "AlarmEvents",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ResolvedBy",
                table: "AlarmEvents",
                type: "TEXT",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "AcknowledgedBy",
                table: "AlarmEvents");

            migrationBuilder.DropColumn(
                name: "Note",
                table: "AlarmEvents");

            migrationBuilder.DropColumn(
                name: "ResolvedBy",
                table: "AlarmEvents");
        }
    }
}
