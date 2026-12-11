using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace Dontus.Operations.Infrastructure.Migrations;

/// <summary>
/// Desenvolvimento passa a ser uma tarefa: a tarefa enviada pelo coordenador de TI guarda a coluna
/// do dev board em que está e a versão a que pertence.
/// </summary>
[DbContext(typeof(OperationsDbContext))]
[Migration("20261130000000_DevelopmentAsTask")]
public sealed class DevelopmentAsTask : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(name: "DevelopmentStage", table: "corporate_tasks", type: "character varying(80)", maxLength: 80, nullable: false, defaultValue: "");
        migrationBuilder.AddColumn<Guid>(name: "DevelopmentVersionId", table: "corporate_tasks", type: "uuid", nullable: true);
        migrationBuilder.CreateIndex(name: "IX_corporate_tasks_DevelopmentVersionId", table: "corporate_tasks", column: "DevelopmentVersionId");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropIndex(name: "IX_corporate_tasks_DevelopmentVersionId", table: "corporate_tasks");
        migrationBuilder.DropColumn(name: "DevelopmentVersionId", table: "corporate_tasks");
        migrationBuilder.DropColumn(name: "DevelopmentStage", table: "corporate_tasks");
    }
}
