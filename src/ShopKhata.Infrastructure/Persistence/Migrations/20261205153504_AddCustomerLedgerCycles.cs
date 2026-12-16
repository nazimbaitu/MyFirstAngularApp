using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ShopKhata.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddCustomerLedgerCycles : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "CustomerLedgerCycles",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ShopId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    CustomerId = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    CycleNumber = table.Column<int>(type: "int", nullable: false),
                    StartedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    ClosedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: true),
                    OpeningBalance = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: false),
                    ClosingBalance = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: true),
                    BalanceDisposition = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CustomerLedgerCycles", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CustomerLedgerCycles_Customers_CustomerId",
                        column: x => x.CustomerId,
                        principalTable: "Customers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_CustomerLedgerCycles_Shops_ShopId",
                        column: x => x.ShopId,
                        principalTable: "Shops",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.Sql("""
                INSERT INTO dbo.CustomerLedgerCycles
                    (Id, ShopId, CustomerId, CycleNumber, StartedAtUtc, OpeningBalance, CreatedAtUtc, UpdatedAtUtc)
                SELECT NEWID(), customer.ShopId, customer.Id, 1, customer.CreatedAtUtc,
                    customer.OpeningBalance, customer.CreatedAtUtc, customer.UpdatedAtUtc
                FROM dbo.Customers AS customer;
                """);

            migrationBuilder.AddColumn<Guid>(
                name: "LedgerCycleId",
                table: "Transactions",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "LedgerCycleId",
                table: "Payments",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.Sql("""
                UPDATE transactionRecord
                SET LedgerCycleId = cycle.Id
                FROM dbo.Transactions AS transactionRecord
                INNER JOIN dbo.CustomerLedgerCycles AS cycle
                    ON cycle.ShopId = transactionRecord.ShopId
                    AND cycle.CustomerId = transactionRecord.CustomerId
                    AND cycle.CycleNumber = 1;

                UPDATE paymentRecord
                SET LedgerCycleId = cycle.Id
                FROM dbo.Payments AS paymentRecord
                INNER JOIN dbo.CustomerLedgerCycles AS cycle
                    ON cycle.ShopId = paymentRecord.ShopId
                    AND cycle.CustomerId = paymentRecord.CustomerId
                    AND cycle.CycleNumber = 1;
                """);

            migrationBuilder.AlterColumn<Guid>(
                name: "LedgerCycleId",
                table: "Transactions",
                type: "uniqueidentifier",
                nullable: false,
                oldClrType: typeof(Guid),
                oldType: "uniqueidentifier",
                oldNullable: true);

            migrationBuilder.AlterColumn<Guid>(
                name: "LedgerCycleId",
                table: "Payments",
                type: "uniqueidentifier",
                nullable: false,
                oldClrType: typeof(Guid),
                oldType: "uniqueidentifier",
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Transactions_LedgerCycleId",
                table: "Transactions",
                column: "LedgerCycleId");

            migrationBuilder.CreateIndex(
                name: "IX_Payments_LedgerCycleId",
                table: "Payments",
                column: "LedgerCycleId");

            migrationBuilder.CreateIndex(
                name: "IX_CustomerLedgerCycles_CustomerId",
                table: "CustomerLedgerCycles",
                column: "CustomerId");

            migrationBuilder.CreateIndex(
                name: "IX_CustomerLedgerCycles_ShopId_CustomerId",
                table: "CustomerLedgerCycles",
                columns: new[] { "ShopId", "CustomerId" },
                unique: true,
                filter: "[ClosedAtUtc] IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_CustomerLedgerCycles_ShopId_CustomerId_CycleNumber",
                table: "CustomerLedgerCycles",
                columns: new[] { "ShopId", "CustomerId", "CycleNumber" },
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_Payments_CustomerLedgerCycles_LedgerCycleId",
                table: "Payments",
                column: "LedgerCycleId",
                principalTable: "CustomerLedgerCycles",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_Transactions_CustomerLedgerCycles_LedgerCycleId",
                table: "Transactions",
                column: "LedgerCycleId",
                principalTable: "CustomerLedgerCycles",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Payments_CustomerLedgerCycles_LedgerCycleId",
                table: "Payments");

            migrationBuilder.DropForeignKey(
                name: "FK_Transactions_CustomerLedgerCycles_LedgerCycleId",
                table: "Transactions");

            migrationBuilder.DropIndex(
                name: "IX_Transactions_LedgerCycleId",
                table: "Transactions");

            migrationBuilder.DropIndex(
                name: "IX_Payments_LedgerCycleId",
                table: "Payments");

            migrationBuilder.DropColumn(
                name: "LedgerCycleId",
                table: "Transactions");

            migrationBuilder.DropColumn(
                name: "LedgerCycleId",
                table: "Payments");

            migrationBuilder.DropTable(
                name: "CustomerLedgerCycles");
        }
    }
}
