using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ShopKhata.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddPaymentOperationIdempotency : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "OperationId",
                table: "Payments",
                type: "nvarchar(80)",
                maxLength: 80,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Payments_ShopId_OperationId",
                table: "Payments",
                columns: new[] { "ShopId", "OperationId" },
                unique: true,
                filter: "[OperationId] IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Payments_ShopId_OperationId",
                table: "Payments");

            migrationBuilder.DropColumn(
                name: "OperationId",
                table: "Payments");
        }
    }
}
