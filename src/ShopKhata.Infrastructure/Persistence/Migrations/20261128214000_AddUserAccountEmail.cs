using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ShopKhata.Infrastructure.Persistence.Migrations;

[DbContext(typeof(ShopKhataDbContext))]
[Migration("20261128214000_AddUserAccountEmail")]
public sealed class AddUserAccountEmail : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "Email",
            table: "UserAccounts",
            type: "nvarchar(254)",
            maxLength: 254,
            nullable: true);

        migrationBuilder.CreateIndex(
            name: "IX_UserAccounts_Email",
            table: "UserAccounts",
            column: "Email",
            unique: true,
            filter: "[Email] IS NOT NULL");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropIndex(
            name: "IX_UserAccounts_Email",
            table: "UserAccounts");

        migrationBuilder.DropColumn(
            name: "Email",
            table: "UserAccounts");
    }
}
