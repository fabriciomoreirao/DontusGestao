import { orderedLookup } from "./ordered-lookup.ts";
import { inDateRange } from "./date-range.ts";
import {
  commercialCommissionSource,
  commissionEmployeeKey,
  liaCommissionStages,
  type LiaCommissionStages,
} from "./commission-sources.ts";
import {
  calculateCommission,
  customerSuccessScore,
  isRetentionJourney,
  retentionCommissionRule,
  findCommissionRule,
  journeyCommissionDate,
  normalizeCommissionName,
  parseCommissionRule,
  validSalesTiers,
  type CommissionRule,
} from "./commission-rules.ts";
export type WorkItem = {
  id: string;
  module: string;
  record_type: string;
  title: string;
  customer_id?: string | null;
  customer_name: string;
  owner: string;
  team: string;
  status: string;
  amount_cents: number;
  description: string;
  version: number;
  updated_at: string;
  created_at: string;
};
export type Customer = {
  id: string;
  trade_name: string;
  legal_name: string;
  status: string;
  email?: string;
  phone?: string;
  city?: string;
  state?: string;
  product_version?: string;
  project?: string;
  monthly_revenue_cents?: number;
  document_masked?: string;
};
export type Catalog = {
  id: string;
  catalog: string;
  name: string;
  description: string;
  active: boolean;
};
export type Employee = {
  id: string;
  displayName: string;
  email: string;
  departmentName: string;
  departmentNames: string[];
  photoDataUrl?: string;
  active: boolean;
};
export type User = {
  email: string;
  displayName: string;
  role: string;
  department: string;
  photoDataUrl: string;
};
export type OperationResult = { id?: string } | false;
export type Scope = "commercial" | "cs" | "lia";
export type Decision = "pending" | "approved" | "rejected";
export type Rule = CommissionRule;
export type CommissionRecord = {
  kind: "commissionRecord";
  manual?: boolean;
  manualCommissionCents?: number;
  manualReason?: string;
  manualCustomerCode?: string;
  sourceKey: string;
  sourceId: string;
  scope: Scope;
  competence: string;
  employeeId: string;
  employeeName: string;
  employeePhoto: string;
  customerName: string;
  product: string;
  saleValueCents: number;
  monthlySalesCents?: number;
  commissionOffsetCents?: number;
  liaStages?: LiaCommissionStages;
  score: number | null;
  customerStatus?: string;
  sourceStatus?: string;
  usageStatus?: string;
  responsible?: string;
  sector?: string;
  routedAt?: string;
  commissionCents: number;
  ruleLabel: string;
  decision: Decision;
  reason: string;
  decidedBy: string;
  decidedAt: string;
  viewedAt: string;
  agreedAt: string;
};
export type Row = Omit<
  CommissionRecord,
  | "kind"
  | "commissionCents"
  | "ruleLabel"
  | "decision"
  | "reason"
  | "decidedBy"
  | "decidedAt"
  | "viewedAt"
  | "agreedAt"
> & {
  record?: WorkItem;
  recordDetail?: CommissionRecord;
  proposedCents: number;
  ruleLabel: string;
  ruleFound: boolean;
  needsReview?: boolean;
  appliedRule?: Rule;
};

export const safe = <T>(value: string): T | null => {
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
};
const normalize = normalizeCommissionName;
const scopeLabel = (scope: Scope) =>
  scope === "commercial"
    ? "Comercial"
    : scope === "lia"
      ? "LIA"
      : "Sucesso do Cliente";
