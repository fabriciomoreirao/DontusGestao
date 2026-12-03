export function commissionFixture(count = 200) {
  const id = (n) => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
  const employees = Array.from({ length: 12 }, (_, n) => ({
    id: id(n + 1),
    displayName: `Pessoa ${n}`,
    email: `p${n}@example.test`,
    departmentName: "Comercial",
    departmentNames: ["Comercial"],
    active: true,
  }));
  const customers = Array.from({ length: count }, (_, n) => ({
    id: id(10000 + n),
    trade_name: `Cliente ${n}`,
    legal_name: `Razao ${n}`,
    status: n % 17 === 0 ? "Inativo" : "Cliente",
    document_masked: String(20000 + n),
    monthly_revenue_cents: 10000,
  }));
  const catalogs = employees.flatMap((employee) =>
    ["commercial", "cs", "lia"].map((scope) => ({
      id: id(40000 + catalogsIndex(employee, scope)),
      catalog: "commissionRule",
      name: scope + employee.displayName,
      active: true,
      description: JSON.stringify({
        kind: "commissionRule",
        scope,
        employeeId: employee.id,
        employeeName: employee.displayName,
        product: "*",
        type: "percentage",
        value: 10,
        salesTiers: [{ minCents: 0, maxCents: null, percentage: 10 }],
      }),
    })),
  );
  const allItems = [];
  for (let n = 0; n < count; n++) {
    const employee = employees[n % employees.length],
      customer = customers[n];
    const sourceModule = n % 3 === 0 ? "commercial" : n % 3 === 1 ? "cs" : "lia";
    const detail =
      sourceModule === "commercial"
        ? {
            kind: "commercialLead",
            stage: "Ganho",
            wonAt: "2026-12-01T12:00:00Z",
            seller: employee.displayName,
            products: [{ product: "Dontus", quantity: 1, unitValue: 100 }],
          }
        : {
            kind: sourceModule === "cs" ? "csJourney" : "liaJourney",
            phase: "tracking",
            trackingStartedAt: "2026-12-01",
            startDate: "2026-12-01",
            clientId: customer.document_masked,
            features: ["Agenda"],
            featureBase: ["Agenda"],
            sourceLeadId: "",
          };
    const source = {
      id: id(100000 + n),
      module: sourceModule,
      record_type:
        sourceModule === "commercial" ? "Lead comercial" : "Acompanhamento",
      title: customer.trade_name,
      customer_id: customer.id,
      customer_name: customer.trade_name,
      owner: employee.displayName,
      team: "Comercial",
      status: sourceModule === "commercial" ? "Ganho" : "Em acompanhamento",
      amount_cents: 10000,
      description: JSON.stringify(detail),
      version: 1,
      created_at: "2026-12-01T12:00:00Z",
      updated_at: "2026-12-01T12:00:00Z",
    };
    allItems.push(source);
    if (n % 2 === 0)
      allItems.push({
        ...source,
        id: id(200000 + n),
        module: "commissions",
        status: "Pendente",
        description: JSON.stringify({
          kind: "commissionRecord",
          sourceId: source.id,
          sourceKey: source.id,
          scope: sourceModule,
          competence: "2026-12",
          employeeId: employee.id,
          employeeName: employee.displayName,
          employeePhoto: "",
          customerName: customer.trade_name,
          product: "Dontus",
          saleValueCents: 10000,
          commissionCents: 0,
          decision: "pending",
          score: sourceModule === "cs" ? 100 : null,
        }),
      });
    allItems.push({
      ...source,
      id: id(300000 + n),
      module: "tasks",
      description: "Tarefa sem relação com comissões.",
    });
  }
  return {
    allItems,
    customers,
    employees,
    catalogs,
    scope: "commercial",
    competence: "2026-12",
  };
  function catalogsIndex(employee, scope) {
    return (
      employees.indexOf(employee) * 3 +
      ["commercial", "cs", "lia"].indexOf(scope)
    );
  }
}