const parseRule = parseCommissionRule;
export function parseRecord(value: string) {
  const parsed = safe<Partial<CommissionRecord>>(value);
  return parsed?.kind === "commissionRecord"
    ? ({
        ...parsed,
        score: typeof parsed.score === "number" ? parsed.score : null,
        commissionCents: Number(parsed.commissionCents || 0),
        decision: parsed.decision || "pending",
        reason: parsed.reason || "",
        decidedBy: parsed.decidedBy || "",
        decidedAt: parsed.decidedAt || "",
        viewedAt: parsed.viewedAt || "",
        agreedAt: parsed.agreedAt || "",
      } as CommissionRecord)
    : null;
}
export function commercialProducts(detail: Record<string, unknown>) {
  const products = Array.isArray(detail.products)
    ? (detail.products as Array<Record<string, unknown>>)
    : [];
  return products.map((product) => ({
    name: String(product.product || product.name || "Produto não informado"),
    quantity: Math.max(1, Number(product.quantity || 1)),
    unit: Number(product.unitValue ?? product.value ?? 0),
  }));
}

export function buildCommissionData({
  allItems,
  customers,
  catalogs,
  employees,
  scope,
  competence,
}: {
  allItems: WorkItem[];
  customers: Customer[];
  catalogs: Catalog[];
  employees: Employee[];
  scope: Scope;
  competence: string;
}) {
  const itemById = new Map(allItems.map((item) => [item.id, item]));
  const customerLookup = orderedLookup(customers, (customer) => [
    "id:" + customer.id,
    "name:" + normalize(customer.trade_name),
    "name:" + normalize(customer.legal_name),
    ...(typeof customer.document_masked === "string"
      ? ["document:" + customer.document_masked]
      : []),
  ]);
  const customerFor = (item: WorkItem, clientId = "") =>
    customerLookup([
      "id:" + item.customer_id,
      "name:" + normalize(item.customer_name),
      ...(clientId ? ["id:" + clientId, "document:" + clientId] : []),
    ]);
  const employeeLookup = orderedLookup(employees, (employee) => [
    normalize(employee.displayName),
  ]);
  const activeEmployeeLookup = orderedLookup(
    employees.filter((employee) => employee.active),
    (employee) => [normalize(employee.displayName)],
  );
  const descriptions = new Map<WorkItem, Record<string, unknown>>();
  const detailFor = (item: WorkItem) => {
    if (!descriptions.has(item))
      descriptions.set(
        item,
        safe<Record<string, unknown>>(item.description) || {},
      );
    return descriptions.get(item)!;
  };
  const sales = new Map<
    WorkItem,
    ReturnType<typeof commercialCommissionSource>
  >();
  const saleFor = (item: WorkItem) => {
    if (!sales.has(item))
      sales.set(item, commercialCommissionSource(item, catalogs));
    return sales.get(item)!;
  };
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const defaultBase = catalogs
    .filter(
      (entry) =>
        entry.active &&
        (entry.catalog === "csFeatureBase" ||
          (["csFeature", "csFeatureActive", "csFeaturePlus"].includes(
            entry.catalog,
          ) &&
            safe<{ featureBase?: boolean }>(entry.description)?.featureBase ===
              true)),
    )
    .map((entry) => entry.name);
  const commissionEligible = (item: WorkItem) => {
    const customer = customerFor(item);
    const state = `${item.status} ${customer?.status || ""}`;
    return (
      /cancel/i.test(state) ||
      !/inativ|deslig|perdid|sem sucesso|não convertido|nao convertido/i.test(
        state,
      )
    );
  };
  const items = allItems.filter(
    (item) =>
      item.module === "commissions" ||
      (["commercial", "cs", "lia"].includes(item.module) &&
        commissionEligible(item)),
  );
  const activeEmployees = employees.filter((employee) => employee.active);
  const rules = catalogs
    .filter((entry) => entry.active && entry.catalog === "commissionRule")
    .map((entry) => ({ entry, rule: parseRule(entry.description) }))
    .filter(
      (entry): entry is { entry: Catalog; rule: Rule } =>
        entry.entry.active &&
        entry.entry.catalog === "commissionRule" &&
        Boolean(entry.rule),
    )
    .filter(
      ({ rule }) =>
        rule.scope === "cs" ||
        (rule.type === "percentage" &&
          (rule.scope !== "commercial" || validSalesTiers(rule.salesTiers))),
    );
  const records = items
    .filter((item) => item.module === "commissions")
    .map((item) => ({ item, detail: parseRecord(item.description) }))
    .filter((entry): entry is { item: WorkItem; detail: CommissionRecord } =>
      Boolean(entry.detail),
    )
    .filter((entry) => {
      const source = itemById.get(entry.detail.sourceId);
      if (source) return commissionEligible(source);
      const customer = customerLookup([
        "name:" + normalize(entry.detail.customerName),
      ]);
      const state = `${entry.detail.sourceStatus || ""} ${entry.detail.customerStatus || ""} ${customer?.status || ""}`;
      return (
        /cancel/i.test(state) ||
        !/inativ|deslig|perdid|sem sucesso|não convertido|nao convertido/i.test(
          state,
        )
      );
    })
    .flatMap((entry) => {
      if (
        entry.detail.scope === "commercial" &&
        !entry.detail.manual &&
        entry.detail.decision === "pending"
      ) {
        const source = itemById.get(entry.detail.sourceId);
        const sale = source ? saleFor(source) : null;
        return sale
          ? [
              {
                ...entry,
                detail: { ...entry.detail, competence: sale.day.slice(0, 7) },
              },
            ]
          : [];
      }
      if (
        entry.detail.manual ||
        ["approved", "rejected"].includes(entry.detail.decision) ||
        !["cs", "lia"].includes(entry.detail.scope)
      )
        return [entry];
      const source = itemById.get(entry.detail.sourceId);
      if (!source) return [entry];
      const start = journeyCommissionDate(
        entry.detail.scope as "cs" | "lia",
        detailFor(source),
        source.created_at,
      );
      return start
        ? [
            {
              ...entry,
              detail: { ...entry.detail, competence: start.slice(0, 7) },
            },
          ]
        : [];
    });
  const savedRecords = new Map<string, (typeof records)[number]>();
  const legacySources = new Set<string>(),
    decidedSources = new Set<string>();
  for (const entry of records) {
    const detail = entry.detail,
      key = JSON.stringify([detail.scope, detail.sourceKey, detail.competence]);
    if (!savedRecords.has(key)) savedRecords.set(key, entry);
    if (detail.sourceKey.startsWith(detail.sourceId + ":"))
      legacySources.add(JSON.stringify([detail.scope, detail.sourceId]));
    if (["approved", "rejected"].includes(detail.decision))
      decidedSources.add(JSON.stringify([detail.scope, detail.sourceKey]));
  }
  const monthlySales = new Map<string, number>();
  const monthlyOffsets = new Map<string, number>();
  [...items]
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .forEach((item) => {
      const sale = saleFor(item);
      if (!sale) return;
      const seller = sale.seller || item.owner;
      const employee = employeeLookup([normalize(seller)]);
      const key =
        sale.day.slice(0, 7) +
        ":" +
        commissionEmployeeKey(employee?.id || "", seller);
      monthlyOffsets.set(item.id, monthlySales.get(key) || 0);
      monthlySales.set(key, (monthlySales.get(key) || 0) + sale.valueCents);
    });
  const sourceRows = (() => {
    const rows: Array<
      Omit<
        Row,
        "proposedCents" | "ruleLabel" | "ruleFound" | "record" | "recordDetail"
      >
    > = [];
    if (scope === "commercial")
      items.forEach((item) => {
        const sale = saleFor(item);
        if (!sale || !inDateRange(sale.day, competence)) return;
        const detail = detailFor(item);
        const seller = sale.seller || item.owner || "Não atribuído";
        const employee = employeeLookup([normalize(seller)]);
        const customer = customerFor(item);
        const base = {
          sourceId: item.id,
          scope: "commercial" as const,
          competence: sale.day.slice(0, 7),
          employeeId: employee?.id || "",
          employeeName: seller,
          employeePhoto: employee?.photoDataUrl || "",
          customerName: String(
            detail.name || detail.customer || item.customer_name || item.title,
          ),
          score: null,
          customerStatus: customer?.status || "Lead",
          sourceStatus: String(detail.stage || item.status),
          usageStatus: String(detail.retentionStatus || "Não informado"),
          responsible: seller,
          sector: item.team || "Comercial",
          routedAt: sale.day + "T00:00:00-03:00",
        };
        if (legacySources.has(JSON.stringify(["commercial", item.id])))
          commercialProducts(detail).forEach((product, index) =>
            rows.push({
              ...base,
              sourceKey: item.id + ":" + index,
              product: product.name,
              saleValueCents: Math.round(product.unit * product.quantity * 100),
            }),
          );
        else
          rows.push({
            ...base,
            sourceKey: item.id,
            product: sale.product,
            saleValueCents: sale.valueCents,
          });
      });
    else
      items
        .filter((item) => item.module === scope)
        .forEach((item) => {
          const detail = detailFor(item);
          if (
            (scope === "cs" && detail.kind !== "csJourney") ||
            (scope === "lia" && detail.kind !== "liaJourney")
          )
            return;
          const commissionStart = journeyCommissionDate(
            scope as "cs" | "lia",
            detail,
            item.created_at,
          );
          if (!commissionStart) return;
          const entryMonth = commissionStart.slice(0, 7);
          if (
            !inDateRange(commissionStart, competence) ||
            commissionStart > today
          )
            return;
          const employee = activeEmployeeLookup([normalize(item.owner)]);
          const source = itemById.get(
            String(detail.sourceLeadId || detail.sourceId || ""),
          );
          const sourceDetail = source ? detailFor(source) : {};
          const customer = customerFor(item, String(detail.clientId || ""));
          const products = commercialProducts(sourceDetail);
          const score =
            scope === "cs" ? customerSuccessScore(detail, defaultBase) : null;
          const base = {
            ...(scope === "lia"
              ? { liaStages: liaCommissionStages(detail, item.status) }
              : {}),
            sourceId: item.id,
            scope,
            competence: entryMonth,
            employeeId: employee?.id || "",
            employeeName: item.owner || "Não atribuído",
            employeePhoto: employee?.photoDataUrl || "",
            customerName: item.customer_name || item.title,
            score,
            customerStatus: customer?.status || "Cliente",
            sourceStatus: String(detail.status || item.status),
            usageStatus:
              scope === "cs"
                ? String(score) + "% de utilização"
                : String(detail.usageStatus || "Aguardando alimentação"),
            responsible: item.owner || "Não atribuído",
            sector: item.team || scopeLabel(scope),
            routedAt: commissionStart + "T00:00:00-03:00",
          };
          if (
            scope === "lia" &&
            products.length &&
            legacySources.has(JSON.stringify(["lia", item.id]))
          )
            products.forEach((product, index) =>
              rows.push({
                ...base,
                sourceKey: item.id + ":" + index,
                product: product.name,
                saleValueCents: Math.round(
                  product.unit * product.quantity * 100,
                ),
              }),
            );
          else
            rows.push({
              ...base,
              sourceKey: item.id,
              product:
                products.map((product) => product.name).join(", ") ||
                item.record_type,
              saleValueCents:
                item.amount_cents ||
                source?.amount_cents ||
                Math.round(
                  products.reduce(
                    (sum, product) =>
                      sum + product.unit * product.quantity * 100,
                    0,
                  ),
                ) ||
                customer?.monthly_revenue_cents ||
                0,
            });
        });
    return rows.filter(
      (row) => !decidedSources.has(JSON.stringify([row.scope, row.sourceKey])),
    );
  })();
  const sourceKeys = new Set(sourceRows.map((row) => row.sourceKey));
  const ruleList = rules.map((entry) => entry.rule);
  const ruleCache = new Map<string, Rule | undefined>();
  const consolidatedRows = [
    ...sourceRows,
    ...records
      .filter(
        (entry) =>
          entry.detail.scope === scope &&
          inDateRange(
            entry.detail.routedAt || entry.detail.competence,
            competence,
          ) &&
          !sourceKeys.has(entry.detail.sourceKey),
      )
      .map(({ detail }) => ({
        sourceKey: detail.sourceKey,
        sourceId: detail.sourceId,
        scope: detail.scope,
        competence: detail.competence,
        employeeId: detail.employeeId,
        employeeName: detail.employeeName,
        employeePhoto: detail.employeePhoto,
        customerName: detail.customerName,
        product: detail.product,
        saleValueCents: detail.saleValueCents,
        liaStages: detail.liaStages,
        score: detail.score,
        customerStatus: detail.customerStatus,
        sourceStatus: detail.sourceStatus,
        usageStatus: detail.usageStatus,
        responsible: detail.responsible,
        sector: detail.sector,
        routedAt: detail.routedAt,
        manual: detail.manual,
        manualCommissionCents: detail.manualCommissionCents,
        manualReason: detail.manualReason,
        manualCustomerCode: detail.manualCustomerCode,
      })),
  ];
  const rows: Row[] = consolidatedRows.map((row) => {
    const saved = savedRecords.get(
      JSON.stringify([scope, row.sourceKey, row.competence]),
    );
    const record = saved?.item;
    const recordDetail = saved?.detail;
    const ruleKey = JSON.stringify([
      scope,
      row.employeeId,
      row.employeeName,
      row.product,
    ]);
    if (!ruleCache.has(ruleKey))
      ruleCache.set(ruleKey, findCommissionRule(ruleList, { ...row, scope }));
    const source = itemById.get(row.sourceId);
    // Retenção do CS é sempre 5% fixos; só a ativação varia pela faixa de score.
    const retention =
      row.scope === "cs" && source && isRetentionJourney(detailFor(source));
    const rule = retention
      ? retentionCommissionRule(ruleCache.get(ruleKey))
      : ruleCache.get(ruleKey);
    const saleValueCents =
      row.scope === "commercial" && !row.manual
        ? row.saleValueCents
        : (recordDetail?.saleValueCents ?? row.saleValueCents);
    const monthlySalesCents =
      monthlySales.get(
        row.competence +
          ":" +
          commissionEmployeeKey(row.employeeId, row.employeeName),
      ) || 0;
    const productIndex = row.sourceKey.includes(":")
      ? Number(row.sourceKey.split(":")[1])
      : 0;
    const productOffset =
      source && productIndex > 0
        ? commercialProducts(detailFor(source))
            .slice(0, productIndex)
            .reduce((sum, p) => sum + Math.round(p.unit * p.quantity * 100), 0)
        : 0;
    const commissionOffsetCents =
      (monthlyOffsets.get(row.sourceId) || 0) + productOffset;
    const calculation = rule
      ? calculateCommission(
          rule,
          saleValueCents,
          row.score,
          monthlySalesCents,
          commissionOffsetCents,
        )
      : null;
    const decided = recordDetail && recordDetail.decision !== "pending";
    const liaSource =
      row.scope === "lia" ? itemById.get(row.sourceId) : undefined;
    const liaStages = liaSource
      ? liaCommissionStages(detailFor(liaSource), liaSource.status)
      : row.liaStages;
    return {
      ...row,
      needsReview:
        row.scope === "commercial" &&
        !row.manual &&
        recordDetail?.decision === "approved" &&
        Boolean(rule?.salesTiers) &&
        calculation?.cents !== recordDetail.commissionCents,
      liaStages,
      saleValueCents,
      monthlySalesCents,
      commissionOffsetCents,
      appliedRule: rule,
      record,
      recordDetail,
      proposedCents: recordDetail?.manual
        ? recordDetail.manualCommissionCents || 0
        : decided
          ? recordDetail.commissionCents
          : (calculation?.cents ?? 0),
      ruleLabel:
        recordDetail?.manual || decided
          ? recordDetail.ruleLabel
          : calculation?.label || "Regra não configurada",
      ruleFound: recordDetail?.manual ? true : Boolean(calculation),
    };
  });
  return { rows, records, activeEmployees };
}
