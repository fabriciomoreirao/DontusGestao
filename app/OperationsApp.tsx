"use client";
import DateRangeFilter from "@/app/DateRangeFilter";
import { inDateRange, dateRangeLabel } from "@/lib/date-range";
import {
  commercialLeadInPeriod,
  matchesCommercialLeadSearch,
} from "@/lib/commercial-lead-filters";
import { workspaceFileUrl } from "@/lib/workspace-upload";
import {
  DEFAULT_RECRUITMENT_STAGES,
  recruitmentStages,
} from "@/lib/recruitment";

import CustomerSelect from "@/app/CustomerSelect";

import PaginatedItems from "@/app/PaginatedItems";
import RecordOptionsMenu, {
  RecordContextActions,
  RecordCopyLink,
} from "@/app/RecordOptionsMenu";
import RecordPagesProvider from "@/app/RecordPagesProvider";
import { OperationsContextProvider, BaseAccessButton } from "@/app/BaseAccess";
import { recordBaseIdentification } from "@/lib/base-access";
import { mergeRecordPage } from "@/lib/record-pages";

import EnterpriseNetworkInsights from "@/app/EnterpriseNetworkInsights";
import CommentHistory from "@/app/CommentHistory";
import { sendSuggestionFiles } from "@/lib/suggestion-upload";
import PhoneLink, { PhoneInput } from "@/app/PhoneLink";
import RecordDescription from "@/app/RecordDescription";
import CommentInput, { CommentContent } from "@/app/CommentInput";
import {
  crmMonthNumber,
  visibleAfterMonthlyReset,
} from "@/lib/crm-monthly-reset";
import {
  crmLossReasonCatalog,
  crmLossReasons,
  matchesCrmProduct,
} from "@/lib/commercial-crm-options";
import DepartmentApproverFields from "@/app/DepartmentApproverFields";
import SalesCelebration from "@/app/SalesCelebration";
import {
  saleTransition,
  SALE_WON_EVENT,
  isWonSale,
  pendingWinChoice,
} from "@/lib/sales-celebration";
import { useFieldIndicatorAnalysis } from "@/app/FieldIndicatorAnalysis";

import { beginKanbanDrag, readKanbanDrop } from "@/lib/kanban-drag";

import {
  crmResponsible,
  crmResponsibleOptions,
  crmReassignmentOptions,
  isCsEmployee,
  matchesCrmResponsible,
} from "@/lib/crm-responsibles";

import {
  LIA_STAGE_CUSTOM_COLOR,
  LIA_STAGE_ORDER_CATALOG,
  liaContractedPlan,
  liaStageOrderEntry,
  liaStageSettings,
  type LiaStageSettings,
  moveLiaStage,
  orderedLiaStages,
} from "@/lib/lia-journey";
import {
  CANCELLATION_STAGE_CATALOG,
  CANCELLATION_STAGE_ORDER_CATALOG,
  buildCancellationStages,
  cancellationStageOrderEntry,
  moveCancellationStage,
} from "@/lib/cancellation-stages";
import LiaPlanField from "@/app/LiaPlanField";
import {
  directSaleClientId,
  directSaleFollowup,
} from "@/lib/direct-sale-routing";
import SaleObservation from "@/app/SaleObservation";
import UnitObservation from "@/app/UnitObservation";
import PublicRecruitmentPage from "@/app/PublicRecruitmentPage";
import {
  clientRecordQuery,
  resolveClientHistory,
  structuredClientEvolutions,
  consolidateClientEvolutions,
} from "@/lib/client-history";
import {
  ACCESS_DENIED_EVENT,
  OUTSIDE_WORKING_HOURS,
  accessDeniedMessage,
} from "@/lib/access-session";
import EmployeeAccessScheduleEditor, {
  accessScheduleError,
  type EmployeeAccessSchedule,
} from "@/app/EmployeeAccessScheduleEditor";

import { applyChatPresence, type ChatPresence } from "@/lib/chat-presence";
import { sendInternalChatFiles } from "@/lib/internal-chat-upload";
import { mergeInternalChat } from "@/lib/internal-chat-state";
import { sendTaskFiles } from "@/lib/task-upload";
import {
  knownWorkItemVersions,
  mergeOperationsUpdate,
  type OperationsChanges,
} from "@/lib/operations-update";
import { commercialAmountCents } from "@/lib/commercial-analytics";
import { commercialIndicatorFlow } from "@/lib/commercial-indicators";
import { recordSearchText } from "@/lib/record-search";
import KanbanDragSupport from "@/app/KanbanDragSupport";
import CommentEnterSupport from "@/app/CommentEnterSupport";
import TaskPriorityNotice from "@/app/TaskPriorityNotice";
import QueueArrivalNotice from "@/app/QueueArrivalNotice";
import { queueArrivals, QUEUE_ARRIVAL_EVENT } from "@/lib/queue-arrival";
import { chatTypingStore } from "@/lib/chat-typing";
import { chatAlertText } from "@/lib/chat-message-preview";
import {
  waitingQueueNeedsContact,
  waitingQueuePendingInUserSector,
} from "@/lib/waitingQueue";
import {
  playNotificationSound,
  unlockNotificationSound,
} from "@/lib/notification-sound";
import SearchablePeopleSelect from "@/app/SearchablePeopleSelect";

import {
  Building2,
  Layers,
  Tag,
  Ban,
  FileText,
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRightLeft,
  BadgeCheck,
  Bell,
  BriefcaseBusiness,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleDollarSign,
  Columns3,
  Copy,
  ClipboardCheck,
  Clock3,
  Command,
  Database,
  GripVertical,
  Eye,
  EyeOff,
  FileCheck2,
  Headphones,
  ImageIcon,
  LayoutDashboard,
  ExternalLink,
  List,
  ListTodo,
  LockKeyhole,
  Mail,
  Menu,
  MessageCircleMore,
  MessageSquareText,
  MonitorUp,
  Pencil,
  Plus,
  Save,
  Search,
  Send,
  ShieldCheck,
  RotateCcw,
  Settings,
  Sparkles,
  Stethoscope,
  Sun,
  Moon,
  Target,
  Trash2,
  Upload,
  UserPlus,
  UserRound,
  Users,
  UsersRound,
  X,
  XCircle,
} from "lucide-react";
import Image from "next/image";
import WorkspaceExperience, {
  type WorkspaceDestination,
} from "@/app/WorkspaceExperience";
import MoneyInput from "@/app/MoneyInput";
import CheckboxMultiSelect from "@/app/CheckboxMultiSelect";
import { formatMoney, parseMoneyInput } from "@/lib/money";
import useDialogFocus from "@/app/useDialogFocus";
import useRealtimeSync from "@/app/useRealtimeSync";
import {
  normalizeWorkspaceSearch,
  pushWorkspaceHistory,
  readWorkspaceRoute,
  workspaceDestinationKey,
  workspaceRouteUrl,
  type AdminPage,
  type WorkspaceRoute,
} from "@/lib/workspace-navigation";
import {
  buildNotifications,
  newlyReceived,
  ownMutationNotificationIds,
  type AppNotification,
} from "@/lib/notifications";
import NotificationCenter from "@/app/NotificationCenter";
import NotificationsPage from "@/app/NotificationsPage";
import {
  isReminderForToday,
  pendingLinkedReminders,
  type ScheduledReminder,
} from "@/lib/reminder-links";
import {
  crmInactivityDays,
  crmLastInteractionDate,
  showsLastInteractionDate,
  type CrmActivityStage,
} from "@/lib/crm-activity";
import CrmCardActivity from "@/app/CrmCardActivity";
import {
  availableCommercialSlots,
  commercialMinimumDateKey,
  commercialSlotStartsAt,
} from "@/lib/commercial-scheduling";
import useActivityClock from "@/app/useActivityClock";
import DesktopAppControls from "@/app/DesktopAppSupport";
import { showDesktopNotification } from "@/lib/desktop-notifications";
import ChatNotifications, { type ChatAlert } from "@/app/ChatNotifications";
import WhatsAppIncomingNotifications from "@/app/WhatsAppIncomingNotifications";
const WhatsAppAdmin = lazy(() => import("@/app/WhatsAppAdmin"));
import {
  FormEvent,
  lazy,
  startTransition,
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type Ref,
} from "react";
import { createPortal } from "react-dom";
import {
  allowedNextStatuses,
  MODULES,
  PRIORITIES,
  RECORD_TYPES,
  STATE_MACHINES,
  type ModuleKey,
} from "@/lib/domain";
import AgendaStaleAlerts from "@/app/AgendaStaleAlerts";
import TasksModule, {
  CatalogsModule,
  type CatalogSection,
  type TaskModuleData,
} from "@/app/TasksModule";
import type { ChatModuleData } from "@/app/ChatModule";
const ChatModule = lazy(() => import("@/app/ChatModule"));
import {
  selectableAgendaTypes,
  findJourneyAgendaType,
} from "@/lib/agenda-context";
import AgendaModule, {
  AgendaCatalogsModule,
  QuickAgendaCommitmentModal,
  isBrazilianHoliday,
  type AgendaModuleData,
} from "@/app/AgendaModule";
import DiaryModule, { type DiaryModuleData } from "@/app/DiaryModule";
import NotesModule, {
  NoteEditor,
  type EditorState,
  type NotesModuleData,
} from "@/app/NotesModule";
import RemindersModule, {
  ReminderComposerModal,
  ReminderDueModal,
  parseReminder,
} from "@/app/RemindersModule";
import {
  ReminderFilterProvider,
  useReminderFilter,
} from "@/app/ReminderFilters";
import { csCardFlow } from "@/lib/card-links";
import {
  AGENDA_COMPOSER_EVENT,
  CLIENT_ALERT_EVENT,
  CLIENT_CHECKLIST_EVENT,
  CLIENT_RECORD_EVENT,
  REMINDER_COMPOSER_EVENT,
  openAgendaComposer,
  ReminderCardEnhancer,
  type ReminderContext,
} from "@/app/ReminderAction";
import {
  ClientAlertModal,
  ClientChecklistModal,
  parseCustomerAlert,
  parseLinkedChecklist,
} from "@/app/ClientEngagementActions";
import type { InternalChatModuleData } from "@/app/InternalChatModule";
const InternalChatModule = lazy(() => import("@/app/InternalChatModule"));
import SuggestionsModule, {
  SuggestionCatalogsModule,
  type SuggestionModuleData,
} from "@/app/SuggestionsModule";
import NoticesModule, {
  NoticeAttentionModal,
  NoticesAdmin,
  type NoticesModuleData,
} from "@/app/NoticesModule";
const DevelopmentModule = lazy(() => import("@/app/DevelopmentModule"));
import { LiaFormsSettings } from "@/app/LiaForms";
import {
  CandidateDrawer,
  RecruitmentCandidateCard,
} from "@/app/RecruitmentCandidate";
import { LiaJourneyModule } from "@/app/OperationalJourneyModules";
import CustomerSuccessJourneyModule, {
  JourneyDrawer,
  parseJourney,
} from "@/app/CustomerSuccessJourneyModule";
import type { ClientDistribution } from "@/lib/client-distribution";
const CancellationsModule = lazy(() => import("@/app/CancellationsModule"));
const HrManagementModule = lazy(() => import("@/app/HrManagementModule"));
const ServiceRecordsModule = lazy(() => import("@/app/ServiceRecordsModule"));
const MarketingWorkspaceModule = lazy(
  () => import("@/app/MarketingWorkspaceModule"),
);
import WaitingQueueModule, {
  parseWaitingQueue,
  type WaitingQueueDirectory,
} from "@/app/WaitingQueueModule";
import CardLinkEnhancer from "@/app/CardLinkEnhancer";
import PortalDontus, { DispatchModal } from "@/app/PortalDontus";
import ReferralsModule, { ReferralSettingsPage } from "@/app/ReferralsModule";
import EmployeeProfileDrawer from "@/app/EmployeeProfileDrawer";
import MediaUploadField from "@/app/MediaUploadField";
import { catalogFormValue } from "@/lib/catalog-options";
import {
  DontusCustomerEnvironment,
  DontusSupportAccess,
} from "@/app/DontusIntegration";
const CommissionsModule = lazy(() => import("@/app/CommissionsModule"));
const GoalsModule = lazy(() => import("@/app/GoalsModule"));
const workspacePreloaders: Partial<Record<ModuleKey, () => Promise<unknown>>> =
  {
    internalChat: () => import("@/app/InternalChatModule"),
    marketing: () => import("@/app/MarketingWorkspaceModule"),
    cancellations: () => import("@/app/CancellationsModule"),
    hr: () => import("@/app/HrManagementModule"),
    support: () => import("@/app/ServiceRecordsModule"),
    ti: () => import("@/app/DevelopmentModule"),
    chat: () => import("@/app/ChatModule"),
    commissions: () => import("@/app/CommissionsModule"),
    goals: () => import("@/app/GoalsModule"),
  };
const preloadWorkspace = async (module: ModuleKey) => {
  try {
    await workspacePreloaders[module]?.();
  } catch {
    /* Normal module loading will retry. */
  }
};
import { PortalLinksAdmin } from "@/app/PortalLinksModule";
import SatisfactionSurveysModule, {
  PublicSurveyResponsePage,
} from "@/app/SatisfactionSurveysModule";
import {
  EmployeePerformanceCharts,
  SectorIndicatorsBoard,
} from "@/app/TeamPerformanceIndicators";
import IndicatorTabs from "@/app/IndicatorTabs";
import CommercialWinNotificationModal from "@/app/CommercialWinNotificationModal";
import {
  followupValidationAccess,
  FOLLOWUP_VALIDATION_SCREEN,
} from "@/lib/followup-validation";
import { hasTrainingPending } from "@/lib/followup-insights";
import {
  enterpriseUnitScore,
  enterpriseHealthScore,
} from "@/lib/enterprise-score";
import { dashboardMessage } from "@/lib/dashboard-message";
import ChatMediaViewer from "@/app/ChatMediaViewer";
import {
  strategicUnitJourney,
  strategicTracking,
  pendingStrategicUnits,
  lastStrategicInteraction,
  enterpriseInteractionTypes,
  splitEnterpriseHistory,
} from "@/lib/enterprise-tracking";
const RetentionIndicatorsBoard = lazy(
  () => import("@/app/RetentionIndicatorsBoard"),
);
const OperationIndicatorsBoard = lazy(
  () => import("@/app/OperationIndicatorsBoard"),
);
const PublicOperationsOverview = lazy(
  () => import("@/app/PublicOperationsOverview"),
);
import ServiceRequestsModule, {
  PublicServiceRequestPage,
} from "@/app/ServiceRequestsModule";
import {
  cleanDepartmentDescription,
  departmentQueueMode,
  serializeDepartmentDescription,
  type DepartmentQueueMode,
} from "@/lib/waitingQueue";

type Customer = {
  id: string;
  legal_name: string;
  trade_name: string;
  document_masked: string;
  segment: string;
  status: string;
  owner: string;
  cs_owner: string;
  support_owner: string;
  strategic: number;
  clinics_count: number;
  monthly_revenue_cents: number;
  created_at: string;
  strategic_network_id: string | null;
  open_task_protocols: string[];
  project: string;
  product_version: string;
  due_day: string;
  server: string;
  payment_method: string;
  invoice_company: string;
  grace_days: string;
  due_days: string;
  subscription: string;
  email: string;
  phone: string;
  website: string;
  notes: string;
  address: string;
  city: string;
  state: string;
};

type CustomerCatalogOption = {
  id: string;
  catalog: string;
  name: string;
  description: string;
  active: boolean;
  inherited?: boolean;
};
type CommercialSeller = { id: string; displayName: string };
type CustomerModuleData = {
  commercialSellers?: CommercialSeller[];
  catalogs: CustomerCatalogOption[];
  csDistribution?: ClientDistribution[];
  collaborators?: Array<{
    id: string;
    email: string;
    displayName: string;
    departmentName: string;
    departmentNames: string[];
    photoDataUrl: string;
    active: boolean;
  }>;
};

type WorkItem = {
  id: string;
  module: string;
  record_type: string;
  title: string;
  customer_id: string | null;
  customer_name: string;
  owner: string;
  team: string;
  status: string;
  priority: string;
  due_at: string | null;
  sla_due_at: string | null;
  amount_cents: number;
  description: string;
  version: number;
  updated_at: string;
  created_at: string;
  created_by?: string;
  assigned_at?: string | null;
  assigned_by?: string;
};

type Appointment = {
  id: string;
  title: string;
  kind: string;
  customer_name: string;
  owner: string;
  team: string;
  starts_at: string;
  ends_at: string;
  status: string;
};

type Approval = {
  id: string;
  kind: string;
  source_title: string;
  requester: string;
  approver_role: string;
  status: string;
  amount_cents: number;
  created_at: string;
};

type Decision = {
  code: string;
  title: string;
  status: string;
  risk: string;
  default_behavior: string;
  owner: string;
};

type AuditEvent = {
  id: string;
  actor_email: string;
  action: string;
  resource: string;
  module: string;
  details: string;
  result: string;
  created_at: string;
};

type EffectivePermission = {
  screen: string;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canApprove: boolean;
  canManage: boolean;
  capabilities?: string[];
};

type AccessUser = {
  id: string;
  email: string;
  displayName: string;
  department: string;
  active: boolean;
  photoDataUrl: string;
  jobTitle: string;
  isCoordinator: boolean;
  blockedAt: string | null;
  groupIds: string[];
  groupNames: string[];
  lastAccessAt: string | null;
  createdAt: string;
};

type GroupPermission = EffectivePermission;

type AccessGroup = {
  id: string;
  name: string;
  description: string;
  active: boolean;
  isSystem: boolean;
  userCount: number;
  permissions: GroupPermission[];
  createdAt: string;
};

type AccessManagement = {
  screens: Array<{
    code: string;
    label: string;
    area: string;
    order: number;
    supportsIndicators: boolean;
  }>;
  users: AccessUser[];
  groups: AccessGroup[];
  employees: Employee[];
  departments: EmployeeDepartment[];
  levels: EmployeeLevel[];
  agendaCalendars?: AgendaModuleData["calendars"];
};

type Employee = {
  accessSchedule?: EmployeeAccessSchedule;
  id: string;
  displayName: string;
  email: string;
  birthDate: string | null;
  startedAt: string | null;
  departmentId: string | null;
  departmentName: string;
  levelId: string | null;
  levelName: string;
  departmentIds: string[];
  departmentNames: string[];
  agendaDepartmentIds: string[];
  agendaCalendarIds?: string[];
  photoDataUrl: string;
  jobTitle: string;
  isCoordinator: boolean;
  subordinateUserIds: string[];
  groupIds: string[];
  groupNames: string[];
  active: boolean;
  blockedAt: string | null;
};

type EmployeeDepartment = {
  approverUserId?: string | null;
  id: string;
  name: string;
  description: string;
  active: boolean;
  coordinatorUserIds?: string[];
};
type AssignmentEmployee = WaitingQueueDirectory["employees"][number];
type EmployeeLevel = {
  id: string;
  name: string;
  description: string;
  active: boolean;
};

type AdminSection = AdminPage;
type ReportingSection = "performance" | "indicators" | "bi" | "biExecutive";

type AppData = {
  user: {
    email: string;
    displayName: string;
    role: string;
    department: string;
    photoDataUrl: string;
    jobTitle: string;
    isCoordinator: boolean;
    fullAccess?: boolean;
    accessAllowedUntil?: string | null;
    permissions: EffectivePermission[];
  };
  customers: Customer[];
  items: WorkItem[];
  appointments: Appointment[];
  approvals: Approval[];
  decisions: Decision[];
  audit: AuditEvent[];
  access: AccessManagement | null;
  taskModule: TaskModuleData | null;
  chatModule: ChatModuleData | null;
  agendaModule: AgendaModuleData | null;
  diaryModule: DiaryModuleData | null;
  notesModule: NotesModuleData | null;
  internalChatModule: InternalChatModuleData | null;
  suggestionModule: SuggestionModuleData | null;
  noticesModule: NoticesModuleData | null;
  customerModule: CustomerModuleData | null;
  waitingQueueDirectory?: WaitingQueueDirectory | null;
  assignmentDirectory?: WaitingQueueDirectory | null;
};

type TaskBoardChange = {
  taskId: string;
  task: TaskModuleData["tasks"][number] | null;
  notifications: TaskModuleData["notifications"];
};

function applyTaskBoardChange(
  data: AppData,
  change?: TaskBoardChange,
): AppData {
  if (!change || !data.taskModule) return data;
  const { taskId, task, notifications } = change;
  const current = data.taskModule.tasks.find((entry) => entry.id === taskId);
  if (task && current && current.version > task.version) return data;
  const tasks = data.taskModule.tasks.filter((entry) => entry.id !== taskId);
  if (task) {
    tasks.unshift(
      current && !data.taskModule.isBoardIndex
        ? {
            ...task,
            comments: current.comments,
            attachments: current.attachments,
            history: current.history,
          }
        : task,
    );
  }
  const nextNotifications = [
    ...data.taskModule.notifications.filter((entry) => entry.taskId !== taskId),
    ...notifications,
  ]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 100);
  const customerId = task?.customerId;
  const customers =
    task && customerId
      ? data.customers.map((customer) => {
          if (customer.id !== customerId) return customer;
          const protocols = customer.open_task_protocols ?? [];
          const isOpen = !task.completedAt && !task.cancelled;
          if (protocols.includes(task.protocol) === isOpen) return customer;
          return {
            ...customer,
            open_task_protocols: isOpen
              ? [...protocols, task.protocol]
              : protocols.filter((protocol) => protocol !== task.protocol),
          };
        })
      : data.customers;
  return {
    ...data,
    customers,
    taskModule: { ...data.taskModule, tasks, notifications: nextNotifications },
  };
}

type Toast = { kind: "success" | "error"; message: string } | null;
type OperationResult =
  { id?: string; createdProtocol?: string; notifyPublicWin?: boolean } | false;
type ConfirmationRequest = {
  payload: Record<string, unknown>;
  success: string;
  resolve: (result: OperationResult) => void;
};
type Modal = "workItem" | "customer" | "appointment" | null;

type NavigationItem = {
  label: string;
  icon: React.ComponentType<{ size?: number }>;
  module?: ModuleKey;
  adminSection?: AdminSection;
  commercialFlow?: CommercialFlow;
  csFlow?: CsFlow;
  reportingSection?: ReportingSection;
  analyticsDepartment?: string;
  configAdminSection?: AdminSection;
  configurable?: boolean;
  children?: NavigationItem[];
};

type CommercialFlow = "qualification" | "crm" | "retention";
type CsFlow = "onboarding" | "evolution" | "enterprise";
type SystemVisual =
  | "azure"
  | "emerald"
  | "violet"
  | "amber"
  | "rose"
  | "teal"
  | "graphite"
  | "navy"
  | "cyan"
  | "orange"
  | "fuchsia"
  | "lime";

const NAV_GROUPS: Array<{ label: string; items: NavigationItem[] }> = [
  {
    label: "Principal",
    items: [{ label: "Dashboard", icon: LayoutDashboard, module: "dashboard" }],
  },
  {
    label: "Módulos",
    items: [
      { label: "Clientes", icon: UsersRound, module: "customers" },
      { label: "Diário de Bordo", icon: MessageSquareText, module: "diary" },
      { label: "Anotações", icon: Pencil, module: "notes" },
      { label: "Lembretes", icon: Clock3, module: "reminders" },
      {
        label: "Chat interno",
        icon: MessageCircleMore,
        module: "internalChat",
      },
      { label: "Tarefas", icon: ListTodo, module: "tasks" },
      { label: "Chamados", icon: Headphones, module: "serviceRequests" },
      { label: "Agenda", icon: CalendarDays, module: "work" },
      { label: "Sugestões", icon: Sparkles, module: "suggestions" },
      { label: "Avisos", icon: Bell, module: "notices" },
      { label: "WhatsApp", icon: MessageCircleMore, module: "chat" },
      { label: "Acesso", icon: ShieldCheck, module: "access" },
    ],
  },
  {
    label: "Operação",
    items: [
      {
        label: "Fila de espera",
        icon: Clock3,
        module: "waitingQueue",
        configurable: true,
        configAdminSection: "waitingQueueCatalogs",
      },
      {
        label: "Atendimentos",
        icon: Headphones,
        module: "support",
        configurable: true,
        configAdminSection: "serviceCatalogs",
      },
      {
        label: "CRM comercial",
        icon: BriefcaseBusiness,
        module: "commercial",
        commercialFlow: "crm",
        configurable: true,
        configAdminSection: "commercialCatalogs",
      },
      {
        label: "CRM retenção",
        icon: ShieldCheck,
        module: "commercial",
        commercialFlow: "retention",
        configurable: true,
        configAdminSection: "commercialCatalogs",
      },
      {
        label: "Acompanhamento Ativação",
        icon: UserPlus,
        module: "cs",
        csFlow: "onboarding",
        configurable: true,
        configAdminSection: "csCatalogs",
      },
      {
        label: "Acompanhamento Retenção",
        icon: ChartNoAxesCombined,
        module: "cs",
        csFlow: "evolution",
        configurable: true,
        configAdminSection: "csCatalogs",
      },
      {
        label: "Acompanhamento de chamados",
        icon: Headphones,
        module: "serviceFollowup",
      },
      {
        label: "Contas estratégicas",
        icon: UsersRound,
        module: "cs",
        csFlow: "enterprise",
        configurable: true,
        configAdminSection: "enterpriseCatalogs",
      },
      {
        label: "Cancelamentos",
        icon: RotateCcw,
        module: "cancellations",
        configurable: true,
        configAdminSection: "cancellationCatalogs",
      },
      {
        label: "Gestão de Marketing",
        icon: ImageIcon,
        module: "marketing",
        configurable: true,
      },
      {
        label: "Desenvolvimento",
        icon: Command,
        module: "ti",
        configurable: true,
      },
      {
        label: "Acompanhamento LIA",
        icon: Sparkles,
        module: "lia",
        configurable: true,
      },
      {
        label: "Gestão RH",
        icon: UsersRound,
        module: "hr",
        configurable: true,
        configAdminSection: "hrCatalogs",
      },
      {
        label: "Processo seletivo",
        icon: UserPlus,
        module: "admin",
        adminSection: "recruitment",
        configurable: true,
        configAdminSection: "recruitmentCatalogs",
      },
      {
        label: "Comissões",
        icon: CircleDollarSign,
        module: "commissions",
        configurable: true,
      },
      { label: "Metas", icon: Target, module: "goals" },
      {
        label: "Indicações",
        icon: BadgeCheck,
        module: "referrals",
        configurable: true,
      },
    ],
  },
  {
    label: "Administração",
    items: [
      {
        label: "WhatsApp",
        icon: MessageCircleMore,
        children: [
          {
            label: "Templates",
            icon: FileCheck2,
            module: "admin",
            adminSection: "whatsappTemplates",
          },
          {
            label: "Conexão",
            icon: MessageCircleMore,
            module: "admin",
            adminSection: "whatsappConnection",
          },
          {
            label: "Campanhas",
            icon: Send,
            module: "admin",
            adminSection: "whatsappCampaigns",
          },
        ],
      },
      {
        label: "Colaboradores",
        icon: UsersRound,
        module: "admin",
        adminSection: "collaborators",
      },
      {
        label: "Permissões",
        icon: ShieldCheck,
        module: "admin",
        adminSection: "permissions",
      },
      { label: "Links", icon: Command, module: "admin", adminSection: "links" },
      {
        label: "Avisos | Eventos",
        icon: Bell,
        module: "admin",
        adminSection: "notices",
      },
      {
        label: "Pesquisa de satisfação",
        icon: ClipboardCheck,
        module: "surveys",
      },
      {
        label: "Auditoria",
        icon: FileCheck2,
        module: "admin",
        adminSection: "audit",
      },
    ],
  },
];

const moduleDescriptions: Record<string, string> = {
  dashboard: "Prioridades pessoais, agenda e pendências da operação.",
  customers: "Cadastros, contatos, carteira e histórico completo dos clientes.",
  internalChat: "Conversas da equipe, grupos e arquivos compartilhados.",
  marketing: "Campanhas, peças, leads e acompanhamento das entregas.",
  referrals: "Indicações de clientes, análise e comissões por competência.",
  surveys: "Pesquisas e indicadores de satisfação dos clientes.",
  access: "Acompanhe os acessos e a movimentação autorizada no sistema.",
  commercial: "Leads, oportunidades, metas, handoffs e pós-venda.",
  cs: "Treinamentos, onboarding de 90 dias, adoção e contas estratégicas.",
  cancellations:
    "Solicitações, reversões, renegociações e impacto da receita recorrente.",
  hr: "Experiência, histórico funcional, férias, documentos e desligamentos.",
  lia: "Kick-off, prompts versionados, testes, go-live e CRC.",
  support: "Atendimentos, protocolos, configurações, sugestões e bugs.",
  ti: "Triagem, prioridade, SLA, desenvolvimento, testes e deploy.",
  finance: "Estornos, pagamentos, boletos, cobrança, parceiros e DRE.",
  procurement: "Solicitações, cotações, suprimentos, ativos e movimentações.",
  diary:
    "Compromissos sob sua responsabilidade e atividades registradas manualmente.",
  notes: "Anotações pessoais para registrar, copiar e organizar do seu jeito.",
  reminders:
    "Lembretes pessoais ou direcionados aos colaboradores do seu setor.",
  suggestions:
    "Ideias, prioridades, sinalizadores, comentários e evolução no Kanban.",
  notices: "Comunicados e informações importantes para toda a empresa.",
  work: "Compromissos, reuniões e eventos com horário definido.",
  tasks: "Demandas internas, responsáveis, setores, comentários e SLA.",
  serviceRequests:
    "Chamados externos, triagem inteligente e encaminhamento para a equipe responsável.",
  serviceFollowup: "Acompanhamento de reclamações e elogios até a conclusão.",
  chat: "Conversas omnichannel, filas, números oficiais e atendimento entre setores.",
  waitingQueue:
    "Encaminhamentos do Portal Dontus aguardando contato dos setores.",
  commissions: "Regras, aprovações e assinatura das comissões por competência.",
  goals: "Metas diárias, semanais e mensais de vendas, clientes e utilização.",
  catalogs: "Setores, tipos, prioridades, status, SLA e colaboradores.",
};

const kanbanModules = new Set<ModuleKey>([
  "commercial",
  "cancellations",
  "marketing",
  "support",
  "ti",
  "finance",
  "procurement",
  "waitingQueue",
  "referrals",
  "tasks",
  "suggestions",
  "serviceRequests",
  "serviceFollowup",
]);
const brasiliaMonthFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
});
const brasiliaMonthKey = (value: string | Date = new Date()) => {
  const parts = brasiliaMonthFormatter.formatToParts(
    typeof value === "string" ? new Date(value) : value,
  );
  return `${parts.find((part) => part.type === "year")?.value}-${parts.find((part) => part.type === "month")?.value}`;
};

const shortDate = (value?: string | null) => {
  if (!value) return "Sem prazo";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Sem prazo"
    : new Intl.DateTimeFormat("pt-BR", {
        day: "2-digit",
        month: "short",
      }).format(date);
};

const dateTime = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

function statusLabel(status: string) {
  return status.replace(/([a-záéíóú])([A-Z])/g, "$1 $2");
}

function statusTone(status: string) {
  const normalized = status.toLowerCase();
  if (
    /(ganho|conclu|finalizado|transferido|paga|aprovad|resolvido|recebid|patrimoniad)/.test(
      normalized,
    )
  )
    return "positive";
  if (/(p0|vencid|bloquead|reprov|cancel|perdido|estornad)/.test(normalized))
    return "negative";
  if (/(aguard|pendente|pausad|cotacao|teste|triagem)/.test(normalized))
    return "warning";
  return "info";
}

type PermissionAction = "view" | "create" | "edit" | "approve" | "manage";

function userCan(
  user: AppData["user"],
  screen: string,
  action: PermissionAction = "view",
) {
  if (user.fullAccess) return true;
  const permission = user.permissions.find((entry) => entry.screen === screen);
  const key =
    `can${action[0].toUpperCase()}${action.slice(1)}` as keyof EffectivePermission;
  if (permission?.[key] === true) return true;
  if (screen === "catalogs") {
    const taskPermission = user.permissions.find(
      (entry) => entry.screen === "tasks",
    );
    return (
      taskPermission?.canManage === true ||
      taskPermission?.capabilities?.includes("manageCatalogs") === true
    );
  }
  return false;
}

const VIEW_INDICATORS_CAPABILITY = "viewIndicators";
// Above this many changed rooms, one full chat request is cheaper than one request per room.
const MAX_PARTIAL_CHAT_ROOMS = 5;

function userHasCapability(
  user: AppData["user"],
  screen: string,
  capability: string,
) {
  if (user.fullAccess) return true;
  return (
    user.permissions
      .find((entry) => entry.screen === screen)
      ?.capabilities?.includes(capability) === true
  );
}

function userCanNavigate(
  user: AppData["user"],
  screen: string,
  section?: string | null,
) {
  if (screen === "admin" && section?.startsWith("whatsapp"))
    return (
      userCan(user, "chat", "manage") &&
      !!user.permissions
        .find((p) => p.screen === "chat")
        ?.capabilities?.includes("manageWhatsApp")
    );
  return screen === "admin" && section === "liaCatalogs"
    ? userCan(user, "lia", "manage")
    : userCan(user, screen);
}
export default function OperationsApp() {
  const [active, setActive] = useState<ModuleKey>("dashboard");
  const [data, setData] = useState<AppData | null>(null);
  const dataRef = useRef(data);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);
  useEffect(() => {
    if (!data?.user) return;
    const modules = (Object.keys(workspacePreloaders) as ModuleKey[]).filter(
      (module) => userCan(data.user, module),
    );
    let cancelled = false,
      index = 0,
      cancelPending = () => {};
    const schedule = () => {
      if (cancelled || index >= modules.length) return;
      const next = () => {
        if (!cancelled) void preloadWorkspace(modules[index++]).then(schedule);
      };
      if (window.requestIdleCallback) {
        const handle = window.requestIdleCallback(next, { timeout: 5000 });
        cancelPending = () => window.cancelIdleCallback(handle);
      } else {
        const handle = window.setTimeout(next, 500);
        cancelPending = () => window.clearTimeout(handle);
      }
    };
    schedule();
    return () => {
      cancelled = true;
      cancelPending();
    };
  }, [data?.user]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [chatBusy, setChatBusy] = useState(0);
  const [error, setError] = useState("");
  const globalSearchInput = useRef<GlobalRecordSearchHandle>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [modal, setModal] = useState<Modal>(null);
  const [modalModule, setModalModule] = useState("commercial");
  const [forwardRequest, setForwardRequest] = useState<{
    clientName: string;
    whatsapp: string;
    clientCode: string;
    summary: string;
    sourceId: string;
  } | null>(null);
  const [selectedItem, setSelectedItem] = useState<WorkItem | null>(null);
  const sharedOpened = useRef("");
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("card");
    if (!id || !data || sharedOpened.current === id) return;
    const item = data.items.find((item) => item.id === id);
    if (!item || item.module !== active) return;
    sharedOpened.current = id;
    const hasMarketingDrawer =
      active === "marketing" &&
      (() => {
        try {
          return JSON.parse(item.description).kind === "marketingRequest";
        } catch {
          return false;
        }
      })();
    if (
      hasMarketingDrawer ||
      ["ti", "serviceRequests", "serviceFollowup"].includes(active) ||
      (active === "cs" && csCardFlow(item.description))
    )
      return;
    const timer = window.setTimeout(() => {
      const card = Array.from(
        document.querySelectorAll<HTMLElement>("[data-shared-card-id]"),
      ).find((card) => card.dataset.sharedCardId === id);
      if (card) {
        const opener = card.querySelector<HTMLElement>(
          ".development-card,.referral-card,[role=button]",
        );
        if (card.matches(".direct-sales-row")) {
          card
            .querySelector<HTMLElement>('button[title="Editar venda direta"]')
            ?.click();
          return;
        }
        (opener || card).click();
      } else setSelectedItem(item);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [data, active]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(
    null,
  );
  const [toast, setToast] = useState<Toast>(null);
  useEffect(() => {
    if (!toast) return;
    const duration = toast.kind === "error" ? 8000 : 3500;
    const timer = window.setTimeout(() => setToast(null), duration);
    return () => window.clearTimeout(timer);
  }, [toast]);
  const [confirmation, setConfirmation] = useState<ConfirmationRequest | null>(
    null,
  );
  const [winNotification, setWinNotification] = useState<
    (ConfirmationRequest & { customer: string }) | null
  >(null);
  const [view, setView] = useState<"board" | "list">("board");
  const [catalogSection, setCatalogSection] =
    useState<CatalogSection>("departments");
  const [adminSection, setAdminSection] =
    useState<AdminSection>("collaborators");
  const [commercialFlow, setCommercialFlow] =
    useState<CommercialFlow>("qualification");
  const [csFlow, setCsFlow] = useState<CsFlow>("onboarding");
  useEffect(() => {
    if (active !== "cs" || !data) return;
    const url = new URL(window.location.href);
    const requested = data.items.find(
      (item) =>
        item.id === url.searchParams.get("card") && item.module === "cs",
    );
    const flow = requested ? csCardFlow(requested.description) : null;
    if (!flow) return;
    if (flow !== csFlow) setCsFlow(flow);
    if (url.searchParams.get("csFlow") !== flow) {
      url.searchParams.set("csFlow", flow);
      window.history.replaceState(window.history.state, "", url);
    }
  }, [active, data, csFlow]);
  const [settingsReturnTarget, setSettingsReturnTarget] = useState<{
    module: ModuleKey;
    commercialFlow: CommercialFlow;
    csFlow: CsFlow;
  } | null>(null);
  const [dashboardPage, setDashboardPage] = useState<"home" | "portal">("home");
  const [reportingSection, setReportingSection] =
    useState<ReportingSection>("bi");
  const [analyticsDepartment, setAnalyticsDepartment] = useState("Todos");
  const [loginRequired, setLoginRequired] = useState(false);
  const [loginMessage, setLoginMessage] = useState("");
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [collapsedNavGroups, setCollapsedNavGroups] = useState<
    Record<string, boolean>
  >(() =>
    Object.fromEntries(
      NAV_GROUPS.filter(
        (group) =>
          group.label === "Analytics" ||
          group.label === "Cadastros" ||
          group.label.startsWith("Administra"),
      ).map((group) => [group.label, true]),
    ),
  );
  const [collapsedNavItems, setCollapsedNavItems] = useState<
    Record<string, boolean>
  >({ "Administração:WhatsApp": true });
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [backgroundImage, setBackgroundImage] = useState("");
  const [backgroundModalOpen, setBackgroundModalOpen] = useState(false);
  const [notificationCenterOpen, setNotificationCenterOpen] = useState(false);
  const [notificationsPageOpen, setNotificationsPageOpen] = useState(false);
  const [dismissedNotificationIds, setDismissedNotificationIds] = useState<
    Set<string>
  >(() => new Set());
  const [noticeSnoozedUntil, setNoticeSnoozedUntil] = useState<
    Record<string, number>
  >({});
  const [agendaVisual, setAgendaVisual] = useState<SystemVisual>("azure");
  const [indicatorsOpen, setIndicatorsOpen] = useState(false);
  const [generalIndicators, setGeneralIndicators] = useState(false);
  const [historyClientId, setHistoryClientId] = useState("");
  const [profileEmployee, setProfileEmployee] = useState<{ id: string } | null>(
    null,
  );
  const [profileEditable, setProfileEditable] = useState(false);
  const [reminderContext, setReminderContext] =
    useState<ReminderContext | null>(null);
  const [agendaContext, setAgendaContext] = useState<ReminderContext | null>(
    null,
  );
  const [clientAlertContext, setClientAlertContext] =
    useState<ReminderContext | null>(null);
  const [clientChecklistContext, setClientChecklistContext] =
    useState<ReminderContext | null>(null);
  const [celebrationCenterOpen, setCelebrationCenterOpen] = useState(false);
  const [chatRoomTarget, setChatRoomTarget] = useState(() =>
    typeof window === "undefined"
      ? ""
      : (new URLSearchParams(window.location.search).get("room") ?? ""),
  );
  const [kanbanMonth, setKanbanMonth] = useState(() => brasiliaMonthKey());
  const showFunctionPeriod =
    kanbanModules.has(active) &&
    !["tasks", "lia", "referrals", "cancellations"].includes(active);
  const [reminderClock, setReminderClock] = useState(() => Date.now());
  const [locationSearch, setLocationSearch] = useState("");
  const presenceCache = useRef<ChatPresence[]>([]);
  const receivedNotificationsRef = useRef<{ user: string; ids: Set<string> }>({
    user: "",
    ids: new Set(),
  });
  const [chatAlerts, setChatAlerts] = useState<ChatAlert[]>([]);
  const chatAlertTimers = useRef(
    new Map<string, ReturnType<typeof setTimeout>>(),
  );
  const notificationUser = data?.user;
  const notificationItems = data?.items;
  const notificationAccess = data?.access;
  const notificationQueueDirectory = data?.waitingQueueDirectory;
  const notificationCustomers = data?.customers;
  const notificationTasks = data?.taskModule;
  const notificationNotices = data?.noticesModule;
  const notificationAgenda = data?.agendaModule;
  const notificationSuggestions = data?.suggestionModule;
  const notificationChat = data?.internalChatModule;
  const notificationUserId = notificationChat?.currentUserId;
  const recordNotifications = useMemo(
    () =>
      notificationUser && notificationItems
        ? buildNotifications(
            {
              user: notificationUser,
              items: notificationItems,
              access: notificationAccess,
              waitingQueueDirectory: notificationQueueDirectory,
              customers: notificationCustomers,
              taskModule: notificationTasks,
              noticesModule: notificationNotices,
              agendaModule: notificationAgenda,
              suggestionModule: notificationSuggestions,
              internalChatModule: notificationUserId
                ? { currentUserId: notificationUserId, rooms: [] }
                : null,
            },
            reminderClock,
          )
        : [],
    [
      notificationUser,
      notificationItems,
      notificationAccess,
      notificationQueueDirectory,
      notificationCustomers,
      notificationTasks,
      notificationNotices,
      notificationAgenda,
      notificationSuggestions,
      notificationUserId,
      reminderClock,
    ],
  );
  // Histórico do painel: as mesmas notificações, mas incluindo as já lidas. Fica separado de
  // recordNotifications para não entrar no som, no contador do sino nem na lista de não lidas.
  const recordNotificationHistory = useMemo(
    () =>
      notificationUser && notificationItems
        ? buildNotifications(
            {
              user: notificationUser,
              items: notificationItems,
              access: notificationAccess,
              waitingQueueDirectory: notificationQueueDirectory,
              customers: notificationCustomers,
              taskModule: notificationTasks,
              noticesModule: notificationNotices,
              agendaModule: notificationAgenda,
              suggestionModule: notificationSuggestions,
              internalChatModule: notificationUserId
                ? { currentUserId: notificationUserId, rooms: [] }
                : null,
            },
            reminderClock,
            { includeRead: true },
          )
        : [],
    [
      notificationUser,
      notificationItems,
      notificationAccess,
      notificationQueueDirectory,
      notificationCustomers,
      notificationTasks,
      notificationNotices,
      notificationAgenda,
      notificationSuggestions,
      notificationUserId,
      reminderClock,
    ],
  );
  const chatNotifications = useMemo(
    () =>
      notificationUser
        ? buildNotifications(
            {
              user: notificationUser,
              items: [],
              internalChatModule: notificationChat,
            },
            reminderClock,
          )
        : [],
    [notificationUser, notificationChat, reminderClock],
  );
  const policyNotifications = useMemo(
    () =>
      [...recordNotifications, ...chatNotifications].sort(
        (a, b) => Date.parse(b.at) - Date.parse(a.at),
      ),
    [recordNotifications, chatNotifications],
  );
  useEffect(
    () => () => {
      for (const timer of chatAlertTimers.current.values()) clearTimeout(timer);
    },
    [],
  );
  useEffect(() => {
    const unlock = () => unlockNotificationSound();
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);
  const viewedNoticeIdsRef = useRef<Set<string>>(new Set());
  const workspaceBackgroundStyle = backgroundImage
    ? ({
        backgroundImage:
          (theme === "dark"
            ? "linear-gradient(rgba(8,18,31,.66), rgba(8,18,31,.76))"
            : "linear-gradient(rgba(244,247,251,.63), rgba(244,247,251,.72))") +
          ', url("' +
          backgroundImage +
          '")',
      } as CSSProperties)
    : undefined;

  useEffect(() => {
    if (active !== "admin" && active !== "catalogs" && settingsReturnTarget)
      setSettingsReturnTarget(null);
  }, [active, settingsReturnTarget]);

  useEffect(() => {
    const exitDuration = 220;
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        for (const removedNode of record.removedNodes) {
          if (
            !(removedNode instanceof HTMLElement) ||
            !removedNode.matches(".modal-backdrop,.drawer-backdrop") ||
            removedNode.dataset.modalExitClone === "true"
          )
            continue;
          removedNode.dataset.modalExitClone = "true";
          removedNode.classList.add("modal-leaving");
          removedNode.setAttribute("aria-hidden", "true");
          removedNode.inert = true;
          const exitHost =
            record.target instanceof HTMLElement && record.target.isConnected
              ? record.target
              : document.body;
          exitHost.appendChild(removedNode);
          window.setTimeout(() => removedNode.remove(), exitDuration);
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!data?.user.email) return;
    try {
      const saved = JSON.parse(
        localStorage.getItem(
          `dontus:read-operational-notifications:${data.user.email}`,
        ) || "[]",
      ) as string[];
      setDismissedNotificationIds(new Set(saved));
    } catch {
      setDismissedNotificationIds(new Set());
    }
  }, [data?.user.email]);

  useEffect(() => {
    if (!data?.user.email) return;
    try {
      setNoticeSnoozedUntil(
        JSON.parse(
          localStorage.getItem(`dontus:snoozed-notices:${data.user.email}`) ||
            "{}",
        ) as Record<string, number>,
      );
    } catch {
      setNoticeSnoozedUntil({});
    }
  }, [data?.user.email]);

  useEffect(() => {
    const openReminder = (event: Event) => {
      if (data && userCan(data.user, "reminders", "create"))
        setReminderContext(
          (event as CustomEvent<ReminderContext>).detail ?? { module: active },
        );
    };
    window.addEventListener(REMINDER_COMPOSER_EVENT, openReminder);
    return () =>
      window.removeEventListener(REMINDER_COMPOSER_EVENT, openReminder);
  }, [active, data?.user]);

  useEffect(() => {
    const openAgenda = (event: Event) => {
      const context = (event as CustomEvent<ReminderContext>).detail ?? {
        module: active,
      };
      setAgendaContext(context);
    };
    window.addEventListener(AGENDA_COMPOSER_EVENT, openAgenda);
    return () => window.removeEventListener(AGENDA_COMPOSER_EVENT, openAgenda);
  }, [active, data?.items]);

  const openClientHistoryPage = useCallback((value: string) => {
    const query = value.trim();
    if (!query) return;
    setHistoryClientId(query);
    setIndicatorsOpen(false);
    const url = new URL(window.location.href);
    url.searchParams.delete("view");
    url.searchParams.set("clientId", query);
    pushWorkspaceHistory(url);
  }, []);

  useEffect(() => {
    const openAlert = (event: Event) =>
      setClientAlertContext(
        (event as CustomEvent<ReminderContext>).detail ?? { module: active },
      );
    const openChecklist = (event: Event) =>
      setClientChecklistContext(
        (event as CustomEvent<ReminderContext>).detail ?? { module: active },
      );
    const openRecord = (event: Event) => {
      const context = (event as CustomEvent<ReminderContext>).detail ?? {
        module: active,
      };
      const network =
        context.module === "cs" && context.entityId
          ? data?.items.find(
              (item) =>
                item.id === context.entityId &&
                item.module === "cs" &&
                Boolean(parseEnterpriseNetwork(item.description)),
            )
          : undefined;
      const query =
        network?.id || clientRecordQuery(context, data?.items ?? []);
      if (query) openClientHistoryPage(query);
    };
    window.addEventListener(CLIENT_ALERT_EVENT, openAlert);
    window.addEventListener(CLIENT_CHECKLIST_EVENT, openChecklist);
    window.addEventListener(CLIENT_RECORD_EVENT, openRecord);
    return () => {
      window.removeEventListener(CLIENT_ALERT_EVENT, openAlert);
      window.removeEventListener(CLIENT_CHECKLIST_EVENT, openChecklist);
      window.removeEventListener(CLIENT_RECORD_EVENT, openRecord);
    };
  }, [active, data?.items, openClientHistoryPage]);

  useEffect(() => {
    const timer = window.setInterval(
      () => setReminderClock(Date.now()),
      30_000,
    );
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const openProfile = (event: MouseEvent) => {
      const target = (event.target as HTMLElement | null)?.closest<HTMLElement>(
        "[data-collaborator-id],[data-collaborator-name]",
      );
      if (!target) return;
      const employee = data?.access?.employees.find(
        (entry) =>
          entry.id === target.dataset.collaboratorId ||
          entry.displayName === target.dataset.collaboratorName,
      );
      const chatUser = data?.internalChatModule?.users.find(
        (entry) => entry.name === target.dataset.collaboratorName,
      );
      const id = target.dataset.collaboratorId || employee?.id || chatUser?.id;
      if (id) {
        event.preventDefault();
        event.stopPropagation();
        setProfileEditable(false);
        setProfileEmployee({ id });
      }
    };
    document.addEventListener("click", openProfile, true);
    return () => document.removeEventListener("click", openProfile, true);
  }, [data?.access?.employees, data?.internalChatModule?.users]);

  useEffect(() => {
    const storedTheme = window.localStorage.getItem("dontus.theme");
    const storedBackground = window.localStorage.getItem(
      "dontus.workspace-background",
    );
    const storedAgendaVisual = window.localStorage.getItem(
      "dontus.agenda-visual",
    );
    if (storedTheme === "dark" || storedTheme === "light")
      setTheme(storedTheme);
    if (storedBackground) setBackgroundImage(storedBackground);
    if (
      [
        "azure",
        "emerald",
        "violet",
        "amber",
        "rose",
        "teal",
        "graphite",
        "navy",
        "cyan",
        "orange",
        "fuchsia",
        "lime",
      ].includes(storedAgendaVisual ?? "")
    )
      setAgendaVisual(storedAgendaVisual as SystemVisual);
  }, []);

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (
        event.key === "/" &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !target?.closest(
          "input,textarea,select,[contenteditable=true],dialog[open],[aria-modal=true]",
        )
      ) {
        event.preventDefault();
        globalSearchInput.current?.focus();
      }
      if (event.key === "Escape") {
        globalSearchInput.current?.close();
        setMobileNav(false);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  const loadInFlight = useRef(false);
  const chatInFlight = useRef(false);
  const chatRevision = useRef(0);
  const chatReadsInFlight = useRef(new Set<string>());
  const realtimeCursor = useRef("");
  const operationsCursor = useRef("");
  const mutationRevision = useRef(0);
  const expireSession = useCallback((reason?: string) => {
    realtimeCursor.current = "";
    operationsCursor.current = "";
    mutationRevision.current += 1;
    presenceCache.current = [];
    dataRef.current = null;
    setData(null);
    setLoginRequired(true);
    setLoginMessage(reason ?? "");
    setError("");
    setModal(null);
    setSelectedItem(null);
    setNotificationCenterOpen(false);
    setChatAlerts([]);
  }, []);
  useEffect(() => {
    const denied = (event: Event) =>
      expireSession((event as CustomEvent<string | undefined>).detail);
    window.addEventListener(ACCESS_DENIED_EVENT, denied);
    return () => window.removeEventListener(ACCESS_DENIED_EVENT, denied);
  }, [expireSession]);
  useEffect(() => {
    const until = data?.user.accessAllowedUntil;
    if (!until || loginRequired) return;
    const cutoff = Date.parse(until);
    if (!Number.isFinite(cutoff)) return;
    const check = () => {
      if (Date.now() >= cutoff) expireSession(OUTSIDE_WORKING_HOURS);
    };
    const timer = window.setTimeout(
      check,
      Math.max(0, Math.min(2147483647, cutoff - Date.now())),
    );
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [data?.user.accessAllowedUntil, loginRequired, expireSession]);
  const load = async (background = false) => {
    if (loadInFlight.current || (background && document.hidden)) return false;
    loadInFlight.current = true;
    setSyncing(true);
    const revision = mutationRevision.current;
    const initialChatRevision = chatRevision.current;
    if (!background) setLoading(true);
    const boardIndex =
      new URLSearchParams(window.location.search).get("mod") === "tasks";
    try {
      const current = dataRef.current;
      const taskViewHeaders = {
        "x-dontus-task-view": boardIndex ? "board" : "full",
      };
      const sameTaskView =
        Boolean(current?.taskModule?.isBoardIndex) === boardIndex;
      const response = await fetch(
        "/api/operations",
        background && current
          ? {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-dontus-operations-cursor": sameTaskView
                  ? operationsCursor.current
                  : "",
                ...taskViewHeaders,
              },
              cache: "no-store",
              body: JSON.stringify({
                action: "refreshOperations",
                knownWorkItemVersions: knownWorkItemVersions(current.items),
              }),
            }
          : { cache: "no-store", headers: taskViewHeaders },
      );
      if (response.status === 204 && current) {
        if (revision !== mutationRevision.current) return false;
        realtimeCursor.current =
          response.headers.get("x-dontus-realtime-cursor") ||
          realtimeCursor.current;
        operationsCursor.current =
          response.headers.get("x-dontus-operations-cursor") ||
          operationsCursor.current;
        setLastUpdatedAt(Date.now());
        setSyncError(false);
        return true;
      }
      const rawPayload = await response.text();
      let payload: AppData | { detail?: string } = {};
      if (rawPayload) {
        try {
          payload = JSON.parse(rawPayload) as AppData | { detail?: string };
        } catch {
          throw new Error("A operação retornou uma resposta inválida.");
        }
      }
      if (response.status === 401) {
        expireSession(
          (payload as { code?: string }).code === "access_outside_hours"
            ? OUTSIDE_WORKING_HOURS
            : undefined,
        );
        return true;
      }
      if (response.status === 403) {
        setData(null);
        setError(
          (payload as { detail?: string }).detail ??
            "Seu perfil não possui acesso ao sistema. Solicite a revisão das permissões.",
        );
        return true;
      }
      if (!response.ok)
        throw new Error(
          (payload as { detail?: string }).detail ??
            "Não foi possível carregar a operação.",
        );
      const appPayload = current
        ? mergeOperationsUpdate(
            current,
            payload as Partial<AppData> & OperationsChanges<WorkItem>,
          )
        : (payload as AppData);
      if (revision !== mutationRevision.current) return false;
      realtimeCursor.current =
        response.headers.get("x-dontus-realtime-cursor") ??
        realtimeCursor.current;
      operationsCursor.current =
        response.headers.get("x-dontus-operations-cursor") ||
        operationsCursor.current;
      setData((current) => {
        const chat =
          initialChatRevision === chatRevision.current
            ? appPayload.internalChatModule
            : current?.internalChatModule;
        return {
          ...appPayload,
          internalChatModule: chat
            ? applyChatPresence(
                mergeInternalChat(current?.internalChatModule, chat),
                presenceCache.current,
              )
            : null,
        };
      });
      setLastUpdatedAt(Date.now());
      setSyncError(false);
      setLoginRequired(false);
      setActive((current) => {
        if (
          userCanNavigate(
            appPayload.user,
            current,
            new URLSearchParams(window.location.search).get("adminPage") ||
              new URLSearchParams(window.location.search).get("admin"),
          )
        )
          return current;
        return (appPayload.user.permissions.find(
          (permission: EffectivePermission) =>
            permission.canView &&
            permission.screen !== FOLLOWUP_VALIDATION_SCREEN,
        )?.screen ?? "dashboard") as ModuleKey;
      });
      setError("");
      return true;
    } catch (caught) {
      setSyncError(true);
      if (!background)
        setError(
          caught instanceof Error ? caught.message : "Falha ao carregar.",
        );
      return false;
    } finally {
      loadInFlight.current = false;
      setSyncing(false);
      if (!background) setLoading(false);
      const currentBoardIndex =
        new URLSearchParams(window.location.search).get("mod") === "tasks";
      if (currentBoardIndex !== boardIndex) void load(true);
    }
  };

  const refreshInternalChat = useCallback(
    async (rooms?: string[]) => {
      if (chatInFlight.current) return false;
      chatInFlight.current = true;
      const revision = chatRevision.current;
      try {
        // A few named rooms reload only those conversations; otherwise the whole chat.
        const urls =
          rooms && rooms.length > 0 && rooms.length <= MAX_PARTIAL_CHAT_ROOMS
            ? rooms.map(
                (room) =>
                  `/api/internal-chat?roomId=${encodeURIComponent(room)}`,
              )
            : ["/api/internal-chat"];
        const responses = await Promise.all(
          urls.map((url) => fetch(url, { cache: "no-store" })),
        );
        const denied = responses.find((response) => response.status === 401);
        if (denied) {
          expireSession(await accessDeniedMessage(denied));
          return true;
        }
        if (responses.some((response) => !response.ok)) return false;
        const patches = (await Promise.all(
          responses.map((response) => response.json()),
        )) as InternalChatModuleData[];
        if (revision !== chatRevision.current) return false;
        chatRevision.current += 1;
        startTransition(() =>
          setData((current) =>
            current
              ? {
                  ...current,
                  internalChatModule: applyChatPresence(
                    patches
                      .slice(1)
                      .reduce(
                        (chat, patch) => mergeInternalChat(chat, patch),
                        mergeInternalChat(
                          current.internalChatModule,
                          patches[0],
                        ),
                      ),
                    presenceCache.current,
                  ),
                }
              : current,
          ),
        );
        return true;
      } catch {
        return false;
      } finally {
        chatInFlight.current = false;
      }
    },
    [expireSession],
  );

  const [attendanceRevision, setAttendanceRevision] = useState(0);
  const realtimeConnected = useRealtimeSync({
    user: loginRequired ? undefined : data?.user.email,
    canChat: !!data?.user.permissions.some(
      (permission) =>
        permission.screen === "internalChat" && permission.canView,
    ),
    busy,
    cursor: () => realtimeCursor.current,
    operations: async () => {
      const ok = await load(true);
      if (ok) {
        setAttendanceRevision((value) => value + 1);
        window.dispatchEvent(new Event("dontus:whatsapp-refresh"));
      }
      return ok;
    },
    chat: refreshInternalChat,
    unauthorized: expireSession,
    typing: (changes) => chatTypingStore.receive(changes),
    presence: (users) => {
      presenceCache.current = users;
      startTransition(() =>
        setData((current) => {
          if (!current?.internalChatModule) return current;
          const chat = applyChatPresence(current.internalChatModule, users);
          return chat === current.internalChatModule
            ? current
            : { ...current, internalChatModule: chat };
        }),
      );
    },
  });

  useEffect(() => {
    setLocationSearch(window.location.search);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      if (
        ["overview", "chamados"].includes(params.get("public") ?? "") ||
        params.has("survey") ||
        params.get("application") === "processo-seletivo"
      ) {
        setLoading(false);
        return;
      }
      const route = readWorkspaceRoute(
        window.location.search,
        Object.keys(MODULES),
      );
      setActive(route.module);
      if (route.adminPage) setAdminSection(route.adminPage);
      if (route.commercialFlow) setCommercialFlow(route.commercialFlow);
      if (route.csFlow) setCsFlow(route.csFlow);
      if (route.reportingSection) setReportingSection(route.reportingSection);
      if (route.catalog) setCatalogSection(route.catalog);
      setIndicatorsOpen(params.get("view") === "indicators");
      setHistoryClientId(params.get("clientId") ?? "");
      if (!Number.isFinite(window.history.state?.dontusIndex)) {
        window.history.replaceState(
          { ...window.history.state, dontusIndex: 0 },
          "",
          window.location.href,
        );
        try {
          sessionStorage.setItem("dontus:navigation-highest", "0");
        } catch {
          /* optional history metadata */
        }
      }
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const syncUrlPages = () => {
      const params = new URLSearchParams(window.location.search);
      const route = readWorkspaceRoute(
        window.location.search,
        Object.keys(MODULES),
      );
      setActive(route.module);
      setAdminSection(route.adminPage ?? "collaborators");
      if (route.commercialFlow) setCommercialFlow(route.commercialFlow);
      if (route.csFlow) setCsFlow(route.csFlow);
      if (route.reportingSection) setReportingSection(route.reportingSection);
      if (route.catalog) setCatalogSection(route.catalog);
      setIndicatorsOpen(params.get("view") === "indicators");
      setHistoryClientId(params.get("clientId") ?? "");
      setLocationSearch(window.location.search);
      setSelectedItem(null);
      setSelectedCustomer(null);
      setMobileNav(false);
    };
    window.addEventListener("popstate", syncUrlPages);
    return () => window.removeEventListener("popstate", syncUrlPages);
  }, []);

  useEffect(() => {
    if (!data) return;
    const state = receivedNotificationsRef.current;
    if (state.user !== data.user.email) {
      let heard: string[] = [];
      try {
        const saved: unknown = JSON.parse(
          localStorage.getItem(
            `dontus:heard-notifications:${data.user.email}`,
          ) || "[]",
        );
        heard = Array.isArray(saved)
          ? saved.filter((id): id is string => typeof id === "string")
          : [];
      } catch {
        /* Usa a primeira carga como referência. */
      }
      receivedNotificationsRef.current = {
        user: data.user.email,
        ids: new Set([
          ...heard,
          ...policyNotifications.map((entry) => entry.id),
        ]),
      };
      return;
    }
    const incoming = newlyReceived(
      state.ids,
      policyNotifications,
      dismissedNotificationIds,
    );
    policyNotifications.forEach((entry) => state.ids.add(entry.id));
    if (!incoming.length) return;
    try {
      localStorage.setItem(
        `dontus:heard-notifications:${data.user.email}`,
        JSON.stringify([...state.ids].slice(-2000)),
      );
    } catch {
      /* O aviso continua funcionando sem persistência local. */
    }
    playNotificationSound(
      incoming.some(
        (entry) =>
          entry.module === "waitingQueue" && entry.category === "arrival",
      ),
    );
    const queueIncoming = queueArrivals(incoming, data.items);
    if (queueIncoming.length)
      window.dispatchEvent(
        new CustomEvent(QUEUE_ARRIVAL_EVENT, { detail: queueIncoming }),
      );
    const alerts: ChatAlert[] = incoming
      .filter((entry) => entry.category === "chat")
      .flatMap((entry) => {
        const room = data.internalChatModule?.rooms.find(
          (room) => room.id === entry.roomId,
        );
        const message =
          room?.messages.find((message) => message.id === entry.messageId) ??
          room?.messages
            .filter(
              (message) =>
                message.senderUserId !== data.internalChatModule?.currentUserId,
            )
            .at(-1);
        if (!room || !message) return [];
        const mentioned = message.mentions?.some(
          (mention) =>
            mention.userId === data.internalChatModule?.currentUserId,
        );
        const body = mentioned
          ? `Você foi marcado: ${message.body}`
          : chatAlertText(message);
        return [
          {
            id: entry.id,
            roomId: room.id,
            roomName: room.name,
            senderName: message.senderName,
            photo: message.senderPhotoDataUrl,
            body,
          },
        ];
      });
    if (alerts.length) {
      setChatAlerts((current) =>
        [
          ...alerts.reverse(),
          ...current.filter(
            (alert) => !alerts.some((next) => next.id === alert.id),
          ),
        ].slice(0, 4),
      );
      for (const alert of alerts) {
        const timer = setTimeout(() => {
          setChatAlerts((current) =>
            current.filter((entry) => entry.id !== alert.id),
          );
          chatAlertTimers.current.delete(alert.id);
        }, 10_000);
        chatAlertTimers.current.set(alert.id, timer);
      }
    }
    const desktop = incoming[0];
    if (desktop)
      void showDesktopNotification(
        desktop.title,
        desktop.meta,
        desktop.id,
        desktop.targetUrl ||
          (desktop.roomId
            ? `/?mod=internalChat&room=${encodeURIComponent(desktop.roomId)}`
            : `/?mod=${desktop.module}`),
      );
  }, [
    data?.user.email,
    data?.internalChatModule,
    policyNotifications,
    dismissedNotificationIds,
  ]);

  const navigate = (
    module: ModuleKey,
    nextAdminSection?: AdminSection,
    nextCommercialFlow?: CommercialFlow,
    nextCsFlow?: CsFlow,
    nextReportingSection?: ReportingSection,
  ) => {
    if (data && !userCanNavigate(data.user, module, nextAdminSection)) {
      setToast({
        kind: "error",
        message: "Seu grupo não possui acesso a esta tela.",
      });
      return;
    }
    setActive(module);
    if (module === "admin" || module === "catalogs")
      setSettingsReturnTarget(null);
    setDashboardPage("home");
    if (module === "commercial" && nextCommercialFlow)
      setCommercialFlow(nextCommercialFlow);
    if (module === "cs" && nextCsFlow) setCsFlow(nextCsFlow);
    if (module === "reporting" && nextReportingSection)
      setReportingSection(nextReportingSection);
    if (module === "admin" && nextAdminSection)
      setAdminSection(nextAdminSection);
    setMobileNav(false);
    setSelectedItem(null);
    setSelectedCustomer(null);
    setIndicatorsOpen(false);
    setNotificationsPageOpen(false);
    setHistoryClientId("");
    const url = workspaceRouteUrl(window.location.href, {
      module,
      adminPage:
        module === "admin" ? (nextAdminSection ?? adminSection) : undefined,
      commercialFlow:
        module === "commercial"
          ? (nextCommercialFlow ?? commercialFlow)
          : undefined,
      csFlow: module === "cs" ? (nextCsFlow ?? csFlow) : undefined,
      reportingSection:
        module === "reporting"
          ? (nextReportingSection ?? reportingSection)
          : undefined,
      catalog: module === "catalogs" ? catalogSection : undefined,
    });
    if (url.href !== window.location.href) pushWorkspaceHistory(url);
    setLocationSearch(url.search);
    globalSearchInput.current?.clear();
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: "auto" });
      document
        .getElementById("workspace-content")
        ?.focus({ preventScroll: true });
    });
  };

  const openIndicatorsPage = () => {
    const permissionScreen =
      active === "admin" && adminSection === "recruitment" ? "admin" : active;
    if (
      !data ||
      !userCan(data.user, permissionScreen, "view") ||
      !userHasCapability(
        data.user,
        permissionScreen,
        VIEW_INDICATORS_CAPABILITY,
      )
    ) {
      setToast({
        kind: "error",
        message:
          "Seu grupo não possui acesso aos indicadores desta ferramenta.",
      });
      return;
    }
    setIndicatorsOpen(true);
    const url = new URL(window.location.href);
    url.searchParams.set("view", "indicators");
    pushWorkspaceHistory(url);
  };

  const closeIndicatorsPage = () => {
    setIndicatorsOpen(false);
    const url = new URL(window.location.href);
    url.searchParams.delete("view");
    window.history.replaceState(window.history.state, "", url);
  };

  const closeClientHistoryPage = () => {
    setHistoryClientId("");
    const url = new URL(window.location.href);
    url.searchParams.delete("clientId");
    window.history.replaceState(window.history.state, "", url);
  };

  const changeTheme = (nextTheme: "light" | "dark") => {
    setTheme(nextTheme);
    window.localStorage.setItem("dontus.theme", nextTheme);
  };

  const changeBackgroundImage = (nextImage: string) => {
    try {
      if (nextImage)
        window.localStorage.setItem("dontus.workspace-background", nextImage);
      else window.localStorage.removeItem("dontus.workspace-background");
      setBackgroundImage(nextImage);
      setToast({
        kind: "success",
        message: nextImage
          ? "Imagem de fundo atualizada com sucesso."
          : "Imagem de fundo removida com sucesso.",
      });
    } catch {
      setToast({
        kind: "error",
        message: "Não foi possível salvar esta imagem. Tente uma imagem menor.",
      });
    }
  };

  const uploadBackgroundImage = async (
    file?: File,
    onComplete?: () => void,
  ) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setToast({ kind: "error", message: "Selecione um arquivo de imagem." });
      return;
    }

    try {
      changeBackgroundImage(
        await workspaceFileUrl(file, { module: "profile" }),
      );
      onComplete?.();
    } catch (error) {
      setToast({
        kind: "error",
        message:
          error instanceof Error
            ? error.message
            : "Não foi possível enviar a imagem.",
      });
    }
  };

  const navigateCatalog = (section: CatalogSection) => {
    setCatalogSection(section === "kanban" ? "statuses" : section);
    navigate("catalogs");
    const url = new URL(window.location.href);
    url.searchParams.set("mod", "catalogs");
    url.searchParams.set("cad", section);
    window.history.replaceState(window.history.state, "", url);
  };

  const openFunctionSettings = (
    section: AdminSection | CatalogSection,
    destination: "admin" | "catalogs" = "admin",
  ) => {
    if (destination === "catalogs") navigateCatalog(section as CatalogSection);
    else navigate("admin", section as AdminSection);
    setSettingsReturnTarget({ module: active, commercialFlow, csFlow });
  };

  const returnFromSettings = () => {
    const target = settingsReturnTarget;
    if (!target) return;
    setSettingsReturnTarget(null);
    navigate(target.module, undefined, target.commercialFlow, target.csFlow);
  };

  const executeOperation = async (
    payload: Record<string, unknown>,
    success: string,
  ): Promise<OperationResult> => {
    if (String(payload.action ?? "").includes("InternalChat")) {
      const backgroundSend = payload.action === "sendInternalChatMessage";
      chatRevision.current += 1;
      if (!backgroundSend) setChatBusy((current) => current + 1);
      try {
        const response = await fetch("/api/operations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (response.status === 401) {
          expireSession(await accessDeniedMessage(response));
          return false;
        }
        const result = (await response.json()) as {
          id?: string;
          detail?: string;
          internalChatModule?: InternalChatModuleData;
        };
        if (!response.ok)
          throw new Error(
            result.detail || "Não foi possível atualizar o chat.",
          );
        chatRevision.current += 1;
        if (result.internalChatModule)
          setData((current) =>
            current
              ? {
                  ...current,
                  internalChatModule: applyChatPresence(
                    mergeInternalChat(
                      current.internalChatModule,
                      result.internalChatModule!,
                    ),
                    presenceCache.current,
                  ),
                }
              : current,
          );
        return result;
      } catch (caught) {
        setToast({
          kind: "error",
          message: caught instanceof Error ? caught.message : "Falha no chat.",
        });
        return false;
      } finally {
        if (!backgroundSend) setChatBusy((current) => current - 1);
      }
    }
    const previousSaleItem = dataRef.current?.items.find(
      (item) => item.id === payload.id,
    );
    mutationRevision.current += 1;
    setBusy(true);
    try {
      const {
        requireConfirmation: _requireConfirmation,
        skipConfirmation: _skipConfirmation,
        confirmationMessage: _confirmationMessage,
        ...requestPayload
      } = payload;
      const response = await fetch("/api/operations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-dontus-task-view":
            new URLSearchParams(window.location.search).get("mod") === "tasks"
              ? "board"
              : "full",
        },
        body: JSON.stringify({
          ...requestPayload,
          knownWorkItemVersions: knownWorkItemVersions(
            dataRef.current?.items ?? [],
          ),
        }),
      });
      if (response.status === 401) {
        expireSession(await accessDeniedMessage(response));
        return false;
      }
      const body = await response.text();
      let result: Record<string, unknown> = {};
      if (body) {
        try {
          result = JSON.parse(body) as Record<string, unknown>;
        } catch {
          throw new Error(body || "O servidor retornou uma resposta inválida.");
        }
      }
      if (!response.ok)
        throw new Error(
          typeof result.detail === "string"
            ? result.detail
            : "A operação não foi concluída.",
        );
      mutationRevision.current += 1;
      if (
        String(payload.action).includes("Chat") ||
        ["completeWhatsAppCoexistence", "retryWhatsAppCoexistence"].includes(
          String(payload.action),
        )
      ) {
        setToast({ kind: "success", message: success });
        return result as { id?: string; createdProtocol?: string };
      }
      const taskBoardChange = result.taskBoardChange as
        TaskBoardChange | undefined;
      const nextData = data
        ? applyTaskBoardChange(
            mergeOperationsUpdate(
              data,
              result as Partial<AppData> & OperationsChanges<WorkItem>,
            ),
            taskBoardChange,
          )
        : (result as unknown as AppData);
      const nextSaleItem = nextData.items?.find(
        (item) => item.id === (payload.id || result.id),
      );
      const sale = saleTransition(
        previousSaleItem,
        nextSaleItem,
        dataRef.current?.customerModule?.catalogs ?? [],
      );
      if (sale)
        window.dispatchEvent(new CustomEvent(SALE_WON_EVENT, { detail: sale }));
      if (data) {
        const mutedIds = ownMutationNotificationIds(
          policyNotifications,
          buildNotifications(nextData, Date.now()),
          payload,
          typeof result.id === "string" ? result.id : undefined,
        );
        if (mutedIds.length) {
          mutedIds.forEach((id) =>
            receivedNotificationsRef.current.ids.add(id),
          );
          const nextDismissed = new Set([
            ...dismissedNotificationIds,
            ...mutedIds,
          ]);
          setDismissedNotificationIds(nextDismissed);
          try {
            localStorage.setItem(
              `dontus:read-operational-notifications:${data.user.email}`,
              JSON.stringify([...nextDismissed].slice(-2000)),
            );
          } catch {
            /* A operação permanece válida sem armazenamento local. */
          }
        }
      }
      setData((current) => {
        const merged = current
          ? applyTaskBoardChange(
              mergeOperationsUpdate(
                current,
                result as Partial<AppData> & OperationsChanges<WorkItem>,
              ),
              taskBoardChange,
            )
          : nextData;
        return merged.internalChatModule
          ? {
              ...merged,
              internalChatModule: applyChatPresence(
                mergeInternalChat(
                  current?.internalChatModule,
                  merged.internalChatModule,
                ),
                presenceCache.current,
              ),
            }
          : merged;
      });
      setModal(null);
      setSelectedItem(null);
      setToast({ kind: "success", message: success });
      return result as { id?: string; createdProtocol?: string };
    } catch (caught) {
      setToast({
        kind: "error",
        message:
          caught instanceof Error ? caught.message : "Falha na operação.",
      });
      if (payload.action === "sendCommercialAgendaFollowup") throw caught;
      return false;
    } finally {
      setBusy(false);
    }
  };

  const uploadTaskAttachments = async (
    taskId: string,
    files: File[],
    commentId?: string,
    onUploaded?: (files: File[]) => void,
  ) => {
    if (files.length === 0) return true;
    mutationRevision.current += 1;
    setBusy(true);
    let uploaded = 0;
    try {
      await sendTaskFiles(taskId, files, commentId, (sent) => {
        uploaded += sent.length;
        onUploaded?.(sent);
      });
      mutationRevision.current += 1;
      if (!commentId) await load(true);
      setToast({
        kind: "success",
        message:
          files.length === 1
            ? "Arquivo anexado à tarefa."
            : `${files.length} arquivos anexados à tarefa.`,
      });
      return true;
    } catch (caught) {
      if (uploaded) {
        mutationRevision.current += 1;
        await load(true);
      }
      const detail =
        caught instanceof Error ? caught.message : "Falha no envio dos anexos.";
      setToast({
        kind: "error",
        message: uploaded
          ? `${uploaded} arquivo(s) salvo(s). ${detail}`
          : detail,
      });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const uploadChatAttachments = async (
    conversationId: string,
    files: File[],
    internal: boolean,
  ) => {
    if (files.length === 0) return true;
    setBusy(true);
    try {
      const form = new FormData();
      files.forEach((file) => form.append("files", file));
      form.append("internal", String(internal));
      const response = await fetch(
        `/api/chat-files?conversationId=${encodeURIComponent(conversationId)}`,
        { method: "POST", body: form },
      );
      const rawResult = await response.text();
      let result: { detail?: string } = {};
      try {
        result = rawResult ? JSON.parse(rawResult) : {};
      } catch {
        result = { detail: rawResult || "Falha no envio do arquivo." };
      }
      if (!response.ok)
        throw new Error(result.detail ?? "Os arquivos não foram enviados.");
      await load(true);
      setToast({
        kind: "success",
        message:
          files.length === 1
            ? "Arquivo anexado à conversa."
            : `${files.length} arquivos anexados.`,
      });
      return true;
    } catch (caught) {
      setToast({
        kind: "error",
        message:
          caught instanceof Error
            ? caught.message
            : "Falha no envio dos arquivos.",
      });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const uploadSuggestionAttachments = async (
    suggestionId: string,
    files: File[],
    onUploaded?: (files: File[]) => void,
  ) => {
    if (files.length === 0) return true;
    setBusy(true);
    try {
      await sendSuggestionFiles(suggestionId, files, onUploaded);
      await load(true);
      setToast({
        kind: "success",
        message:
          files.length === 1
            ? "Arquivo anexado à sugestão."
            : `${files.length} arquivos anexados à sugestão.`,
      });
      return true;
    } catch (caught) {
      setToast({
        kind: "error",
        message:
          caught instanceof Error
            ? caught.message
            : "Falha no envio dos anexos.",
      });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const workItems = data?.items;
  const kanbanItems = useMemo(() => {
    if (!workItems || !kanbanModules.has(active) || active === "cancellations")
      return workItems ?? [];
    const requestedCard = new URLSearchParams(window.location.search).get(
      "card",
    );
    const visible = (item: WorkItem) => {
      // CRM leads apply their entry-date filter inside the module, before pagination.
      if (
        active === "commercial" &&
        commercialFlow === "crm" &&
        item.record_type === commercialRecordType("crm")
      )
        return true;
      if (
        item.id === requestedCard ||
        (item.module === "ti" && item.record_type === "Configuração de Kanban")
      )
        return true;
      if (item.module === "ti" && item.record_type === "Versão") {
        try {
          const release = JSON.parse(item.description) as {
            kind?: string;
            status?: string;
          };
          if (
            release.kind === "developmentRelease" &&
            release.status !== "Liberada"
          )
            return true;
        } catch {
          /* versões legadas seguem a competência normal */
        }
      }
      const matchesMonth =
        inDateRange(item.created_at, kanbanMonth) ||
        inDateRange(item.updated_at, kanbanMonth);
      return matchesMonth;
    };
    return workItems.filter((item) => item.module !== active || visible(item));
  }, [active, commercialFlow, workItems, kanbanMonth]);

  useEffect(() => {
    if (kanbanModules.has(active)) setView("board");
  }, [active]);
  const moduleItems = useMemo(
    () => kanbanItems.filter((item) => item.module === active),
    [active, kanbanItems],
  );
  const taskModule = data?.taskModule;
  const suggestionModule = data?.suggestionModule;
  const monthSuggestionModule = useMemo(
    () =>
      suggestionModule
        ? {
            ...suggestionModule,
            suggestions: suggestionModule.suggestions.filter(
              (entry) =>
                inDateRange(entry.createdAt, kanbanMonth) ||
                inDateRange(entry.updatedAt, kanbanMonth),
            ),
          }
        : null,
    [suggestionModule, kanbanMonth],
  );

  const openEmployeeFromGlobalSearch = (employeeId: string) => {
    const employee = (
      data?.access?.employees ??
      data?.assignmentDirectory?.employees ??
      []
    ).find((entry) => entry.id === employeeId);
    if (!employee) return false;
    setProfileEditable(false);
    setProfileEmployee(employee);
    globalSearchInput.current?.clear();
    return true;
  };

  const selectGlobalSearchResult = (
    result: GlobalSearchResult,
    query: string,
  ) => {
    if (!data) return;
    const searchedId = query;
    const idSearch =
      /^#?[\d-]{3,}$/.test(searchedId) ||
      (result.kind === "customer" &&
        result.id.toLocaleLowerCase("pt-BR") ===
          searchedId.toLocaleLowerCase("pt-BR"));
    if (result.kind === "employee") {
      openEmployeeFromGlobalSearch(result.id);
    } else if (idSearch) {
      openClientHistoryPage(searchedId);
    } else if (result.kind === "customer") {
      const customer =
        data.customers.find((entry) => entry.id === result.id) ?? null;
      setSelectedCustomer(customer);
      navigate("customers");
    } else if (result.kind === "item") {
      const item = data.items.find((entry) => entry.id === result.id) ?? null;
      if (item) {
        navigate(
          item.module as ModuleKey,
          undefined,
          item.module === "commercial"
            ? commercialIndicatorFlow(item)
            : undefined,
          item.module === "cs"
            ? csCardFlow(item.description) || undefined
            : undefined,
        );
        setSelectedItem(item);
      }
    } else {
      navigate(result.kind === "task" ? "tasks" : "suggestions");
      const url = new URL(window.location.href);
      if (result.kind === "task") url.searchParams.set("task", result.id);
      url.searchParams.set("card", result.id);
      pushWorkspaceHistory(url);
      setLocationSearch(url.search);
    }
  };

  const openCreate = (module: string) => {
    if (!data || !userCan(data.user, module, "create")) {
      setToast({
        kind: "error",
        message: "Seu grupo não permite criar registros nesta tela.",
      });
      return;
    }
    setModalModule(module);
    setModal(
      module === "customers"
        ? "customer"
        : module === "work"
          ? "appointment"
          : "workItem",
    );
  };

  const signOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setAccountMenuOpen(false);
    expireSession();
  };

  useEffect(() => {
    if (!data?.user.email || loginRequired) return;
    const inactivityLimit = 3 * 60 * 60 * 1000;
    let timer = window.setTimeout(() => void signOut(), inactivityLimit);
    const renew = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void signOut(), inactivityLimit);
    };
    const events: Array<keyof WindowEventMap> = [
      "pointerdown",
      "keydown",
      "scroll",
      "touchstart",
    ];
    events.forEach((eventName) =>
      window.addEventListener(eventName, renew, { passive: true }),
    );
    document.addEventListener("visibilitychange", renew);
    return () => {
      window.clearTimeout(timer);
      events.forEach((eventName) =>
        window.removeEventListener(eventName, renew),
      );
      document.removeEventListener("visibilitychange", renew);
    };
  }, [data?.user.email, loginRequired]);

  const deleteTaskAttachment = async (attachmentId: string) => {
    setBusy(true);
    try {
      const response = await fetch(
        `/api/task-files?id=${encodeURIComponent(attachmentId)}`,
        { method: "DELETE" },
      );
      const raw = await response.text();
      let result: { detail?: string } = {};
      try {
        result = raw ? JSON.parse(raw) : {};
      } catch {
        result = { detail: raw || "Falha ao excluir o anexo." };
      }
      if (!response.ok)
        throw new Error(result.detail ?? "O anexo não foi excluído.");
      await load(true);
      setToast({ kind: "success", message: "Anexo excluído com sucesso." });
      return true;
    } catch (caught) {
      setToast({
        kind: "error",
        message:
          caught instanceof Error
            ? caught.message
            : "Falha ao excluir o anexo.",
      });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const uploadInternalChatAttachments = async (
    roomId: string,
    files: File[],
    onUploaded?: (files: File[]) => void,
    replyToMessageId?: string,
  ) => {
    if (files.length === 0) return true;
    chatRevision.current += 1;
    setBusy(true);
    let uploaded = 0;
    try {
      await sendInternalChatFiles(
        roomId,
        files,
        (batch) => {
          uploaded += batch.length;
          onUploaded?.(batch);
        },
        replyToMessageId,
      );
      chatRevision.current += 1;
      await refreshInternalChat();
      setToast({
        kind: "success",
        message:
          files.length === 1
            ? "Arquivo enviado no chat."
            : `${files.length} arquivos enviados no chat.`,
      });
      return true;
    } catch (caught) {
      if (uploaded) {
        chatRevision.current += 1;
        await refreshInternalChat();
      }
      const detail =
        caught instanceof Error
          ? caught.message
          : "Falha no envio dos arquivos.";
      setToast({
        kind: "error",
        message: uploaded
          ? `${uploaded} arquivo(s) enviado(s). ${detail}`
          : detail,
      });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const markInternalChatRead = useCallback(
    async (roomId: string, readThroughMessageId: string) => {
      const key = `${roomId}:${readThroughMessageId}`;
      if (chatReadsInFlight.current.has(key)) return;
      chatReadsInFlight.current.add(key);
      chatRevision.current += 1;
      try {
        const response = await fetch("/api/operations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "markInternalChatRoomRead",
            roomId,
            readThroughMessageId,
          }),
        });
        if (response.status === 401) {
          expireSession(await accessDeniedMessage(response));
          return;
        }
        const result = await response.json().catch(() => null);
        if (response.ok && result?.internalChatModule) {
          chatRevision.current += 1;
          setData((current) =>
            current
              ? {
                  ...current,
                  internalChatModule: applyChatPresence(
                    mergeInternalChat(
                      current.internalChatModule,
                      result.internalChatModule,
                    ),
                    presenceCache.current,
                  ),
                }
              : current,
          );
        }
      } catch {
        // A leitura será sincronizada novamente no próximo ciclo do chat.
      } finally {
        chatReadsInFlight.current.delete(key);
      }
    },
    [expireSession],
  );

  const operate = (
    payload: Record<string, unknown>,
    success: string,
  ): Promise<OperationResult> =>
    payload.action === "sendCommercialAgendaFollowup"
      ? executeOperation(payload, success)
      : new Promise((resolve) => {
          const choosingWin =
            payload.action === "chooseCommercialWinNotification";
          const win = pendingWinChoice(
            dataRef.current?.items.find((item) => item.id === payload.id),
            choosingWin ? { ...payload, action: "createWorkItem" } : payload,
            dataRef.current?.customerModule?.catalogs ?? [],
          );
          if (
            win &&
            (choosingWin || typeof payload.notifyPublicWin !== "boolean")
          ) {
            setWinNotification({
              payload,
              success,
              resolve,
              customer: win.customer_name || win.title,
            });
            return;
          }
          if (choosingWin) {
            resolve({});
            return;
          }
          const action = String(payload.action ?? "").toLowerCase();
          // Atualizações rápidas (comentários, status, kanban e marcações) são aplicadas diretamente.
          // A confirmação central fica restrita a exclusões e edições abertas pelos botões dos cards.
          const requiresConfirmation =
            payload.skipConfirmation !== true &&
            (action.startsWith("delete") ||
              payload.requireConfirmation === true);
          if (!requiresConfirmation) {
            void executeOperation(payload, success).then(resolve);
            return;
          }
          setConfirmation({ payload, success, resolve });
        });

  const cancelOperation = () => {
    const request = confirmation;
    setConfirmation(null);
    request?.resolve(false);
  };

  const confirmOperation = async () => {
    const request = confirmation;
    if (!request) return;
    setConfirmation(null);
    request.resolve(await executeOperation(request.payload, request.success));
  };

  const attentionNotice =
    data?.noticesModule?.notices.find(
      (notice) =>
        notice.active &&
        notice.visibleToCurrentUser &&
        !notice.isRead &&
        (noticeSnoozedUntil[notice.id] ?? 0) <= reminderClock,
    ) ?? null;

  useEffect(() => {
    if (!attentionNotice || viewedNoticeIdsRef.current.has(attentionNotice.id))
      return;
    viewedNoticeIdsRef.current.add(attentionNotice.id);
    void fetch("/api/operations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "markNoticeViewed",
        id: attentionNotice.id,
      }),
    })
      .then(async (response) => {
        if (!response.ok) return;
        const result = await response.json();
        setData((current) =>
          current
            ? ({ ...current, ...result } as AppData)
            : (result as unknown as AppData),
        );
      })
      .catch(() => {
        viewedNoticeIdsRef.current.delete(attentionNotice.id);
      });
  }, [attentionNotice?.id]);

  const routeParams = new URLSearchParams(locationSearch);
  const publicOverview = routeParams.get("public") === "overview";
  if (publicOverview)
    return (
      <Suspense fallback={<LoadingScreen />}>
        <PublicOperationsOverview />
      </Suspense>
    );
  const publicServiceRequest = routeParams.get("public") === "chamados";
  if (publicServiceRequest) return <PublicServiceRequestPage />;
  const publicSurveyToken = routeParams.get("survey");
  if (publicSurveyToken)
    return <PublicSurveyResponsePage token={publicSurveyToken} />;
  if (routeParams.get("application") === "processo-seletivo")
    return (
      <PublicRecruitmentPage
        processId={routeParams.get("process") || undefined}
      />
    );
  if (loading) return <LoadingScreen />;
  if (loginRequired)
    return (
      <LoginScreen
        initialError={loginMessage}
        onAuthenticated={() => window.location.replace("/")}
      />
    );
  if (error || !data) return <ErrorScreen message={error} onRetry={load} />;

  const assignmentEmployees =
    data.assignmentDirectory?.employees ??
    data.access?.employees?.filter(
      (person) => person.active && !person.blockedAt,
    ) ??
    [];
  const assignmentDepartments =
    data.assignmentDirectory?.departments ??
    data.access?.departments?.filter((department) => department.active) ??
    [];
  const internalChatUnread =
    data.internalChatModule?.rooms.reduce(
      (sum, room) => sum + room.unreadCount,
      0,
    ) ?? 0;
  const taskNotificationUnread = policyNotifications.filter(
    (entry) => entry.category === "task",
  ).length;
  const currentTaskCollaborator = data.taskModule?.collaborators.find(
    (collaborator) =>
      collaborator.email.toLocaleLowerCase("pt-BR") ===
      data.user.email.toLocaleLowerCase("pt-BR"),
  );
  const finalTaskStatusIds = new Set(
    data.taskModule?.statuses
      .filter((status) => status.isFinal)
      .map((status) => status.id) ?? [],
  );
  const assignedOpenTaskCount =
    data.taskModule?.tasks.filter((task) => {
      const assignedToCurrentUser = currentTaskCollaborator
        ? task.assigneeUserId === currentTaskCollaborator.id
        : task.assigneeName.trim().toLocaleLowerCase("pt-BR") ===
          data.user.displayName.trim().toLocaleLowerCase("pt-BR");
      return (
        assignedToCurrentUser &&
        !task.completedAt &&
        !task.cancelled &&
        !finalTaskStatusIds.has(task.statusId)
      );
    }).length ?? 0;
  const noticeUnread =
    data.noticesModule?.notices.filter(
      (notice) =>
        notice.active && notice.visibleToCurrentUser && !notice.isRead,
    ).length ?? 0;
  const waitingQueueCount = data.items.filter(
    (item) =>
      item.module === "waitingQueue" &&
      waitingQueueNeedsContact(
        item,
        data.user,
        data.assignmentDirectory?.employees ??
          data.waitingQueueDirectory?.employees ??
          data.access?.employees ??
          [],
      ),
  ).length;
  const reminderItems = data.items.filter(
    (item) => item.module === "reminders",
  );
  const pendingReminders = reminderItems
    .map((item) => ({ item, detail: parseReminder(item.description) }))
    .filter(
      (
        entry,
      ): entry is {
        item: WorkItem;
        detail: NonNullable<ReturnType<typeof parseReminder>>;
      } =>
        entry.detail !== null &&
        entry.detail.recipientEmail === data.user.email &&
        !entry.detail.seenAt,
    );
  const dueReminder = pendingReminders
    .filter(
      ({ detail }) =>
        new Date(detail.nextAlertAt || detail.remindAt).getTime() <=
        reminderClock,
    )
    .sort(
      (a, b) =>
        new Date(a.detail.nextAlertAt).getTime() -
        new Date(b.detail.nextAlertAt).getTime(),
    )[0];
  const reminderUnread = pendingReminders.length;
  const totalUnread =
    internalChatUnread + taskNotificationUnread + noticeUnread + reminderUnread;
  const latestUnreadRoom = [...(data.internalChatModule?.rooms ?? [])]
    .filter((room) => !room.isMuted && room.unreadCount > 0)
    .sort(
      (a, b) =>
        new Date(b.lastMessageAt).getTime() -
        new Date(a.lastMessageAt).getTime(),
    )[0];
  const todayMonthDay = `${String(new Date().getMonth() + 1).padStart(2, "0")}-${String(new Date().getDate()).padStart(2, "0")}`;
  const todayCelebrations = (data.access?.employees ?? [])
    .filter((employee) => employee.active)
    .flatMap((employee) => {
      const kinds: string[] = [];
      if (employee.birthDate?.slice(5, 10) === todayMonthDay)
        kinds.push("Aniversário");
      if (employee.startedAt?.slice(5, 10) === todayMonthDay)
        kinds.push("Aniversário de empresa");
      return kinds.length ? [{ employee, kinds }] : [];
    });
  const upcomingCommitments = (data.agendaModule?.commitments ?? []).filter(
    (entry) => {
      const minutes =
        (new Date(entry.startsAt).getTime() - reminderClock) / 60_000;
      return (
        minutes >= 0 &&
        minutes <= 30 &&
        (entry.responsibleName === data.user.displayName ||
          entry.participantUserIds.includes(data.user.email))
      );
    },
  );
  const notificationEntries = policyNotifications.filter(
    (entry) =>
      /^(task|chat|notice|reminder)-/.test(entry.id) ||
      !dismissedNotificationIds.has(entry.id),
  );
  // Notificações já lidas, mais recentes primeiro, para o painel mostrar as últimas mesmo
  // depois de marcadas: as lidas no servidor (tarefas, avisos, lembretes) e as dispensadas
  // neste navegador (chegadas, comentários, agenda).
  const notificationHistory = recordNotificationHistory
    .filter((entry) =>
      /^(task|notice|reminder)-/.test(entry.id)
        ? entry.read === true
        : dismissedNotificationIds.has(entry.id),
    )
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const notificationTotal = notificationEntries.reduce(
    (total, entry) =>
      total + (entry.category === "chat" ? entry.count || 1 : 1),
    0,
  );
  const operationContext =
    active === "admin" && adminSection === "recruitment"
      ? { module: "recruitment", title: "Processo seletivo" }
      : active === "commercial"
        ? {
            module: "commercial",
            title:
              commercialFlow === "retention" ? "CRM retenção" : "CRM comercial",
          }
        : active === "cs"
          ? {
              module: "cs",
              title:
                csFlow === "enterprise"
                  ? "Contas estratégicas"
                  : csFlow === "evolution"
                    ? "Acompanhamento Retenção"
                    : "Acompanhamento Ativação",
            }
          : (
                {
                  waitingQueue: "Fila de espera",
                  support: "Atendimentos",
                  marketing: "Gestão de Marketing",
                  ti: "Desenvolvimento",
                  lia: "Acompanhamento LIA",
                  commissions: "Comissões",
                  goals: "Metas",
                  referrals: "Indicações",
                  diary: "Diário de Bordo",
                  tasks: "Tarefas",
                  work: "Agenda",
                  suggestions: "Sugestões",
                  serviceRequests: "Chamados",
                  serviceFollowup: "Acompanhamento de chamados",
                  access: "Acesso",
                } as Record<string, string>
              )[active]
            ? {
                module: active,
                title: (
                  {
                    waitingQueue: "Fila de espera",
                    support: "Atendimentos",
                    marketing: "Gestão de Marketing",
                    ti: "Desenvolvimento",
                    lia: "Acompanhamento LIA",
                    commissions: "Comissões",
                    goals: "Metas",
                    referrals: "Indicações",
                    diary: "Diário de Bordo",
                    tasks: "Tarefas",
                    work: "Agenda",
                    suggestions: "Sugestões",
                    serviceRequests: "Chamados",
                    serviceFollowup: "Acompanhamento de chamados",
                    access: "Acesso",
                  } as Record<string, string>
                )[active],
              }
            : null;
  const indicatorPermissionScreen =
    active === "admin" && adminSection === "recruitment" ? "admin" : active;
  const canViewOperationIndicators = Boolean(
    operationContext &&
    userCan(data.user, indicatorPermissionScreen, "view") &&
    userHasCapability(
      data.user,
      indicatorPermissionScreen,
      VIEW_INDICATORS_CAPABILITY,
    ),
  );
  const indicatorItems: WorkItem[] = (() => {
    if (!indicatorsOpen && active !== "reporting") return [];
    if (active === "commercial") return data.items;
    const normalized: WorkItem[] = [...data.items];
    data.diaryModule?.entries.forEach((entry) =>
      normalized.push({
        id: `diary-${entry.id}`,
        module: "diary",
        record_type: entry.type || "Atividade",
        title: entry.title,
        customer_id: null,
        customer_name: "",
        owner: data.user.displayName,
        team: "Diário de Bordo",
        status: entry.status,
        priority: "P3",
        due_at: entry.occursAt,
        sla_due_at: null,
        amount_cents: 0,
        description: JSON.stringify({
          source: entry.source,
          agendaStatusId: entry.agendaStatusId,
        }),
        version: entry.version ?? 0,
        created_at: entry.occursAt,
        updated_at: entry.occursAt,
      }),
    );
    data.taskModule?.tasks.forEach((task) =>
      normalized.push({
        id: `task-${task.id}`,
        module: "tasks",
        record_type: task.typeName || "Tarefa",
        title: task.title,
        customer_id: task.customerId,
        customer_name: task.customerName,
        owner: task.assigneeName || "Não atribuído",
        team: task.departmentName,
        status: task.statusName,
        priority: task.priorityName,
        due_at: task.dueAt,
        sla_due_at: task.slaDueAt,
        amount_cents: 0,
        description: JSON.stringify({
          protocol: task.protocol,
          prioritySeverityOrder: data.taskModule?.priorities.find(
            (priority) => priority.id === task.priorityId,
          )?.severityOrder,
          slaState: task.slaState,
          cancelled: task.cancelled,
          cancellationRequest: task.cancellationRequest,
          creatorName: task.creatorName,
          approverName:
            data.taskModule?.collaborators.find(
              (person) => person.id === task.approverUserId,
            )?.name || "",
          sourceDepartment:
            data.taskModule?.departments.find(
              (sector) => sector.id === task.sourceDepartmentId,
            )?.name || "",
          slaPolicyName:
            data.taskModule?.slaPolicies.find(
              (sla) => sla.id === task.slaPolicyId,
            )?.name || "",
          clientNotificationState: task.clientNotificationState,
          comments: task.comments.length,
        }),
        version: task.version,
        created_at: task.createdAt,
        updated_at: task.updatedAt,
      }),
    );
    data.agendaModule?.commitments.forEach((entry) =>
      normalized.push({
        id: `agenda-${entry.id}`,
        module: "work",
        record_type: entry.typeName || "Compromisso",
        title: entry.title,
        customer_id: null,
        customer_name: "",
        owner: entry.responsibleName,
        team:
          data.agendaModule?.calendars.find(
            (calendar) => calendar.id === entry.agendaId,
          )?.departmentName || "Agenda",
        status: entry.statusName,
        priority: "P3",
        due_at: entry.startsAt,
        sla_due_at: null,
        amount_cents: 0,
        description: JSON.stringify({
          participants: entry.participantUserIds.length,
          agendaId: entry.agendaId,
        }),
        version: 1,
        created_at: entry.startsAt,
        updated_at: entry.startsAt,
      }),
    );
    data.suggestionModule?.suggestions.forEach((entry) =>
      normalized.push({
        id: `suggestion-${entry.id}`,
        module: "suggestions",
        record_type: "Sugestão",
        title: entry.name,
        customer_id: entry.customerId,
        customer_name: entry.customerName,
        owner: entry.responsibleName || "Não atribuído",
        team: "Sugestões",
        status: entry.statusName,
        priority: entry.priorityName,
        due_at: null,
        sla_due_at: null,
        amount_cents: 0,
        description: JSON.stringify({
          protocol: entry.protocol,
          strategicClient: entry.strategicClient,
          cancellationRisk: entry.cancellationRisk,
          comments: entry.comments.length,
        }),
        version: entry.version,
        created_at: entry.createdAt,
        updated_at: entry.updatedAt,
      }),
    );
    data.audit
      .filter((entry) =>
        /access|login|external|link/i.test(
          `${entry.action} ${entry.resource} ${entry.module}`,
        ),
      )
      .forEach((entry) =>
        normalized.push({
          id: `access-${entry.id}`,
          module: "access",
          record_type: entry.resource || "Acesso externo",
          title: entry.action,
          customer_id: null,
          customer_name: "",
          owner: entry.actor_email,
          team: entry.module || "Acesso",
          status: entry.result,
          priority: "P3",
          due_at: null,
          sla_due_at: null,
          amount_cents: 0,
          description: entry.details,
          version: 1,
          created_at: entry.created_at,
          updated_at: entry.created_at,
        }),
      );
    return normalized;
  })();
  const canSeeNavigationItem = (item: NavigationItem): boolean => {
    if (item.children?.length) return item.children.some(canSeeNavigationItem);
    if (!item.module) return false;
    if (item.adminSection?.startsWith("whatsapp"))
      return userCanNavigate(data.user, "admin", item.adminSection);
    return (
      userCan(data.user, item.module, "view") ||
      userCan(data.user, item.module, "edit")
    );
  };
  const navigationGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.flatMap((item) => {
      const children = item.children?.filter(canSeeNavigationItem);
      const candidate = children ? { ...item, children } : item;
      return canSeeNavigationItem(candidate) ? [candidate] : [];
    }),
  })).filter((group) => group.items.length > 0);
  const workspaceTargets: Array<
    WorkspaceDestination & { route: WorkspaceRoute }
  > = [];
  const collectDestination = (item: NavigationItem, group: string) => {
    if (item.children?.length) {
      item.children.forEach((child) => collectDestination(child, group));
      return;
    }
    if (!item.module) return;
    const route: WorkspaceRoute = {
      module: item.module,
      adminPage: item.adminSection,
      commercialFlow: item.commercialFlow,
      csFlow: item.csFlow,
      reportingSection: item.reportingSection,
    };
    workspaceTargets.push({
      key: workspaceDestinationKey(route),
      label: item.label,
      group,
      description:
        (item.adminSection
          ? (
              {
                collaborators:
                  "Cadastro funcional, setores e acesso dos colaboradores.",
                permissions:
                  "Grupos de acesso e permissões por funcionalidade.",
                links: "Links de portais, painéis e formulários do sistema.",
                notices: "Comunicados, eventos e confirmações de leitura.",
                audit:
                  "Histórico de alterações, usuários e operações realizadas.",
                recruitment:
                  "Candidatos, etapas e avaliações do processo seletivo.",
              } as Record<string, string>
            )[item.adminSection]
          : undefined) ||
        moduleDescriptions[item.module] ||
        "Cadastros e controles da operação.",
      icon: item.icon,
      route,
    });
  };
  navigationGroups.forEach((group) =>
    group.items.forEach((item) => collectDestination(item, group.label)),
  );
  const currentDestinationKey = workspaceDestinationKey({
    module: active,
    adminPage: active === "admin" ? adminSection : undefined,
    commercialFlow: active === "commercial" ? commercialFlow : undefined,
    csFlow: active === "cs" ? csFlow : undefined,
    reportingSection: active === "reporting" ? reportingSection : undefined,
  });
  const currentDestination = workspaceTargets.find(
    (item) => item.key === currentDestinationKey,
  );
  const workspaceTitle = historyClientId
    ? "Histórico do cliente"
    : indicatorsOpen
      ? "Indicadores · " + (currentDestination?.label || MODULES[active].label)
      : currentDestination?.label || MODULES[active].label;
  // Pedidos ao servidor para marcar como lidas as notificações escolhidas. As de
  // chegada, comentário e agenda não têm registro no servidor e só são guardadas no navegador.
  const notificationReadRequests = (
    selected: AppNotification[],
  ): Array<Record<string, unknown>> => {
    return [
      ...selected
        .filter((entry) => entry.category === "task")
        .map((entry) => ({
          action: "markTaskNotificationRead",
          notificationId: entry.id.slice("task-".length),
        })),
      ...selected
        .filter((entry) => entry.category === "notice")
        .map((entry) => ({
          action: "markNoticeRead",
          id: entry.sourceId,
        })),
      ...(data.internalChatModule?.rooms
        .filter(
          (entry) =>
            entry.unreadCount > 0 &&
            selected.some(
              (notification) =>
                notification.category === "chat" &&
                notification.sourceId === entry.id,
            ),
        )
        .map((entry) => ({
          action: "markInternalChatRoomRead",
          roomId: entry.id,
        })) ?? []),
      ...pendingReminders
        .filter(
          ({ item }) =>
            userCan(data.user, "reminders", "edit") &&
            selected.some(
              (entry) =>
                entry.category === "reminder" && entry.sourceId === item.id,
            ),
        )
        .map(({ item, detail }) => ({
          action: "updateWorkItem",
          id: item.id,
          title: item.title,
          owner: item.owner,
          customerName: item.customer_name,
          amountCents: item.amount_cents,
          version: item.version,
          description: JSON.stringify({
            ...detail,
            seenAt: new Date().toISOString(),
            seenBy: data.user.displayName,
          }),
        })),
    ];
  };
  const postNotificationReads = (requests: Array<Record<string, unknown>>) =>
    Promise.all(
      requests.map(async (payload) => {
        // keepalive: o clique numa notificação pode recarregar a página logo em seguida.
        const response = await fetch("/api/operations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          keepalive: true,
        });
        if (!response.ok)
          throw new Error("Falha ao atualizar uma notificação.");
      }),
    );
  const dismissNotificationsLocally = (ids: string[]) =>
    setDismissedNotificationIds((current) => {
      const next = new Set([...current, ...ids]);
      try {
        localStorage.setItem(
          `dontus:read-operational-notifications:${data.user.email}`,
          JSON.stringify([...next].slice(-2000)),
        );
      } catch {
        /* armazenamento local indisponível */
      }
      return next;
    });
  // Leitura automática do painel (3 s visível) e clique numa notificação: marca só as
  // escolhidas, em segundo plano, sem travar a tela nem fechar o painel.
  const markNotificationsRead = async (selected: AppNotification[]) => {
    const readable = selected.filter((entry) => entry.category !== "chat");
    if (!readable.length) return;
    const ids = readable.map((entry) => entry.id);
    const requests = notificationReadRequests(readable);
    dismissNotificationsLocally(ids);
    if (!requests.length) return;
    try {
      await postNotificationReads(requests);
      await load(true);
    } catch {
      setDismissedNotificationIds((current) => {
        const next = new Set(current);
        ids.forEach((id) => next.delete(id));
        return next;
      });
      setToast({
        kind: "error",
        message: "Não foi possível marcar a notificação como lida.",
      });
    }
  };
  // Abrir uma notificação também a marca como lida (as de chat são lidas ao abrir a conversa).
  const openNotificationEntry = (entry: AppNotification) => {
    if (
      entry.category !== "chat" &&
      (entry.read === false ||
        notificationEntries.some((current) => current.id === entry.id))
    )
      void markNotificationsRead([entry]);
    setNotificationCenterOpen(false);
    setNotificationsPageOpen(false);
    if (entry.roomId) {
      setChatRoomTarget(entry.roomId);
      navigate("internalChat");
      return;
    }
    if (entry.targetUrl) {
      window.location.href = entry.targetUrl;
      return;
    }
    navigate(entry.module as ModuleKey);
  };
  const openNotificationsPage = () => {
    setNotificationCenterOpen(false);
    setIndicatorsOpen(false);
    setHistoryClientId("");
    setNotificationsPageOpen(true);
  };
  const markAllNotificationsRead = async () => {
    const visibleNotificationIds = notificationEntries.map((entry) => entry.id);
    // Como antes: todas as notificações do sistema e todas as conversas com mensagens não lidas.
    const requests = [
      ...notificationReadRequests(
        policyNotifications.filter((entry) => entry.category !== "chat"),
      ),
      ...(data.internalChatModule?.rooms
        .filter((entry) => entry.unreadCount > 0)
        .map((entry) => ({
          action: "markInternalChatRoomRead",
          roomId: entry.id,
        })) ?? []),
    ];
    const finishLocally = () => {
      dismissNotificationsLocally(visibleNotificationIds);
      setNotificationCenterOpen(false);
      setToast({
        kind: "success",
        message: "Todas as notificações foram marcadas como vistas.",
      });
    };
    if (!requests.length) {
      finishLocally();
      return;
    }
    setBusy(true);
    try {
      await postNotificationReads(requests);
      await load(true);
      finishLocally();
    } catch {
      setToast({
        kind: "error",
        message: "Não foi possível marcar todas as notificações como vistas.",
      });
    } finally {
      setBusy(false);
    }
  };
  const renderNavigationItem = (
    item: NavigationItem,
    path: string,
    depth = 0,
  ): React.ReactNode => {
    const {
      label,
      icon: Icon,
      module,
      adminSection: itemAdminSection,
      commercialFlow: itemCommercialFlow,
      csFlow: itemCsFlow,
      reportingSection: itemReportingSection,
      analyticsDepartment: itemAnalyticsDepartment,
      children,
    } = item;
    const hasChildren = Boolean(children?.length);
    const itemCollapsed = collapsedNavItems[path] === true;
    const nested = depth > 0;
    const activeItem = Boolean(
      (module &&
        active === module &&
        (!itemAdminSection || adminSection === itemAdminSection) &&
        (!itemCommercialFlow || commercialFlow === itemCommercialFlow) &&
        (!itemCsFlow || csFlow === itemCsFlow) &&
        (!itemReportingSection || reportingSection === itemReportingSection) &&
        (!itemAnalyticsDepartment ||
          analyticsDepartment === itemAnalyticsDepartment)) ||
      (!module &&
        label.includes("BI") &&
        active === "reporting" &&
        reportingSection === "bi"),
    );
    const itemClassName = nested
      ? `nav-subitem ${hasChildren ? "nav-subitem-parent" : ""} ${activeItem ? "active" : ""}`
      : `nav-item ${hasChildren ? "nav-parent-item" : ""} ${activeItem ? "active" : ""}`;
    const iconSize = nested ? 14 : 18;
    const navigationControl = itemAnalyticsDepartment ? (
      <button
        className={itemClassName}
        onClick={() => {
          setAnalyticsDepartment(itemAnalyticsDepartment);
          navigate("reporting", undefined, undefined, undefined, "bi");
        }}
      >
        <Icon size={iconSize} />
        <span>{label}</span>
      </button>
    ) : label.includes("BI") ? (
      <button
        className={itemClassName}
        onClick={() =>
          navigate("reporting", undefined, undefined, undefined, "bi")
        }
      >
        <Icon size={iconSize} />
        <span>{label}</span>
      </button>
    ) : module ? (
      <button
        className={itemClassName}
        title={label}
        aria-label={label}
        aria-current={activeItem ? "page" : undefined}
        onPointerEnter={() => {
          void preloadWorkspace(module);
        }}
        onFocus={() => {
          void preloadWorkspace(module);
        }}
        onClick={() =>
          navigate(
            module,
            itemAdminSection,
            itemCommercialFlow,
            itemCsFlow,
            itemReportingSection,
          )
        }
      >
        <Icon size={iconSize} />
        <span>{label}</span>
        {module === "internalChat" && internalChatUnread > 0 && (
          <b className="nav-unread-badge">
            {internalChatUnread > 99 ? "99+" : internalChatUnread}
          </b>
        )}
        {module === "tasks" && assignedOpenTaskCount > 0 && (
          <b className="nav-unread-badge">
            {assignedOpenTaskCount > 99 ? "99+" : assignedOpenTaskCount}
          </b>
        )}
        {module === "notices" && noticeUnread > 0 && (
          <b className="nav-unread-badge">
            {noticeUnread > 99 ? "99+" : noticeUnread}
          </b>
        )}
        {module === "reminders" && reminderUnread > 0 && (
          <b className="nav-unread-badge reminder">
            {reminderUnread > 99 ? "99+" : reminderUnread}
          </b>
        )}
        {module === "waitingQueue" && waitingQueueCount > 0 && (
          <b className="nav-unread-badge waiting">
            {waitingQueueCount > 99 ? "99+" : waitingQueueCount}
          </b>
        )}
      </button>
    ) : (
      <div
        className={`${itemClassName} ${nested ? "nav-subitem-static" : "nav-item-static"}`}
        aria-disabled="true"
      >
        <Icon size={iconSize} />
        <span>{label}</span>
      </div>
    );
    return (
      <div
        className={
          hasChildren ? `catalog-nav-wrap nav-depth-${depth}` : undefined
        }
        key={path}
      >
        {hasChildren ? (
          <button
            className={itemClassName}
            type="button"
            onClick={() =>
              setCollapsedNavItems((current) => ({
                ...current,
                [path]: !itemCollapsed,
              }))
            }
            aria-expanded={!itemCollapsed}
          >
            <Icon size={iconSize} />
            <span>{label}</span>
            <ChevronDown
              className={itemCollapsed ? "" : "expanded"}
              size={15}
            />
          </button>
        ) : (
          <div className="nav-leaf-row">{navigationControl}</div>
        )}
        {hasChildren && !itemCollapsed && (
          <div
            className={`catalog-subnav ${nested ? "catalog-subnav-nested" : ""}`}
            aria-label={`Opções de ${label}`}
          >
            {children?.map((child) =>
              renderNavigationItem(child, `${path}:${child.label}`, depth + 1),
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <OperationsContextProvider
      allowed={userCan(data.user, "access", "view")}
      customers={data.customers}
      people={[
        ...new Map(
          [
            ...(
              data.assignmentDirectory?.employees ??
              data.waitingQueueDirectory?.employees ??
              []
            ).map((person) => ({ id: person.id, name: person.displayName })),
            ...(data.customerModule?.collaborators ?? [])
              .filter((person) => person.active)
              .map((person) => ({ id: person.id, name: person.displayName })),
            ...(data.taskModule?.collaborators ?? [])
              .filter((person) => person.active)
              .map((person) => ({ id: person.id, name: person.name })),
            ...(data.access?.employees ?? [])
              .filter((person) => person.active && !person.blockedAt)
              .map((person) => ({ id: person.id, name: person.displayName })),
          ].map((person) => [person.id, person]),
        ).values(),
      ].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))}
    >
      <SalesCelebration />
      <QueueArrivalNotice />
      <CommentEnterSupport />
      <KanbanDragSupport />
      <RecordPagesProvider
        data={data}
        module={active}
        scope={currentDestinationKey}
        onEnter={() => void load(true)}
        onRows={(path, rows) =>
          setData((current) =>
            current ? mergeRecordPage(current, path, rows) : current,
          )
        }
      >
        <ReminderFilterProvider
          records={data.items.filter((entry) => entry.module === "reminders")}
        >
          <div
            className={[
              "app-shell",
              active === "internalChat" && !notificationsPageOpen
                ? "internal-chat-active"
                : "",
              theme === "dark" ? "theme-dark" : "theme-light",
              backgroundImage && active !== "internalChat"
                ? "has-workspace-background"
                : "",
              active === "chat" ? "chat-focus-mode" : "",
              focusMode ? "workspace-focus" : "",
              `agenda-visual-${agendaVisual}`,
              `system-accent-${agendaVisual}`,
            ].join(" ")}
          >
            <a className="workspace-skip-link" href="#workspace-content">
              Pular para o conteúdo
            </a>
            <aside
              id="workspace-sidebar"
              className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}
            >
              <div className="brand">
                <Image
                  src="/dontus-logo.png"
                  alt="Dontus Gestão Odontológica"
                  width={184}
                  height={52}
                  priority
                  unoptimized
                />
              </div>
              <nav aria-label="Navegação principal">
                {navigationGroups.map((group) => {
                  const groupCollapsed =
                    collapsedNavGroups[group.label] === true;
                  return (
                    <div
                      className={`nav-group ${groupCollapsed ? "collapsed" : ""}`}
                      key={group.label}
                    >
                      <button
                        className="nav-group-toggle"
                        type="button"
                        onClick={() => {
                          setCollapsedNavGroups((current) => ({
                            ...current,
                            [group.label]: !groupCollapsed,
                          }));
                          if (group.label === "Administração")
                            setCollapsedNavItems((current) => ({
                              ...current,
                              "Administração:WhatsApp": true,
                            }));
                        }}
                        aria-expanded={!groupCollapsed}
                      >
                        <span>{group.label}</span>
                        <ChevronDown
                          className={groupCollapsed ? "" : "expanded"}
                          size={14}
                        />
                      </button>
                      {!groupCollapsed && (
                        <div className="nav-group-items">
                          {group.items.map((item) =>
                            renderNavigationItem(
                              item,
                              `${group.label}:${item.label}`,
                            ),
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </nav>
              <div className="sidebar-footer">
                <button
                  className="sidebar-account"
                  onClick={() => setAccountMenuOpen((current) => !current)}
                  aria-expanded={accountMenuOpen}
                >
                  <ProfileAvatar
                    name={data.user.displayName}
                    photo={data.user.photoDataUrl}
                    coordinator={data.user.isCoordinator}
                  />
                  <span>
                    <strong>{data.user.displayName}</strong>
                    <small>{data.user.jobTitle || data.user.role}</small>
                  </span>
                  <ChevronDown size={15} />
                </button>
                {accountMenuOpen && (
                  <div className="account-menu">
                    <button
                      onClick={() => {
                        setProfileEditable(true);
                        setProfileEmployee({ id: "me" });
                        setAccountMenuOpen(false);
                      }}
                    >
                      Perfil
                    </button>
                    <button
                      onClick={() => {
                        setChangingPassword(true);
                        setAccountMenuOpen(false);
                      }}
                    >
                      Alterar senha
                    </button>
                    <button className="signout" onClick={() => void signOut()}>
                      Sair do sistema
                    </button>
                  </div>
                )}
              </div>
            </aside>

            {mobileNav && (
              <button
                className="nav-backdrop"
                aria-label="Fechar navegação"
                onClick={() => setMobileNav(false)}
              />
            )}

            <main
              className={`main ${active === "internalChat" && !notificationsPageOpen ? "internal-chat-active" : ""}`}
              style={
                active === "internalChat" ? undefined : workspaceBackgroundStyle
              }
            >
              <WorkspaceExperience
                destinations={workspaceTargets}
                currentKey={currentDestinationKey}
                currentTitle={workspaceTitle}
                userEmail={data.user.email}
                onNavigate={(key) => {
                  const target = workspaceTargets.find(
                    (item) => item.key === key,
                  );
                  if (target)
                    navigate(
                      target.route.module,
                      target.route.adminPage,
                      target.route.commercialFlow,
                      target.route.csFlow,
                      target.route.reportingSection,
                    );
                }}
                onSearchRecords={(query) =>
                  globalSearchInput.current?.search(query)
                }
                lastUpdatedAt={lastUpdatedAt}
                syncing={syncing}
                syncError={syncError}
                realtimeConnected={realtimeConnected}
                focusMode={focusMode}
                onFocusModeChange={setFocusMode}
              >
                <button
                  className="icon-button menu-button"
                  onClick={() => setMobileNav((current) => !current)}
                  aria-label={mobileNav ? "Fechar menu" : "Abrir menu"}
                  aria-controls="workspace-sidebar"
                  aria-expanded={mobileNav}
                >
                  <Menu size={21} />
                </button>
                <GlobalRecordSearch
                  data={data}
                  controlRef={globalSearchInput}
                  onOpenEmployee={openEmployeeFromGlobalSearch}
                  onOpenClientHistory={openClientHistoryPage}
                  onSelectResult={selectGlobalSearchResult}
                />
                <div className="topbar-actions">
                  <button
                    className="icon-button background-shortcut"
                    onClick={() =>
                      active === "internalChat"
                        ? window.dispatchEvent(
                            new Event("dontus:chat-appearance"),
                          )
                        : setBackgroundModalOpen(true)
                    }
                    aria-label="Alterar imagem de fundo"
                    title="Alterar imagem de fundo"
                  >
                    <Upload size={18} />
                  </button>
                  <button
                    className="icon-button theme-toggle"
                    onClick={() =>
                      changeTheme(theme === "dark" ? "light" : "dark")
                    }
                    aria-label={
                      theme === "dark"
                        ? "Ativar modo claro"
                        : "Ativar modo escuro"
                    }
                    title={
                      theme === "dark"
                        ? "Ativar modo claro"
                        : "Ativar modo escuro"
                    }
                  >
                    {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
                  </button>
                  <div className="topbar-celebration-wrap">
                    <button
                      className={`icon-button celebration-button ${todayCelebrations.length ? "has-celebration" : ""}`}
                      onClick={() =>
                        setCelebrationCenterOpen((current) => !current)
                      }
                      aria-label={`${todayCelebrations.length} aniversariante(s) hoje`}
                      title="Aniversários de hoje"
                    >
                      <CalendarDays size={18} />
                      {todayCelebrations.length > 0 && (
                        <b>{todayCelebrations.length}</b>
                      )}
                    </button>
                    {celebrationCenterOpen && (
                      <section className="celebration-center">
                        <header>
                          <span>
                            <strong>Aniversários de hoje</strong>
                            <small>Datas especiais da equipe</small>
                          </span>
                          <button
                            onClick={() => setCelebrationCenterOpen(false)}
                            aria-label="Fechar aniversários"
                          >
                            <X size={15} />
                          </button>
                        </header>
                        <div>
                          {todayCelebrations.length === 0 ? (
                            <p>Nenhum aniversário hoje.</p>
                          ) : (
                            todayCelebrations.map(({ employee, kinds }) => (
                              <article
                                data-reminder-entity-id={employee.id}
                                key={employee.id}
                              >
                                {employee.photoDataUrl ? (
                                  <img src={employee.photoDataUrl} alt="" />
                                ) : (
                                  <span className="celebration-avatar">
                                    {employee.displayName
                                      .slice(0, 2)
                                      .toUpperCase()}
                                  </span>
                                )}
                                <span>
                                  <strong>{employee.displayName}</strong>
                                  <small>{kinds.join(" · ")}</small>
                                </span>
                              </article>
                            ))
                          )}
                        </div>
                      </section>
                    )}
                  </div>
                  <button
                    className={`icon-button topbar-chat-button ${internalChatUnread > 0 ? "has-unread" : ""}`}
                    onClick={() => {
                      setChatRoomTarget(latestUnreadRoom?.id ?? "");
                      navigate("internalChat");
                    }}
                    aria-label={
                      internalChatUnread
                        ? `${internalChatUnread} mensagem(ns) recebida(s)`
                        : "Abrir Chat Dontus"
                    }
                    title="Mensagens recebidas"
                  >
                    <MessageCircleMore size={18} />
                    {internalChatUnread > 0 && (
                      <b>
                        {internalChatUnread > 99 ? "99+" : internalChatUnread}
                      </b>
                    )}
                  </button>
                  <DesktopAppControls unreadCount={notificationTotal} />
                  <div className="notification-center-wrap">
                    <button
                      className="icon-button notification-button"
                      aria-label={
                        notificationTotal
                          ? `${notificationTotal} notificações`
                          : "Sem notificações"
                      }
                      onClick={() =>
                        setNotificationCenterOpen((current) => !current)
                      }
                    >
                      <Bell size={19} />
                      {notificationTotal > 0 && (
                        <b>
                          {notificationTotal > 99 ? "99+" : notificationTotal}
                        </b>
                      )}
                    </button>
                    {notificationCenterOpen && (
                      <NotificationCenter
                        entries={notificationEntries}
                        history={notificationHistory}
                        busy={busy}
                        onClose={() => setNotificationCenterOpen(false)}
                        onMarkAll={() => void markAllNotificationsRead()}
                        onRead={(selected) =>
                          void markNotificationsRead(selected)
                        }
                        onOpen={openNotificationEntry}
                        onViewAll={openNotificationsPage}
                      />
                    )}
                  </div>
                </div>
              </WorkspaceExperience>
              <div
                id="workspace-content"
                tabIndex={-1}
                className={`content ${active === "internalChat" && !notificationsPageOpen ? "internal-chat-active" : ""} ${(indicatorsOpen && canViewOperationIndicators) || historyClientId ? "indicators-page-active" : ""}`}
              >
                <Suspense
                  fallback={
                    <section role="status" className="empty-state">
                      Carregando módulo...
                    </section>
                  }
                >
                  {notificationsPageOpen ? (
                    <NotificationsPage
                      dismissedIds={dismissedNotificationIds}
                      revision={policyNotifications}
                      onUnauthorized={expireSession}
                      busy={busy}
                      onClose={() => setNotificationsPageOpen(false)}
                      onOpen={openNotificationEntry}
                      onRead={markNotificationsRead}
                      onMarkAll={markAllNotificationsRead}
                    />
                  ) : historyClientId ? (
                    <ClientHistoryPage
                      query={historyClientId}
                      data={data}
                      canEdit={userCan(data.user, "customers", "edit")}
                      busy={busy}
                      operate={operate}
                      onClose={closeClientHistoryPage}
                      onNavigate={(module) => {
                        closeClientHistoryPage();
                        navigate(module);
                      }}
                    />
                  ) : indicatorsOpen &&
                    operationContext &&
                    canViewOperationIndicators ? (
                    operationContext.module === "commercial" &&
                    commercialFlow === "retention" ? (
                      <RetentionIndicatorsBoard
                        title={operationContext.title}
                        contextKey="commercial:retention"
                        items={indicatorItems}
                        catalogs={data.customerModule?.catalogs ?? []}
                        initialPeriod={kanbanMonth}
                        onClose={closeIndicatorsPage}
                      />
                    ) : (
                      <OperationIndicatorsBoard
                        title={
                          generalIndicators && active === "cs"
                            ? "Indicadores gerais · Ativação e Retenção"
                            : operationContext.title
                        }
                        module={operationContext.module}
                        contextKey={`${active}:${commercialFlow}:${generalIndicators && active === "cs" ? "general" : csFlow}:${adminSection}`}
                        items={indicatorItems}
                        employees={assignmentEmployees}
                        catalogs={data.customerModule?.catalogs ?? []}
                        customers={data.customers}
                        onClose={closeIndicatorsPage}
                      />
                    )
                  ) : (
                    <>
                      {((operationContext && canViewOperationIndicators) ||
                        showFunctionPeriod) && (
                        <OperationIndicatorsLauncher
                          pageKey={`${active}:${commercialFlow}:${csFlow}`}
                          period={
                            showFunctionPeriod &&
                            ![
                              "support",
                              "serviceRequests",
                              "serviceFollowup",
                              "suggestions",
                              "waitingQueue",
                              "ti",
                            ].includes(active) &&
                            !(
                              active === "commercial" &&
                              commercialFlow !== "qualification"
                            )
                              ? kanbanMonth
                              : undefined
                          }
                          onPeriodChange={setKanbanMonth}
                          onOpen={
                            canViewOperationIndicators
                              ? () => {
                                  setGeneralIndicators(false);
                                  openIndicatorsPage();
                                }
                              : undefined
                          }
                          onGeneral={
                            active === "cs" && csFlow === "onboarding"
                              ? () => {
                                  setGeneralIndicators(true);
                                  openIndicatorsPage();
                                }
                              : undefined
                          }
                        />
                      )}
                      {active === "dashboard" &&
                        (dashboardPage === "portal" ? (
                          <PortalDontus
                            data={data}
                            busy={busy}
                            operate={operate}
                            onBack={() => setDashboardPage("home")}
                          />
                        ) : (
                          <Dashboard
                            data={data}
                            onNavigate={navigate}
                            onPortal={() => setDashboardPage("portal")}
                          />
                        ))}
                      {active === "customers" && data.customerModule && (
                        <CustomersView
                          customers={data.customers}
                          catalogs={data.customerModule.catalogs}
                          items={data.items}
                          selected={null}
                          onSelect={(customer) =>
                            customer &&
                            openClientHistoryPage(
                              customer.document_masked || customer.id,
                            )
                          }
                          onCreate={() => openCreate("customers")}
                          onOpenSettings={
                            userCan(data.user, "customers", "manage")
                              ? () => openFunctionSettings("customers")
                              : undefined
                          }
                          canCreate={userCan(data.user, "customers", "create")}
                          canEdit={userCan(data.user, "customers", "edit")}
                          busy={busy}
                          operate={operate}
                        />
                      )}
                      {active === "commercial" && data.customerModule && (
                        <CommercialLeadsModule
                          key={commercialFlow}
                          flow={commercialFlow}
                          period={kanbanMonth}
                          onPeriodChange={setKanbanMonth}
                          catalogs={data.customerModule.catalogs}
                          customers={data.customers}
                          items={kanbanItems}
                          marketingCampaigns={data.items.filter(
                            (item) => item.module === "marketing",
                          )}
                          sellers={data.customerModule.commercialSellers ?? []}
                          employees={assignmentEmployees}
                          agendaModule={data.agendaModule}
                          currentUser={data.user}
                          busy={busy}
                          canCreate={userCan(data.user, "commercial", "create")}
                          canEdit={userCan(data.user, "commercial", "edit")}
                          canDelete={userCan(data.user, "commercial", "edit")}
                          operate={operate}
                          onOpenSettings={
                            userCan(data.user, "commercial", "manage")
                              ? () => openFunctionSettings("commercialCatalogs")
                              : undefined
                          }
                        />
                      )}
                      {active === "cs" &&
                        data.customerModule &&
                        (csFlow === "enterprise" ? (
                          <CustomerSuccessModule
                            flow={csFlow}
                            catalogs={data.customerModule.catalogs}
                            items={kanbanItems}
                            customers={data.customers}
                            agendaModule={data.agendaModule}
                            taskModule={data.taskModule}
                            employees={assignmentEmployees}
                            currentUser={data.user}
                            busy={busy}
                            canEdit={userCan(data.user, "cs", "edit")}
                            canDelete={userCan(data.user, "cs", "edit")}
                            canCreateTask={userCan(
                              data.user,
                              "cancellations",
                              "create",
                            )}
                            operate={operate}
                            onOpenSettings={
                              userCan(data.user, "cs", "manage")
                                ? () =>
                                    openFunctionSettings("enterpriseCatalogs")
                                : undefined
                            }
                          />
                        ) : (
                          <CustomerSuccessJourneyModule
                            key={csFlow}
                            distribution={data.customerModule.csDistribution}
                            flow={csFlow}
                            catalogs={data.customerModule.catalogs}
                            items={kanbanItems}
                            customers={data.customers}
                            agendaModule={data.agendaModule}
                            taskModule={data.taskModule}
                            employees={assignmentEmployees}
                            currentUser={data.user}
                            busy={busy}
                            canCreate={userCan(data.user, "cs", "create")}
                            canEdit={
                              userCan(data.user, "cs", "edit") ||
                              userCan(data.user, "cs", "approve")
                            }
                            canDelete={userCan(data.user, "cs", "edit")}
                            canCreateTask={userCan(
                              data.user,
                              "cancellations",
                              "create",
                            )}
                            operate={operate}
                            onOpenSettings={
                              userCan(data.user, "cs", "manage")
                                ? () => openFunctionSettings("csCatalogs")
                                : undefined
                            }
                          />
                        ))}
                      {active === "cancellations" && data.customerModule && (
                        <CancellationsModule
                          taskModule={data.taskModule}
                          canCreateTask={userCan(data.user, "tasks", "create")}
                          canViewOtherTaskDepartments={
                            userCan(data.user, "tasks", "manage") ||
                            userHasCapability(
                              data.user,
                              "tasks",
                              "viewOtherDepartments",
                            )
                          }
                          uploadTaskAttachments={(id, files, onUploaded) =>
                            uploadTaskAttachments(
                              id,
                              files,
                              undefined,
                              onUploaded,
                            )
                          }
                          items={kanbanItems}
                          customers={data.customers}
                          catalogs={data.customerModule.catalogs}
                          employees={assignmentEmployees}
                          currentUser={data.user}
                          busy={busy}
                          canCreate={userCan(
                            data.user,
                            "cancellations",
                            "create",
                          )}
                          canEdit={userCan(data.user, "cancellations", "edit")}
                          canDelete={userCan(
                            data.user,
                            "cancellations",
                            "edit",
                          )}
                          operate={operate}
                          onOpenSettings={
                            userCan(data.user, "cancellations", "manage")
                              ? () =>
                                  openFunctionSettings("cancellationCatalogs")
                              : undefined
                          }
                        />
                      )}
                      {active === "hr" && data.customerModule && (
                        <HrManagementModule
                          items={kanbanItems}
                          catalogs={data.customerModule.catalogs}
                          employees={data.access?.employees ?? []}
                          currentUser={data.user}
                          busy={busy}
                          canEdit={userCan(data.user, "hr", "edit")}
                          operate={operate}
                          onOpenSettings={
                            userCan(data.user, "hr", "manage")
                              ? () => openFunctionSettings("hrCatalogs")
                              : undefined
                          }
                        />
                      )}
                      {active === "support" && data.customerModule && (
                        <ServiceRecordsModule
                          items={data.items}
                          period={kanbanMonth}
                          onPeriodChange={setKanbanMonth}
                          onClearPeriod={() =>
                            setKanbanMonth(brasiliaMonthKey())
                          }
                          customers={data.customers}
                          catalogs={data.customerModule.catalogs}
                          employees={assignmentEmployees}
                          departments={assignmentDepartments}
                          currentUser={data.user}
                          busy={busy}
                          canCreate={userCan(data.user, "support", "create")}
                          canEdit={userCan(data.user, "support", "edit")}
                          canDelete={userCan(data.user, "support", "edit")}
                          operate={operate}
                          onOpenSettings={
                            userCan(data.user, "support", "manage")
                              ? () => openFunctionSettings("serviceCatalogs")
                              : undefined
                          }
                        />
                      )}
                      {active === "waitingQueue" && (
                        <WaitingQueueModule
                          period={kanbanMonth}
                          onPeriodChange={setKanbanMonth}
                          onClearPeriod={() =>
                            setKanbanMonth(brasiliaMonthKey())
                          }
                          items={kanbanItems}
                          employees={
                            data.waitingQueueDirectory?.employees ??
                            data.access?.employees ??
                            []
                          }
                          departments={
                            data.waitingQueueDirectory?.departments ??
                            data.access?.departments ??
                            []
                          }
                          currentUser={data.user}
                          busy={busy}
                          operate={operate}
                          onOpenSettings={
                            userCan(data.user, "waitingQueue", "manage")
                              ? () =>
                                  openFunctionSettings("waitingQueueCatalogs")
                              : undefined
                          }
                        />
                      )}
                      {active === "referrals" && data.customerModule && (
                        <ReferralsModule
                          items={data.items}
                          catalogs={data.customerModule.catalogs}
                          employees={assignmentEmployees}
                          currentUser={data.user}
                          busy={busy}
                          canEdit={userCan(data.user, "referrals", "edit")}
                          canManage={userCan(data.user, "referrals", "manage")}
                          operate={operate}
                        />
                      )}
                      {active === "commissions" && data.customerModule && (
                        <CommissionsModule
                          items={data.items}
                          customers={data.customers}
                          catalogs={data.customerModule.catalogs}
                          employees={assignmentEmployees}
                          currentUser={data.user}
                          busy={busy}
                          canApprove={userCan(
                            data.user,
                            "commissions",
                            "approve",
                          )}
                          canManage={userCan(
                            data.user,
                            "commissions",
                            "manage",
                          )}
                          operate={operate}
                        />
                      )}
                      {active === "goals" && (
                        <GoalsModule
                          items={data.items}
                          taskItems={data.taskModule?.tasks ?? []}
                          catalogs={data.customerModule?.catalogs ?? []}
                          employees={assignmentEmployees}
                          departments={assignmentDepartments}
                          currentUser={data.user}
                          busy={busy}
                          canCreate={userCan(data.user, "goals", "create")}
                          canEdit={userCan(data.user, "goals", "edit")}
                          canManage={userCan(data.user, "goals", "manage")}
                          operate={operate}
                        />
                      )}
                      {active === "surveys" && (
                        <SatisfactionSurveysModule
                          items={data.items}
                          employees={assignmentEmployees}
                          departments={assignmentDepartments}
                          currentUser={data.user}
                          busy={busy}
                          canEdit={userCan(data.user, "surveys", "edit")}
                          operate={operate}
                        />
                      )}
                      {["finance", "procurement"].includes(active) && (
                        <ModuleView
                          module={active}
                          items={moduleItems}
                          customers={data.customers}
                          appointments={data.appointments}
                          view={view}
                          onView={setView}
                          onCreate={() => openCreate(active)}
                          onOpen={setSelectedItem}
                          canCreate={userCan(data.user, active, "create")}
                          canEdit={userCan(data.user, active, "edit")}
                          onMove={(item, status) =>
                            operate(
                              {
                                action: "transitionWorkItem",
                                id: item.id,
                                nextStatus: status,
                                version: item.version,
                                confirmed: true,
                                boardMove: true,
                              },
                              `Registro movido para ${status}.`,
                            )
                          }
                        />
                      )}
                      {active === "lia" && (
                        <LiaJourneyModule
                          onOpenCancellations={
                            userCan(data.user, "cancellations", "view")
                              ? () => navigate("cancellations")
                              : undefined
                          }
                          canViewValidation={
                            followupValidationAccess(data.user).view
                          }
                          canValidate={followupValidationAccess(data.user).edit}
                          items={data.items}
                          canCreate={userCan(data.user, "lia", "create")}
                          employees={assignmentEmployees}
                          catalogs={data.customerModule?.catalogs ?? []}
                          currentUser={data.user.displayName}
                          canEdit={userCan(data.user, "lia", "edit")}
                          canCoordinate={
                            userCan(data.user, "lia", "approve") ||
                            userCan(data.user, "lia", "manage")
                          }
                          busy={busy}
                          operate={operate}
                          agendaModule={data.agendaModule}
                          onOpenSettings={
                            userCan(data.user, "lia", "manage")
                              ? () => openFunctionSettings("liaCatalogs")
                              : undefined
                          }
                        />
                      )}
                      {active === "marketing" && (
                        <MarketingWorkspaceModule
                          period={kanbanMonth}
                          onPeriodChange={setKanbanMonth}
                          onClearPeriod={() =>
                            setKanbanMonth(brasiliaMonthKey())
                          }
                          items={kanbanItems}
                          campaignItems={data.items.filter(
                            (item) => item.module === "marketing",
                          )}
                          employees={assignmentEmployees}
                          currentUser={data.user}
                          agendaModule={data.agendaModule}
                          canEdit={userCan(data.user, "marketing", "edit")}
                          busy={busy}
                          operate={operate}
                          onOpenSettings={undefined}
                        />
                      )}
                      {active === "work" && data.agendaModule && (
                        <AgendaModule
                          module={data.agendaModule}
                          busy={busy}
                          operate={operate}
                          currentEmail={data.user.email}
                          currentUserIsCoordinator={data.user.isCoordinator}
                          onOpenSettings={
                            userCan(data.user, "work", "manage")
                              ? () => openFunctionSettings("agenda")
                              : undefined
                          }
                        />
                      )}
                      {active === "diary" && data.diaryModule && (
                        <DiaryModule
                          module={data.diaryModule}
                          busy={busy}
                          canCreate={userCan(data.user, "diary", "create")}
                          canEdit={userCan(data.user, "diary", "edit")}
                          operate={operate}
                        />
                      )}
                      {active === "notes" && data.notesModule && (
                        <NotesModule
                          canCreate={userCan(data.user, "notes", "create")}
                          module={data.notesModule}
                          busy={busy}
                          operate={operate}
                        />
                      )}
                      {active === "reminders" && (
                        <RemindersModule
                          items={reminderItems}
                          employees={
                            data.assignmentDirectory?.employees ??
                            data.access?.employees ??
                            []
                          }
                          currentUser={data.user}
                          busy={busy}
                          canCreate={userCan(data.user, "reminders", "create")}
                          canEdit={userCan(data.user, "reminders", "edit")}
                          operate={operate}
                          onCreate={setReminderContext}
                        />
                      )}
                      {active === "notices" && data.noticesModule && (
                        <NoticesModule
                          module={data.noticesModule}
                          busy={busy}
                          operate={operate}
                        />
                      )}
                      {active === "suggestions" && monthSuggestionModule && (
                        <SuggestionsModule
                          period={kanbanMonth}
                          onPeriodChange={setKanbanMonth}
                          onClearPeriod={() =>
                            setKanbanMonth(brasiliaMonthKey())
                          }
                          module={monthSuggestionModule}
                          customers={data.customers}
                          canCreate={userCan(
                            data.user,
                            "suggestions",
                            "create",
                          )}
                          canEdit={userCan(data.user, "suggestions", "edit")}
                          canDelete={userCan(data.user, "suggestions", "edit")}
                          busy={busy}
                          operate={operate}
                          uploadAttachments={uploadSuggestionAttachments}
                          onOpenSettings={
                            userCan(data.user, "suggestions", "manage")
                              ? () => openFunctionSettings("suggestions")
                              : undefined
                          }
                        />
                      )}
                      {(active === "serviceRequests" ||
                        active === "serviceFollowup") && (
                        <ServiceRequestsModule
                          period={kanbanMonth}
                          onPeriodChange={setKanbanMonth}
                          onClearPeriod={() =>
                            setKanbanMonth(brasiliaMonthKey())
                          }
                          canCreateTargets={[
                            "tasks",
                            "ti",
                            "suggestions",
                            "cancellations",
                            "commercial",
                            "cs",
                          ].filter((module) =>
                            userCan(data.user, module, "create"),
                          )}
                          key={active}
                          onForward={(detail, sourceId) =>
                            setForwardRequest({
                              clientName: detail.fullName,
                              whatsapp: detail.whatsapp,
                              clientCode: detail.clientId,
                              summary: `${detail.protocol}: ${detail.summary}`,
                              sourceId,
                            })
                          }
                          mode={
                            active === "serviceRequests" ? "triage" : "followup"
                          }
                          items={
                            active === "serviceRequests"
                              ? data.items
                              : kanbanItems
                          }
                          customers={data.customers}
                          currentUser={data.user}
                          taskModule={data.taskModule}
                          suggestionModule={data.suggestionModule}
                          canEdit={userCan(data.user, active, "edit")}
                          busy={busy}
                          operate={operate}
                          uploadTaskAttachments={uploadTaskAttachments}
                        />
                      )}
                      {active === "internalChat" && data.internalChatModule && (
                        <InternalChatModule
                          module={data.internalChatModule}
                          employees={data.access?.employees ?? []}
                          canCreate={userCan(
                            data.user,
                            "internalChat",
                            "create",
                          )}
                          canEdit={userCan(data.user, "internalChat", "edit")}
                          busy={busy || chatBusy > 0}
                          operate={executeOperation}
                          markRead={markInternalChatRead}
                          uploadAttachments={uploadInternalChatAttachments}
                          initialRoomId={chatRoomTarget}
                          onOpenProfile={(userId) => {
                            setProfileEditable(false);
                            setProfileEmployee({ id: userId });
                          }}
                        />
                      )}
                      {active === "approvals" && (
                        <ApprovalsView
                          approvals={data.approvals}
                          busy={busy}
                          canApprove={userCan(
                            data.user,
                            "approvals",
                            "approve",
                          )}
                          onDecision={(id, decision) =>
                            operate(
                              {
                                action: "decideApproval",
                                id,
                                decision,
                                justification:
                                  decision === "Aprovado"
                                    ? ""
                                    : "Necessário revisar os dados apresentados.",
                              },
                              `Solicitação ${decision.toLowerCase()}.`,
                            )
                          }
                        />
                      )}
                      {active === "tasks" && taskModule && (
                        <TasksModule
                          linkedDevelopmentItems={data.items.filter(
                            (item) => item.module === "ti",
                          )}
                          module={taskModule}
                          month={kanbanMonth}
                          onMonthChange={setKanbanMonth}
                          onClearPeriod={() =>
                            setKanbanMonth(brasiliaMonthKey())
                          }
                          customers={data.customers}
                          user={data.user}
                          canCreate={userCan(data.user, "tasks", "create")}
                          canEdit={userCan(data.user, "tasks", "edit")}
                          canManage={userCan(data.user, "tasks", "manage")}
                          canRemind={userCan(data.user, "reminders", "create")}
                          canSchedule={userCan(data.user, "agenda", "create")}
                          capabilities={
                            data.user.permissions.find(
                              (permission) => permission.screen === "tasks",
                            )?.capabilities ?? []
                          }
                          busy={busy}
                          operate={operate}
                          onSendToDevelopment={async (task, options) => {
                            // A própria tarefa entra no dev board da versão escolhida:
                            // não cria cópia e não conclui a tarefa.
                            const sent = await operate(
                              {
                                action: "sendTaskToDevelopment",
                                taskId: task.id,
                                developmentVersionId: options.versionId,
                                assigneeUserId: options.assigneeUserId ?? null,
                                version: task.version,
                              },
                              "Tarefa enviada para o dev board de Desenvolvimento.",
                            );
                            return sent ? {} : false;
                          }}
                          uploadAttachments={uploadTaskAttachments}
                          deleteAttachment={deleteTaskAttachment}
                          onOpenSettings={() =>
                            openFunctionSettings("types", "catalogs")
                          }
                        />
                      )}
                      {active === "ti" && (
                        <DevelopmentModule
                          taskModule={data.taskModule}
                          customers={data.customers}
                          taskUser={data.user}
                          uploadAttachments={uploadTaskAttachments}
                          items={data.items}
                          employees={assignmentEmployees}
                          user={data.user}
                          canCreate={userCan(data.user, "ti", "create")}
                          canEdit={userCan(data.user, "ti", "edit")}
                          busy={busy}
                          period={kanbanMonth}
                          onPeriodChange={setKanbanMonth}
                          onClearPeriod={() =>
                            setKanbanMonth(brasiliaMonthKey())
                          }
                          operate={operate}
                        />
                      )}
                      {active === "chat" &&
                        userCan(data.user, "chat", "view") && (
                          <ChatModule
                            refreshVersion={attendanceRevision}
                            onUnauthorized={expireSession}
                            canCreate={userCan(data.user, "chat", "create")}
                            canEdit={userCan(data.user, "chat", "edit")}
                            canManage={userCan(data.user, "chat", "manage")}
                            capabilities={
                              data.user.permissions.find(
                                (permission) => permission.screen === "chat",
                              )?.capabilities ?? []
                            }
                            busy={busy}
                            operate={operate}
                            uploadAttachments={uploadChatAttachments}
                            onExit={() => navigate("dashboard")}
                          />
                        )}
                      {active === "access" && (
                        <DontusSupportAccess
                          canManage={userCan(data.user, "access", "manage")}
                        />
                      )}
                      {active === "catalogs" && data.taskModule && (
                        <>
                          <ConfigurationReturnBar
                            target={settingsReturnTarget}
                            onBack={returnFromSettings}
                          />
                          <CatalogsModule
                            module={data.taskModule}
                            section={catalogSection}
                            onSection={navigateCatalog}
                            canManage={
                              userCan(data.user, "catalogs", "manage") ||
                              userCan(data.user, "tasks", "manage")
                            }
                            busy={busy}
                            operate={operate}
                          />
                        </>
                      )}
                      {active === "reporting" && (
                        <AnalyticsWorkspace
                          data={data}
                          records={indicatorItems}
                          section={
                            reportingSection === "biExecutive"
                              ? "bi"
                              : reportingSection
                          }
                          sector={analyticsDepartment}
                        />
                      )}
                      {active === "admin" && (
                        <>
                          <ConfigurationReturnBar
                            target={settingsReturnTarget}
                            onBack={returnFromSettings}
                          />
                          <AdminView
                            data={data}
                            section={adminSection}
                            onSection={(section) => navigate("admin", section)}
                            busy={busy}
                            onOperate={operate}
                            backgroundImage={backgroundImage}
                            onBackgroundChange={changeBackgroundImage}
                          />
                        </>
                      )}
                    </>
                  )}
                </Suspense>
              </div>
            </main>

            {forwardRequest && (
              <DispatchModal
                initial={forwardRequest}
                initialDepartmentId=""
                departments={assignmentDepartments}
                employees={assignmentEmployees}
                requestTypes={
                  data.customerModule?.catalogs
                    .filter(
                      (entry) =>
                        entry.active &&
                        entry.catalog === "waitingQueueRequestType",
                    )
                    .map((entry) => entry.name) || []
                }
                user={data.user}
                busy={busy}
                onClose={() => setForwardRequest(null)}
                onSend={async (detail) => {
                  const result = await operate(
                    {
                      action: "createWorkItem",
                      module: "waitingQueue",
                      recordType: "Encaminhamento de chamado",
                      title: detail.clientName,
                      customerName: detail.clientName,
                      owner: detail.responsibleName || "Fila compartilhada",
                      team: detail.departmentName,
                      priority: detail.strategic ? "P1" : "P3",
                      amountCents: 0,
                      originType: "serviceFollowup",
                      originId: forwardRequest.sourceId,
                      description: JSON.stringify(detail),
                    },
                    "Cliente encaminhado à fila de espera.",
                  );
                  if (result) setForwardRequest(null);
                }}
              />
            )}
            <CardLinkEnhancer
              module={active}
              records={[
                ...data.items,
                ...(data.taskModule?.tasks || []).map((task) => ({
                  id: task.id,
                  title: task.title,
                  protocol: task.protocol,
                  module: "tasks",
                })),
                ...(data.suggestionModule?.suggestions || []).map(
                  (suggestion) => ({
                    id: suggestion.id,
                    title: suggestion.name,
                    protocol: suggestion.protocol,
                    module: "suggestions",
                  }),
                ),
              ]}
            />
            <ReminderCardEnhancer
              module={active}
              reminders={data.items.filter(
                (entry) => entry.module === "reminders",
              )}
              checklists={data.items.filter(
                (entry) => entry.record_type === "Checklist vinculado",
              )}
            />

            {selectedItem && (
              <ItemDrawer
                item={selectedItem}
                busy={busy}
                canEdit={userCan(data.user, selectedItem.module, "edit")}
                onClose={() => setSelectedItem(null)}
                onTransition={(nextStatus, confirmed) =>
                  operate(
                    {
                      action: "transitionWorkItem",
                      id: selectedItem.id,
                      nextStatus,
                      version: selectedItem.version,
                      confirmed,
                    },
                    `Status alterado para ${statusLabel(nextStatus)}.`,
                  )
                }
              />
            )}

            {attentionNotice && (
              <NoticeAttentionModal
                notice={attentionNotice}
                busy={busy}
                onLater={() => {
                  const next = {
                    ...noticeSnoozedUntil,
                    [attentionNotice.id]: Date.now() + 60 * 60_000,
                  };
                  setNoticeSnoozedUntil(next);
                  try {
                    localStorage.setItem(
                      `dontus:snoozed-notices:${data.user.email}`,
                      JSON.stringify(next),
                    );
                  } catch {
                    /* armazenamento local indisponível */
                  }
                }}
                onConfirm={() => {
                  const next = { ...noticeSnoozedUntil };
                  delete next[attentionNotice.id];
                  setNoticeSnoozedUntil(next);
                  try {
                    localStorage.setItem(
                      `dontus:snoozed-notices:${data.user.email}`,
                      JSON.stringify(next),
                    );
                  } catch {
                    /* armazenamento local indisponível */
                  }
                  void executeOperation(
                    { action: "markNoticeRead", id: attentionNotice.id },
                    attentionNotice.kind === "Evento"
                      ? "Presença confirmada com sucesso."
                      : "Leitura confirmada com sucesso.",
                  );
                }}
              />
            )}

            {modal === "customer" && (
              <CustomerModal
                catalogs={data.customerModule?.catalogs ?? []}
                networks={data.items.filter(
                  (item) =>
                    item.module === "cs" &&
                    /enterpriseNetwork/.test(item.description),
                )}
                busy={busy}
                onClose={() => setModal(null)}
                onSubmit={(payload) =>
                  operate(
                    { action: "createCustomer", ...payload },
                    "Cliente criado no Customer 360.",
                  )
                }
              />
            )}
            {modal === "workItem" && (
              <WorkItemModal
                module={modalModule}
                customers={data.customers}
                busy={busy}
                onClose={() => setModal(null)}
                onSubmit={(payload) =>
                  operate(
                    {
                      action: "createWorkItem",
                      module: modalModule,
                      ...payload,
                    },
                    "Registro criado e auditado.",
                  )
                }
              />
            )}
            {modal === "appointment" && (
              <AppointmentModal
                customers={data.customers}
                busy={busy}
                onClose={() => setModal(null)}
                onSubmit={(payload) =>
                  operate(
                    { action: "createAppointment", ...payload },
                    "Compromisso reservado sem conflito.",
                  )
                }
              />
            )}

            {reminderContext && userCan(data.user, "reminders", "create") && (
              <ReminderComposerModal
                context={reminderContext}
                user={data.user}
                employees={
                  data.assignmentDirectory?.employees ??
                  data.access?.employees ??
                  []
                }
                busy={busy}
                onClose={() => setReminderContext(null)}
                operate={operate}
              />
            )}
            {clientAlertContext && (
              <ClientAlertModal
                context={clientAlertContext}
                customers={data.customers}
                user={data.user}
                busy={busy}
                operate={operate}
                onClose={() => setClientAlertContext(null)}
              />
            )}
            {clientChecklistContext && (
              <ClientChecklistModal
                context={clientChecklistContext}
                customers={data.customers}
                catalogs={data.customerModule?.catalogs ?? []}
                items={data.items}
                user={data.user}
                busy={busy}
                operate={operate}
                onClose={() => setClientChecklistContext(null)}
              />
            )}
            {agendaContext && data.agendaModule && (
              <QuickAgendaCommitmentModal
                module={data.agendaModule}
                busy={busy}
                currentEmail={data.user.email}
                canReserveMeetingRoom={data.user.isCoordinator}
                preset={{
                  title: agendaContext.title
                    ? `Acompanhamento · ${agendaContext.title}`
                    : "Novo compromisso",
                  description: [
                    agendaContext.customerName,
                    agendaContext.summary,
                  ]
                    .filter(Boolean)
                    .join(" · "),
                  responsibleName:
                    agendaContext.recipientName || data.user.displayName,
                }}
                onClose={() => setAgendaContext(null)}
                onSave={async (payload) => {
                  const created = await operate(
                    { action: "createAgendaCommitment", ...payload },
                    "Compromisso criado na agenda.",
                  );
                  if (!created) return;
                  const normalizeAgendaSource = (value: string | undefined) =>
                    String(value ?? "")
                      .trim()
                      .toLocaleLowerCase("pt-BR");
                  const source = agendaContext.entityId
                    ? data.items.find(
                        (item) => item.id === agendaContext.entityId,
                      )
                    : data.items.find(
                        (item) =>
                          item.module === agendaContext.module &&
                          [item.title, item.customer_name].some(
                            (value) =>
                              normalizeAgendaSource(value) ===
                                normalizeAgendaSource(agendaContext.title) ||
                              normalizeAgendaSource(value) ===
                                normalizeAgendaSource(
                                  agendaContext.customerName,
                                ),
                          ),
                      );
                  if (source) {
                    try {
                      const detail = JSON.parse(source.description) as Record<
                        string,
                        unknown
                      >;
                      const at = new Date().toISOString();
                      const text = `Compromisso \"${String(payload.title || "Agenda")}\" agendado para ${dateTime(String(payload.startsAt))}.`;
                      let nextDetail: Record<string, unknown> | null = null;
                      if (
                        detail.kind === "enterpriseNetwork" &&
                        Array.isArray(detail.history)
                      )
                        nextDetail = {
                          ...detail,
                          history: [
                            ...detail.history,
                            {
                              id: crypto.randomUUID(),
                              createdAt: at,
                              user: data.user.displayName,
                              type: "Agendamento",
                              text,
                              scheduledFor: payload.startsAt,
                              scheduledCommitmentId: created.id,
                            },
                          ],
                        };
                      else if (
                        detail.kind === "hrEmployee" &&
                        Array.isArray(detail.comments)
                      )
                        nextDetail = {
                          ...detail,
                          comments: [
                            ...detail.comments,
                            {
                              id: crypto.randomUUID(),
                              type: "Agendamento",
                              text,
                              at,
                              author: data.user.displayName,
                            },
                          ],
                        };
                      else if (
                        detail.kind === "referral" &&
                        Array.isArray(detail.comments)
                      )
                        nextDetail = {
                          ...detail,
                          comments: [
                            ...detail.comments,
                            {
                              id: crypto.randomUUID(),
                              text,
                              at,
                              by: data.user.displayName,
                            },
                          ],
                        };
                      else if (
                        (detail.kind === "commercialLead" ||
                          detail.kind === "csJourney") &&
                        Array.isArray(detail.follows)
                      )
                        nextDetail = {
                          ...detail,
                          follows: [
                            ...detail.follows,
                            {
                              type: "Agendamento",
                              kind: "Agendamento",
                              text,
                              createdAt: at,
                              author: data.user.displayName,
                              actor: data.user.displayName,
                            },
                          ],
                        };
                      else if (
                        source.record_type === "Candidato" &&
                        Array.isArray(detail.comments)
                      )
                        nextDetail = {
                          ...detail,
                          comments: [...detail.comments, text],
                        };
                      else if (Array.isArray(detail.history))
                        nextDetail = {
                          ...detail,
                          history: [
                            ...detail.history,
                            {
                              id: crypto.randomUUID(),
                              type: "Agendamento",
                              text,
                              at,
                              author: data.user.displayName,
                            },
                          ],
                        };
                      if (nextDetail)
                        await operate(
                          {
                            action: "updateWorkItem",
                            id: source.id,
                            title: source.title,
                            owner: source.owner,
                            customerName: source.customer_name,
                            amountCents: source.amount_cents,
                            version: source.version,
                            description: JSON.stringify(nextDetail),
                          },
                          "Agendamento registrado no histórico.",
                        );
                    } catch {
                      /* Registros sem histórico estruturado mantêm somente o compromisso da agenda. */
                    }
                  }
                  setAgendaContext(null);
                }}
              />
            )}
            {dueReminder &&
              userCan(data.user, "reminders", "edit") &&
              !reminderContext && (
                <ReminderDueModal
                  item={dueReminder.item}
                  detail={dueReminder.detail}
                  busy={busy}
                  onLater={() => {
                    const next = {
                      ...dueReminder.detail,
                      nextAlertAt: new Date(
                        Date.now() + 60 * 60_000,
                      ).toISOString(),
                      snoozeCount: dueReminder.detail.snoozeCount + 1,
                    };
                    void operate(
                      {
                        action: "updateWorkItem",
                        id: dueReminder.item.id,
                        title: dueReminder.item.title,
                        owner: dueReminder.item.owner,
                        amountCents: 0,
                        version: dueReminder.item.version,
                        description: JSON.stringify(next),
                      },
                      "Lembrete adiado por 60 minutos.",
                    );
                  }}
                  onSeen={() => {
                    const confirmedAt = new Date().toISOString();
                    const next = {
                      ...dueReminder.detail,
                      seenAt: confirmedAt,
                      seenBy: data.user.displayName,
                      confirmedAt,
                      confirmedBy: data.user.displayName,
                    };
                    void operate(
                      {
                        action: "updateWorkItem",
                        id: dueReminder.item.id,
                        title: dueReminder.item.title,
                        owner: dueReminder.item.owner,
                        amountCents: 0,
                        version: dueReminder.item.version,
                        description: JSON.stringify(next),
                      },
                      "Lembrete marcado como visto e confirmado.",
                    );
                  }}
                />
              )}

            {changingPassword && (
              <PasswordChangeModal
                busy={busy}
                onClose={() => setChangingPassword(false)}
                onComplete={() => {
                  setChangingPassword(false);
                  setToast({
                    kind: "success",
                    message: "Senha alterada com sucesso.",
                  });
                }}
              />
            )}
            <AgendaStaleAlerts
              alerts={data.agendaModule?.alerts}
              commitments={data.agendaModule?.commitments}
              currentUserId={
                data.agendaModule?.collaborators.find(
                  (user) => user.email === data.user.email,
                )?.id
              }
            />
            {profileEmployee && (
              <EmployeeProfileDrawer
                key={profileEmployee.id}
                profileId={profileEmployee.id}
                items={data.items}
                tasks={data.taskModule?.tasks ?? []}
                editable={profileEditable}
                onClose={() => {
                  setProfileEmployee(null);
                  setProfileEditable(false);
                }}
              />
            )}
            {backgroundModalOpen && (
              <BackgroundImageModal
                image={backgroundImage}
                agendaVisual={agendaVisual}
                onAgendaVisual={(visual) => {
                  setAgendaVisual(visual);
                  window.localStorage.setItem("dontus.agenda-visual", visual);
                }}
                onClose={() => setBackgroundModalOpen(false)}
                onUpload={(file) =>
                  uploadBackgroundImage(file, () =>
                    setBackgroundModalOpen(false),
                  )
                }
                onRemove={() => {
                  changeBackgroundImage("");
                  setBackgroundModalOpen(false);
                }}
              />
            )}
            {winNotification && (
              <CommercialWinNotificationModal
                customer={winNotification.customer}
                onCancel={() => {
                  const request = winNotification;
                  setWinNotification(null);
                  request.resolve(false);
                }}
                onConfirm={(notify) => {
                  const request = winNotification;
                  setWinNotification(null);
                  if (
                    request.payload.action === "chooseCommercialWinNotification"
                  ) {
                    request.resolve({ notifyPublicWin: notify });
                    return;
                  }
                  const payload: Record<string, unknown> = {
                    ...request.payload,
                    notifyPublicWin: notify,
                  };
                  if (typeof payload.description === "string") {
                    try {
                      payload.description = JSON.stringify({
                        ...JSON.parse(payload.description),
                        notifyPublicWin: notify,
                      });
                    } catch {
                      /* The API validates malformed record data. */
                    }
                  }
                  void executeOperation(payload, request.success).then(
                    request.resolve,
                  );
                }}
              />
            )}
            {confirmation && (
              <ConfirmationModal
                action={confirmation.payload.action as string | undefined}
                message={
                  typeof confirmation.payload.confirmationMessage === "string"
                    ? confirmation.payload.confirmationMessage
                    : undefined
                }
                successMessage={confirmation.success}
                busy={busy}
                onCancel={cancelOperation}
                onConfirm={() => void confirmOperation()}
              />
            )}
            {userCan(data.user, "chat", "view") && (
              <WhatsAppIncomingNotifications
                key={data.user.email}
                email={data.user.email}
                onOpen={(id) => {
                  navigate("chat");
                  window.dispatchEvent(
                    new CustomEvent("dontus:open-whatsapp-conversation", {
                      detail: id,
                    }),
                  );
                  const url = new URL(window.location.href);
                  url.searchParams.set("conversationId", id);
                  window.history.replaceState(window.history.state, "", url);
                }}
              />
            )}
            <TaskPriorityNotice
              notifications={data.taskModule?.notifications ?? []}
              busy={busy}
              onOpen={async (notice) => {
                const result = await operate(
                  {
                    action: "markTaskNotificationRead",
                    notificationId: notice.id,
                  },
                  "Aviso de prioridade visualizado.",
                );
                if (result)
                  window.location.href = `/?mod=tasks&task=${encodeURIComponent(notice.taskId)}`;
              }}
            />
            <ChatNotifications
              alerts={chatAlerts}
              onOpen={(roomId) => {
                setChatRoomTarget(roomId);
                setChatAlerts((current) =>
                  current.filter((alert) => alert.roomId !== roomId),
                );
                navigate("internalChat");
              }}
              onDismiss={(id) => {
                const timer = chatAlertTimers.current.get(id);
                if (timer) clearTimeout(timer);
                chatAlertTimers.current.delete(id);
                setChatAlerts((current) =>
                  current.filter((alert) => alert.id !== id),
                );
              }}
            />
            <GlobalImagePreview />
            {toast &&
              createPortal(
                <div
                  className={`toast ${toast.kind}`}
                  role={toast.kind === "error" ? "alert" : "status"}
                  aria-live={toast.kind === "error" ? "assertive" : "polite"}
                >
                  {toast.kind === "success" ? (
                    <CheckCircle2 size={18} />
                  ) : (
                    <AlertTriangle size={18} />
                  )}
                  <span>{toast.message}</span>
                  <button
                    type="button"
                    aria-label="Fechar aviso"
                    onClick={() => setToast(null)}
                  >
                    <X size={17} />
                  </button>
                </div>,
                document.body,
              )}
          </div>
        </ReminderFilterProvider>
      </RecordPagesProvider>
    </OperationsContextProvider>
  );
}

type GlobalSearchResult = {
  id: string;
  label: string;
  meta: string;
  kind: "employee" | "customer" | "item" | "task" | "suggestion";
};
type GlobalRecordSearchHandle = {
  focus: () => void;
  search: (query: string) => void;
  clear: () => void;
  close: () => void;
};

/** Typing here must not render the operational workspace or its open forms. */
export function GlobalRecordSearch({
  data,
  controlRef,
  onOpenEmployee,
  onOpenClientHistory,
  onSelectResult,
}: {
  data: AppData;
  controlRef?: Ref<GlobalRecordSearchHandle>;
  onOpenEmployee: (id: string) => boolean;
  onOpenClientHistory: (query: string) => void;
  onSelectResult: (result: GlobalSearchResult, query: string) => void;
}) {
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [recordSearchOpen, setRecordSearchOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useImperativeHandle(
    controlRef,
    () => ({
      focus: () => {
        input.current?.focus();
        setRecordSearchOpen(true);
      },
      search: (query) => {
        setSearch(query);
        input.current?.focus();
        setRecordSearchOpen(true);
      },
      clear: () => {
        setSearch("");
        setRecordSearchOpen(false);
      },
      close: () => setRecordSearchOpen(false),
    }),
    [],
  );
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (
        event.target instanceof Element &&
        !event.target.closest(".global-search")
      )
        setRecordSearchOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  const globalResults = useMemo(() => {
    const query = normalizeWorkspaceSearch(deferredSearch);
    if (!query || !data) return [];
    const employees = (
      data.access?.employees ??
      data.assignmentDirectory?.employees.map((person) => ({
        ...person,
        jobTitle: "",
      })) ??
      []
    )
      .filter((employee) =>
        `${employee.displayName} ${employee.email} ${employee.jobTitle} ${employee.departmentName} ${employee.departmentNames.join(" ")}`
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLocaleLowerCase("pt-BR")
          .includes(query),
      )
      .slice(0, 5)
      .map((employee) => ({
        id: employee.id,
        label: employee.displayName,
        meta: `Colaborador · ${employee.jobTitle || employee.departmentName || "Dontus"}`,
        kind: "employee" as const,
      }));
    const customers = data.customers
      .filter((customer) =>
        `${customer.id} ${customer.trade_name} ${customer.legal_name} ${customer.document_masked} ${customer.phone}`
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLocaleLowerCase("pt-BR")
          .includes(query),
      )
      .slice(0, 4)
      .map((customer) => ({
        id: customer.id,
        label: customer.trade_name,
        meta: `Cliente · ${customer.document_masked} · ${customer.status}`,
        kind: "customer" as const,
      }));
    const records = data.items
      .filter((item) => recordSearchText(item).includes(query))
      .slice(0, 6)
      .map((item) => ({
        id: item.id,
        label: item.title,
        meta: `${item.record_type} · ${MODULES[item.module as ModuleKey]?.short ?? item.module} · ${statusLabel(item.status)} · ${item.owner || "Sem responsável"}${item.amount_cents > 0 ? ` · ${formatMoney(item.amount_cents)}` : ""}`,
        kind: "item" as const,
      }));
    const tasks = (data.taskModule?.tasks ?? [])
      .filter((task) =>
        `${task.customerId ?? ""} ${task.customerCode} ${task.customerName} ${task.protocol} ${task.title} ${task.description}`
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLocaleLowerCase("pt-BR")
          .includes(query),
      )
      .slice(0, 4)
      .map((task) => ({
        id: task.id,
        label: `${task.protocol} · ${task.title}`,
        meta: `Tarefa · ${task.statusName}`,
        kind: "task" as const,
      }));
    const suggestions = (data.suggestionModule?.suggestions ?? [])
      .filter((suggestion) =>
        `${suggestion.customerId ?? ""} ${suggestion.customerName} ${suggestion.protocol} ${suggestion.name} ${suggestion.description}`
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLocaleLowerCase("pt-BR")
          .includes(query),
      )
      .slice(0, 3)
      .map((suggestion) => ({
        id: suggestion.id,
        label: `${suggestion.protocol} · ${suggestion.name}`,
        meta: `Sugestão · ${suggestion.statusName}`,
        kind: "suggestion" as const,
      }));
    return [
      ...employees,
      ...customers,
      ...records,
      ...tasks,
      ...suggestions,
    ].slice(0, 12);
  }, [data, deferredSearch]);

  const submitGlobalSearch = () => {
    const query = search.trim();
    if (query.length < 3 || !data) return;
    const normalized = query.toLocaleLowerCase("pt-BR");
    const exactEmployee = (
      data.access?.employees ??
      data.assignmentDirectory?.employees ??
      []
    ).find(
      (employee) =>
        employee.displayName.toLocaleLowerCase("pt-BR") === normalized ||
        employee.email.toLocaleLowerCase("pt-BR") === normalized,
    );
    if (exactEmployee && onOpenEmployee(exactEmployee.id)) {
      setSearch("");
      setRecordSearchOpen(false);
      return;
    }
    onOpenClientHistory(query);
    setSearch("");
  };

  return (
    <div className="global-search">
      <Search size={18} />
      <input
        ref={input}
        value={search}
        onFocus={() => setRecordSearchOpen(true)}
        onChange={(event) => {
          setSearch(event.target.value);
          setRecordSearchOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") submitGlobalSearch();
          if (event.key === "Escape") setRecordSearchOpen(false);
          if (event.key === "ArrowDown") {
            event.preventDefault();
            event.currentTarget
              .closest(".global-search")
              ?.querySelector<HTMLButtonElement>(".search-results button")
              ?.focus();
          }
        }}
        placeholder="Buscar clientes, IDs, protocolos e registros..."
        aria-label="Busca global"
      />
      <kbd aria-hidden="true">/</kbd>
      {recordSearchOpen && search.trim() && (
        <div
          className="search-results"
          role="region"
          aria-label="Resultados da busca global"
        >
          {globalResults.length === 0 &&
            !/^#?[\d-]{3,}$/.test(search.trim()) && (
              <p className="search-no-results">
                Nenhum registro encontrado. Confira o nome, ID ou protocolo.
              </p>
            )}
          {/^#?[\d-]{3,}$/.test(search.trim()) && (
            <button
              className="search-id-overview"
              onClick={() => {
                onOpenClientHistory(search);
                setSearch("");
              }}
            >
              <span>
                <b>Abrir página do ID {search.trim()}</b>
              </span>
              <small>
                Tarefas, atendimentos, temas, sugestões, acompanhamentos, agenda
                e rede
              </small>
            </button>
          )}
          {globalResults.map((result) => (
            <button
              key={`${result.kind}-${result.id}`}
              onClick={() => {
                onSelectResult(result, search.trim());
                setSearch("");
                setRecordSearchOpen(false);
              }}
            >
              <span>{result.label}</span>
              <small>{result.meta}</small>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ClientHistoryPage({
  query,
  data,
  canEdit,
  busy,
  operate,
  onClose,
  onNavigate,
}: {
  query: string;
  data: AppData;
  canEdit: boolean;
  busy: boolean;
  operate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<OperationResult>;
  onClose: () => void;
  onNavigate: (module: ModuleKey) => void;
}) {
  const [tab, setTab] = useState<
    | "overview"
    | "dontus"
    | "commercial"
    | "records"
    | "tasks"
    | "support"
    | "serviceRequests"
    | "suggestions"
    | "reminders"
    | "comments"
    | "alerts"
    | "checklists"
    | "followups"
    | "timeline"
    | "notes"
  >("overview");
  const [noteEditor, setNoteEditor] = useState<EditorState | null>(null);
  const [editing, setEditing] = useState(false);
  const [resumeOpen, setResumeOpen] = useState(false);
  const [comment, setComment] = useState("");
  const key = query.trim().toLocaleLowerCase("pt-BR");
  const networkRecord = data.items.find(
    (entry) =>
      entry.id.toLocaleLowerCase("pt-BR") === key &&
      entry.module === "cs" &&
      Boolean(parseEnterpriseNetwork(entry.description)),
  );
  const networkDetail = networkRecord
    ? parseEnterpriseNetwork(networkRecord.description)
    : null;
  if (networkRecord && networkDetail)
    return (
      <NetworkCustomerRecord
        item={networkRecord}
        network={networkDetail}
        onClose={onClose}
        page
      />
    );
  const {
    customer,
    source,
    items: linkedItems,
    belongs,
  } = resolveClientHistory(query, data.customers, data.items);
  const linkedIds = new Set(linkedItems.map((entry) => entry.id));
  const workItems = data.items.filter(
    (entry) =>
      entry.module !== "reminders" &&
      (linkedIds.has(entry.id) ||
        (entry.module !== "commercial" &&
          belongs(
            entry.customer_id,
            entry.customer_name,
            entry.title,
            entry.description,
          ))),
  );
  const commercialRecords = workItems.filter(
    (entry) => entry.module === "commercial",
  );
  const commercialIds = new Set(commercialRecords.map((entry) => entry.id));
  const reminders = data.items
    .map((item) => ({
      item,
      detail:
        item.module === "reminders" ? parseReminder(item.description) : null,
    }))
    .filter(
      (
        entry,
      ): entry is {
        item: WorkItem;
        detail: NonNullable<ReturnType<typeof parseReminder>>;
      } => Boolean(entry.detail),
    )
    .filter(({ detail }) =>
      belongs(
        detail.sourceClientId,
        detail.sourceCustomerName,
        detail.sourceTitle,
        detail.summary,
      ),
    );
  const tasks =
    data.taskModule?.tasks.filter((entry) =>
      belongs(
        entry.customerId,
        entry.customerCode,
        entry.customerName,
        entry.title,
        entry.protocol,
        entry.description,
      ),
    ) ?? [];
  const commitments =
    data.agendaModule?.commitments.filter((entry) =>
      belongs(entry.title, entry.description),
    ) ?? [];
  const legacyAppointments = data.appointments.filter((entry) =>
    belongs(entry.customer_name, entry.title),
  );
  const suggestions =
    data.suggestionModule?.suggestions.filter((entry) =>
      belongs(
        entry.customerId,
        entry.customerName,
        entry.name,
        entry.description,
        entry.protocol,
      ),
    ) ?? [];
  const attendances = workItems
    .filter((entry) => entry.module === "support")
    .map((entry) => {
      try {
        const detail = JSON.parse(entry.description) as {
          problem?: string;
          tool?: string;
          status?: string;
          solution?: string;
          responsible?: string;
          date?: string;
        };
        return {
          item: entry,
          theme: detail.problem || detail.tool || entry.record_type,
          status: detail.status || entry.status,
          solution: detail.solution || "",
          responsible: detail.responsible || entry.owner,
          at: detail.date || entry.updated_at,
        };
      } catch {
        return {
          item: entry,
          theme: entry.record_type,
          status: entry.status,
          solution: "",
          responsible: entry.owner,
          at: entry.updated_at,
        };
      }
    });
  const protocols = [
    ...new Set(
      [
        ...tasks.map((entry) => entry.protocol),
        ...(customer?.open_task_protocols ?? []),
      ].filter(Boolean),
    ),
  ];
  const openTasks = tasks.filter(
    (entry) => !entry.completedAt && !entry.cancelled,
  );
  const completedTasks = tasks.filter(
    (entry) => Boolean(entry.completedAt) || entry.cancelled,
  );
  const solvedAttendances = attendances.filter((entry) =>
    /conclu|resolvid|finaliz|encerrad/i.test(entry.status),
  );
  const tracking = workItems.filter((entry) =>
    ["cs", "lia"].includes(entry.module),
  );
  const serviceRequests = workItems
    .filter((entry) =>
      ["serviceRequests", "serviceFollowup"].includes(entry.module),
    )
    .map((item) => {
      try {
        const detail = JSON.parse(item.description) as {
          protocol?: string;
          selectedType?: string;
          summary?: string;
        };
        return {
          item,
          protocol: detail.protocol || item.id.slice(0, 8),
          type: detail.selectedType || item.record_type,
          summary: detail.summary || item.description,
        };
      } catch {
        return {
          item,
          protocol: item.id.slice(0, 8),
          type: item.record_type,
          summary: item.description,
        };
      }
    });
  const enterpriseNetworks = data.items.filter(
    (entry) =>
      entry.module === "cs" && /enterpriseNetwork/.test(entry.description),
  );
  const linkedNetwork = customer?.strategic_network_id
    ? enterpriseNetworks.find(
        (entry) => entry.id === customer.strategic_network_id,
      )
    : undefined;
  const networks = enterpriseNetworks.filter((entry) => {
    if (entry.id === customer?.strategic_network_id) return true;
    try {
      const parsed = JSON.parse(entry.description) as {
        units?: Array<Record<string, unknown>>;
      };
      return belongs(
        entry.title,
        ...(parsed.units ?? []).flatMap((unit) => [
          unit.id,
          unit.externalId,
          unit.name,
        ]),
      );
    } catch {
      return false;
    }
  });
  const comments = consolidateClientEvolutions(
    [
      ...workItems
        .slice()
        .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))
        .flatMap((entry) =>
          structuredClientEvolutions(
            entry,
            `${MODULES[entry.module as ModuleKey]?.label ?? entry.module} · ${entry.record_type} · ${entry.title}`,
          ),
        ),
      ...tasks.flatMap((task) =>
        task.comments.map((entry) => ({
          id: entry.id,
          text: entry.body,
          author: entry.authorName,
          at: entry.createdAt,
          source: `Tarefa ${task.protocol}`,
          type: entry.internal ? "Comentário interno" : "Comentário",
          sourceId: task.id,
        })),
      ),
      ...suggestions.flatMap((suggestion) =>
        suggestion.comments.map((entry) => ({
          id: entry.id,
          text: entry.body,
          author: entry.authorName,
          at: entry.createdAt,
          source: `Sugestão ${suggestion.protocol}`,
          type: "Comentário",
          sourceId: suggestion.id,
        })),
      ),
    ],
    commercialIds,
  );
  const commercialHistory = comments.filter((entry) =>
    commercialIds.has(entry.sourceId),
  );
  const scoreEvolutions = comments.filter(
    (entry) => entry.type === "Evolução de score",
  );
  const alerts = workItems
    .map((item) => ({ item, detail: parseCustomerAlert(item.description) }))
    .filter(
      (
        entry,
      ): entry is {
        item: WorkItem;
        detail: NonNullable<ReturnType<typeof parseCustomerAlert>>;
      } => Boolean(entry.detail),
    )
    .sort(
      (a, b) =>
        new Date(b.detail.createdAt).getTime() -
        new Date(a.detail.createdAt).getTime(),
    );
  const linkedChecklists = workItems
    .map((item) => ({ item, detail: parseLinkedChecklist(item.description) }))
    .filter(
      (
        entry,
      ): entry is {
        item: WorkItem;
        detail: NonNullable<ReturnType<typeof parseLinkedChecklist>>;
      } => Boolean(entry.detail),
    )
    .sort(
      (a, b) =>
        new Date(b.detail.createdAt).getTime() -
        new Date(a.detail.createdAt).getTime(),
    );
  const statusCounts = [
    ...workItems.map((entry) => entry.status),
    ...tasks.map((entry) => entry.statusName),
    ...suggestions.map((entry) => entry.statusName),
  ].reduce<Record<string, number>>((acc, status) => {
    const label = status || "Sem status";
    acc[label] = (acc[label] ?? 0) + 1;
    return acc;
  }, {});
  const moduleCounts = [
    ...workItems.map(
      (entry) => MODULES[entry.module as ModuleKey]?.short ?? entry.module,
    ),
    ...tasks.map(() => "Tarefas"),
    ...suggestions.map(() => "Sugestões"),
    ...reminders.map(() => "Lembretes"),
  ].reduce<Record<string, number>>((acc, label) => {
    acc[label] = (acc[label] ?? 0) + 1;
    return acc;
  }, {});
  const themeCounts = attendances.reduce<Record<string, number>>(
    (acc, entry) => {
      acc[entry.theme] = (acc[entry.theme] ?? 0) + 1;
      return acc;
    },
    {},
  );
  const maxStatus = Math.max(1, ...Object.values(statusCounts));
  const maxModule = Math.max(1, ...Object.values(moduleCounts));
  const maxTheme = Math.max(1, ...Object.values(themeCounts));
  const timeline = [
    ...workItems.map((entry) => ({
      id: entry.id,
      title: entry.title,
      meta: `${MODULES[entry.module as ModuleKey]?.label ?? entry.module} · ${entry.status}`,
      at: entry.updated_at,
      module: entry.module as ModuleKey,
    })),
    ...tasks.map((entry) => ({
      id: entry.id,
      title: `${entry.protocol} · ${entry.title}`,
      meta: `Tarefa · ${entry.statusName}`,
      at: entry.updatedAt,
      module: "tasks" as ModuleKey,
    })),
    ...commitments.map((entry) => ({
      id: entry.id,
      title: entry.title,
      meta: `Agenda · ${entry.statusName}`,
      at: entry.startsAt,
      module: "work" as ModuleKey,
    })),
    ...legacyAppointments.map((entry) => ({
      id: entry.id,
      title: entry.title,
      meta: `Agenda · ${entry.kind} · ${entry.status}`,
      at: entry.starts_at,
      module: "work" as ModuleKey,
    })),
    ...suggestions.map((entry) => ({
      id: entry.id,
      title: `${entry.protocol} · ${entry.name}`,
      meta: `Sugestão · ${entry.statusName}`,
      at: entry.updatedAt,
      module: "suggestions" as ModuleKey,
    })),
    ...reminders.map(({ item, detail }) => ({
      id: item.id,
      title: detail.title,
      meta: `Lembrete · ${detail.urgency} · ${detail.seenAt ? "Visto" : "Aberto"}`,
      at: detail.createdAt || item.created_at,
      module: "reminders" as ModuleKey,
    })),
    ...commercialHistory.map((entry) => ({
      id: `${entry.sourceId}-${entry.id}`,
      title: entry.text,
      meta: `${entry.source} · ${entry.type} · ${entry.author}`,
      at: entry.at,
      module: "commercial" as ModuleKey,
    })),
    ...scoreEvolutions.map((entry) => ({
      id: entry.id,
      title: entry.text,
      meta: `Evolução de score e features · ${entry.author}`,
      at: entry.at,
      module: "cs" as ModuleKey,
    })),
  ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  const displayName =
    customer?.trade_name ||
    source?.title ||
    tasks[0]?.customerName ||
    workItems[0]?.customer_name ||
    commercialRecords[0]?.title ||
    `Cliente ID ${query}`;
  const sourceLead = source ? parseCommercialLead(source.description) : null;
  const displayId =
    customer?.document_masked ||
    sourceLead?.clientId ||
    sourceLead?.onboarding?.clientId ||
    customer?.id ||
    query;
  const tabs = [
    { id: "overview", label: "Visão geral", count: timeline.length },
    { id: "commercial", label: "Comercial", count: commercialHistory.length },
    { id: "dontus", label: "Dados ambiente Dontus", count: null },
    { id: "records", label: "Todos os registros", count: workItems.length },
    { id: "tasks", label: "Tarefas", count: tasks.length },
    { id: "support", label: "Atendimentos", count: attendances.length },
    { id: "serviceRequests", label: "Chamados", count: serviceRequests.length },
    { id: "suggestions", label: "Sugestões", count: suggestions.length },
    { id: "reminders", label: "Lembretes", count: reminders.length },
    { id: "comments", label: "Comentários", count: comments.length },
    { id: "alerts", label: "Alerta", count: alerts.length },
    { id: "checklists", label: "Checklists", count: linkedChecklists.length },
    {
      id: "followups",
      label: "Acompanhamentos",
      count: tracking.length + scoreEvolutions.length,
    },
    { id: "timeline", label: "Linha do tempo", count: timeline.length },
  ] as const;
  const linkedNotes = (data.notesModule?.notes ?? []).filter(
    (note) =>
      (note.customerId && note.customerId === customer?.id) ||
      (note.customerCode && [query, displayId].includes(note.customerCode)),
  );
  const noteTab = {
    id: "notes" as const,
    label: "Anotações",
    count: linkedNotes.length,
  };
  const canCreateNote = data.user.permissions.some(
    (permission) => permission.screen === "notes" && permission.canCreate,
  );
  const addCustomerComment = async () => {
    if (!customer || !comment.trim()) return;
    const at = new Date().toISOString();
    const result = await operate(
      {
        action: "createWorkItem",
        module: "customers",
        recordType: "Comentário do cliente",
        title: `Comentário · ${customer.trade_name}`,
        customerId: customer.id,
        customerName: customer.trade_name,
        owner: data.user.displayName,
        team: "Customer 360",
        status: "Registrado",
        priority: "P3",
        amountCents: 0,
        description: JSON.stringify({
          kind: "customerComment",
          comments: [
            {
              id: networkId(),
              text: comment,
              author: data.user.displayName,
              at,
              type: "Comentário",
            },
          ],
        }),
      },
      "Comentário registrado na evolução do cliente.",
    );
    if (result) setComment("");
  };
  return (
    <section className="client-history-page">
      <header className="client-history-page-head">
        <button type="button" onClick={onClose} aria-label="Voltar">
          <ArrowLeft />
        </button>
        <span className="operation-bi-mark">
          <Search />
        </span>
        <span>
          <small>VISÃO 360 DO CLIENTE</small>
          <h1>{displayName}</h1>
          <p>
            {customer
              ? customer.legal_name
              : `Informações consolidadas encontradas em todo o sistema para o ID ${query}.`}
          </p>
          <span className="client-history-identifiers">
            <strong className="client-history-id">ID {displayId}</strong>
            {linkedNetwork && (
              <strong className="client-history-network">
                <UsersRound size={13} /> Cliente estratégico vinculado à rede{" "}
                {linkedNetwork.title}
              </strong>
            )}
          </span>
        </span>
        <div className="client-history-head-actions">
          {canCreateNote && (
            <button
              className="secondary-button"
              onClick={() =>
                setNoteEditor({
                  id: null,
                  title: "",
                  content: "",
                  color: "#7c3aed",
                  visibility: "private",
                  customerId: customer?.id,
                  customerCode: displayId,
                })
              }
            >
              <Plus size={15} /> Adicionar anotação
            </button>
          )}
          <b className={customer ? "located" : "partial"}>
            {customer ? "Cadastro localizado" : "Vínculos localizados"}
          </b>
          {customer && /cancel/i.test(customer.status || "") && (
            <b className="client-cancelled-status">
              <XCircle size={13} /> CANCELADO
            </b>
          )}
          {customer && canEdit && (
            <button
              type="button"
              className="secondary-button"
              onClick={() => setResumeOpen(true)}
            >
              <RotateCcw size={15} /> Retomar cliente
            </button>
          )}
          {customer && canEdit && (
            <button
              type="button"
              className="secondary-button"
              onClick={() => setEditing(true)}
            >
              <Pencil size={15} /> Editar dados
            </button>
          )}
        </div>
      </header>
      {networks.length > 0 && (
        <section className="customer-strategic-banner">
          <UsersRound size={20} />
          <span>
            Cliente estratégico vinculado{" "}
            {networks.length === 1 ? "à rede" : "às redes"}{" "}
            <strong>
              {networks.map((network) => network.title).join(", ")}
            </strong>
          </span>
        </section>
      )}
      <nav className="client-history-tabs">
        {[...tabs, noteTab].map((entry) => (
          <button
            className={tab === entry.id ? "active" : ""}
            onClick={() => setTab(entry.id)}
            key={entry.id}
          >
            {entry.label}
            {entry.count !== null && <b>{entry.count}</b>}
          </button>
        ))}
      </nav>
      <section className="operation-bi-kpis client-history-kpis">
        <article>
          <ListTodo />
          <span>
            <small>Tarefas ativas</small>
            <strong>{openTasks.length}</strong>
            <em>{protocols.length} protocolo(s)</em>
          </span>
        </article>
        <article>
          <CheckCircle2 />
          <span>
            <small>Tarefas finalizadas</small>
            <strong>{completedTasks.length}</strong>
            <em>concluídas ou canceladas</em>
          </span>
        </article>
        <article>
          <Headphones />
          <span>
            <small>Atendimentos</small>
            <strong>{attendances.length}</strong>
            <em>{solvedAttendances.length} solucionado(s)</em>
          </span>
        </article>
        <article>
          <Sparkles />
          <span>
            <small>Sugestões</small>
            <strong>{suggestions.length}</strong>
            <em>vinculadas ao ID</em>
          </span>
        </article>
        <article>
          <Bell />
          <span>
            <small>Lembretes</small>
            <strong>{reminders.length}</strong>
            <em>
              {reminders.filter(({ detail }) => !detail.seenAt).length}{" "}
              aberto(s)
            </em>
          </span>
        </article>
        <article>
          <ChartNoAxesCombined />
          <span>
            <small>Acompanhamentos</small>
            <strong>{tracking.length}</strong>
            <em>Ativação, retenção e LIA</em>
          </span>
        </article>
        <article>
          <CalendarDays />
          <span>
            <small>Compromissos</small>
            <strong>{commitments.length + legacyAppointments.length}</strong>
            <em>registros na agenda</em>
          </span>
        </article>
        <article>
          <UsersRound />
          <span>
            <small>Redes vinculadas</small>
            <strong>{networks.length}</strong>
            <em>contas estratégicas</em>
          </span>
        </article>
        <article>
          <BadgeCheck />
          <span>
            <small>Status do cadastro</small>
            <strong>{customer?.status || "Não localizado"}</strong>
            <em>
              {customer?.strategic
                ? "Cliente estratégico"
                : "Cadastro convencional"}
            </em>
          </span>
        </article>
      </section>
      {tab === "notes" && (
        <NotesModule
          canCreate={canCreateNote}
          module={{
            notes: linkedNotes,
            departments: data.notesModule?.departments,
          }}
          busy={busy}
          operate={async (payload, success) =>
            operate(
              {
                ...payload,
                ...(payload.action === "saveNote"
                  ? { customerId: customer?.id, customerCode: displayId }
                  : {}),
              },
              success,
            )
          }
        />
      )}
      {noteEditor && (
        <NoteEditor
          editor={noteEditor}
          departments={data.notesModule?.departments}
          busy={busy}
          onClose={() => setNoteEditor(null)}
          onSave={async (payload) => {
            const result = await operate(
              {
                action: "saveNote",
                id: payload.id,
                title: payload.title,
                description: payload.content,
                color: payload.color,
                status: payload.visibility,
                departmentId: payload.departmentId,
                customerId: customer?.id,
                customerCode: displayId,
              },
              "Anotação vinculada ao cliente.",
            );
            if (result) {
              setNoteEditor(null);
              setTab("notes");
            }
          }}
        />
      )}
      {tab === "commercial" && (
        <>
          <ClientRecordsPanel
            title="Leads e oportunidades do comercial"
            empty="Nenhum registro comercial vinculado a este lead ou cliente."
          >
            {commercialRecords.map((entry) => {
              const lead = parseCommercialLead(entry.description);
              return (
                <button
                  data-reminder-entity-id={entry.id}
                  key={entry.id}
                  onClick={() => onNavigate("commercial")}
                >
                  <span>
                    <strong>{entry.title}</strong>
                    <small>
                      {entry.record_type}
                      {lead?.funnel ? ` · ${lead.funnel}` : ""} · Responsável:{" "}
                      {lead?.seller || entry.owner || "Não informado"}
                    </small>
                    {lead?.phone && <PhoneLink phone={lead.phone} />}
                  </span>
                  <b className={`status-pill ${statusTone(entry.status)}`}>
                    {lead?.stage || statusLabel(entry.status)}
                  </b>
                  <time>{dateTime(entry.created_at)}</time>
                  <ChevronRight />
                </button>
              );
            })}
          </ClientRecordsPanel>
          <section className="client-comments-panel">
            <header>
              <div>
                <span className="eyebrow">HISTÓRICO COMERCIAL</span>
                <h2>Comentários e interações do comercial</h2>
                <p>
                  Histórico desde a qualificação do lead, incluindo follow-ups,
                  comentários, movimentações e encaminhamentos anteriores ao
                  ganho.
                </p>
              </div>
              <b>{commercialHistory.length}</b>
            </header>
            <div className="client-comment-timeline">
              <CommentHistory>
                {commercialHistory.length === 0 ? (
                  <EmptyState
                    compact
                    text="Nenhuma interação comercial registrada para este lead ou cliente."
                  />
                ) : (
                  commercialHistory.map((entry) => (
                    <article key={`${entry.sourceId}-${entry.id}`}>
                      <i />
                      <div>
                        <header>
                          <strong>{entry.type}</strong>
                          <span>{entry.source}</span>
                        </header>
                        <p>
                          <CommentContent text={entry.text} />
                        </p>
                        <footer>
                          <span>por {entry.author}</span>
                          <time>{dateTime(entry.at)}</time>
                        </footer>
                      </div>
                    </article>
                  ))
                )}
              </CommentHistory>
            </div>
          </section>
        </>
      )}
      {tab === "dontus" &&
        (customer ? (
          <DontusCustomerEnvironment
            key={customer.id}
            customerId={customer.id}
            canEdit={canEdit}
          />
        ) : (
          <p>
            Cadastre este cliente para vincular sua identificação do Ambiente
            Dontus.
          </p>
        ))}
      {tab === "overview" && (
        <>
          <div className="operation-bi-grid client-history-grid">
            <section className="operation-bi-panel">
              <header>
                <span>
                  <BarChart3Icon />
                  Passagens por funcionalidade
                </span>
                <b>
                  {Object.values(moduleCounts).reduce(
                    (sum, value) => sum + value,
                    0,
                  )}{" "}
                  registros
                </b>
              </header>
              <div className="operation-status-bars">
                {Object.entries(moduleCounts).length ? (
                  Object.entries(moduleCounts).map(([label, count]) => (
                    <div key={label}>
                      <span>{label}</span>
                      <i>
                        <b style={{ width: `${(count / maxModule) * 100}%` }} />
                      </i>
                      <strong>{count}</strong>
                    </div>
                  ))
                ) : (
                  <p>Não há passagens operacionais para este ID.</p>
                )}
              </div>
            </section>
            <section className="operation-bi-panel">
              <header>
                <span>
                  <Activity />
                  Distribuição por status
                </span>
                <b>{Object.keys(statusCounts).length} status</b>
              </header>
              <div className="operation-status-bars">
                {Object.entries(statusCounts).length ? (
                  Object.entries(statusCounts).map(([label, count]) => (
                    <div key={label}>
                      <span>{label}</span>
                      <i>
                        <b style={{ width: `${(count / maxStatus) * 100}%` }} />
                      </i>
                      <strong>{count}</strong>
                    </div>
                  ))
                ) : (
                  <p>Não há status registrados.</p>
                )}
              </div>
            </section>
          </div>
          <section className="client-history-registration">
            <h2>Cadastro e vínculos</h2>
            <dl>
              <div>
                <dt>ID pesquisado</dt>
                <dd>{query}</dd>
              </div>
              <div>
                <dt>Responsável comercial</dt>
                <dd>{customer?.owner || "Não informado"}</dd>
              </div>
              <div>
                <dt>CS responsável</dt>
                <dd>{customer?.cs_owner || "Não informado"}</dd>
              </div>
              <div>
                <dt>Suporte responsável</dt>
                <dd>{customer?.support_owner || "Não informado"}</dd>
              </div>
              <div>
                <dt>Produto / versão</dt>
                <dd>
                  {[customer?.project, customer?.product_version]
                    .filter(Boolean)
                    .join(" · ") || "Não informado"}
                </dd>
              </div>
              <div>
                <dt>Rede</dt>
                <dd>
                  {networks.map((entry) => entry.title).join(", ") ||
                    "Sem vínculo com rede"}
                </dd>
              </div>
              <div>
                <dt>Protocolos</dt>
                <dd>{protocols.join(", ") || "Nenhum protocolo"}</dd>
              </div>
              <div>
                <dt>Contato</dt>
                <dd>
                  <PhoneLink
                    phone={
                      customer?.phone || customer?.email || "Não informado"
                    }
                  />
                </dd>
              </div>
            </dl>
          </section>
        </>
      )}
      {tab === "records" && (
        <ClientRecordsPanel
          title="Registros encontrados em todas as funcionalidades"
          empty="Nenhum registro operacional vinculado a este ID."
        >
          {workItems.map((entry) => (
            <button
              data-reminder-entity-id={entry.id}
              key={entry.id}
              onClick={() => onNavigate(entry.module as ModuleKey)}
            >
              <span>
                <strong>{entry.title}</strong>
                <small>
                  {MODULES[entry.module as ModuleKey]?.label ?? entry.module} ·{" "}
                  {entry.record_type} · Responsável:{" "}
                  {entry.owner || "Não informado"}
                </small>
              </span>
              <b className={`status-pill ${statusTone(entry.status)}`}>
                {statusLabel(entry.status)}
              </b>
              <time>{dateTime(entry.updated_at)}</time>
              <ChevronRight />
            </button>
          ))}
        </ClientRecordsPanel>
      )}
      {tab === "tasks" && (
        <ClientRecordsPanel
          title="Tarefas vinculadas"
          empty="Nenhuma tarefa vinculada a este ID."
        >
          {tasks.map((entry) => (
            <button
              data-reminder-entity-id={entry.id}
              key={entry.id}
              onClick={() => onNavigate("tasks")}
            >
              <span>
                <strong>{entry.title}</strong>
                <small>
                  {entry.protocol} · {entry.typeName} · {entry.departmentName}
                </small>
              </span>
              <b className={`status-pill ${statusTone(entry.statusName)}`}>
                {entry.statusName}
              </b>
              <time>{dateTime(entry.updatedAt)}</time>
              <ChevronRight />
            </button>
          ))}
        </ClientRecordsPanel>
      )}
      {tab === "support" && (
        <div className="client-history-record-grid">
          <ClientRecordsPanel
            title="Atendimentos realizados"
            empty="Nenhum atendimento vinculado a este ID."
          >
            {attendances.map((entry) => (
              <button
                data-reminder-entity-id={entry.item.id}
                key={entry.item.id}
                onClick={() => onNavigate("support")}
              >
                <span>
                  <strong>{entry.theme}</strong>
                  <small>
                    {entry.responsible}
                    {entry.solution ? ` · ${entry.solution}` : ""}
                  </small>
                </span>
                <b className={`status-pill ${statusTone(entry.status)}`}>
                  {entry.status}
                </b>
                <time>{dateTime(entry.at)}</time>
                <ChevronRight />
              </button>
            ))}
          </ClientRecordsPanel>
          <section className="operation-bi-panel client-theme-panel">
            <header>
              <span>
                <Headphones />
                Temas dos atendimentos
              </span>
              <b>{Object.keys(themeCounts).length} tema(s)</b>
            </header>
            <div className="operation-status-bars">
              {Object.entries(themeCounts).map(([label, count]) => (
                <div key={label}>
                  <span>{label}</span>
                  <i>
                    <b style={{ width: `${(count / maxTheme) * 100}%` }} />
                  </i>
                  <strong>{count}</strong>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
      {tab === "serviceRequests" && (
        <ClientRecordsPanel
          title="Chamados vinculados ao ID"
          empty="Nenhum chamado vinculado a este cliente."
        >
          {serviceRequests.map(({ item, protocol, type, summary }) => (
            <button
              data-reminder-entity-id={item.id}
              key={item.id}
              onClick={() => onNavigate(item.module as ModuleKey)}
            >
              <span>
                <strong>
                  {protocol} · {type}
                </strong>
                <small>
                  {summary.slice(0, 160)} · Responsável:{" "}
                  {item.owner || "Fila compartilhada"}
                </small>
              </span>
              <b className={`status-pill ${statusTone(item.status)}`}>
                {item.status}
              </b>
              <time>{dateTime(item.updated_at)}</time>
              <ChevronRight />
            </button>
          ))}
        </ClientRecordsPanel>
      )}
      {tab === "suggestions" && (
        <ClientRecordsPanel
          title="Sugestões vinculadas"
          empty="Nenhuma sugestão vinculada a este ID."
        >
          {suggestions.map((entry) => (
            <button
              data-reminder-entity-id={entry.id}
              key={entry.id}
              onClick={() => onNavigate("suggestions")}
            >
              <span>
                <strong>{entry.name}</strong>
                <small>
                  {entry.protocol} · Responsável: {entry.responsibleName}
                </small>
              </span>
              <b className={`status-pill ${statusTone(entry.statusName)}`}>
                {entry.statusName}
              </b>
              <time>{dateTime(entry.updatedAt)}</time>
              <ChevronRight />
            </button>
          ))}
        </ClientRecordsPanel>
      )}
      {tab === "reminders" && (
        <ClientRecordsPanel
          title="Lembretes vinculados ao cliente"
          empty="Nenhum lembrete vinculado a este cliente."
        >
          {reminders.map(({ item, detail }) => (
            <button
              data-reminder-entity-id={item.id}
              key={item.id}
              onClick={() => onNavigate("reminders")}
            >
              <span>
                <strong>{detail.title}</strong>
                <small>
                  {detail.sourceModule} · Responsável: {detail.recipientName} ·
                  Criado por: {detail.createdBy}
                </small>
              </span>
              <b
                className={`status-pill ${detail.seenAt ? "success" : "warning"}`}
              >
                {detail.seenAt ? "Visto" : "Aberto"}
              </b>
              <time>{dateTime(detail.remindAt)}</time>
              <ChevronRight />
            </button>
          ))}
        </ClientRecordsPanel>
      )}
      {tab === "comments" && (
        <section className="client-comments-panel">
          <header>
            <div>
              <span className="eyebrow">EVOLUÇÃO DO CLIENTE</span>
              <h2>Comentários consolidados</h2>
              <p>
                Comentários vinculados a este ID em Clientes, tarefas, sugestões
                e demais ferramentas.
              </p>
            </div>
            <b>{comments.length}</b>
          </header>
          {customer && canEdit && (
            <div
              data-comment-composer="true"
              className="client-comment-composer"
            >
              <CommentInput
                disabled={busy}
                data-comment-input="true"
                rows={3}
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                placeholder="Registre uma nova evolução sobre este cliente..."
              />
              <button
                className="primary-button"
                type="button"
                disabled={busy || !comment.trim()}
                onClick={() => void addCustomerComment()}
              >
                <MessageSquareText size={15} /> Registrar comentário
              </button>
            </div>
          )}
          <div className="client-comment-timeline">
            <CommentHistory>
              {comments.length === 0 ? (
                <EmptyState
                  compact
                  text="Nenhum comentário vinculado a este cliente."
                />
              ) : (
                comments.map((entry) => (
                  <article key={`${entry.sourceId}-${entry.id}`}>
                    <i />
                    <div>
                      <header>
                        <strong>{entry.type}</strong>
                        <span>{entry.source}</span>
                      </header>
                      <p>
                        <CommentContent text={entry.text} />
                      </p>
                      <footer>
                        <span>por {entry.author}</span>
                        <time>{dateTime(entry.at)}</time>
                      </footer>
                    </div>
                  </article>
                ))
              )}
            </CommentHistory>
          </div>
        </section>
      )}
      {tab === "alerts" && (
        <section className="client-alerts-panel">
          <header>
            <div>
              <span className="eyebrow">ALERTAS DO CLIENTE</span>
              <h2>Informações que exigem atenção</h2>
              <p>
                Registros criados diretamente nos cards das ferramentas e
                vinculados a este ID.
              </p>
            </div>
            <b>{alerts.length}</b>
          </header>
          {alerts.length === 0 ? (
            <div className="client-alert-placeholder">
              <Bell size={24} />
              <div>
                <h2>Nenhum alerta registrado</h2>
                <p>
                  Use o botão Alerta dentro de um card para registrar uma
                  informação específica.
                </p>
              </div>
            </div>
          ) : (
            <div className="client-alert-list">
              {
                <PaginatedItems label="registros">
                  {alerts.map(({ item, detail }) => (
                    <article
                      className={detail.severity
                        .toLocaleLowerCase("pt-BR")
                        .normalize("NFD")
                        .replace(/[\u0300-\u036f]/g, "")}
                      key={item.id}
                    >
                      <AlertTriangle />
                      <span>
                        <header>
                          <strong>{detail.subject}</strong>
                          <b>{detail.severity}</b>
                        </header>
                        <p>{detail.text}</p>
                        <small>
                          {MODULES[detail.sourceModule as ModuleKey]?.label ||
                            detail.sourceModule}{" "}
                          · {detail.sourceTitle} · {detail.author} ·{" "}
                          {dateTime(detail.createdAt)}
                        </small>
                      </span>
                    </article>
                  ))}
                </PaginatedItems>
              }
            </div>
          )}
        </section>
      )}
      {tab === "checklists" && (
        <section className="client-checklists-panel">
          <header>
            <div>
              <span className="eyebrow">CHECKLISTS DO CLIENTE</span>
              <h2>Checklists vinculados</h2>
              <p>
                Todos os modelos aplicados ao cliente, independentemente da
                ferramenta de origem.
              </p>
            </div>
            <b>{linkedChecklists.length}</b>
          </header>
          {linkedChecklists.length === 0 ? (
            <div className="checklist-empty">
              <ClipboardCheck size={24} />
              <strong>Nenhum checklist vinculado</strong>
              <p>
                Os checklists aparecerão aqui depois que forem adicionados nos
                cards.
              </p>
            </div>
          ) : (
            <div className="client-checklist-list">
              {
                <PaginatedItems label="registros">
                  {linkedChecklists.map(({ item, detail }) => {
                    const completed = detail.items.filter(
                      (entry) => entry.checked,
                    ).length;
                    return (
                      <article data-reminder-entity-id={item.id} key={item.id}>
                        <header>
                          <span>
                            <strong>{detail.templateName}</strong>
                            <small>
                              {MODULES[detail.sourceModule as ModuleKey]
                                ?.label || detail.sourceModule}{" "}
                              · {detail.sourceTitle}
                            </small>
                          </span>
                          <b>
                            {completed}/{detail.items.length}
                          </b>
                        </header>
                        <div>
                          {detail.items.map((entry) => (
                            <span
                              className={entry.checked ? "checked" : ""}
                              key={entry.id}
                            >
                              <i>{entry.checked && <Check size={12} />}</i>
                              <CommentContent text={entry.text} />
                            </span>
                          ))}
                        </div>
                        <footer>
                          <span
                            style={{
                              width: `${detail.items.length ? (completed / detail.items.length) * 100 : 0}%`,
                            }}
                          />
                        </footer>
                        <small>
                          Vinculado por {detail.createdBy} em{" "}
                          {dateTime(detail.createdAt)}
                        </small>
                      </article>
                    );
                  })}
                </PaginatedItems>
              }
            </div>
          )}
        </section>
      )}
      {tab === "followups" && (
        <div className="client-history-record-grid client-followup-history">
          <ClientRecordsPanel
            title="Histórico de acompanhamentos"
            empty="Nenhum acompanhamento vinculado a este cliente."
          >
            {tracking.map((entry) => (
              <button
                data-reminder-entity-id={entry.id}
                key={entry.id}
                onClick={() => onNavigate(entry.module as ModuleKey)}
              >
                <span>
                  <strong>{entry.title}</strong>
                  <small>
                    {MODULES[entry.module as ModuleKey]?.label ||
                      entry.record_type}{" "}
                    · Responsável: {entry.owner || "Fila compartilhada"}
                  </small>
                </span>
                <b className={`status-pill ${statusTone(entry.status)}`}>
                  {statusLabel(entry.status)}
                </b>
                <time>{dateTime(entry.updated_at)}</time>
                <ChevronRight />
              </button>
            ))}
          </ClientRecordsPanel>
          <ClientRecordsPanel
            title="Evolução de score e features"
            empty="Nenhuma evolução de score registrada."
          >
            {scoreEvolutions.map((entry) => (
              <button
                key={`${entry.sourceId}-${entry.id}`}
                onClick={() => onNavigate("cs")}
              >
                <span>
                  <strong>
                    <CommentContent text={entry.text} />
                  </strong>
                  <small>{entry.author} · registro automático</small>
                </span>
                <b className="status-pill positive">Evolução</b>
                <time>{dateTime(entry.at)}</time>
                <ChevronRight />
              </button>
            ))}
          </ClientRecordsPanel>
        </div>
      )}
      {tab === "timeline" && (
        <ClientRecordsPanel
          title="Linha do tempo consolidada"
          empty="Nenhuma movimentação localizada para este ID."
        >
          {timeline.map((entry) => (
            <button
              key={`${entry.module}-${entry.id}`}
              onClick={() => onNavigate(entry.module)}
            >
              <span>
                <strong>{entry.title}</strong>
                <small>{entry.meta}</small>
              </span>
              <time>{dateTime(entry.at)}</time>
              <ChevronRight />
            </button>
          ))}
        </ClientRecordsPanel>
      )}
      {editing && customer && data.customerModule && (
        <CustomerModal
          customer={customer}
          catalogs={data.customerModule.catalogs}
          networks={data.items.filter(
            (item) =>
              item.module === "cs" &&
              /enterpriseNetwork/.test(item.description),
          )}
          busy={busy}
          onClose={() => setEditing(false)}
          onSubmit={async (payload) => {
            const result = await operate(
              {
                action: "updateCustomer",
                requireConfirmation: true,
                id: customer.id,
                ...payload,
              },
              "Cliente atualizado com sucesso.",
            );
            if (result) setEditing(false);
          }}
        />
      )}
      {resumeOpen && customer && (
        <ClientResumeModal
          customer={customer}
          items={workItems}
          catalogs={data.customerModule?.catalogs ?? []}
          currentUser={data.user.displayName}
          busy={busy}
          onClose={() => setResumeOpen(false)}
          operate={operate}
        />
      )}
    </section>
  );
}

type ClientResumeDestination =
  "commercial" | "retention" | "activation" | "csRetention" | "lia";
function ClientResumeModal({
  customer,
  items,
  catalogs,
  currentUser,
  busy,
  onClose,
  operate,
}: {
  customer: Customer;
  items: WorkItem[];
  catalogs: CustomerCatalogOption[];
  currentUser: string;
  busy: boolean;
  onClose: () => void;
  operate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<OperationResult>;
}) {
  const [destination, setDestination] =
    useState<ClientResumeDestination>("commercial");
  const submit = async () => {
    const now = new Date().toISOString();
    const publicId =
      customer.document_masked.replace(/\D/g, "").slice(-6) || customer.id;
    const funnel = catalogs.find(
      (entry) =>
        entry.active &&
        entry.catalog === "funnelStage" &&
        commercialDetails(entry.description).functionality ===
          (destination === "retention" ? "CRM Retenção" : "CRM Comercial"),
    );
    const stages =
      (funnel ? commercialDetails(funnel.description).stages : []) || [];
    const firstStage =
      stages[0]?.name ||
      (destination === "retention" ? "Contato inicial" : "Lead recebido");
    const match = (item: WorkItem) =>
      destination === "commercial"
        ? item.module === "commercial" && item.record_type === "Lead comercial"
        : destination === "retention"
          ? item.module === "commercial" &&
            item.record_type === "Lead de retenção"
          : destination === "lia"
            ? item.module === "lia"
            : item.module === "cs" &&
              String(item.description).includes(
                `\"track\":\"${destination === "csRetention" ? "retention" : "activation"}\"`,
              );
    const existing = items.find(match);
    const finished =
      existing &&
      /final|conclu|cancel|ganho|perdid|closed/i.test(
        `${existing.status} ${existing.description}`,
      );
    if (existing && !finished && destination !== "csRetention") {
      window.alert(
        "Este cliente já possui um card ativo nesta funcionalidade.",
      );
      return;
    }
    let targetModule = "commercial",
      recordType = "Lead comercial",
      status = "Novo",
      team = "Comercial",
      description: Record<string, unknown> = {};
    if (destination === "commercial" || destination === "retention") {
      recordType =
        destination === "retention" ? "Lead de retenção" : "Lead comercial";
      description = {
        kind: "commercialLead",
        phone: customer.phone || "",
        source: "Retomada pela ficha do cliente",
        seller: currentUser,
        funnel:
          funnel?.name ||
          commercialFlowLabel(
            destination === "retention" ? "retention" : "crm",
          ),
        stage: firstStage,
        temperature: "",
        labels: [],
        products: [],
        score: 0,
        entryDate: now.slice(0, 10),
        customer: customer.trade_name,
        clientId: publicId,
        version: customer.product_version || "",
        retentionStatus: destination === "retention" ? "Retomado" : "",
        retentionMarks: [],
        comments: [],
        follows: [
          {
            type: "Retomada",
            text: "Cliente retomado pela ficha 360.",
            createdAt: now,
            author: currentUser,
          },
        ],
      };
    } else if (destination === "lia") {
      targetModule = "lia";
      recordType = "Projeto LIA";
      status = "AguardandoKickoff";
      team = "LIA";
      description = {
        kind: "liaJourney",
        clientId: publicId,
        whatsapp: customer.phone || "",
        requestType: "Retomada",
        sector: "Ficha do cliente",
        startDate: now,
        history: [
          {
            id: crypto.randomUUID(),
            text: "Cliente retomado pela ficha 360.",
            at: now,
            author: currentUser,
          },
        ],
      };
    } else {
      targetModule = "cs";
      recordType =
        destination === "csRetention"
          ? "Acompanhamento Retenção"
          : "Onboarding";
      status = "Pendente";
      team = "Sucesso do Cliente";
      description = {
        kind: "csJourney",
        track: destination === "csRetention" ? "retention" : "activation",
        phase: "validation",
        clientId: publicId,
        commerciallyApproved: true,
        status: "Pendente",
        featuresBase: [],
        featuresActive: [],
        featuresPlus: [],
        labels: [],
        follows: [
          {
            kind: "Retomada",
            text: "Cliente retomado pela ficha 360.",
            createdAt: now,
            actor: currentUser,
          },
        ],
      };
    }
    const payload =
      existing && finished
        ? {
            action: "updateWorkItem",
            id: existing.id,
            title: existing.title,
            owner: existing.owner || currentUser,
            customerName: customer.trade_name,
            amountCents: existing.amount_cents,
            version: existing.version,
            description: JSON.stringify(description),
          }
        : {
            action: "createWorkItem",
            module: targetModule,
            recordType,
            title: customer.trade_name,
            customerId: customer.id,
            customerName: customer.trade_name,
            owner: currentUser,
            team,
            status,
            priority: "P3",
            amountCents: 0,
            description: JSON.stringify(description),
          };
    const result = await operate(
      payload,
      existing && finished
        ? "Cliente retomado no card existente."
        : "Novo acompanhamento criado para o cliente.",
    );
    if (result) {
      if (existing && finished && destination === "lia")
        await operate(
          {
            action: "moveWorkItem",
            id: existing.id,
            status: "AguardandoKickoff",
          },
          "Card da LIA retornou à primeira etapa.",
        );
      onClose();
    }
  };
  return (
    <div
      className="modal-backdrop nested-modal client-resume-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <section className="modal client-resume-modal">
        <header className="modal-head">
          <div>
            <span className="eyebrow">FICHA DO CLIENTE</span>
            <h2>Retomar cliente</h2>
            <p>Selecione a jornada. Um card ativo nunca será duplicado.</p>
          </div>
          <button className="icon-button" onClick={onClose}>
            <X />
          </button>
        </header>
        <div className="client-resume-options">
          {(
            [
              ["commercial", "CRM comercial"],
              ["retention", "CRM retenção"],
              ["activation", "Acompanhamento ativação"],
              ["csRetention", "Acompanhamento retenção"],
              ["lia", "Acompanhamento LIA"],
            ] as Array<[ClientResumeDestination, string]>
          ).map(([value, label]) => (
            <label
              className={destination === value ? "selected" : ""}
              key={value}
            >
              <input
                type="radio"
                name="resume-destination"
                checked={destination === value}
                onChange={() => setDestination(value)}
              />
              <span>
                <strong>{label}</strong>
                <small>
                  Retomar o card finalizado ou criar na primeira etapa
                </small>
              </span>
              <CheckCircle2 />
            </label>
          ))}
        </div>
        <footer className="modal-actions">
          <button onClick={onClose}>Cancelar</button>
          <button
            className="primary-button"
            disabled={busy}
            onClick={() => void submit()}
          >
            <RotateCcw size={15} /> Retomar cliente
          </button>
        </footer>
      </section>
    </div>
  );
}

function ClientRecordsPanel({
  title,
  empty,
  children,
}: {
  title: string;
  empty: string;
  children: React.ReactNode;
}) {
  const hasChildren = Array.isArray(children)
    ? children.length > 0
    : Boolean(children);
  return (
    <section className="client-records-panel">
      <header>
        <h2>{title}</h2>
      </header>
      <div>
        {hasChildren ? (
          <PaginatedItems label={title}>{children}</PaginatedItems>
        ) : (
          <p className="client-records-empty">{empty}</p>
        )}
      </div>
    </section>
  );
}

function BarChart3Icon() {
  return <ChartNoAxesCombined />;
}

function ProfileAvatar({
  name,
  photo,
  large = false,
  coordinator = false,
}: {
  name: string;
  photo?: string;
  large?: boolean;
  coordinator?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [photo]);
  const hasPhoto = Boolean(photo && !failed);
  return (
    <span
      className={`avatar ${large ? "large" : ""} ${hasPhoto ? "has-photo" : ""}`}
      title={name}
    >
      {hasPhoto ? (
        <img
          src={photo}
          alt={name}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        name
          .split(" ")
          .filter(Boolean)
          .map((part) => part[0])
          .slice(0, 2)
          .join("")
          .toUpperCase()
      )}
      {coordinator && (
        <i className="coordinator-mark" title="Coordenador">
          <BadgeCheck size={13} />
        </i>
      )}
    </span>
  );
}

function GlobalImagePreview() {
  const [preview, setPreview] = useState<{ src: string; alt: string } | null>(
    null,
  );
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreview(null);
    };
    const open = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (
        !target ||
        target.closest(
          ".global-image-preview,.chat-media-viewer-backdrop,[data-file-preview-owned]",
        )
      )
        return;
      // A file input inside a previewable cover must keep its native file-picker action.
      if (
        target.closest(
          'input[type="file"],.employee-cover-upload,.employee-profile-close',
        )
      )
        return;
      const candidate = target.closest<HTMLElement>(
        'img,a[href^="data:image/"],[data-preview-image],.has-photo,.hr-avatar[style*="background-image"],[data-collaborator-name] i[style*="background-image"]',
      );
      if (!candidate) return;
      let src = "";
      let alt =
        candidate.getAttribute("aria-label") ||
        candidate.getAttribute("title") ||
        "Imagem anexada";
      if (candidate instanceof HTMLImageElement) {
        src = candidate.currentSrc || candidate.src;
        alt = candidate.alt || alt;
        if (/dontus-(?:logo|mark)/i.test(src)) return;
      } else if (candidate instanceof HTMLAnchorElement) {
        src = candidate.href;
      } else {
        src = candidate.dataset.previewImage || "";
        if (!src) {
          const match = getComputedStyle(candidate).backgroundImage.match(
            /url\(["']?(.*?)["']?\)/,
          );
          src = match?.[1] || "";
        }
      }
      if (
        !src ||
        !(
          /^(?:data:image\/|blob:|https?:\/\/)/i.test(src) ||
          /\/api\/.*files/i.test(src)
        )
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      setPreview({ src, alt });
    };
    document.addEventListener("click", open, true);
    window.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("click", open, true);
      window.removeEventListener("keydown", close);
    };
  }, []);
  if (!preview) return null;
  return (
    <ChatMediaViewer
      media={{
        url: originalImageUrl(preview.src),
        name: preview.alt,
        video: false,
      }}
      onClose={() => setPreview(null)}
    />
  );
}

/** Miniaturas usam ?w= (largura) e ?t= (revisão); a visualização abre sempre o arquivo original. */
function originalImageUrl(src: string) {
  if (!/^https?:|^\//i.test(src)) return src;
  try {
    const url = new URL(src, window.location.href);
    if (url.origin !== window.location.origin) return src;
    url.searchParams.delete("w");
    url.searchParams.delete("t");
    return url.href;
  } catch {
    return src;
  }
}

function LoadingScreen() {
  return (
    <div className="loading-screen">
      <Image
        src="/dontus-mark.png"
        alt=""
        width={95}
        height={95}
        priority
        unoptimized
      />
      <div className="loading-line">
        <span />
      </div>
      <p>Preparando a central de operações…</p>
    </div>
  );
}

function ErrorScreen({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="error-screen">
      <Image
        src="/dontus-logo.png"
        alt="Dontus"
        width={240}
        height={68}
        priority
        unoptimized
      />
      <h1>Não foi possível abrir a operação</h1>
      <p>{message}</p>
      <button onClick={onRetry}>Tentar novamente</button>
    </div>
  );
}

function LoginScreen({
  onAuthenticated,
  initialError = "",
}: {
  onAuthenticated: () => void;
  initialError?: string;
}) {
  const [email, setEmail] = useState("gestor@dontus.local");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const payload = await response.json();
      if (!response.ok)
        throw new Error(payload.detail ?? "Não foi possível entrar.");
      onAuthenticated();
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Não foi possível entrar.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="login-screen">
      <div className="login-card">
        <Image
          src="/dontus-logo.png"
          alt="Dontus Gestão Odontológica"
          width={280}
          height={80}
          priority
          unoptimized
        />
        <div className="login-heading">
          <h1>Acesse a gestão Dontus</h1>
          <p>Entre com seu e-mail e senha para continuar.</p>
        </div>
        <form onSubmit={submit}>
          <label>
            E-mail
            <div className="login-input">
              <Mail size={19} aria-hidden="true" />
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                autoComplete="email"
              />
            </div>
          </label>
          <label>
            Senha
            <div className="login-input">
              <LockKeyhole size={19} aria-hidden="true" />
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                autoComplete="current-password"
              />
              <button
                className="login-password-toggle"
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                aria-pressed={showPassword}
                title={showPassword ? "Ocultar senha" : "Mostrar senha"}
              >
                {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
          </label>
          {error && <p className="login-error">{error}</p>}
          <button className="primary-button" disabled={busy} type="submit">
            {busy ? "Entrando..." : "Entrar"}
          </button>
        </form>
        <button
          className="login-forgot-password"
          type="button"
          onClick={() => setRecoveryOpen(true)}
        >
          Esqueci minha senha
        </button>
        <div className="login-security">
          <ShieldCheck size={17} />
          <span>Acesso seguro e criptografado</span>
        </div>
      </div>
      {recoveryOpen && (
        <PasswordRecoveryModal
          initialEmail={email}
          onClose={() => setRecoveryOpen(false)}
        />
      )}
    </div>
  );
}

function PasswordRecoveryModal({
  initialEmail,
  onClose,
}: {
  initialEmail: string;
  onClose: () => void;
}) {
  const email = initialEmail.trim();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const maskedEmail = maskEmail(email);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(
          payload.detail ?? "Não foi possível solicitar uma nova senha.",
        );
      setSent(true);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Não foi possível solicitar uma nova senha.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <ModalShell
      title="Recuperar acesso"
      subtitle="Confirme o endereço cadastrado para receber uma nova senha temporária."
      eyebrow="SEGURANÇA DA CONTA"
      className="password-recovery-modal"
      onClose={onClose}
    >
      {sent ? (
        <div className="password-recovery-success">
          <span className="password-recovery-success-icon">
            <CheckCircle2 size={30} />
          </span>
          <strong>Nova senha enviada</strong>
          <p>
            A senha temporária foi direcionada para <b>{maskedEmail}</b>. Use-a
            no próximo acesso e depois altere-a no menu da sua conta.
          </p>
          <div className="form-actions">
            <button className="primary-button" type="button" onClick={onClose}>
              Voltar ao login
            </button>
          </div>
        </div>
      ) : (
        <form className="form-grid password-recovery-form" onSubmit={submit}>
          <div className="password-recovery-address wide">
            <span className="password-recovery-mail-icon">
              <Mail />
            </span>
            <span>
              <small>E-mail cadastrado</small>
              <strong>{maskedEmail || "E-mail não informado"}</strong>
              <p>
                Por segurança, somente o início e o final do endereço são
                exibidos.
              </p>
            </span>
          </div>
          <div className="password-recovery-notice wide">
            <ShieldCheck size={17} />
            <p>
              Ao continuar, a senha atual será substituída por uma senha
              temporária enviada ao e-mail acima.
            </p>
          </div>
          {!email && (
            <p className="form-error wide">
              Informe seu e-mail na tela de acesso antes de solicitar uma nova
              senha.
            </p>
          )}
          {error && <p className="form-error wide">{error}</p>}
          <div className="form-actions wide">
            <button type="button" onClick={onClose}>
              Cancelar
            </button>
            <button
              className="primary-button"
              disabled={busy || !email}
              type="submit"
            >
              {busy ? "Enviando..." : "Enviar nova senha"}
            </button>
          </div>
        </form>
      )}
    </ModalShell>
  );
}

function maskEmail(email: string) {
  const [local, domain] = email.split("@");
  if (!local || !domain)
    return email ? `${email.slice(0, 2)}***${email.slice(-1)}` : "";
  const localStart = local.slice(0, Math.min(2, local.length));
  const localEnd = local.length > 2 ? local.slice(-1) : "";
  const domainParts = domain.split(".");
  const host = domainParts.shift() ?? "";
  const suffix = domainParts.length ? `.${domainParts.join(".")}` : "";
  return `${localStart}***${localEnd}@${host.slice(0, 1)}***${host.slice(-1)}${suffix}`;
}

function PasswordChangeModal({
  busy,
  onClose,
  onComplete,
}: {
  busy: boolean;
  onClose: () => void;
  onComplete: () => void;
}) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const newPassword = String(form.get("newPassword") ?? "");
    if (newPassword !== String(form.get("confirmation") ?? ""))
      return setError("A confirmação não corresponde à nova senha.");
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: form.get("currentPassword"),
          newPassword,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(payload.detail ?? "Não foi possível alterar a senha.");
      onComplete();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Não foi possível alterar a senha.",
      );
    } finally {
      setSaving(false);
    }
  };
  return (
    <ModalShell
      title="Alterar senha"
      subtitle="Use pelo menos 10 caracteres."
      onClose={onClose}
    >
      <form className="form-grid" onSubmit={submit}>
        <label className="wide">
          Senha atual
          <input
            name="currentPassword"
            type="password"
            required
            autoComplete="current-password"
          />
        </label>
        <label>
          Nova senha
          <input
            name="newPassword"
            type="password"
            minLength={10}
            required
            autoComplete="new-password"
          />
        </label>
        <label>
          Confirmar nova senha
          <input
            name="confirmation"
            type="password"
            minLength={10}
            required
            autoComplete="new-password"
          />
        </label>
        {error && <p className="form-error wide">{error}</p>}
        <div className="form-actions wide">
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button
            className="primary-button"
            disabled={busy || saving}
            type="submit"
          >
            {saving ? "Alterando..." : "Salvar senha"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function ConfigurationReturnBar({
  target,
  onBack,
}: {
  target: {
    module: ModuleKey;
    commercialFlow: CommercialFlow;
    csFlow: CsFlow;
  } | null;
  onBack: () => void;
}) {
  if (!target) return null;
  const label =
    target.module === "commercial"
      ? commercialFlowLabel(target.commercialFlow)
      : target.module === "cs"
        ? target.csFlow === "enterprise"
          ? "Contas estratégicas"
          : target.csFlow === "evolution"
            ? "Acompanhamento Retenção"
            : "Acompanhamento Ativação"
        : MODULES[target.module].label;
  return (
    <section className="configuration-return-bar">
      <span>
        <Settings size={17} />
        <span>
          <small>CONFIGURAÇÕES</small>
          <strong>Você veio de {label}</strong>
        </span>
      </span>
      <button type="button" className="secondary-button" onClick={onBack}>
        <ArrowLeft size={16} /> Voltar para {label}
      </button>
    </section>
  );
}

function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  const HeaderIcon = /ANALYTICS|DADOS|RELATÓRIO/i.test(`${eyebrow} ${title}`)
    ? ChartNoAxesCombined
    : /CLIENTE|COLABORADOR|PESSOA|CS/i.test(`${eyebrow} ${title}`)
      ? UsersRound
      : /COMERCIAL|VENDA|CONTA/i.test(`${eyebrow} ${title}`)
        ? BriefcaseBusiness
        : /APROVA|CONFERÊNCIA|AUDITORIA/i.test(`${eyebrow} ${title}`)
          ? ClipboardCheck
          : /ADMIN|CONFIG|CADASTRO|ACESSO/i.test(`${eyebrow} ${title}`)
            ? Settings
            : Activity;
  return (
    <header className="page-header module-page-header">
      <div className="module-page-title">
        <span className="module-page-title-icon">
          <HeaderIcon size={21} />
        </span>
        <span className="module-page-copy">
          <span className="eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          <p>{description}</p>
        </span>
      </div>
      {action && <div className="module-page-actions">{action}</div>}
    </header>
  );
}

function OperationIndicatorsLauncher({
  pageKey,
  onOpen,
  onGeneral,
  period,
  onPeriodChange,
}: {
  pageKey: string;
  onOpen?: () => void;
  onGeneral?: () => void;
  period?: string;
  onPeriodChange: (value: string) => void;
}) {
  const [target, setTarget] = useState<Element | null>(null);
  useEffect(() => {
    const content = document.querySelector(".content");
    const findTarget = () => {
      const next =
        document.querySelector(
          ".content .module-page-header .module-page-actions",
        ) ?? document.querySelector(".content .module-page-header");
      setTarget((current) => (current === next ? current : next));
    };
    findTarget();
    if (!content) return;
    const observer = new MutationObserver(findTarget);
    observer.observe(content, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [pageKey]);
  return target
    ? createPortal(
        <div
          className="operation-function-tools"
          role="group"
          aria-label="Pesquisa e indicadores"
        >
          {onOpen && (
            <button
              type="button"
              className="operation-indicators-button"
              onClick={onOpen}
            >
              <ChartNoAxesCombined size={17} />
              <span>Indicadores</span>
            </button>
          )}
          {period !== undefined && !target.closest(".marketing-workspace") && (
            <DateRangeFilter
              value={period}
              onChange={onPeriodChange}
              label="Período do quadro"
            />
          )}
          {onGeneral && (
            <button
              type="button"
              className="secondary-button operation-general-indicators-button"
              onClick={onGeneral}
            >
              <ChartNoAxesCombined size={17} />
              <span>Indicadores gerais</span>
            </button>
          )}
        </div>,
        target,
      )
    : null;
}

function Dashboard({
  data,
  onNavigate,
  onPortal,
}: {
  data: AppData;
  onNavigate: (module: ModuleKey) => void;
  onPortal: () => void;
}) {
  const [showNotices, setShowNotices] = useState(false);
  const [publicLinkCopied, setPublicLinkCopied] = useState(false);
  const now = new Date(useActivityClock());
  const userName = data.user.displayName;
  const firstName = userName.split(" ")[0];
  const today = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  }).format(now);
  const localDay = (value: string) => {
    const date = new Date(value);
    return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  };
  const todayKey = localDay(now.toISOString());
  const agendaToday = (data.agendaModule?.commitments ?? [])
    .filter(
      (item) =>
        localDay(item.startsAt) === todayKey &&
        (!item.responsibleName || item.responsibleName === userName),
    )
    .sort(
      (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
    );
  const nextCommitment = agendaToday.find(
    (item) => new Date(item.endsAt).getTime() >= now.getTime(),
  );
  const agendaUser = data.agendaModule?.collaborators.find(
    (entry) => entry.email.toLowerCase() === data.user.email.toLowerCase(),
  );
  const upcomingCommitments = (data.agendaModule?.commitments ?? [])
    .filter(
      (item) =>
        new Date(item.endsAt).getTime() >= now.getTime() &&
        (item.responsibleName === userName ||
          Boolean(
            agendaUser && item.participantUserIds.includes(agendaUser.id),
          )),
    )
    .sort(
      (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
    )
    .slice(0, 3);
  const dashboardTaskCollaborator = data.taskModule?.collaborators.find(
    (collaborator) =>
      collaborator.email.toLocaleLowerCase("pt-BR") ===
      data.user.email.toLocaleLowerCase("pt-BR"),
  );
  const dashboardFinalTaskStatusIds = new Set(
    data.taskModule?.statuses
      .filter((status) => status.isFinal)
      .map((status) => status.id) ?? [],
  );
  const openTasks = (data.taskModule?.tasks ?? []).filter((task) => {
    const assignedToCurrentUser = dashboardTaskCollaborator
      ? task.assigneeUserId === dashboardTaskCollaborator.id
      : task.assigneeName.trim().toLocaleLowerCase("pt-BR") ===
        userName.trim().toLocaleLowerCase("pt-BR");
    return (
      assignedToCurrentUser &&
      !task.completedAt &&
      !task.cancelled &&
      !dashboardFinalTaskStatusIds.has(task.statusId)
    );
  });
  const pendingTasks = [...openTasks]
    .sort((a, b) => {
      const aDue = a.dueAt
        ? new Date(a.dueAt).getTime()
        : Number.MAX_SAFE_INTEGER;
      const bDue = b.dueAt
        ? new Date(b.dueAt).getTime()
        : Number.MAX_SAFE_INTEGER;
      return (
        aDue - bDue ||
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
    })
    .slice(0, 3);
  const tasksToday = openTasks.filter(
    (task) => Boolean(task.dueAt) && localDay(task.dueAt!) === todayKey,
  ).length;
  const unreadRooms =
    data.internalChatModule?.rooms.filter(
      (room) => !room.isArchived && room.unreadCount > 0,
    ) ?? [];
  const internalUnread = unreadRooms.reduce(
    (total, room) => total + room.unreadCount,
    0,
  );
  const waiting = data.items.filter(
    (item) =>
      item.module === "waitingQueue" &&
      waitingQueuePendingInUserSector(
        item,
        data.user,
        data.assignmentDirectory?.employees ??
          data.waitingQueueDirectory?.employees ??
          data.access?.employees ??
          [],
      ),
  ).length;
  const recentNotices = (data.noticesModule?.notices ?? [])
    .filter((notice) => notice.active && notice.visibleToCurrentUser)
    .sort(
      (a, b) =>
        new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
    )
    .slice(0, 3);
  const unreadNotices = (data.noticesModule?.notices ?? []).filter(
    (notice) => notice.active && notice.visibleToCurrentUser && !notice.isRead,
  ).length;
  const time = (value?: string) =>
    value
      ? new Intl.DateTimeFormat("pt-BR", {
          hour: "2-digit",
          minute: "2-digit",
        }).format(new Date(value))
      : "—";
  const noticeDate = (value: string) => {
    const date = new Date(value);
    const prefix =
      localDay(value) === todayKey
        ? "Hoje"
        : new Intl.DateTimeFormat("pt-BR", {
            day: "2-digit",
            month: "2-digit",
          }).format(date);
    return `${prefix}, ${time(value)}`;
  };
  const commitmentDate = (value: string) => {
    const date = new Date(value);
    const tomorrow = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
    );
    const prefix =
      localDay(value) === todayKey
        ? "Hoje"
        : localDay(value) === localDay(tomorrow.toISOString())
          ? "Amanhã"
          : new Intl.DateTimeFormat("pt-BR", {
              weekday: "short",
              day: "2-digit",
              month: "2-digit",
            })
              .format(date)
              .replace(".", "");
    return `${prefix}, ${time(value)}`;
  };
  const noticeBody = (value: string) =>
    value.replace(/\s*\[TASK_LINK:[^\]]+\]/g, "").trim();
  const taskDue = (value?: string | null) => {
    if (!value) return "Sem prazo definido";
    const date = new Date(value);
    const day =
      localDay(value) === todayKey
        ? "Hoje"
        : new Intl.DateTimeFormat("pt-BR", {
            day: "2-digit",
            month: "2-digit",
          }).format(date);
    return `${day}, ${time(value)}`;
  };
  const openCommitment = (id: string) => {
    onNavigate("work");
    const url = new URL(window.location.href);
    url.searchParams.set("mod", "work");
    url.searchParams.set("commitment", id);
    window.history.replaceState(window.history.state, "", url);
  };

  const openTask = (id: string) => {
    onNavigate("tasks");
    const url = new URL(window.location.href);
    url.searchParams.set("mod", "tasks");
    url.searchParams.set("task", id);
    window.history.replaceState(window.history.state, "", url);
  };
  const copyPublicLink = async () => {
    const url = new URL(window.location.origin);
    url.searchParams.set("public", "overview");
    await navigator.clipboard.writeText(url.toString());
    setPublicLinkCopied(true);
    window.setTimeout(() => setPublicLinkCopied(false), 2600);
  };
  const quickLinks = [
    {
      key: "agenda",
      title: "Agenda",
      icon: CalendarDays,
      value: `${agendaToday.length} compromisso${agendaToday.length === 1 ? "" : "s"} hoje`,
      hint: nextCommitment
        ? `Próximo às ${time(nextCommitment.startsAt)}`
        : "Agenda do dia organizada",
      action: () => onNavigate("work"),
      tone: "blue",
    },
    {
      key: "tasks",
      title: "Tarefas",
      icon: ListTodo,
      value: `${openTasks.length} pendente${openTasks.length === 1 ? "" : "s"}`,
      hint: tasksToday ? `${tasksToday} para hoje` : "Confira suas prioridades",
      action: () => onNavigate("tasks"),
      tone: "violet",
    },
    {
      key: "chat",
      title: "Chat interno",
      icon: MessageCircleMore,
      value: `${internalUnread} ${internalUnread === 1 ? "mensagem não lida" : "mensagens não lidas"}`,
      hint: `${unreadRooms.length} conversa${unreadRooms.length === 1 ? "" : "s"} com novidade`,
      action: () => onNavigate("internalChat"),
      tone: "cyan",
    },
    {
      key: "queue",
      title: "Fila de espera",
      icon: UsersRound,
      value: `${waiting} aguardando`,
      hint: "Atendimentos em espera",
      action: () => onNavigate("waitingQueue"),
      tone: "amber",
    },
    {
      key: "notices",
      title: "Avisos",
      icon: Bell,
      value: `${unreadNotices} novo${unreadNotices === 1 ? "" : "s"}`,
      hint: "Clique para visualizar",
      action: () => setShowNotices((current) => !current),
      tone: "green",
      expanded: showNotices,
    },
  ];

  return (
    <section className="dashboard-home">
      <section className="dashboard-hero dashboard-welcome dashboard-command-hero">
        <div className="dashboard-welcome-content">
          <span>{today}</span>
          <h1>
            Olá, {firstName} <b>👋</b>
          </h1>
          <p>Central de operação Dontus.</p>
          <p className="dashboard-daily-message">{dashboardMessage(now)}</p>
        </div>
        <div className="dashboard-welcome-side">
          <div className="dashboard-welcome-department">
            <span>Setor vinculado</span>
            <strong>{data.user.department || "Dontus"}</strong>
          </div>
        </div>
      </section>

      <div className="dashboard-quick-heading">
        <div className="dashboard-section-title">
          <span>
            <Sparkles size={18} />
          </span>
          <div>
            <h2>Acesso rápido</h2>
            <p>Suas principais ferramentas em um só lugar.</p>
          </div>
        </div>
        <div className="dashboard-lower-actions" aria-label="Atalhos do painel">
          <button
            className="dashboard-public-link-button"
            onClick={() => void copyPublicLink()}
          >
            {publicLinkCopied ? <Check size={17} /> : <Copy size={17} />}
            <span>
              {publicLinkCopied ? "Link copiado" : "Copiar painel público"}
            </span>
          </button>
          {userCan(data.user, "surveys", "view") && (
            <button
              className="dashboard-survey-indicator"
              onClick={() => onNavigate("surveys")}
            >
              <ChartNoAxesCombined size={17} />
              <span>Indicadores de satisfação</span>
            </button>
          )}
          <button className="dashboard-portal-button" onClick={onPortal}>
            <span>Portal Dontus</span>
            <ExternalLink size={17} />
          </button>
        </div>
      </div>
      <section className="dashboard-quick-grid" aria-label="Acesso rápido">
        {quickLinks
          .filter((entry) =>
            userCan(
              data.user,
              (
                {
                  agenda: "work",
                  tasks: "tasks",
                  chat: "internalChat",
                  queue: "waitingQueue",
                  notices: "notices",
                } as Record<string, ModuleKey>
              )[entry.key],
              "view",
            ),
          )
          .map((entry) => {
            const Icon = entry.icon;
            return (
              <button
                key={entry.key}
                className={`dashboard-quick-card ${entry.tone} ${entry.expanded ? "expanded" : ""}`}
                onClick={entry.action}
                aria-expanded={
                  entry.key === "notices" ? entry.expanded : undefined
                }
              >
                <span className="dashboard-quick-icon">
                  <Icon size={23} />
                </span>
                <span className="dashboard-quick-copy">
                  <strong>{entry.title}</strong>
                  <b>{entry.value}</b>
                  <small>{entry.hint}</small>
                </span>
                <ChevronRight size={19} className="dashboard-quick-chevron" />
                <span className="dashboard-quick-action">
                  Acessar <ChevronRight size={15} />
                </span>
              </button>
            );
          })}
      </section>

      <section
        className="dashboard-fixed-panels"
        aria-label="Pendências da pessoa vinculada"
      >
        {userCan(data.user, "work", "view") && (
          <article className="dashboard-focus-panel dashboard-upcoming-commitments">
            <header>
              <div>
                <span className="dashboard-notices-icon">
                  <CalendarDays size={18} />
                </span>
                <div>
                  <h2>Próximos compromissos</h2>
                  <p>Agenda vinculada a {firstName}.</p>
                </div>
              </div>
              <button
                onClick={() => onNavigate("work")}
                aria-label="Acessar agenda"
              >
                <ChevronRight size={19} />
              </button>
            </header>
            <div className="dashboard-focus-list">
              {upcomingCommitments.length === 0 ? (
                <div className="dashboard-notice-empty">
                  <CalendarDays size={22} />
                  <span>
                    <strong>
                      {data.agendaModule?.calendars.some(
                        (calendar) => calendar.active,
                      )
                        ? "Nenhum compromisso agendado"
                        : "Nenhuma agenda liberada"}
                    </strong>
                    <small>
                      {data.agendaModule?.calendars.some(
                        (calendar) => calendar.active,
                      )
                        ? "Seus próximos eventos aparecerão aqui."
                        : "Solicite ao administrador a liberação de uma agenda no seu cadastro."}
                    </small>
                  </span>
                </div>
              ) : (
                upcomingCommitments.map((commitment) => (
                  <button
                    data-reminder-entity-id={commitment.id}
                    key={commitment.id}
                    onClick={() => openCommitment(commitment.id)}
                  >
                    <span className="dashboard-focus-marker blue">
                      <CalendarDays size={15} />
                    </span>
                    <span>
                      <strong>{commitment.title}</strong>
                      <small>
                        {commitmentDate(commitment.startsAt)} · até{" "}
                        {time(commitment.endsAt)}
                      </small>
                    </span>
                    <span className="dashboard-commitment-status">
                      {commitment.statusName || "Agendado"}
                    </span>
                    <ChevronRight size={17} />
                  </button>
                ))
              )}
            </div>
            <footer>
              <button onClick={() => onNavigate("work")}>
                Acessar agenda completa <ChevronRight size={16} />
              </button>
            </footer>
          </article>
        )}
        {userCan(data.user, "tasks", "view") && (
          <article className="dashboard-focus-panel dashboard-pending-tasks">
            <header>
              <div>
                <span className="dashboard-notices-icon task">
                  <ListTodo size={18} />
                </span>
                <div>
                  <h2>Tarefas pendentes</h2>
                  <p>Prioridades que aguardam sua análise.</p>
                </div>
              </div>
              <button
                onClick={() => onNavigate("tasks")}
                aria-label="Acessar tarefas"
              >
                <ChevronRight size={19} />
              </button>
            </header>
            <div className="dashboard-focus-list">
              {pendingTasks.length === 0 ? (
                <div className="dashboard-notice-empty">
                  <CheckCircle2 size={22} />
                  <span>
                    <strong>Nenhuma tarefa pendente</strong>
                    <small>Suas próximas demandas aparecerão aqui.</small>
                  </span>
                </div>
              ) : (
                pendingTasks.map((task) => (
                  <button
                    data-reminder-entity-id={task.id}
                    key={task.id}
                    onClick={() => openTask(task.id)}
                  >
                    <span className="dashboard-focus-marker violet">
                      <ListTodo size={15} />
                    </span>
                    <span>
                      <strong>{task.title}</strong>
                      <small>
                        {task.protocol} ·{" "}
                        {task.departmentName || "Setor não informado"}
                      </small>
                    </span>
                    <span
                      className={`dashboard-task-due ${task.slaState?.toLowerCase().includes("atras") ? "late" : ""}`}
                    >
                      <Clock3 size={13} />
                      {taskDue(task.dueAt)}
                    </span>
                    <ChevronRight size={17} />
                  </button>
                ))
              )}
            </div>
            <footer>
              <button onClick={() => onNavigate("tasks")}>
                Acessar todas as tarefas <ChevronRight size={16} />
              </button>
            </footer>
          </article>
        )}
      </section>

      {showNotices && (
        <section className="dashboard-recent-notices dashboard-notices-expanded">
          <header>
            <div>
              <span className="dashboard-notices-icon">
                <Bell size={18} />
                {unreadNotices > 0 && <i>{unreadNotices}</i>}
              </span>
              <div>
                <h2>Avisos recentes</h2>
                <p>Os três últimos comunicados direcionados para você.</p>
              </div>
            </div>
            <button
              onClick={() => setShowNotices(false)}
              aria-label="Fechar avisos"
            >
              <ChevronDown size={19} />
            </button>
          </header>
          <div className="dashboard-notice-list">
            {recentNotices.length === 0 ? (
              <div className="dashboard-notice-empty">
                <Bell size={22} />
                <span>
                  <strong>Nenhum aviso disponível</strong>
                  <small>Os novos comunicados aparecerão aqui.</small>
                </span>
              </div>
            ) : (
              recentNotices.map((notice) => (
                <button
                  data-reminder-entity-id={notice.id}
                  key={notice.id}
                  onClick={() => onNavigate("notices")}
                >
                  <i className={`notice-dot ${notice.type.toLowerCase()}`} />
                  <span>
                    <strong>{notice.title}</strong>
                    <small>{notice.authorName || "Equipe Dontus"}</small>
                  </span>
                  <time>
                    <Clock3 size={15} />
                    {noticeDate(notice.publishedAt)}
                  </time>
                  <p>{noticeBody(notice.body)}</p>
                  <ChevronRight size={17} />
                </button>
              ))
            )}
          </div>
          <footer>
            <button onClick={() => onNavigate("notices")}>
              Acessar tela de avisos <ChevronRight size={16} />
            </button>
          </footer>
        </section>
      )}
    </section>
  );
}

function PortalDontusPlaceholder({
  data,
  onBack,
}: {
  data: AppData;
  onBack: () => void;
}) {
  const [selectedSector, setSelectedSector] = useState("");
  const [selectedShortcut, setSelectedShortcut] = useState("");
  const fallbackDepartments: EmployeeDepartment[] = [
    {
      id: "commercial",
      name: "Comercial",
      description: "Vendas, negociações e relacionamento com novos clientes.",
      active: true,
    },
    {
      id: "management",
      name: "Diretoria",
      description: "Coordenação estratégica e decisões da operação.",
      active: true,
    },
    {
      id: "financial",
      name: "Financeiro",
      description: "Demandas financeiras, cobranças e contratos.",
      active: true,
    },
    {
      id: "cs",
      name: "Sucesso do Cliente",
      description: "Ativação, retenção e evolução dos clientes.",
      active: true,
    },
    {
      id: "support",
      name: "Suporte",
      description: "Atendimento e resolução de solicitações técnicas.",
      active: true,
    },
  ];
  const departmentSources = [
    ...(data.access?.departments ?? []),
    ...(data.taskModule?.departments ?? []).map((department) => ({
      id: department.id,
      name: department.name,
      description: department.description,
      active: department.active,
    })),
  ].filter((department) => department.active);
  const departments = [
    ...new Map(
      (departmentSources.length ? departmentSources : fallbackDepartments).map(
        (department) => [
          department.name.trim().toLocaleLowerCase("pt-BR"),
          department,
        ],
      ),
    ).values(),
  ].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const sectorMeta = (name: string) => {
    if (/comercial|venda/i.test(name))
      return {
        icon: BriefcaseBusiness,
        tone: "blue",
        description: "Vendas, negociações e relacionamento com novos clientes.",
      };
    if (/diret|gestão|administr/i.test(name))
      return {
        icon: ShieldCheck,
        tone: "indigo",
        description: "Coordenação estratégica e decisões da operação.",
      };
    if (/financ|fatur/i.test(name))
      return {
        icon: CircleDollarSign,
        tone: "emerald",
        description: "Demandas financeiras, cobranças e contratos.",
      };
    if (/sucesso|cliente|cs/i.test(name))
      return {
        icon: UsersRound,
        tone: "cyan",
        description: "Ativação, retenção e evolução dos clientes.",
      };
    if (/suporte|atendimento/i.test(name))
      return {
        icon: Headphones,
        tone: "amber",
        description: "Atendimento e resolução de solicitações técnicas.",
      };
    if (/marketing/i.test(name))
      return {
        icon: ImageIcon,
        tone: "violet",
        description: "Campanhas, conteúdos, criativos e comunicação.",
      };
    if (/tecnologia|desenvolvimento|\bti\b/i.test(name))
      return {
        icon: MonitorUp,
        tone: "blue",
        description: "Tecnologia, desenvolvimento e evolução do sistema.",
      };
    if (/rh|pessoas|humano/i.test(name))
      return {
        icon: UserPlus,
        tone: "rose",
        description: "Colaboradores, cultura e desenvolvimento de pessoas.",
      };
    return {
      icon: Users,
      tone: "slate",
      description: "Informações, comunicados e rotinas deste setor.",
    };
  };
  const shortcuts = [
    {
      id: "referral",
      label: "Indicação",
      description: "Registrar uma nova indicação",
      icon: UserPlus,
      tone: "violet",
    },
    {
      id: "meeting-room",
      label: "Agenda | Sala de reunião",
      description: "Consultar horários e reservas",
      icon: CalendarDays,
      tone: "emerald",
    },
    {
      id: "versions",
      label: "Versões & Funcionalidades",
      description: "Novidades e recursos do sistema",
      icon: MonitorUp,
      tone: "slate",
    },
    {
      id: "events",
      label: "Eventos Dontus",
      description: "Agenda de encontros e eventos",
      icon: Sparkles,
      tone: "blue",
    },
  ];

  return (
    <section className="portal-dontus-page">
      <header className="portal-dontus-topbar">
        <button
          className="portal-brand"
          type="button"
          onClick={() => setSelectedSector("")}
          aria-label="Página inicial do Portal Dontus"
        >
          <Image
            src="/dontus-mark.png"
            alt=""
            width={34}
            height={34}
            unoptimized
          />
          <span>Portal Dontus</span>
        </button>
        <button className="portal-back-button" onClick={onBack}>
          <ArrowLeft size={17} /> Retornar ao sistema
        </button>
      </header>
      <main className="portal-dontus-content">
        <section className="portal-dontus-hero">
          <span className="portal-kicker">PORTAL DE COMUNICAÇÃO</span>
          <h1>
            Conectando pessoas,
            <br />
            <strong>transformando a gestão.</strong>
          </h1>
          <p>
            Um espaço único para comunicação, eventos e informações de cada
            setor da Dontus Gestão Odontológica.
          </p>
        </section>
        <section
          className="portal-sectors"
          aria-labelledby="portal-sectors-title"
        >
          <header>
            <span>
              <BriefcaseBusiness size={18} />
            </span>
            <h2 id="portal-sectors-title">Setores</h2>
            <i />
          </header>
          <div className="portal-sector-grid">
            {departments.map((department) => {
              const meta = sectorMeta(department.name);
              const Icon = meta.icon;
              const selected = selectedSector === department.id;
              return (
                <button
                  data-reminder-entity-id={department.id}
                  key={department.id}
                  className={`portal-sector-card ${meta.tone} ${selected ? "selected" : ""}`}
                  onClick={() => {
                    setSelectedSector(department.id);
                    setSelectedShortcut("");
                  }}
                  aria-pressed={selected}
                >
                  <span className="portal-sector-icon">
                    <Icon size={19} />
                  </span>
                  <span>
                    <strong>{department.name}</strong>
                    <small>{department.description || meta.description}</small>
                  </span>
                  <ChevronRight size={17} />
                </button>
              );
            })}
          </div>
          <div
            className="portal-action-grid"
            aria-label="Atalhos do Portal Dontus"
          >
            {shortcuts.map((shortcut) => {
              const Icon = shortcut.icon;
              const selected = selectedShortcut === shortcut.id;
              return (
                <button
                  key={shortcut.id}
                  className={`portal-action-button ${shortcut.tone} ${selected ? "selected" : ""}`}
                  onClick={() => {
                    setSelectedShortcut(shortcut.id);
                    setSelectedSector("");
                  }}
                  aria-pressed={selected}
                >
                  <span>
                    <Icon size={18} />
                  </span>
                  <span>
                    <strong>{shortcut.label}</strong>
                    <small>{shortcut.description}</small>
                  </span>
                  <ChevronRight size={18} />
                </button>
              );
            })}
          </div>
          {(selectedSector || selectedShortcut) && (
            <div className="portal-sector-selection" aria-live="polite">
              <CheckCircle2 size={16} />
              <span>
                <strong>
                  {selectedSector
                    ? departments.find(
                        (department) => department.id === selectedSector,
                      )?.name
                    : shortcuts.find(
                        (shortcut) => shortcut.id === selectedShortcut,
                      )?.label}
                </strong>{" "}
                selecionado. O conteúdo será configurado na próxima etapa.
              </span>
            </div>
          )}
        </section>
      </main>
      <footer className="portal-dontus-footer">
        Dontus · Gestão Odontológica <span /> Portal Dontus
      </footer>
    </section>
  );
}

function AnalyticsWorkspace({
  data,
  records,
  section,
  sector,
}: {
  data: AppData;
  records: WorkItem[];
  section: ReportingSection;
  sector: string;
}) {
  const fieldAnalysis = useFieldIndicatorAnalysis(records);
  const [analyticsTab, setAnalyticsTab] = useState<"overview" | "fields">(
    "overview",
  );
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const scoped = records.filter(
    (item) =>
      (sector === "Todos" || item.team === sector) &&
      (!from || item.created_at.slice(0, 10) >= from) &&
      (!to || item.created_at.slice(0, 10) <= to) &&
      fieldAnalysis.matches(item),
  );
  const selectedIds = new Set(scoped.map((item) => item.id));
  const activeTasks =
    data.taskModule?.tasks.filter(
      (task) =>
        !task.completedAt &&
        !task.cancelled &&
        selectedIds.has(`task-${task.id}`),
    ) ?? [];
  const closedDeals = scoped.filter((item) =>
    isWonSale(item, data.customerModule?.catalogs),
  );
  const commercialItems = scoped.filter((item) => item.module === "commercial");
  const revenue = closedDeals.reduce(
    (total, item) => total + item.amount_cents,
    0,
  );
  const leaders = useMemo(
    () =>
      Object.values(
        closedDeals.reduce<
          Record<string, { name: string; value: number; count: number }>
        >((result, item) => {
          const name = item.owner || "Sem responsável";
          result[name] ??= { name, value: 0, count: 0 };
          result[name].value += item.amount_cents;
          result[name].count += 1;
          return result;
        }, {}),
      ).sort((a, b) => b.value - a.value || b.count - a.count),
    [closedDeals],
  );
  const maxLeader = Math.max(1, ...leaders.map((leader) => leader.value));
  const activity = scoped
    .slice()
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, 8)
    .map((item) => ({
      id: item.id,
      action: "Atualização",
      resource: item.record_type,
      actor_email: item.owner,
      created_at: item.updated_at,
    }));
  const copyLink = async () => {
    await navigator.clipboard?.writeText(window.location.href);
  };
  const isBi = section === "bi" || section === "biExecutive";
  return (
    <section className={`analytics-workspace ${isBi ? "analytics-tv" : ""}`}>
      <PageHeader
        eyebrow="ANALYTICS"
        title={
          section === "performance"
            ? "Desempenho"
            : section === "indicators"
              ? "Indicadores"
              : "BI Analítica"
        }
        description="Acompanhamento atualizado a partir dos registros operacionais do sistema."
        action={
          section === "bi" ? (
            <button
              className="secondary-button"
              onClick={() => void copyLink()}
            >
              <FileCheck2 size={16} /> Copiar link do BI
            </button>
          ) : undefined
        }
      />
      <section className="operation-bi-filters">
        <label>
          De
          <input
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
          />
        </label>
        <label>
          Até
          <input
            type="date"
            value={to}
            onChange={(event) => setTo(event.target.value)}
          />
        </label>
        <button
          onClick={() => {
            setFrom("");
            setTo("");
          }}
        >
          Limpar período
        </button>
      </section>
      <IndicatorTabs
        id="analytics-workspace"
        value={analyticsTab}
        onChange={setAnalyticsTab}
        tabs={[
          { id: "overview", label: "Visão geral" },
          { id: "fields", label: "Campos preenchidos" },
        ]}
      />
      <section
        role="tabpanel"
        id={`analytics-workspace-panel-${analyticsTab}`}
        aria-labelledby={`analytics-workspace-tab-${analyticsTab}`}
        className="indicator-panel"
      >
        {analyticsTab === "fields" ? (
          fieldAnalysis.panel(scoped)
        ) : (
          <>
            <div className="analytics-live-status">
              <span>
                <i /> Dados em tempo real
              </span>
              <small>Atualização automática a cada 6 segundos</small>
            </div>
            {(section === "performance" || section === "bi") && (
              <>
                <div className="analytics-kpis">
                  <article>
                    <span>Tarefas abertas</span>
                    <strong>{activeTasks.length}</strong>
                    <small>Demandas em andamento</small>
                  </article>
                  <article>
                    <span>Clientes fechados</span>
                    <strong>{closedDeals.length}</strong>
                    <small>Conversões registradas</small>
                  </article>
                  <article>
                    <span>Valor fechado</span>
                    <strong>{formatMoney(revenue)}</strong>
                    <small>Receita em vendas concluídas</small>
                  </article>
                  <article>
                    <span>Fluxos ativos</span>
                    <strong>
                      {
                        scoped.filter(
                          (item) => !/conclu|perdid|cancel/i.test(item.status),
                        ).length
                      }
                    </strong>
                    <small>Cards em operação</small>
                  </article>
                </div>
                <section className="analytics-panel">
                  <header>
                    <div>
                      <span className="eyebrow">PRODUÇÃO POR RESPONSÁVEL</span>
                      <h2>Resultados comerciais</h2>
                    </div>
                    <small>Valor fechado e quantidade de oportunidades</small>
                  </header>
                  <div className="analytics-bars">
                    {leaders.length === 0 ? (
                      <EmptyState
                        compact
                        text="Nenhuma oportunidade para os filtros selecionados."
                      />
                    ) : (
                      leaders.slice(0, 8).map((leader) => (
                        <div key={leader.name}>
                          <span>{leader.name}</span>
                          <b
                            style={{
                              width: `${Math.max(8, Math.round((leader.value / maxLeader) * 100))}%`,
                            }}
                          />
                          <strong>{formatMoney(leader.value)}</strong>
                          <small>{leader.count} card(s)</small>
                        </div>
                      ))
                    )}
                  </div>
                </section>
              </>
            )}
            {section === "indicators" && (
              <div className="indicator-grid">
                <article>
                  <span className="eyebrow">COMERCIAL</span>
                  <h2>Taxa de conversão</h2>
                  <strong>
                    {commercialItems.length
                      ? `${Math.round((closedDeals.length / commercialItems.length) * 100)}%`
                      : "0%"}
                  </strong>
                  <p>Vendas concluídas sobre oportunidades cadastradas.</p>
                </article>
                <article>
                  <span className="eyebrow">OPERAÇÃO</span>
                  <h2>Tempo de resposta</h2>
                  <strong>
                    {activeTasks.length ? "Em acompanhamento" : "Em dia"}
                  </strong>
                  <p>
                    {activeTasks.length} tarefa(s) aberta(s) no setor
                    selecionado.
                  </p>
                </article>
                <article>
                  <span className="eyebrow">ATENDIMENTO</span>
                  <h2>Atividades registradas</h2>
                  <strong>{scoped.length}</strong>
                  <p>Alterações, comentários e movimentações auditadas.</p>
                </article>
                <article>
                  <span className="eyebrow">CS</span>
                  <h2>Carteira acompanhada</h2>
                  <strong>
                    {scoped.filter((item) => item.module === "cs").length}
                  </strong>
                  <p>Clientes em onboarding, evolução ou acompanhamento.</p>
                </article>
              </div>
            )}
            {section === "bi" && (
              <div className="bi-layout">
                <section className="analytics-panel bi-ranking">
                  <header>
                    <div>
                      <span className="eyebrow">RANKING AO VIVO</span>
                      <h2>Quem mais vendeu</h2>
                    </div>
                    <b>{leaders.length} participante(s)</b>
                  </header>
                  {leaders.length === 0 ? (
                    <EmptyState compact text="Ainda não há vendas fechadas." />
                  ) : (
                    leaders.slice(0, 6).map((leader, index) => {
                      const employee = data.access?.employees.find(
                        (item) => item.displayName === leader.name,
                      );
                      return (
                        <div className="bi-person" key={leader.name}>
                          <em>#{index + 1}</em>
                          <ProfileAvatar
                            name={leader.name}
                            photo={employee?.photoDataUrl}
                            coordinator={employee?.isCoordinator}
                          />
                          <span>
                            <strong>{leader.name}</strong>
                            <small>{leader.count} oportunidade(s)</small>
                          </span>
                          <b>{formatMoney(leader.value)}</b>
                        </div>
                      );
                    })
                  )}
                </section>
                <section className="analytics-panel bi-live">
                  <header>
                    <div>
                      <span className="eyebrow">PAINEL DA EMPRESA</span>
                      <h2>Acompanhamento em tempo real</h2>
                    </div>
                    <span className="live-dot">Ao vivo</span>
                  </header>
                  <div className="bi-metrics">
                    <div>
                      <strong>{scoped.length}</strong>
                      <span>Cards criados</span>
                    </div>
                    <div>
                      <strong>{activeTasks.length}</strong>
                      <span>Tarefas ativas</span>
                    </div>
                    <div>
                      <strong>
                        {
                          new Set(
                            scoped.map((item) => item.owner).filter(Boolean),
                          ).size
                        }
                      </strong>
                      <span>Responsáveis no recorte</span>
                    </div>
                  </div>
                  <div className="bi-feed">
                    {activity.length === 0 ? (
                      <EmptyState
                        compact
                        text="A atividade aparecerá aqui em tempo real."
                      />
                    ) : (
                      activity.map((event) => (
                        <div data-reminder-entity-id={event.id} key={event.id}>
                          <i />
                          <span>
                            <strong>
                              {event.action} · {event.resource}
                            </strong>
                            <small>
                              {event.actor_email} · {dateTime(event.created_at)}
                            </small>
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </section>
              </div>
            )}
          </>
        )}
      </section>
    </section>
  );
}

export function CustomersView({
  customers,
  catalogs,
  items,
  selected,
  onSelect,
  onCreate,
  onOpenSettings,
  canCreate,
  canEdit,
  busy,
  operate,
}: {
  customers: Customer[];
  catalogs: CustomerCatalogOption[];
  items: WorkItem[];
  selected: Customer | null;
  onSelect: (customer: Customer | null) => void;
  onCreate: () => void;
  onOpenSettings?: () => void;
  canCreate: boolean;
  canEdit: boolean;
  busy: boolean;
  operate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<OperationResult>;
}) {
  const [section, setSection] = useState<"customers" | "networks">("customers");
  const [filter, setFilter] = useState("");
  const [status, setStatus] = useState("");
  const [project, setProject] = useState("");
  const [graceDays, setGraceDays] = useState("");
  const [editing, setEditing] = useState<Customer | null>(null);
  const [selectedNetwork, setSelectedNetwork] = useState<WorkItem | null>(null);
  const networks = items.filter(
    (item) =>
      item.module === "cs" && /enterpriseNetwork/.test(item.description),
  );
  const filtered = customers.filter(
    (customer) =>
      normalizeWorkspaceSearch(
        `${customer.trade_name} ${customer.legal_name} ${customer.document_masked} ${customer.email} ${customer.phone}`,
      ).includes(normalizeWorkspaceSearch(filter)) &&
      (!status || customer.status === status) &&
      (!project || customer.project === project) &&
      (!graceDays || customer.grace_days === graceDays),
  );
  const filteredNetworks = networks.filter((item) =>
    normalizeWorkspaceSearch(
      `${item.title} ${item.owner} ${item.customer_name}`,
    ).includes(normalizeWorkspaceSearch(filter)),
  );
  return (
    <>
      <section
        className="operation-board-panel"
        aria-label="Painel de clientes"
      >
        <PageHeader
          eyebrow="MÓDULO · CLIENTES"
          title="Clientes"
          description="Controle a base de clientes, redes, franquias e informações de assinatura."
          action={
            <span className="commercial-header-actions">
              {onOpenSettings && (
                <button
                  className="icon-button commercial-settings-button"
                  type="button"
                  onClick={onOpenSettings}
                  title="Configurar opções do cadastro de clientes"
                  aria-label="Configurar opções do cadastro de clientes"
                >
                  <Settings size={18} />
                </button>
              )}
              {canCreate && section === "customers" && (
                <button className="primary-button" onClick={onCreate}>
                  <Plus size={17} /> Cadastrar cliente
                </button>
              )}
            </span>
          }
        />
        <div className="customer-register-navigation">
          <nav
            className="customer-register-tabs"
            aria-label="Cadastros de clientes"
          >
            <button
              type="button"
              aria-pressed={section === "customers"}
              className={section === "customers" ? "active" : ""}
              onClick={() => {
                setSection("customers");
                setFilter("");
              }}
            >
              <UsersRound size={16} /> Clientes <b>{customers.length}</b>
            </button>
            <button
              type="button"
              aria-pressed={section === "networks"}
              className={section === "networks" ? "active" : ""}
              onClick={() => {
                setSection("networks");
                setFilter("");
              }}
            >
              <Users size={16} /> Redes e franquias <b>{networks.length}</b>
            </button>
          </nav>
          <span className="toolbar-summary customer-board-footer">
            <b>
              {section === "customers"
                ? filtered.length
                : filteredNetworks.length}
            </b>{" "}
            registros
          </span>
        </div>
        <div
          className={`customer-filter-panel operation-filter-panel ${section === "networks" ? "network-filter" : ""}`}
        >
          <div className="operation-filter-search">
            <label htmlFor="customer-register-search">Pesquisar</label>
            <div className="field-search">
              <Search size={17} />
              <input
                id="customer-register-search"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                aria-label={
                  section === "networks"
                    ? "Buscar rede ou franquia"
                    : "Buscar cliente"
                }
                placeholder={
                  section === "networks"
                    ? "Nome da rede, franquia ou responsável"
                    : "Nome, ID, documento, e-mail ou telefone"
                }
              />
            </div>
          </div>
          {section === "customers" && (
            <>
              <label>
                Status
                <select
                  value={status}
                  onChange={(event) => setStatus(event.target.value)}
                >
                  <option value="">Todos</option>
                  {[
                    ...new Set(
                      catalogs
                        .filter(
                          (item) => item.catalog === "status" && item.active,
                        )
                        .map((item) => item.name),
                    ),
                  ].map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </label>
              <label>
                Projeto
                <select
                  value={project}
                  onChange={(event) => setProject(event.target.value)}
                >
                  <option value="">Todos</option>
                  {catalogs
                    .filter((item) => item.catalog === "project" && item.active)
                    .map((item) => (
                      <option key={item.id}>{item.name}</option>
                    ))}
                </select>
              </label>
              <label>
                Dias de tolerância
                <select
                  value={graceDays}
                  onChange={(event) => setGraceDays(event.target.value)}
                >
                  <option value="">Todos</option>
                  {catalogs
                    .filter(
                      (item) => item.catalog === "graceDays" && item.active,
                    )
                    .map((item) => (
                      <option key={item.id}>{item.name}</option>
                    ))}
                </select>
              </label>
            </>
          )}
          <button
            className="secondary-button operation-filter-clear"
            type="button"
            aria-label="Limpar todos os filtros"
            onClick={() => {
              setFilter("");
              setStatus("");
              setProject("");
              setGraceDays("");
            }}
          >
            Limpar
          </button>
        </div>
      </section>
      {section === "customers" ? (
        <div className="table-card">
          <div className="data-table customers-table">
            <div className="table-row table-head">
              <span>Cliente</span>
              <span>Projeto</span>
              <span>Versão</span>
              <span>Contato</span>
              <span>Assinatura</span>
              <span>Status</span>
            </div>
            {filtered.length === 0 ? (
              <EmptyState text="Nenhum cliente encontrado." />
            ) : (
              <PaginatedItems
                label="clientes"
                resetKey={JSON.stringify([filter, status, project, graceDays])}
              >
                {filtered.map((customer) => (
                  <button
                    data-reminder-entity-id={customer.id}
                    className="table-row"
                    key={customer.id}
                    onClick={() => onSelect(customer)}
                  >
                    <span className="customer-cell">
                      <i>{customer.trade_name.slice(0, 2).toUpperCase()}</i>
                      <span>
                        <strong>{customer.trade_name}</strong>
                        {customer.document_masked && (
                          <small className="customer-record-id">
                            ID / documento: {customer.document_masked}
                          </small>
                        )}
                        {customer.legal_name.trim() &&
                          normalizeWorkspaceSearch(customer.legal_name) !==
                            normalizeWorkspaceSearch(customer.trade_name) && (
                            <small title={customer.legal_name}>
                              {customer.legal_name}
                            </small>
                          )}
                      </span>
                      {Boolean(customer.strategic) && (
                        <em>
                          <BadgeCheck size={14} /> Estratégico
                        </em>
                      )}
                    </span>
                    <span>{customer.project || "—"}</span>
                    <span>{customer.product_version || "—"}</span>
                    <span className="customer-table-contact">
                      <strong>
                        <PhoneLink phone={customer.phone || "—"} />
                      </strong>
                      <small>{customer.email || customer.owner}</small>
                    </span>
                    <span>{customer.subscription || "—"}</span>
                    <span>
                      <b
                        className={`status-pill ${normalizeWorkspaceSearch(customer.status) === "cliente" ? "positive" : statusTone(customer.status)}`}
                      >
                        {customer.status || "Não definido"}
                      </b>
                      <ChevronRight size={16} />
                    </span>
                  </button>
                ))}
              </PaginatedItems>
            )}
          </div>
        </div>
      ) : (
        <section className="customer-network-register">
          <header>
            <span>
              <strong>Redes e franquias cadastradas</strong>
              <small>
                Cadastro sincronizado automaticamente com Contas Estratégicas.
              </small>
            </span>
          </header>
          <div className="customer-network-grid">
            {filteredNetworks.length === 0 ? (
              <EmptyState text="Nenhuma rede ou franquia encontrada." />
            ) : (
              <PaginatedItems
                mode="cards"
                label="redes e franquias"
                resetKey={filter}
              >
                {filteredNetworks.map((networkItem) => {
                  const network = enterpriseNetworkFor(networkItem);
                  const total = network.units.length;
                  const finished = network.units.filter((unit) =>
                    /finaliz|conclu/i.test(unit.status),
                  ).length;
                  const active = network.units.filter(
                    (unit) => unit.active,
                  ).length;
                  const score = enterpriseHealthScore(network.units);
                  return (
                    <article key={networkItem.id}>
                      <header>
                        <span className="customer-network-icon">
                          <UsersRound size={19} />
                        </span>
                        <span>
                          <small>REDE / FRANQUIA</small>
                          <h3>{networkItem.title}</h3>
                          <p>
                            {network.contact ||
                              networkItem.owner ||
                              "Sem responsável informado"}
                          </p>
                        </span>
                        <b
                          className={`status-pill ${statusTone(network.status)}`}
                        >
                          {network.status}
                        </b>
                      </header>
                      <div>
                        <span>
                          <small>Unidades</small>
                          <strong>{total}</strong>
                        </span>
                        <span>
                          <small>Ativas</small>
                          <strong>{active}</strong>
                        </span>
                        <span>
                          <small>Finalizadas</small>
                          <strong>{finished}</strong>
                        </span>
                        <span>
                          <small>Utilização</small>
                          <strong>{score}%</strong>
                        </span>
                      </div>
                      <footer>
                        <button
                          className="primary-button"
                          type="button"
                          onClick={() => setSelectedNetwork(networkItem)}
                        >
                          <FileCheck2 size={15} /> Abrir ficha
                        </button>
                      </footer>
                    </article>
                  );
                })}
              </PaginatedItems>
            )}
          </div>
        </section>
      )}
      {selected && (
        <CustomerDrawer
          customer={selected}
          items={items.filter((item) => item.customer_id === selected.id)}
          canEdit={canEdit}
          onEdit={() => setEditing(selected)}
          onClose={() => onSelect(null)}
        />
      )}
      {selectedNetwork && (
        <NetworkCustomerRecord
          item={selectedNetwork}
          network={enterpriseNetworkFor(selectedNetwork)}
          onClose={() => setSelectedNetwork(null)}
        />
      )}
      {editing && (
        <CustomerModal
          customer={editing}
          catalogs={catalogs}
          networks={networks}
          busy={busy}
          onClose={() => setEditing(null)}
          onSubmit={async (payload) => {
            const result = await operate(
              {
                action: "updateCustomer",
                requireConfirmation: true,
                id: editing.id,
                ...payload,
              },
              "Cliente atualizado com sucesso.",
            );
            if (result) {
              setEditing(null);
              onSelect(null);
            }
          }}
        />
      )}
    </>
  );
}

function CustomerDrawer({
  customer,
  items,
  canEdit,
  onEdit,
  onClose,
}: {
  customer: Customer;
  items: WorkItem[];
  canEdit: boolean;
  onEdit: () => void;
  onClose: () => void;
}) {
  return (
    <div
      className="drawer-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <aside
        className="drawer customer-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={customer.trade_name}
      >
        <div className="drawer-head">
          <div className="customer-avatar large">
            {customer.trade_name.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <span className="eyebrow">
              CUSTOMER 360 · {customer.status || "Não definido"}
            </span>
            <h2>{customer.trade_name}</h2>
            <p>{customer.legal_name}</p>
          </div>
          <div className="customer-drawer-actions">
            {canEdit && (
              <button
                className="secondary-button"
                type="button"
                onClick={onEdit}
              >
                <Pencil size={15} /> Editar dados
              </button>
            )}
            <button
              className="icon-button"
              onClick={onClose}
              aria-label="Fechar"
            >
              <X size={20} />
            </button>
          </div>
        </div>
        <div className="drawer-body">
          <div className="drawer-kpis">
            <div>
              <span>Receita mensal</span>
              <strong>{formatMoney(customer.monthly_revenue_cents)}</strong>
            </div>
            <div>
              <span>Unidades</span>
              <strong>{customer.clinics_count}</strong>
            </div>
            <div>
              <span>Jornadas</span>
              <strong>{items.length}</strong>
            </div>
          </div>
          <div className="detail-section">
            <h3>Assinatura e pagamento</h3>
            <dl>
              <div>
                <dt>Status</dt>
                <dd>{customer.status || "Não definido"}</dd>
              </div>
              <div>
                <dt>Projeto</dt>
                <dd>{customer.project || "—"}</dd>
              </div>
              <div>
                <dt>Versão</dt>
                <dd>{customer.product_version || "—"}</dd>
              </div>
              <div>
                <dt>Produto</dt>
                <dd>{customer.subscription || "—"}</dd>
              </div>
              <div>
                <dt>Vencimento</dt>
                <dd>{customer.due_day || "—"}</dd>
              </div>
              <div>
                <dt>Pagamento</dt>
                <dd>{customer.payment_method || "—"}</dd>
              </div>
            </dl>
          </div>
          <div className="detail-section">
            <h3>Contato</h3>
            <dl>
              <div>
                <dt>Telefone</dt>
                <dd>
                  <PhoneLink phone={customer.phone || "—"} />
                </dd>
              </div>
              <div>
                <dt>E-mail</dt>
                <dd>{customer.email || "—"}</dd>
              </div>
              <div>
                <dt>Endereço</dt>
                <dd>
                  {[customer.address, customer.city, customer.state]
                    .filter(Boolean)
                    .join(" · ") || "—"}
                </dd>
              </div>
            </dl>
          </div>
          <div className="detail-section">
            <h3>Responsáveis</h3>
            <dl>
              <div>
                <dt>Comercial</dt>
                <dd>{customer.owner}</dd>
              </div>
              <div>
                <dt>Customer Success</dt>
                <dd>{customer.cs_owner}</dd>
              </div>
              <div>
                <dt>Suporte</dt>
                <dd>{customer.support_owner}</dd>
              </div>
            </dl>
          </div>
          <div className="detail-section customer-observations">
            <h3>Observações do cliente</h3>
            {customer.open_task_protocols?.length ? (
              <>
                <p>Este cliente possui protocolos de tarefa em aberto:</p>
                <div>
                  {customer.open_task_protocols.map((protocol) => (
                    <button
                      key={protocol}
                      onClick={() => {
                        window.location.href = `/?mod=tasks&task=${encodeURIComponent(protocol)}`;
                      }}
                    >
                      <ListTodo size={14} /> {protocol}
                      <ChevronRight size={14} />
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <p>Nenhum protocolo de tarefa em aberto.</p>
            )}
          </div>
          <div className="detail-section">
            <h3>Jornada consolidada</h3>
            <div className="timeline">
              {items.length === 0 ? (
                <EmptyState compact text="Sem processos vinculados." />
              ) : (
                items.map((item) => (
                  <div data-reminder-entity-id={item.id} key={item.id}>
                    <span className={`timeline-dot ${item.module}`} />
                    <div>
                      <strong>{item.title}</strong>
                      <small>
                        {MODULES[item.module as ModuleKey]?.label} ·{" "}
                        {statusLabel(item.status)}
                      </small>
                    </div>
                    <time>{shortDate(item.updated_at)}</time>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}

function NetworkCustomerRecord({
  item,
  network,
  onClose,
  page = false,
}: {
  item: WorkItem;
  network: EnterpriseNetwork;
  onClose: () => void;
  page?: boolean;
}) {
  const total = network.units.length;
  const finalized = network.units.filter((unit) =>
    /finaliz|conclu/i.test(unit.status),
  ).length;
  const inProgress = network.units.filter(
    (unit) => unit.active && !/finaliz|conclu|cancel|inativ/i.test(unit.status),
  ).length;
  const utilization = enterpriseHealthScore(network.units);
  const completion = total ? Math.round((finalized / total) * 100) : 0;
  if (page)
    return (
      <section className="network-customer-record network-customer-record-page">
        <header className="drawer-head simple">
          <button className="icon-button" onClick={onClose} aria-label="Voltar">
            <ArrowLeft size={20} />
          </button>
          <div>
            <span className="eyebrow">FICHA · REDE E FRANQUIA</span>
            <h2>{item.title}</h2>
            <p>
              {network.status} · Responsável {item.owner || "não informado"}
            </p>
          </div>
        </header>
        <div className="network-customer-record-body">
          <section className="network-record-kpis">
            <article>
              <small>Total de unidades</small>
              <strong>{total}</strong>
              <span>
                {network.units.filter((unit) => unit.active).length} ativas
              </span>
            </article>
            <article>
              <small>Em acompanhamento</small>
              <strong>{inProgress}</strong>
              <span>processos em andamento</span>
            </article>
            <article>
              <small>Finalizadas</small>
              <strong>{finalized}</strong>
              <span>{completion}% da rede</span>
            </article>
            <article>
              <small>Utilização média</small>
              <strong>{utilization}%</strong>
              <span>features em uso</span>
            </article>
          </section>
          <section className="network-record-progress">
            <header>
              <span>
                <strong>Processo de acompanhamento</strong>
                <small>
                  {finalized} de {total} unidade(s) finalizada(s)
                </small>
              </span>
              <b>{completion}%</b>
            </header>
            <div>
              <i style={{ width: `${completion}%` }} />
            </div>
          </section>
          <section className="network-record-units">
            <header>
              <span>
                <strong>Unidades da rede</strong>
                <small>Status, utilização e evolução de cada unidade.</small>
              </span>
            </header>
            <div>
              {total === 0 ? (
                <EmptyState
                  compact
                  text="Nenhuma unidade cadastrada nesta rede."
                />
              ) : (
                <PaginatedItems label="unidades">
                  {network.units.map((unit) => {
                    const score = enterpriseUnitScore(unit);
                    return (
                      <article key={unit.id}>
                        <span
                          className={`network-unit-state ${enterpriseTone(score, unit.active)}`}
                        />
                        <span>
                          <strong>{unit.name}</strong>
                          <small>
                            {[unit.city, unit.state]
                              .filter(Boolean)
                              .join(" · ") ||
                              `ID ${unit.externalId || "não informado"}`}
                          </small>
                        </span>
                        <span>
                          <small>Status</small>
                          <b
                            className={`status-pill ${statusTone(unit.status)}`}
                          >
                            {unit.status}
                          </b>
                        </span>
                        <span>
                          <small>Utilização</small>
                          <strong>
                            {score}% · {unit.usageStatus}
                          </strong>
                        </span>
                        <span>
                          <small>Última análise</small>
                          <time>{unit.lastAnalysis || "Não realizada"}</time>
                        </span>
                      </article>
                    );
                  })}
                </PaginatedItems>
              )}
            </div>
          </section>
        </div>
      </section>
    );
  return (
    <div
      className="drawer-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <aside
        className="drawer network-customer-record"
        role="dialog"
        aria-modal="true"
        aria-label={item.title}
      >
        <header className="drawer-head simple">
          <div>
            <span className="eyebrow">FICHA · REDE E FRANQUIA</span>
            <h2>{item.title}</h2>
            <p>
              {network.status} · Responsável {item.owner || "não informado"}
            </p>
          </div>
          <button
            className="icon-button"
            onClick={onClose}
            aria-label="Fechar ficha"
          >
            <X size={20} />
          </button>
        </header>
        <div className="network-customer-record-body">
          <section className="network-record-kpis">
            <article>
              <small>Total de unidades</small>
              <strong>{total}</strong>
              <span>
                {network.units.filter((unit) => unit.active).length} ativas
              </span>
            </article>
            <article>
              <small>Em acompanhamento</small>
              <strong>{inProgress}</strong>
              <span>processos em andamento</span>
            </article>
            <article>
              <small>Finalizadas</small>
              <strong>{finalized}</strong>
              <span>{completion}% da rede</span>
            </article>
            <article>
              <small>Utilização média</small>
              <strong>{utilization}%</strong>
              <span>features em uso</span>
            </article>
          </section>
          <section className="network-record-progress">
            <header>
              <span>
                <strong>Processo de acompanhamento</strong>
                <small>
                  {finalized} de {total} unidade(s) finalizada(s)
                </small>
              </span>
              <b>{completion}%</b>
            </header>
            <div>
              <i style={{ width: `${completion}%` }} />
            </div>
          </section>
          <section className="network-record-units">
            <header>
              <span>
                <strong>Unidades da rede</strong>
                <small>Status, utilização e evolução de cada unidade.</small>
              </span>
            </header>
            <div>
              {total === 0 ? (
                <EmptyState
                  compact
                  text="Nenhuma unidade cadastrada nesta rede."
                />
              ) : (
                <PaginatedItems label="unidades">
                  {network.units.map((unit) => {
                    const score = enterpriseUnitScore(unit);
                    return (
                      <article key={unit.id}>
                        <span
                          className={`network-unit-state ${enterpriseTone(score, unit.active)}`}
                        />
                        <span>
                          <strong>{unit.name}</strong>
                          <small>
                            {[unit.city, unit.state]
                              .filter(Boolean)
                              .join(" · ") ||
                              `ID ${unit.externalId || "não informado"}`}
                          </small>
                        </span>
                        <span>
                          <small>Status</small>
                          <b
                            className={`status-pill ${statusTone(unit.status)}`}
                          >
                            {unit.status}
                          </b>
                        </span>
                        <span>
                          <small>Utilização</small>
                          <strong>
                            {score}% · {unit.usageStatus}
                          </strong>
                        </span>
                        <span>
                          <small>Última análise</small>
                          <time>{unit.lastAnalysis || "Não realizada"}</time>
                        </span>
                      </article>
                    );
                  })}
                </PaginatedItems>
              )}
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}

function ModuleView({
  module,
  items,
  appointments,
  view,
  onView,
  onCreate,
  onOpen,
  onMove,
  canCreate,
  canEdit,
}: {
  module: ModuleKey;
  items: WorkItem[];
  customers: Customer[];
  appointments: Appointment[];
  view: "board" | "list";
  onView: (view: "board" | "list") => void;
  onCreate: () => void;
  onOpen: (item: WorkItem) => void;
  onMove: (item: WorkItem, status: string) => Promise<OperationResult>;
  canCreate: boolean;
  canEdit: boolean;
}) {
  const [query, setQuery] = useState("");
  const filtered = items.filter((item) =>
    `${item.title} ${item.customer_name} ${item.owner}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const statuses = STATE_MACHINES[module] ?? [];
  const visibleStatuses = statuses.slice(0, 6);
  const amount = items.reduce((sum, item) => sum + item.amount_cents, 0);
  if (module === "work")
    return (
      <WorkView
        items={items}
        appointments={appointments}
        onCreate={onCreate}
        onOpen={onOpen}
        canCreate={canCreate}
      />
    );
  return (
    <>
      <PageHeader
        eyebrow={`MÓDULO ${MODULES[module].short.toUpperCase()}`}
        title={MODULES[module].label}
        description={
          moduleDescriptions[module] ??
          "Operação integrada, rastreável e auditável."
        }
        action={
          canCreate ? (
            <button className="primary-button" onClick={onCreate}>
              <Plus size={17} /> Novo registro
            </button>
          ) : undefined
        }
      />
      <section className="module-summary">
        <div>
          <span>Em fluxo</span>
          <strong>
            {
              items.filter(
                (item) =>
                  allowedNextStatuses(item.module, item.status).length > 0,
              ).length
            }
          </strong>
          <small>registros ativos</small>
        </div>
        <div>
          <span>Críticos</span>
          <strong>
            {
              items.filter((item) => ["P0", "P1"].includes(item.priority))
                .length
            }
          </strong>
          <small>prioridade P0/P1</small>
        </div>
        <div>
          <span>Próximos do prazo</span>
          <strong>{items.filter((item) => item.due_at).length}</strong>
          <small>com vencimento</small>
        </div>
        {(module === "commercial" ||
          module === "finance" ||
          module === "procurement") && (
          <div>
            <span>Valor no fluxo</span>
            <strong>{formatMoney(amount)}</strong>
            <small>consolidado</small>
          </div>
        )}
      </section>
      <div className="toolbar">
        <div className="field-search">
          <Search size={17} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Buscar em ${MODULES[module].short}...`}
          />
        </div>
        <div className="segmented">
          <button
            className={view === "board" ? "active" : ""}
            onClick={() => onView("board")}
          >
            Fluxo
          </button>
          <button
            className={view === "list" ? "active" : ""}
            onClick={() => onView("list")}
          >
            Lista
          </button>
        </div>
      </div>
      {view === "board" ? (
        <div className="kanban">
          {(visibleStatuses.length > 0
            ? visibleStatuses
            : statuses.slice(0, 4)
          ).map((status) => {
            const statusItems = filtered.filter(
              (item) => item.status === status,
            );
            return (
              <section
                className="kanban-column"
                key={status}
                onDragOver={(event) => {
                  if (canEdit) {
                    event.preventDefault();
                    event.currentTarget.classList.add("drag-over");
                  }
                }}
                onDragLeave={(event) =>
                  event.currentTarget.classList.remove("drag-over")
                }
                onDrop={(event) => {
                  event.preventDefault();
                  event.currentTarget.classList.remove("drag-over");
                  const item = items.find(
                    (entry) =>
                      entry.id ===
                      readKanbanDrop(event, "application/x-dontus-work-item"),
                  );
                  if (item && item.status !== status) void onMove(item, status);
                }}
              >
                <header>
                  <span className={`status-dot ${statusTone(status)}`} />
                  <strong>{statusLabel(status)}</strong>
                  <b>{statusItems.length}</b>
                </header>
                <div>
                  {statusItems.length === 0 ? (
                    <p className="column-empty">Solte um card aqui</p>
                  ) : (
                    <PaginatedItems mode="kanban" label="registros">
                      {statusItems.map((item) => (
                        <WorkCard
                          key={item.id}
                          item={item}
                          onOpen={onOpen}
                          draggable={canEdit}
                        />
                      ))}
                    </PaginatedItems>
                  )}
                </div>
              </section>
            );
          })}
          {items.length === 0 && (
            <div className="board-empty">
              <Stethoscope size={26} />
              <strong>O fluxo está pronto</strong>
              <p>
                {canCreate
                  ? "Crie o primeiro registro para iniciar a jornada deste módulo."
                  : "Nenhum registro disponível para seu acesso."}
              </p>
              {canCreate && (
                <button onClick={onCreate}>
                  <Plus size={16} /> Criar registro
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <WorkList items={filtered} onOpen={onOpen} />
      )}
    </>
  );
}

function WorkCard({
  item,
  onOpen,
  draggable = false,
}: {
  item: WorkItem;
  onOpen: (item: WorkItem) => void;
  draggable?: boolean;
}) {
  return (
    <article
      className="work-card"
      role="button"
      tabIndex={0}
      draggable={draggable}
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = "move";
        beginKanbanDrag(event, "application/x-dontus-work-item", item.id);
      }}
      onClick={() => onOpen(item)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") onOpen(item);
      }}
    >
      <div className="work-card-top">
        <span className={`priority-badge ${item.priority.toLowerCase()}`}>
          {item.priority}
        </span>
        <small>{item.record_type}</small>
        <ChevronRight size={15} />
      </div>
      <strong>{item.title}</strong>
      <p>{item.customer_name || "Sem cliente vinculado"}</p>
      <div className="work-card-foot">
        <span>
          <UserRound size={13} /> {item.owner}
        </span>
        <span>
          <Clock3 size={13} /> {shortDate(item.due_at)}
        </span>
      </div>
    </article>
  );
}

function WorkList({
  items,
  onOpen,
}: {
  items: WorkItem[];
  onOpen: (item: WorkItem) => void;
}) {
  return (
    <div className="table-card">
      <div className="data-table work-table">
        <div className="table-row table-head">
          <span>Registro</span>
          <span>Cliente</span>
          <span>Responsável</span>
          <span>Status</span>
          <span>Prazo</span>
        </div>
        {items.length === 0 ? (
          <EmptyState text="Nenhum registro encontrado." />
        ) : (
          <PaginatedItems label="registros comerciais">
            {items.map((item) => (
              <button
                data-reminder-entity-id={item.id}
                className="table-row"
                key={item.id}
                onClick={() => onOpen(item)}
              >
                <span>
                  <b
                    className={`priority-badge ${item.priority.toLowerCase()}`}
                  >
                    {item.priority}
                  </b>
                  <span>
                    <strong>{item.title}</strong>
                    <small>{item.record_type}</small>
                  </span>
                </span>
                <span>{item.customer_name || "—"}</span>
                <span>{item.owner}</span>
                <span>
                  <b className={`status-pill ${statusTone(item.status)}`}>
                    {statusLabel(item.status)}
                  </b>
                </span>
                <span>
                  {shortDate(item.due_at)}
                  <ChevronRight size={16} />
                </span>
              </button>
            ))}
          </PaginatedItems>
        )}
      </div>
    </div>
  );
}

function WorkView({
  items,
  appointments,
  onCreate,
  onOpen,
  canCreate,
}: {
  items: WorkItem[];
  appointments: Appointment[];
  onCreate: () => void;
  onOpen: (item: WorkItem) => void;
  canCreate: boolean;
}) {
  const days = Array.from({ length: 5 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() + index);
    return date;
  });
  return (
    <>
      <PageHeader
        eyebrow="GESTÃO DO TRABALHO"
        title="Agenda e tarefas"
        description="Capacidade, compromissos, dependências e lembretes em um só lugar."
        action={
          canCreate ? (
            <button className="primary-button" onClick={onCreate}>
              <Plus size={17} /> Reservar horário
            </button>
          ) : undefined
        }
      />
      <div className="work-layout">
        <section className="panel calendar-panel">
          <div className="panel-header">
            <div>
              <span className="eyebrow">AGENDA COMPARTILHADA</span>
              <h2>Próximos cinco dias</h2>
            </div>
            <span className="availability">
              <i /> Slots em tempo real
            </span>
          </div>
          <div className="mini-calendar">
            {days.map((day) => (
              <div key={day.toISOString()}>
                <header>
                  <small>
                    {day.toLocaleDateString("pt-BR", { weekday: "short" })}
                  </small>
                  <strong>{day.getDate()}</strong>
                </header>
                {appointments
                  .filter(
                    (entry) =>
                      new Date(entry.starts_at).toDateString() ===
                      day.toDateString(),
                  )
                  .map((entry) => (
                    <article data-reminder-entity-id={entry.id} key={entry.id}>
                      <time>
                        {new Date(entry.starts_at).toLocaleTimeString("pt-BR", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </time>
                      <strong>{entry.title}</strong>
                      <small>{entry.owner}</small>
                    </article>
                  ))}
              </div>
            ))}
          </div>
        </section>
        <section className="panel task-panel">
          <div className="panel-header">
            <div>
              <span className="eyebrow">MINHAS TAREFAS</span>
              <h2>Execução</h2>
            </div>
            <b>{items.length}</b>
          </div>
          <div className="task-list">
            {items.length === 0 ? (
              <EmptyState compact text="Nenhuma tarefa registrada." />
            ) : (
              <PaginatedItems label="registros">
                {items.map((item) => (
                  <button
                    data-reminder-entity-id={item.id}
                    key={item.id}
                    onClick={() => onOpen(item)}
                  >
                    <span className={`check-status ${statusTone(item.status)}`}>
                      <CheckCircle2 size={16} />
                    </span>
                    <span>
                      <strong>{item.title}</strong>
                      <small>
                        {item.owner} · {shortDate(item.due_at)}
                      </small>
                    </span>
                    <b
                      className={`priority-badge ${item.priority.toLowerCase()}`}
                    >
                      {item.priority}
                    </b>
                  </button>
                ))}
              </PaginatedItems>
            )}
          </div>
        </section>
      </div>
    </>
  );
}

function ApprovalsView({
  approvals,
  busy,
  canApprove,
  onDecision,
}: {
  approvals: Approval[];
  busy: boolean;
  canApprove: boolean;
  onDecision: (id: string, decision: string) => void;
}) {
  const pending = approvals.filter(
    (approval) => approval.status === "Pendente",
  );
  return (
    <>
      <PageHeader
        eyebrow="GOVERNANÇA"
        title="Central de aprovações"
        description="Decisões com alçada, segregação de funções e registro imutável."
      />
      <section className="approval-summary">
        <div>
          <span className="metric-icon orange">
            <Clock3 size={20} />
          </span>
          <strong>{pending.length}</strong>
          <p>Aguardando decisão</p>
        </div>
        <div>
          <span className="metric-icon blue">
            <ShieldCheck size={20} />
          </span>
          <strong>
            {approvals.filter((a) => a.status === "Aprovado").length}
          </strong>
          <p>Aprovadas</p>
        </div>
        <div>
          <span className="metric-icon teal">
            <CircleDollarSign size={20} />
          </span>
          <strong>
            {formatMoney(
              pending.reduce((sum, item) => sum + item.amount_cents, 0),
            )}
          </strong>
          <p>Valor pendente</p>
        </div>
      </section>
      <div className="approval-list">
        {approvals.length === 0 ? (
          <div className="panel">
            <EmptyState text="Nenhuma solicitação de aprovação." />
          </div>
        ) : (
          <PaginatedItems label="registros">
            {approvals.map((approval) => (
              <article data-reminder-entity-id={approval.id} key={approval.id}>
                <div className="approval-icon">
                  <FileCheck2 size={20} />
                </div>
                <div className="approval-main">
                  <span className="eyebrow">{approval.kind}</span>
                  <h3>{approval.source_title}</h3>
                  <p>
                    Solicitado por {approval.requester} · Alçada:{" "}
                    {approval.approver_role}
                  </p>
                </div>
                <strong>
                  {approval.amount_cents
                    ? formatMoney(approval.amount_cents)
                    : "Sem valor"}
                </strong>
                <span className={`status-pill ${statusTone(approval.status)}`}>
                  {approval.status}
                </span>
                {approval.status === "Pendente" && canApprove && (
                  <div className="approval-actions">
                    <button
                      disabled={busy}
                      onClick={() => onDecision(approval.id, "Reprovado")}
                    >
                      Reprovar
                    </button>
                    <button
                      disabled={busy}
                      className="approve"
                      onClick={() => onDecision(approval.id, "Aprovado")}
                    >
                      Aprovar
                    </button>
                  </div>
                )}
              </article>
            ))}
          </PaginatedItems>
        )}
      </div>
    </>
  );
}

function ReportingView({ data }: { data: AppData }) {
  const modules = ["commercial", "cs", "lia", "support", "ti", "finance"];
  const max = Math.max(
    1,
    ...modules.map(
      (module) => data.items.filter((item) => item.module === module).length,
    ),
  );
  const revenue = data.customers.reduce(
    (sum, customer) => sum + customer.monthly_revenue_cents,
    0,
  );
  return (
    <>
      <PageHeader
        eyebrow="DADOS AUTORIZADOS"
        title="Indicadores e dashboards"
        description="Leitura operacional e executiva derivada da fonte transacional."
        action={
          <button className="secondary-button">
            <ChartNoAxesCombined size={17} /> Exportar visão
          </button>
        }
      />
      <section className="report-kpis">
        <div>
          <span>Receita mensal da carteira</span>
          <strong>{formatMoney(revenue)}</strong>
          <small>{data.customers.length} clientes</small>
        </div>
        <div>
          <span>Fluxos ativos</span>
          <strong>{data.items.length}</strong>
          <small>todos os módulos</small>
        </div>
        <div>
          <span>Risco crítico</span>
          <strong>
            {
              data.items.filter((item) => ["P0", "P1"].includes(item.priority))
                .length
            }
          </strong>
          <small>itens P0/P1</small>
        </div>
        <div>
          <span>Decisões de negócio</span>
          <strong>
            {data.decisions.filter((d) => d.status === "Pendente").length}
          </strong>
          <small>pendentes de validação</small>
        </div>
      </section>
      <section className="report-grid">
        <div className="panel chart-panel">
          <div className="panel-header">
            <div>
              <span className="eyebrow">VOLUME OPERACIONAL</span>
              <h2>Registros por módulo</h2>
            </div>
          </div>
          <div className="bar-chart">
            {modules.map((module) => {
              const count = data.items.filter(
                (item) => item.module === module,
              ).length;
              return (
                <div key={module}>
                  <span>{MODULES[module as ModuleKey].short}</span>
                  <div>
                    <i
                      style={{ width: `${Math.max(4, (count / max) * 100)}%` }}
                    />
                  </div>
                  <strong>{count}</strong>
                </div>
              );
            })}
          </div>
        </div>
        <div className="panel health-panel">
          <div className="panel-header">
            <div>
              <span className="eyebrow">SAÚDE DA OPERAÇÃO</span>
              <h2>Sinais de controle</h2>
            </div>
          </div>
          {[
            {
              label: "Registros com responsável",
              value: data.items.filter(
                (i) => i.owner && i.owner !== "Não atribuído",
              ).length,
              total: data.items.length,
            },
            {
              label: "Clientes com CS atribuído",
              value: data.customers.filter(
                (c) => c.cs_owner !== "Não atribuído",
              ).length,
              total: data.customers.length,
            },
            {
              label: "Aprovações decididas",
              value: data.approvals.filter((a) => a.status !== "Pendente")
                .length,
              total: data.approvals.length,
            },
            {
              label: "Decisões validadas",
              value: data.decisions.filter((d) => d.status !== "Pendente")
                .length,
              total: data.decisions.length,
            },
          ].map((entry) => {
            const percent = entry.total
              ? Math.round((entry.value / entry.total) * 100)
              : 0;
            return (
              <div className="health-row" key={entry.label}>
                <span>
                  <strong>{entry.label}</strong>
                  <small>
                    {entry.value} de {entry.total}
                  </small>
                </span>
                <div>
                  <i style={{ width: `${percent}%` }} />
                </div>
                <b>{percent}%</b>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}

const COMMERCIAL_CRM_CATALOGS = [
  ["commercialProduct", "Produtos"],
  ["acquisitionChannel", "Canais de aquisição"],
  ["commercialLabel", "Etiquetas"],
  ["followUpType", "Tipos de follow"],
  ["lossReason", "Motivos de perda"],
  ["temperature", "Temperaturas"],
  ["funnelStage", "Funis e etapas"],
  ["commercialChecklist", "Tipos de checklist"],
] as const;
const COMMERCIAL_RETENTION_CATALOGS = [
  ["funnelStage", "Funis e etapas"],
  ["lossReason", "Motivos de perda"],
  ["retentionStatus", "Status da retenção"],
  ["retentionFlag", "Marcações da retenção"],
  ["retentionCommentType", "Comentários da retenção"],
  ["retentionVersion", "Versões da retenção"],
  ["retentionChecklist", "Tipos de checklist"],
] as const;
const CS_CATALOGS = [
  ["csWorkflowStatus", "Status da jornada"],
  ["csUsage", "Status de Uso"],
  ["csCallStatus", "Status de Ligação"],
  ["csFinalStatus", "Status Final"],
  ["csFeatureActive", "Configuração de features"],
  ["csRejectionReason", "Motivos de Reprova"],
  ["csApprovalReason", "Motivos de Aprovação"],
  ["csLabel", "Etiquetas"],
  ["csFollowUp", "Tipos de follow"],
  ["csActivationChecklist", "Checklist · Ativação"],
  ["csRetentionChecklist", "Checklist · Retenção"],
] as const;

const ENTERPRISE_CATALOGS = [
  ["enterpriseNetworkStatus", "Status Rede"],
  ["enterpriseUnitStatus", "Status Unidade"],
  ["enterpriseUsageStatus", "Status de utilização"],
  ["enterpriseFeatureActive", "Features Ativas"],
  ["enterpriseFeatureBase", "Features Base"],
  ["enterpriseFeaturePlus", "Features Plus"],
  ["enterpriseChecklist", "Tipos de checklist"],
] as const;

const RECRUITMENT_CATALOGS = [
  ["recruitmentVacancy", "Vagas"],
  ["recruitmentStage", "Etapas Kanban"],
  ["recruitmentStageTemplate", "Padrões de colunas"],
] as const;
const SERVICE_CATALOGS = [
  ["serviceOrigin", "Origens"],
  ["serviceVersion", "Versões"],
  ["serviceProblem", "Problemas / situações"],
  ["serviceStatus", "Status"],
  ["serviceContactType", "Tipos de contato"],
  ["serviceTool", "Ferramentas / módulos"],
  ["serviceChecklist", "Tipos de checklist"],
] as const;
const LIA_CATALOGS = [
  ["liaForms", "Formulários do cliente"],
  ["liaPlan", "Planos LIA"],
  ["liaRequestType", "Tipos de solicitação"],
  ["liaOrigin", "Origens"],
  ["liaWorkflowStage", "Etapas do kanban"],
  ["liaChecklistItem", "Itens do checklist"],
  ["liaChecklistTemplate", "Tipos de checklist"],
  ["liaAdjustmentType", "Tipos de ajuste"],
] as const;
const WAITING_QUEUE_CATALOGS = [
  ["waitingQueueRequestType", "Tipos de solicitação"],
] as const;
const CANCELLATION_CATALOGS = [
  ["cancellationStayRange", "Faixas de permanência"],
  ["cancellationPlan", "Planos"],
  ["cancellationReason", "Motivos de cancelamento"],
  ["cancellationCommunicationType", "Tipos de comunicação"],
  ["cancellationChecklist", "Tipos de checklist"],
  ["cancellationStage", "Etapas do kanban"],
] as const;
const HR_CATALOGS = [
  ["hrCommunicationType", "Tipos de comunicação"],
  ["hrDocumentType", "Tipos de documento"],
  ["hrTerminationReason", "Motivos de desligamento"],
] as const;
const CUSTOMER_CATALOGS = [
  ["status", "Status do relacionamento"],
  ["project", "Projetos"],
  ["version", "Versões"],
  ["subscription", "Assinaturas / produtos"],
  ["server", "Servidores"],
  ["paymentMethod", "Formas de pagamento"],
  ["dueDay", "Dias de vencimento"],
  ["graceDays", "Dias de tolerância"],
  ["dueDays", "Prazos de vencimento"],
  ["invoiceCompany", "Empresas de nota fiscal"],
] as const;
type CommercialCatalogScope =
  | "commercial"
  | "customers"
  | "cs"
  | "lia"
  | "service"
  | "waitingQueue"
  | "enterprise"
  | "cancellation"
  | "hr"
  | "recruitment";
type CommercialCatalogArea = "crm" | "retention";
function CommercialCatalogsView({
  catalogs,
  busy,
  onOperate,
  scope = "commercial",
}: {
  catalogs: CustomerCatalogOption[];
  busy: boolean;
  onOperate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<OperationResult>;
  scope?: CommercialCatalogScope;
}) {
  const [commercialArea, setCommercialArea] = useState<CommercialCatalogArea>(
    () => {
      if (scope !== "commercial" || typeof window === "undefined") return "crm";
      const requested = window.sessionStorage.getItem(
        "dontus:commercial-settings-area",
      );
      window.sessionStorage.removeItem("dontus:commercial-settings-area");
      return requested === "retention" ? "retention" : "crm";
    },
  );
  const catalogOptions =
    scope === "customers"
      ? CUSTOMER_CATALOGS
      : scope === "cs"
        ? CS_CATALOGS
        : scope === "lia"
          ? LIA_CATALOGS
          : scope === "service"
            ? SERVICE_CATALOGS
            : scope === "waitingQueue"
              ? WAITING_QUEUE_CATALOGS
              : scope === "enterprise"
                ? ENTERPRISE_CATALOGS
                : scope === "cancellation"
                  ? CANCELLATION_CATALOGS
                  : scope === "hr"
                    ? HR_CATALOGS
                    : scope === "recruitment"
                      ? RECRUITMENT_CATALOGS
                      : commercialArea === "retention"
                        ? COMMERCIAL_RETENTION_CATALOGS
                        : COMMERCIAL_CRM_CATALOGS;
  const [catalog, setCatalog] = useState<string>(() => {
    if (scope !== "commercial" || typeof window === "undefined")
      return catalogOptions[0][0];
    const requested = window.sessionStorage.getItem(
      "dontus:commercial-settings-tab",
    );
    window.sessionStorage.removeItem("dontus:commercial-settings-tab");
    return catalogOptions.some(([key]) => key === requested)
      ? requested!
      : catalogOptions[0][0];
  });
  const [editing, setEditing] = useState<
    CustomerCatalogOption | null | undefined
  >(undefined);
  const [showInactive, setShowInactive] = useState(false);
  const [lossCrm, setLossCrm] = useState("");
  const lossCrms = catalogs.filter(
    (entry) =>
      entry.active &&
      entry.catalog === "funnelStage" &&
      (commercialArea === "retention"
        ? commercialDetails(entry.description).functionality === "CRM Retenção"
        : commercialDetails(entry.description).functionality !==
          "CRM Retenção"),
  );
  const lossCrmId =
    lossCrms.find((entry) => entry.id === lossCrm)?.id || lossCrms[0]?.id || "";
  const scopedCatalog =
    catalog === "lossReason" && lossCrmId
      ? crmLossReasonCatalog(lossCrmId)
      : catalog;
  const availableOptions =
    catalog === "lossReason" ? crmLossReasons(catalogs, lossCrmId) : catalogs;
  const current = availableOptions.filter((item) => {
    const sameCatalog =
      item.catalog === scopedCatalog ||
      (scope === "cs" &&
        catalog === "csFeatureActive" &&
        ["csFeature", "csFeatureBase", "csFeaturePlus"].includes(item.catalog));
    if (!sameCatalog || (!showInactive && !item.active)) return false;
    if (scope !== "commercial" || catalog !== "funnelStage") return true;
    const functionality = commercialDetails(item.description).functionality;
    return commercialArea === "retention"
      ? functionality === "CRM Retenção"
      : functionality !== "CRM Retenção";
  });
  const label =
    catalogOptions.find((item) => item[0] === catalog)?.[1] ?? "Cadastro";
  const area =
    scope === "customers"
      ? "CLIENTES"
      : scope === "cs"
        ? "CS"
        : scope === "lia"
          ? "LIA"
          : scope === "service"
            ? "ATENDIMENTOS"
            : scope === "waitingQueue"
              ? "FILA DE ESPERA"
              : scope === "enterprise"
                ? "REDES E FRANQUIAS"
                : scope === "cancellation"
                  ? "CANCELAMENTOS"
                  : scope === "hr"
                    ? "GESTÃO RH"
                    : scope === "recruitment"
                      ? "PROCESSO SELETIVO"
                      : commercialArea === "retention"
                        ? "CRM RETENÇÃO"
                        : "CRM COMERCIAL";
  return (
    <>
      <PageHeader
        eyebrow={`CADASTROS · ${area}`}
        title={
          scope === "customers"
            ? "Configurações de Clientes"
            : scope === "cs"
              ? "Configurações de CS"
              : scope === "lia"
                ? "Configurações da LIA"
                : scope === "service"
                  ? "Configurações de Atendimentos"
                  : scope === "waitingQueue"
                    ? "Configurações da Fila de Espera"
                    : scope === "enterprise"
                      ? "Configurações de Redes e Franquias"
                      : scope === "cancellation"
                        ? "Configurações de Cancelamentos"
                        : scope === "hr"
                          ? "Configurações da Gestão RH"
                          : scope === "recruitment"
                            ? "Processo seletivo"
                            : "Cadastros comerciais"
        }
        description={`Configure as opções que serão utilizadas nos fluxos de ${area}. Apenas registros ativos aparecem para seleção.`}
      />
      {scope === "commercial" && (
        <nav
          className="commercial-catalog-area-tabs"
          aria-label="Área dos cadastros comerciais"
        >
          <button
            className={commercialArea === "crm" ? "active" : ""}
            type="button"
            onClick={() => {
              setCommercialArea("crm");
              setCatalog(COMMERCIAL_CRM_CATALOGS[0][0]);
              setShowInactive(false);
            }}
          >
            <BriefcaseBusiness size={18} />
            <span>
              <strong>CRM Comercial</strong>
              <small>
                Produtos, canais, etiquetas, follow-ups e funis comerciais
              </small>
            </span>
          </button>
          <button
            className={commercialArea === "retention" ? "active" : ""}
            type="button"
            onClick={() => {
              setCommercialArea("retention");
              setCatalog(COMMERCIAL_RETENTION_CATALOGS[0][0]);
              setShowInactive(false);
            }}
          >
            <ShieldCheck size={18} />
            <span>
              <strong>CRM Retenção</strong>
              <small>
                Funis, status, marcações, comentários e versões da retenção
              </small>
            </span>
          </button>
        </nav>
      )}
      {scope === "commercial" && catalog === "lossReason" && (
        <section className="crm-loss-reason-scope">
          <label>
            CRM dos motivos de perda
            <select
              aria-label="CRM dos motivos de perda"
              value={lossCrmId}
              onChange={(event) => setLossCrm(event.target.value)}
            >
              {lossCrms.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </select>
          </label>
          <p>Alterações e desativações valem apenas para o CRM selecionado.</p>
        </section>
      )}
      <div className="customer-catalog-tabs">
        {catalogOptions.map(([key, name]) => (
          <button
            key={key}
            className={catalog === key ? "active" : ""}
            onClick={() => setCatalog(key)}
          >
            {name}
          </button>
        ))}
      </div>
      {scope === "lia" && catalog === "liaForms" ? (
        <LiaFormsSettings />
      ) : scope === "lia" && catalog === "liaWorkflowStage" ? (
        <LiaStagesSettings
          catalogs={catalogs}
          busy={busy}
          onOperate={onOperate}
        />
      ) : scope === "cancellation" && catalog === "cancellationStage" ? (
        <CancellationStagesSettings
          catalogs={catalogs}
          busy={busy}
          onOperate={onOperate}
        />
      ) : (
        <section className="agenda-catalog-card">
          <div className="agenda-catalog-head">
            <div>
              <span className="eyebrow">{area}</span>
              <h2>{label}</h2>
              <p>Cadastre e mantenha as opções disponíveis para este campo.</p>
            </div>
            <div className="catalog-head-actions">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={showInactive}
                  onChange={(event) => setShowInactive(event.target.checked)}
                />{" "}
                Exibir inativos
              </label>
              <button
                className="primary-button"
                disabled={catalog === "lossReason" && !lossCrmId}
                onClick={() => setEditing(null)}
              >
                <Plus size={16} /> Novo cadastro
              </button>
            </div>
          </div>
          <div className="agenda-catalog-list">
            {current.length === 0 ? (
              <EmptyState compact text="Nenhuma opção cadastrada." />
            ) : (
              <PaginatedItems label="registros">
                {current.map((item) => (
                  <CommercialCatalogRow
                    key={item.id}
                    item={item}
                    onEdit={() => setEditing(item)}
                    onDelete={() =>
                      void onOperate(
                        catalog === "lossReason"
                          ? {
                              action: "saveCustomerCatalog",
                              id: item.inherited ? undefined : item.id,
                              catalog: scopedCatalog,
                              name: item.name,
                              catalogDescription: item.description,
                              active: false,
                            }
                          : { action: "deleteCustomerCatalog", id: item.id },
                        catalog === "lossReason"
                          ? "Motivo desativado neste CRM."
                          : "Cadastro excluído com sucesso.",
                      )
                    }
                  />
                ))}
              </PaginatedItems>
            )}
          </div>
        </section>
      )}
      {editing !== undefined && (
        <CommercialCatalogModal
          scope={scope}
          commercialArea={commercialArea}
          catalog={catalog}
          label={label}
          item={editing}
          busy={busy}
          onClose={() => setEditing(undefined)}
          onSave={async (payload) => {
            const result = await onOperate(
              {
                action: "saveCustomerCatalog",
                id: editing?.inherited ? undefined : editing?.id,
                catalog:
                  catalog === "lossReason"
                    ? scopedCatalog
                    : (editing?.catalog ?? catalog),
                ...payload,
                ...(catalog === "lossReason" && editing?.inherited
                  ? {
                      catalogDescription: JSON.stringify({
                        ...JSON.parse(payload.catalogDescription || "{}"),
                        inheritedName: editing.name,
                      }),
                    }
                  : {}),
              },
              editing
                ? "Cadastro atualizado com sucesso."
                : "Cadastro criado com sucesso.",
            );
            if (result) setEditing(undefined);
          }}
        />
      )}
    </>
  );
}

function CancellationStagesSettings({
  catalogs,
  busy,
  onOperate,
}: {
  catalogs: CustomerCatalogOption[];
  busy: boolean;
  onOperate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<OperationResult>;
}) {
  const stages = buildCancellationStages(catalogs);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState(commercialColors[9]);
  const [error, setError] = useState("");
  const orderEntry = cancellationStageOrderEntry(catalogs);
  const saveOrder = (ids: string[]) =>
    onOperate(
      {
        action: "saveCustomerCatalog",
        id: orderEntry?.id,
        catalog: CANCELLATION_STAGE_ORDER_CATALOG,
        name: "Ordem das etapas",
        catalogDescription: JSON.stringify({ order: ids }),
        active: true,
      },
      "Ordem das etapas atualizada.",
    );
  const drop = (target: string) => {
    const from = dragId;
    setDragId(null);
    setOverId(null);
    if (!from || from === target || busy) return;
    void saveOrder(
      moveCancellationStage(
        stages.map((stage) => stage.id),
        from,
        target,
      ),
    );
  };
  const add = async () => {
    const value = name.trim();
    if (!value) return setError("Informe o nome da etapa.");
    if (stages.some((stage) => stage.id.toLowerCase() === value.toLowerCase()))
      return setError("Já existe uma etapa com este nome.");
    setError("");
    const ids = [...stages.map((stage) => stage.id), value];
    const created = await onOperate(
      {
        action: "saveCustomerCatalog",
        catalog: CANCELLATION_STAGE_CATALOG,
        name: value,
        catalogDescription: JSON.stringify({ color }),
        active: true,
      },
      "Etapa criada.",
    );
    if (!created) return;
    setName("");
    await saveOrder(ids);
  };
  return (
    <section className="agenda-catalog-card cancellation-stage-settings">
      <div className="agenda-catalog-head">
        <div>
          <span className="eyebrow">CANCELAMENTOS</span>
          <h2>Etapas do kanban</h2>
          <p>
            Crie novas etapas e arraste para definir a ordem em que aparecem. As
            etapas padrão não podem ser excluídas.
          </p>
        </div>
      </div>
      <form
        className="cancellation-stage-add"
        onSubmit={(event) => {
          event.preventDefault();
          void add();
        }}
      >
        <input
          value={name}
          maxLength={60}
          onChange={(event) => setName(event.target.value)}
          placeholder="Nome da nova etapa"
          aria-label="Nome da nova etapa"
        />
        <span className="cancellation-stage-colors">
          {commercialColors.map((entry) => (
            <button
              type="button"
              key={entry}
              className={entry === color ? "active" : ""}
              style={{ background: entry }}
              aria-label={`Cor ${entry}`}
              onClick={() => setColor(entry)}
            />
          ))}
        </span>
        <button className="primary-button" disabled={busy}>
          <Plus size={16} /> Adicionar etapa
        </button>
      </form>
      {error && <p className="cancellation-stage-error">{error}</p>}
      <ol className="cancellation-stage-list">
        {stages.map((stage) => (
          <li
            key={stage.id}
            draggable={!busy}
            className={[
              dragId === stage.id ? "dragging" : "",
              overId === stage.id && dragId !== stage.id ? "over" : "",
              stage.active ? "" : "inactive",
            ].join(" ")}
            onDragStart={(event) => {
              event.dataTransfer.effectAllowed = "move";
              event.dataTransfer.setData("text/plain", stage.id);
              setDragId(stage.id);
            }}
            onDragOver={(event) => {
              if (!dragId) return;
              event.preventDefault();
              setOverId(stage.id);
            }}
            onDrop={(event) => {
              event.preventDefault();
              drop(stage.id);
            }}
            onDragEnd={() => {
              setDragId(null);
              setOverId(null);
            }}
          >
            <GripVertical size={17} className="grip" aria-hidden="true" />
            <i style={{ background: stage.color }} />
            <strong>{stage.label}</strong>
            <small>{stage.builtin ? "Padrão" : "Personalizada"}</small>
            {!stage.builtin && stage.catalogId && (
              <button
                type="button"
                className="cancellation-stage-delete"
                disabled={busy}
                aria-label={`Excluir etapa ${stage.label}`}
                title="Excluir etapa"
                onClick={() =>
                  void onOperate(
                    {
                      action: "deleteCustomerCatalog",
                      id: stage.catalogId,
                      skipConfirmation: true,
                    },
                    "Etapa excluída.",
                  )
                }
              >
                <Trash2 size={16} />
              </button>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

function LiaStagesSettings({
  catalogs,
  busy,
  onOperate,
}: {
  catalogs: CustomerCatalogOption[];
  busy: boolean;
  onOperate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<OperationResult>;
}) {
  // Validação é uma lista própria, não uma coluna do kanban: fica fora daqui.
  const stages = orderedLiaStages(catalogs, true).filter(
    (stage) => stage.key !== "validation",
  );
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState<string>(LIA_STAGE_CUSTOM_COLOR);
  const [error, setError] = useState("");
  const orderEntry = liaStageOrderEntry(catalogs);
  const settings = liaStageSettings(catalogs);
  const [editKey, setEditKey] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState<string>(LIA_STAGE_CUSTOM_COLOR);
  const saveSettings = (patch: Partial<LiaStageSettings>, success: string) =>
    onOperate(
      {
        action: "saveCustomerCatalog",
        id: orderEntry?.id,
        catalog: LIA_STAGE_ORDER_CATALOG,
        name: "Ordem das etapas",
        catalogDescription: JSON.stringify({ ...settings, ...patch }),
        active: true,
      },
      success,
    );
  const saveOrder = (keys: string[]) =>
    saveSettings({ order: keys }, "Ordem das etapas atualizada.");
  const saveEdit = async () => {
    const value = editName.trim();
    if (!editKey) return;
    if (!value) return setError("Informe o nome da etapa.");
    if (
      stages.some(
        (stage) =>
          stage.key !== editKey &&
          stage.label.replace(/^\d+\.\s*/, "").toLowerCase() ===
            value.toLowerCase(),
      )
    )
      return setError("Já existe uma etapa com este nome.");
    setError("");
    const saved = await saveSettings(
      {
        names: { ...settings.names, [editKey]: value },
        colors: { ...settings.colors, [editKey]: editColor },
      },
      "Etapa atualizada.",
    );
    if (saved) setEditKey(null);
  };
  const drop = (target: string) => {
    const from = dragId;
    setDragId(null);
    setOverId(null);
    if (!from || from === target || busy) return;
    void saveOrder(
      moveLiaStage(
        stages.map((stage) => stage.key),
        from,
        target,
      ),
    );
  };
  const add = async () => {
    const value = name.trim();
    if (!value) return setError("Informe o nome da etapa.");
    if (
      stages.some(
        (stage) =>
          stage.statuses.some(
            (status) => status.toLowerCase() === value.toLowerCase(),
          ) ||
          stage.label.replace(/^\d+\.\s*/, "").toLowerCase() ===
            value.toLowerCase(),
      )
    )
      return setError("Já existe uma etapa com este nome.");
    setError("");
    const created = await onOperate(
      {
        action: "saveCustomerCatalog",
        catalog: "liaWorkflowStage",
        name: value,
        catalogDescription: JSON.stringify({ color }),
        active: true,
      },
      "Etapa criada.",
    );
    if (created) setName("");
  };
  return (
    <section className="agenda-catalog-card cancellation-stage-settings">
      <div className="agenda-catalog-head">
        <div>
          <span className="eyebrow">LIA</span>
          <h2>Etapas do kanban</h2>
          <p>
            Crie novas etapas e arraste para definir a ordem em que aparecem. As
            etapas padrão não podem ser excluídas.
          </p>
        </div>
      </div>
      <form
        className="cancellation-stage-add"
        onSubmit={(event) => {
          event.preventDefault();
          void add();
        }}
      >
        <input
          value={name}
          maxLength={60}
          onChange={(event) => setName(event.target.value)}
          placeholder="Nome da nova etapa"
          aria-label="Nome da nova etapa"
        />
        <span className="cancellation-stage-colors">
          {commercialColors.map((entry) => (
            <button
              type="button"
              key={entry}
              className={entry === color ? "active" : ""}
              style={{ background: entry }}
              aria-label={`Cor ${entry}`}
              onClick={() => setColor(entry)}
            />
          ))}
        </span>
        <button className="primary-button" disabled={busy}>
          <Plus size={16} /> Adicionar etapa
        </button>
      </form>
      {error && <p className="cancellation-stage-error">{error}</p>}
      <ol className="cancellation-stage-list">
        {stages.map((stage) => {
          const entryId = stage.key.startsWith("custom:")
            ? stage.key.slice(7)
            : undefined;
          return (
            <li
              key={stage.key}
              draggable={!busy && editKey !== stage.key}
              className={[
                dragId === stage.key ? "dragging" : "",
                overId === stage.key && dragId !== stage.key ? "over" : "",
                editKey === stage.key ? "editing" : "",
              ].join(" ")}
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/plain", stage.key);
                setDragId(stage.key);
              }}
              onDragOver={(event) => {
                if (!dragId) return;
                event.preventDefault();
                setOverId(stage.key);
              }}
              onDrop={(event) => {
                event.preventDefault();
                drop(stage.key);
              }}
              onDragEnd={() => {
                setDragId(null);
                setOverId(null);
              }}
            >
              <GripVertical size={17} className="grip" aria-hidden="true" />
              <i style={{ background: stage.color ?? "#94a3b8" }} />
              {editKey === stage.key ? (
                <span className="lia-stage-edit">
                  <input
                    value={editName}
                    maxLength={60}
                    autoFocus
                    aria-label="Nome da etapa"
                    onChange={(event) => setEditName(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") void saveEdit();
                      if (event.key === "Escape") setEditKey(null);
                    }}
                  />
                  <span className="cancellation-stage-colors">
                    {commercialColors.map((entry) => (
                      <button
                        type="button"
                        key={entry}
                        className={entry === editColor ? "active" : ""}
                        style={{ background: entry }}
                        aria-label={`Cor ${entry}`}
                        onClick={() => setEditColor(entry)}
                      />
                    ))}
                  </span>
                  <span className="lia-stage-edit-actions">
                    <button
                      type="button"
                      className="primary-button"
                      disabled={busy}
                      onClick={() => void saveEdit()}
                    >
                      Salvar
                    </button>
                    <button type="button" onClick={() => setEditKey(null)}>
                      Cancelar
                    </button>
                  </span>
                </span>
              ) : (
                <>
                  <strong>{stage.label}</strong>
                  <small>{stage.builtin ? "Padrão" : "Personalizada"}</small>
                  <button
                    type="button"
                    className="cancellation-stage-delete edit"
                    disabled={busy}
                    aria-label={`Editar etapa ${stage.label}`}
                    title="Editar etapa"
                    onClick={() => {
                      setError("");
                      setEditKey(stage.key);
                      setEditName(stage.label.replace(/^\d+\.\s*/, ""));
                      setEditColor(stage.color ?? LIA_STAGE_CUSTOM_COLOR);
                    }}
                  >
                    <Pencil size={16} />
                  </button>
                </>
              )}
              {entryId && (
                <button
                  type="button"
                  className="cancellation-stage-delete"
                  disabled={busy}
                  aria-label={`Excluir etapa ${stage.label}`}
                  title="Excluir etapa"
                  onClick={() =>
                    void onOperate(
                      {
                        action: "deleteCustomerCatalog",
                        id: entryId,
                        skipConfirmation: true,
                      },
                      "Etapa excluída.",
                    )
                  }
                >
                  <Trash2 size={16} />
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

type CommercialDetails = {
  inheritedName?: string;
  color?: string;
  featureBase?: boolean;
  plans?: { name: string; value: string; active: boolean }[];
  functionality?: string;
  stages?: {
    name: string;
    color: string;
    won: boolean;
    lost: boolean;
    automation: boolean;
    alertDays?: number;
    resetMonthly?: boolean;
    resetMonthlySince?: number;
  }[];
  checks?: string[];
  description?: string;
};
const commercialColors = [
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
  "#ef4444",
  "#f97316",
  "#f59e0b",
  "#eab308",
  "#22c55e",
  "#14b8a6",
  "#06b6d4",
];
const defaultRetentionStages: NonNullable<CommercialDetails["stages"]> = [
  {
    name: "Em espera",
    color: "#3b82f6",
    won: false,
    lost: false,
    automation: false,
  },
  {
    name: "Em processo",
    color: "#d69a32",
    won: false,
    lost: false,
    automation: false,
  },
  {
    name: "Concluído com sucesso",
    color: "#22c55e",
    won: true,
    lost: false,
    automation: false,
  },
  {
    name: "Sem sucesso",
    color: "#ef4444",
    won: false,
    lost: true,
    automation: false,
  },
];
const commercialDetails = (value: string): CommercialDetails => {
  try {
    const parsed = JSON.parse(value);
    if (!parsed || typeof parsed !== "object") return { description: value };
    if (Array.isArray(parsed.s))
      return {
        functionality:
          parsed.f === "c"
            ? "CRM Comercial"
            : parsed.f === "r"
              ? "CRM Retenção"
              : commercialFlowLabel("qualification"),
        stages: parsed.s.map((stage: unknown[]) => ({
          name: String(stage[0] ?? ""),
          color: String(stage[1] ?? commercialColors[0]),
          won: Boolean(stage[2]),
          lost: Boolean(stage[3]),
          automation: Boolean(stage[4]),
          alertDays: Number(stage[5]) || 1,
          resetMonthly: Boolean(stage[6]),
          resetMonthlySince: Number(stage[7]) || undefined,
        })),
      };
    return parsed;
  } catch {
    return { description: value };
  }
};

type RecruitmentProcessDetails = {
  processId?: string;
  vacancy?: string;
  sector?: string;
  description?: string;
  requirements?: string;
  responsibilities?: string;
  benefits?: string;
  stageTemplateId?: string;
  stageTemplateName?: string;
  stages?: string[];
};
const recruitmentProcessDetails = (
  value: string,
): RecruitmentProcessDetails => {
  try {
    const parsed = JSON.parse(value) as RecruitmentProcessDetails;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};
const recruitmentTemplateStages = (item: CustomerCatalogOption) =>
  (commercialDetails(item.description).stages ?? [])
    .map((stage) => stage.name.trim())
    .filter(Boolean);

const fileAsDataUrl = (file: File, sourceId?: string, publicUpload = false) =>
  workspaceFileUrl(file, { module: "admin", sourceId, public: publicUpload });

function CommercialCatalogRow({
  item,
  onEdit,
  onDelete,
}: {
  item: CustomerCatalogOption;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const details = commercialDetails(item.description);
  const isFeature = [
    "csFeature",
    "csFeatureActive",
    "csFeatureBase",
    "csFeaturePlus",
  ].includes(item.catalog);
  const detail = details.plans
    ? `${details.plans.length} plano(s) configurado(s)`
    : details.checks
      ? `${details.checks.length} item(ns) de conferência`
      : details.functionality
        ? `${details.functionality} · ${details.stages?.length ?? 0} etapa(s)`
        : details.stages
          ? `${details.stages.length} coluna(s) configurada(s)`
          : isFeature
            ? (details.featureBase ?? item.catalog === "csFeatureBase")
              ? "Feature base · incluída automaticamente"
              : "Feature adicional · seleção manual"
            : details.color
              ? "Cor personalizada"
              : details.description || "Sem descrição";
  return (
    <article>
      <span
        className="agenda-list-icon"
        style={details.color ? { background: details.color } : undefined}
      >
        <Database size={18} />
      </span>
      <span className="agenda-list-data">
        <strong>{item.name}</strong>
        <small>{detail}</small>
      </span>
      <b className={`status-pill ${item.active ? "positive" : "negative"}`}>
        {item.active ? "Ativo" : "Inativo"}
      </b>
      <button
        className="catalog-icon-button"
        onClick={onEdit}
        aria-label="Editar"
      >
        <Pencil size={15} />
      </button>
      <button
        className="catalog-icon-button delete"
        onClick={onDelete}
        aria-label="Excluir"
      >
        <Trash2 size={15} />
      </button>
    </article>
  );
}

function CommercialCatalogModal({
  scope,
  commercialArea = "crm",
  catalog,
  label,
  item,
  busy,
  onClose,
  onSave,
}: {
  scope: CommercialCatalogScope;
  commercialArea?: CommercialCatalogArea;
  catalog: string;
  label: string;
  item: CustomerCatalogOption | null;
  busy: boolean;
  onClose: () => void;
  onSave: (payload: {
    name: string;
    catalogDescription: string;
    active: boolean;
  }) => void;
}) {
  const details = commercialDetails(item?.description ?? "");
  const [color, setColor] = useState(details.color ?? commercialColors[0]);
  const [featureBase, setFeatureBase] = useState(
    details.featureBase ?? catalog === "csFeatureBase",
  );
  const [plans, setPlans] = useState(
    details.plans?.length
      ? details.plans
      : [{ name: "", value: "", active: true }],
  );
  const [checkItems, setCheckItems] = useState<string[]>(
    details.checks?.length ? details.checks : [""],
  );
  const [functionality, setFunctionality] = useState(
    details.functionality ??
      (catalog === "csFunnel" ? "Onboarding" : "Qualificação"),
  );
  const [stages, setStages] = useState<
    NonNullable<CommercialDetails["stages"]>
  >(
    details.stages?.length
      ? details.stages
      : catalog === "recruitmentStageTemplate"
        ? DEFAULT_RECRUITMENT_STAGES.map((name, index) => ({
            name,
            color: commercialColors[index % commercialColors.length],
            won: false,
            lost: false,
            automation: false,
            alertDays: 1,
          }))
        : [
            {
              name: "Nova etapa",
              color: commercialColors[0],
              won: false,
              lost: false,
              automation: false,
              alertDays: 1,
            },
          ],
  );
  const [dragStage, setDragStage] = useState<number | null>(null);
  const [overStage, setOverStage] = useState<number | null>(null);
  const isProduct = catalog === "commercialProduct";
  const isFeature = [
    "csFeature",
    "csFeatureActive",
    "csFeatureBase",
    "csFeaturePlus",
  ].includes(catalog);
  const usesColor = [
    "commercialLabel",
    "temperature",
    "retentionStatus",
    "csLabel",
    "csTemperature",
    "csUsage",
    "csStatus",
    "csCallStatus",
    "csFinalStatus",
    "csFeatureActive",
    "csFeatureBase",
    "csFeaturePlus",
    "csRejectionReason",
    "csApprovalReason",
    "enterpriseNetworkStatus",
    "enterpriseUnitStatus",
    "enterpriseFeatureActive",
    "enterpriseFeatureBase",
    "enterpriseFeaturePlus",
  ].includes(catalog);
  const isFunnel = catalog === "funnelStage" || catalog === "csFunnel";
  const isCommercialFunnel = catalog === "funnelStage";
  const isRecruitmentTemplate = catalog === "recruitmentStageTemplate";
  const isChecklist =
    catalog.endsWith("Checklist") || catalog === "liaChecklistTemplate";
  const funnelFunctionality = isCommercialFunnel
    ? item
      ? (details.functionality ??
        (commercialArea === "retention" ? "CRM Retenção" : "CRM Comercial"))
      : commercialArea === "retention"
        ? "CRM Retenção"
        : "CRM Comercial"
    : functionality;
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const funnelStages = stages.filter((stage) => stage.name.trim());
    const catalogDescription = JSON.stringify(
      isProduct
        ? { plans: plans.filter((plan) => plan.name.trim()) }
        : isChecklist
          ? { checks: checkItems.map((entry) => entry.trim()).filter(Boolean) }
          : usesColor
            ? { color, ...(isFeature ? { featureBase } : {}) }
            : isRecruitmentTemplate
              ? { stages: funnelStages }
              : isFunnel
                ? isCommercialFunnel
                  ? {
                      f:
                        funnelFunctionality === "CRM Comercial"
                          ? "c"
                          : funnelFunctionality === "CRM Retenção"
                            ? "r"
                            : "q",
                      s: funnelStages.map((stage) => [
                        stage.name.trim(),
                        stage.color,
                        stage.won ? 1 : 0,
                        stage.lost ? 1 : 0,
                        stage.automation ? 1 : 0,
                        stage.alertDays ?? 1,
                        ...(stage.resetMonthly
                          ? [1, stage.resetMonthlySince || crmMonthNumber()]
                          : []),
                      ]),
                    }
                  : { functionality, stages: funnelStages }
                : {
                    ...details,
                    description: String(form.get("description") ?? "").trim(),
                  },
    );
    onSave({ name, catalogDescription, active: form.get("active") === "on" });
  };
  return (
    <ModalShell
      title={
        item ? `Editar ${label.toLowerCase()}` : `Novo cadastro · ${label}`
      }
      subtitle={
        isRecruitmentTemplate
          ? "Monte as colunas que serão copiadas para cada novo processo seletivo."
          : isFunnel
            ? "Defina a funcionalidade e as etapas do funil."
            : `Configure as opções que estarão disponíveis em ${scope === "customers" ? "Clientes" : scope === "recruitment" ? "Processo seletivo" : scope === "cs" ? "CS" : scope === "lia" ? "LIA" : scope === "service" ? "Atendimentos" : scope === "enterprise" ? "Redes e Franquias" : scope === "cancellation" ? "Cancelamentos" : scope === "hr" ? "Gestão RH" : "Comercial"}.`
      }
      onClose={onClose}
    >
      <form className="form-grid commercial-catalog-form" onSubmit={submit}>
        <label className="wide">
          Nome *
          <input
            name="name"
            required
            defaultValue={item?.name}
            placeholder={
              isRecruitmentTemplate
                ? "Ex.: Padrão principal"
                : isFunnel
                  ? "Nome do funil"
                  : `Nome de ${label.toLowerCase()}`
            }
          />
        </label>
        <label className="checkbox-label wide">
          <input
            name="active"
            type="checkbox"
            defaultChecked={item?.active ?? true}
          />{" "}
          Ativo
        </label>
        {isFeature && (
          <label className="checkbox-label wide feature-base-flag">
            <input
              type="checkbox"
              checked={featureBase}
              onChange={(event) => setFeatureBase(event.target.checked)}
            />
            <span>
              <strong>Feature base</strong>
              <small>
                Quando marcada, esta feature entra automaticamente na base
                padrão dos clientes.
              </small>
            </span>
          </label>
        )}
        {isProduct && (
          <div className="commercial-dynamic-section wide">
            <div>
              <h3>Planos</h3>
              <small>Cada plano pode ter um valor sugerido.</small>
            </div>
            {plans.map((plan, index) => (
              <div className="commercial-plan-row" key={index}>
                <input
                  value={plan.name}
                  onChange={(event) =>
                    setPlans((items) =>
                      items.map((current, currentIndex) =>
                        currentIndex === index
                          ? { ...current, name: event.target.value }
                          : current,
                      ),
                    )
                  }
                  placeholder="Nome do plano"
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={plan.value}
                  onChange={(event) =>
                    setPlans((items) =>
                      items.map((current, currentIndex) =>
                        currentIndex === index
                          ? { ...current, value: event.target.value }
                          : current,
                      ),
                    )
                  }
                  placeholder="Valor (R$)"
                />
                <label title="Plano ativo">
                  <input
                    type="checkbox"
                    checked={plan.active}
                    onChange={(event) =>
                      setPlans((items) =>
                        items.map((current, currentIndex) =>
                          currentIndex === index
                            ? { ...current, active: event.target.checked }
                            : current,
                        ),
                      )
                    }
                  />{" "}
                  Ativo
                </label>
                <button
                  type="button"
                  aria-label="Remover plano"
                  onClick={() =>
                    setPlans((items) =>
                      items.filter((_, currentIndex) => currentIndex !== index),
                    )
                  }
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
            <button
              className="commercial-add-row"
              type="button"
              onClick={() =>
                setPlans((items) => [
                  ...items,
                  { name: "", value: "", active: true },
                ])
              }
            >
              <Plus size={15} /> Adicionar plano
            </button>
          </div>
        )}
        {usesColor && (
          <div className="commercial-color-picker wide">
            <span>Cor *</span>
            <div>
              {commercialColors.map((tone) => (
                <button
                  type="button"
                  key={tone}
                  className={color === tone ? "selected" : ""}
                  style={{ backgroundColor: tone }}
                  onClick={() => setColor(tone)}
                  aria-label={`Selecionar cor ${tone}`}
                />
              ))}
            </div>
          </div>
        )}
        {isFunnel && (
          <>
            <label className="wide">
              Funcionalidade *
              {isCommercialFunnel ? (
                <input
                  readOnly
                  value={funnelFunctionality}
                  aria-label="Funcionalidade"
                />
              ) : (
                <select
                  value={functionality}
                  onChange={(event) => setFunctionality(event.target.value)}
                >
                  <option>Onboarding</option>
                  <option>Evolução</option>
                  <option>Clientes grandes</option>
                </select>
              )}
            </label>
            <div className="commercial-dynamic-section wide">
              <div>
                <h3>Etapas do funil</h3>
                <small>
                  Defina a ordem, a cor e o comportamento de cada etapa.
                </small>
              </div>
              {stages.map((stage, index) => {
                const patch = (changes: Partial<typeof stage>) =>
                  setStages((items) =>
                    items.map((current, currentIndex) =>
                      currentIndex === index
                        ? { ...current, ...changes }
                        : current,
                    ),
                  );
                return (
                  <div
                    className={[
                      "commercial-stage-wrap",
                      "commercial-stage-card",
                      dragStage === index ? "dragging" : "",
                      overStage === index && dragStage !== index ? "over" : "",
                    ].join(" ")}
                    key={index}
                    draggable={dragStage === index}
                    onDragStart={(event) => {
                      event.dataTransfer.effectAllowed = "move";
                      event.dataTransfer.setData("text/plain", String(index));
                    }}
                    onDragOver={(event) => {
                      if (dragStage === null) return;
                      event.preventDefault();
                      setOverStage(index);
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      const from = dragStage;
                      setDragStage(null);
                      setOverStage(null);
                      if (from === null || from === index) return;
                      setStages((items) => {
                        const next = [...items];
                        const [moved] = next.splice(from, 1);
                        next.splice(index, 0, moved);
                        return next;
                      });
                    }}
                    onDragEnd={() => {
                      setDragStage(null);
                      setOverStage(null);
                    }}
                  >
                    <div className="commercial-stage-row">
                      <span
                        className="commercial-stage-grip"
                        title="Arraste para reordenar"
                        onMouseDown={() => setDragStage(index)}
                        onMouseUp={() => setDragStage(null)}
                      >
                        <GripVertical size={17} />
                      </span>
                      <input
                        type="color"
                        className="commercial-stage-color"
                        value={stage.color}
                        aria-label="Cor da etapa"
                        onChange={(event) =>
                          patch({ color: event.target.value })
                        }
                      />
                      <input
                        className="commercial-stage-name"
                        value={stage.name}
                        onChange={(event) =>
                          patch({ name: event.target.value })
                        }
                        placeholder="Nome da etapa"
                      />
                      <button
                        type="button"
                        className="commercial-stage-remove"
                        aria-label="Remover etapa"
                        onClick={() =>
                          setStages((items) =>
                            items.filter(
                              (_, currentIndex) => currentIndex !== index,
                            ),
                          )
                        }
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                    <div className="commercial-stage-options">
                      <label className={stage.won ? "on" : ""}>
                        <input
                          type="checkbox"
                          checked={stage.won}
                          onChange={(event) =>
                            patch({
                              won: event.target.checked,
                              lost: event.target.checked ? false : stage.lost,
                            })
                          }
                        />{" "}
                        Ganho
                      </label>
                      <label className={stage.lost ? "on" : ""}>
                        <input
                          type="checkbox"
                          checked={stage.lost}
                          onChange={(event) =>
                            patch({
                              lost: event.target.checked,
                              won: event.target.checked ? false : stage.won,
                            })
                          }
                        />{" "}
                        Perda
                      </label>
                      <label className={stage.automation ? "on" : ""}>
                        <input
                          type="checkbox"
                          checked={stage.automation}
                          onChange={(event) =>
                            patch({ automation: event.target.checked })
                          }
                        />{" "}
                        Automação
                      </label>
                      {isCommercialFunnel && commercialArea === "crm" && (
                        <label
                          className={stage.resetMonthly ? "on" : ""}
                          title="Na próxima virada do mês, retira os cards antigos do Kanban. Histórico preservado na Lista e nos indicadores."
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(stage.resetMonthly)}
                            onChange={(event) =>
                              patch({
                                resetMonthly: event.target.checked,
                                resetMonthlySince: event.target.checked
                                  ? stage.resetMonthlySince || crmMonthNumber()
                                  : undefined,
                              })
                            }
                          />{" "}
                          Zerar na virada do mês
                        </label>
                      )}
                    </div>
                    {stage.automation && (
                      <label className="commercial-automation-rule">
                        Criar alerta após{" "}
                        <input
                          type="number"
                          min="1"
                          value={stage.alertDays ?? 1}
                          onChange={(event) =>
                            patch({
                              alertDays: Number(event.target.value) || 1,
                            })
                          }
                        />{" "}
                        dia(s) sem interação.
                      </label>
                    )}
                  </div>
                );
              })}
              <button
                className="commercial-add-row"
                type="button"
                onClick={() =>
                  setStages((items) => [
                    ...items,
                    {
                      name: "Nova etapa",
                      color: commercialColors[0],
                      won: false,
                      lost: false,
                      automation: false,
                      alertDays: 1,
                    },
                  ])
                }
              >
                <Plus size={15} /> Adicionar etapa
              </button>
            </div>
          </>
        )}
        {isRecruitmentTemplate && (
          <div className="commercial-dynamic-section wide recruitment-template-editor">
            <div>
              <h3>Colunas padrão</h3>
              <small>
                Use as setas para definir a ordem exibida no Kanban.
              </small>
            </div>
            {stages.map((stage, index) => (
              <div className="recruitment-template-stage-row" key={index}>
                <span>{index + 1}</span>
                <input
                  required
                  value={stage.name}
                  onChange={(event) =>
                    setStages((items) =>
                      items.map((current, currentIndex) =>
                        currentIndex === index
                          ? { ...current, name: event.target.value }
                          : current,
                      ),
                    )
                  }
                  placeholder="Nome da coluna"
                />
                <button
                  type="button"
                  disabled={index === 0}
                  aria-label="Mover coluna para cima"
                  onClick={() =>
                    setStages((items) => {
                      const next = [...items];
                      [next[index - 1], next[index]] = [
                        next[index],
                        next[index - 1],
                      ];
                      return next;
                    })
                  }
                >
                  ↑
                </button>
                <button
                  type="button"
                  disabled={index === stages.length - 1}
                  aria-label="Mover coluna para baixo"
                  onClick={() =>
                    setStages((items) => {
                      const next = [...items];
                      [next[index], next[index + 1]] = [
                        next[index + 1],
                        next[index],
                      ];
                      return next;
                    })
                  }
                >
                  ↓
                </button>
                <button
                  type="button"
                  disabled={stages.length === 1}
                  aria-label="Remover coluna"
                  onClick={() =>
                    setStages((items) =>
                      items.filter((_, currentIndex) => currentIndex !== index),
                    )
                  }
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
            <button
              className="commercial-add-row"
              type="button"
              onClick={() =>
                setStages((items) => [
                  ...items,
                  {
                    name: "Nova coluna",
                    color:
                      commercialColors[items.length % commercialColors.length],
                    won: false,
                    lost: false,
                    automation: false,
                    alertDays: 1,
                  },
                ])
              }
            >
              <Plus size={15} /> Adicionar coluna
            </button>
          </div>
        )}
        {isChecklist && (
          <div className="commercial-dynamic-section wide checklist-template-editor">
            <div>
              <h3>Itens do checklist</h3>
              <small>
                Cadastre os checks que o colaborador deverá concluir dentro do
                card.
              </small>
            </div>
            {checkItems.map((value, index) => (
              <div className="checklist-template-row" key={index}>
                <span>{index + 1}</span>
                <input
                  required
                  value={value}
                  onChange={(event) =>
                    setCheckItems((items) =>
                      items.map((entry, currentIndex) =>
                        currentIndex === index ? event.target.value : entry,
                      ),
                    )
                  }
                  placeholder="Ex.: Confirmar dados do responsável"
                />
                <button
                  type="button"
                  disabled={checkItems.length === 1}
                  onClick={() =>
                    setCheckItems((items) =>
                      items.filter((_, currentIndex) => currentIndex !== index),
                    )
                  }
                  aria-label="Remover item"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
            <button
              className="commercial-add-row"
              type="button"
              onClick={() => setCheckItems((items) => [...items, ""])}
            >
              <Plus size={15} /> Adicionar check
            </button>
          </div>
        )}
        {!isProduct &&
          !isChecklist &&
          !usesColor &&
          !isFunnel &&
          !isRecruitmentTemplate && (
            <label className="wide">
              Descrição
              <textarea
                name="description"
                rows={4}
                defaultValue={details.description}
                placeholder="Informações complementares, se necessário."
              />
            </label>
          )}
        <div className="form-actions wide">
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="primary-button" disabled={busy} type="submit">
            <Save size={16} /> {busy ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

type CommercialLead = {
  saleObservation?: string;
  notifyPublicWin?: boolean;
  liaPlan?: string;
  kind: "commercialLead";
  phone: string;
  source: string;
  seller: string;
  funnel: string;
  stage: string;
  temperature: string;
  labels: string[];
  products: Array<{
    product: string;
    plan: string;
    value: number;
    quantity: number;
  }>;
  score: number;
  entryDate: string;
  customer: string;
  clientId?: string;
  version?: string;
  sourceJourneyId?: string;
  sourceQualificationId?: string;
  paidTrafficOriginId?: string;
  paidTrafficEntryDate?: string;
  closedAt?: string;
  stageEnteredAt?: string;
  wonAt?: string;
  lossReason?: string;
  originCrm?: string;
  retentionStatus?: string;
  retentionMarks?: string[];
  follows: Array<{
    type: string;
    text: string;
    createdAt: string;
    author?: string;
    temperature?: string;
  }>;
  comments: Array<{
    type?: string;
    text: string;
    createdAt: string;
    author?: string;
    temperature?: string;
  }>;
  qualification?: "qualified" | "disqualified";
  leadQualification?: "qualified" | "not-qualified";
  postUrl?: string;
  region?: string;
  campaignId?: string;
  campaignName?: string;
  strategicNetworkId?: string;
  onboarding?: {
    status: "sent" | "scheduled";
    date?: string;
    time?: string;
    commitmentId?: string;
    sentAt: string;
    clientId?: string;
    version?: string;
    commerciallyApproved?: boolean;
  };
};

type FollowUpTrack = "activation" | "retention" | "lia" | "enterprise";
const followUpTrackLabel = (track: FollowUpTrack) =>
  track === "enterprise"
    ? "contas estratégicas"
    : track === "lia"
      ? "LIA"
      : track === "retention"
        ? "retenção"
        : "ativação";

type DirectSale = {
  liaPlan?: string;
  observation?: string;
  phone?: string;
  kind: "directSale";
  flow: "crm" | "retention";
  followUpTrack: FollowUpTrack;
  networkId?: string;
  saleId: string;
  clientId?: string;
  saleDate: string;
  name: string;
  origin: string;
  version: string;
  seller: string;
  products: Array<{
    product: string;
    plan: string;
    unitValue: number;
    quantity: number;
  }>;
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
};

const directSaleRecordType = (flow: CommercialFlow) =>
  flow === "retention" ? "Venda direta de retenção" : "Venda direta comercial";
const parseDirectSale = (value: string): DirectSale | null => {
  try {
    const parsed = JSON.parse(value) as Partial<DirectSale>;
    if (
      parsed.kind !== "directSale" ||
      (parsed.flow !== "crm" && parsed.flow !== "retention")
    )
      return null;
    return {
      kind: "directSale",
      flow: parsed.flow,
      liaPlan: parsed.liaPlan,
      networkId: parsed.networkId,
      followUpTrack:
        parsed.followUpTrack === "enterprise"
          ? "enterprise"
          : parsed.followUpTrack === "lia"
            ? "lia"
            : parsed.followUpTrack === "retention"
              ? "retention"
              : parsed.flow === "retention"
                ? "retention"
                : "activation",
      saleId: parsed.saleId ?? "",
      clientId: parsed.clientId ?? "",
      saleDate: parsed.saleDate ?? "",
      name: parsed.name ?? "",
      phone: parsed.phone ?? "",
      observation: parsed.observation ?? "",
      origin: parsed.origin ?? "",
      version: parsed.version ?? "",
      seller: parsed.seller ?? "",
      products: Array.isArray(parsed.products) ? parsed.products : [],
      subtotalCents: Number(parsed.subtotalCents ?? 0),
      discountCents: Number(parsed.discountCents ?? 0),
      totalCents: Number(parsed.totalCents ?? 0),
    };
  } catch {
    return null;
  }
};

const commercialFlowLabel = (flow: CommercialFlow) =>
  flow === "qualification"
    ? "Qualificação"
    : flow === "retention"
      ? "CRM Retenção"
      : "CRM Comercial";
const commercialRecordType = (flow: CommercialFlow) =>
  flow === "qualification"
    ? "Lead de qualificação"
    : flow === "retention"
      ? "Lead de retenção"
      : "Lead comercial";
const commercialFlowFromRecordType = (recordType: string): CommercialFlow =>
  recordType === commercialRecordType("qualification")
    ? "qualification"
    : recordType === commercialRecordType("retention")
      ? "retention"
      : "crm";
const parseCommercialLead = (value: string): CommercialLead | null => {
  try {
    const parsed = JSON.parse(value) as Partial<CommercialLead>;
    if (parsed.kind !== "commercialLead") return null;
    return {
      kind: "commercialLead",
      liaPlan: parsed.liaPlan,
      saleObservation: parsed.saleObservation,
      phone: parsed.phone ?? "",
      source: parsed.source ?? "",
      seller: parsed.seller ?? "",
      funnel: parsed.funnel ?? "",
      stage: parsed.stage ?? "",
      temperature: parsed.temperature ?? "",
      labels: Array.isArray(parsed.labels) ? parsed.labels : [],
      products: Array.isArray(parsed.products) ? parsed.products : [],
      score: Number(parsed.score ?? 0),
      entryDate: parsed.entryDate ?? "",
      customer: parsed.customer ?? "",
      clientId: parsed.clientId ?? "",
      version: parsed.version ?? "",
      sourceJourneyId: parsed.sourceJourneyId,
      sourceQualificationId: parsed.sourceQualificationId,
      paidTrafficOriginId: parsed.paidTrafficOriginId,
      paidTrafficEntryDate: parsed.paidTrafficEntryDate,
      closedAt: parsed.closedAt,
      stageEnteredAt: parsed.stageEnteredAt,
      wonAt: parsed.wonAt,
      notifyPublicWin: parsed.notifyPublicWin,
      lossReason: parsed.lossReason,
      originCrm: parsed.originCrm,
      retentionStatus: parsed.retentionStatus ?? "",
      retentionMarks: Array.isArray(parsed.retentionMarks)
        ? parsed.retentionMarks
        : [],
      follows: Array.isArray(parsed.follows) ? parsed.follows : [],
      comments: Array.isArray(parsed.comments) ? parsed.comments : [],
      qualification:
        parsed.qualification === "qualified" ||
        parsed.qualification === "disqualified"
          ? parsed.qualification
          : undefined,
      leadQualification:
        parsed.leadQualification === "qualified" ||
        parsed.leadQualification === "not-qualified"
          ? parsed.leadQualification
          : undefined,
      postUrl: parsed.postUrl ?? "",
      region: parsed.region ?? "",
      campaignId: parsed.campaignId ?? "",
      campaignName: parsed.campaignName ?? "",
      strategicNetworkId: parsed.strategicNetworkId ?? "",
      onboarding:
        parsed.onboarding &&
        (parsed.onboarding.status === "sent" ||
          parsed.onboarding.status === "scheduled")
          ? parsed.onboarding
          : undefined,
    };
  } catch {
    return null;
  }
};

const commercialLabelColor = (label: string) => {
  const palette = [
    "#2563eb",
    "#7c3aed",
    "#db2777",
    "#ea580c",
    "#ca8a04",
    "#059669",
    "#0891b2",
  ];
  let hash = 0;
  for (let index = 0; index < label.length; index += 1)
    hash = (hash << 5) - hash + label.charCodeAt(index);
  return palette[Math.abs(hash) % palette.length];
};

function CommercialLeadsModule({
  flow,
  period,
  onPeriodChange,
  catalogs,
  customers,
  items,
  marketingCampaigns,
  sellers,
  employees,
  agendaModule,
  currentUser,
  busy,
  canCreate,
  canEdit,
  canDelete,
  operate,
  onOpenSettings,
}: {
  flow: CommercialFlow;
  period: string;
  onPeriodChange: (value: string) => void;
  catalogs: CustomerCatalogOption[];
  customers: Customer[];
  items: WorkItem[];
  marketingCampaigns: WorkItem[];
  sellers: CommercialSeller[];
  employees: AssignmentEmployee[];
  agendaModule: AgendaModuleData | null;
  currentUser: AppData["user"];
  busy: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  operate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<OperationResult>;
  onOpenSettings?: () => void;
}) {
  const [view, setView] = useState<"list" | "kanban">("kanban");
  const [query, setQuery] = useState("");
  const [owner, setOwner] = useState("all");
  const [temperature, setTemperature] = useState("all");
  const [productFilter, setProductFilter] = useState("all");
  const [retentionStatusFilter, setRetentionStatusFilter] = useState("all");
  const [reminderFilter, setReminderFilter] = useState("all");
  const now = useActivityClock();
  const remindersByLead = useMemo(() => {
    const records = items.filter((item) => item.module === "reminders");
    return new Map(
      items
        .filter((item) => item.module === "commercial")
        .map((item) => {
          const lead = parseCommercialLead(item.description);
          return [
            item.id,
            pendingLinkedReminders(records, {
              module: "commercial",
              entityId: item.id,
              clientId: lead?.clientId,
              title: item.title,
            }),
          ];
        }),
    );
  }, [items]);
  const [selectedFunnel, setSelectedFunnel] = useState("");
  const [creating, setCreating] = useState(false);
  const [selectedSnapshot, setSelected] = useState<WorkItem | null>(null);
  const selected = selectedSnapshot
    ? (items.find((item) => item.id === selectedSnapshot.id) ??
      selectedSnapshot)
    : null;
  const [editRequested, setEditRequested] = useState(false);
  const [lossReasonRequested, setLossReasonRequested] = useState("");
  const [draggedLead, setDraggedLead] = useState<WorkItem | null>(null);
  const [stageLimits, setStageLimits] = useState<Record<string, number>>({});
  const [directSalesOpen, setDirectSalesOpen] = useState(
    () =>
      typeof window !== "undefined" &&
      items.some(
        (item) =>
          item.id === new URLSearchParams(window.location.search).get("card") &&
          Boolean(parseDirectSale(item.description)),
      ),
  );
  const [retentionAddMenuOpen, setRetentionAddMenuOpen] = useState(false);
  const [retentionBulkOpen, setRetentionBulkOpen] = useState(false);
  const activeCatalogs = useMemo(
    () => catalogs.filter((entry) => entry.active),
    [catalogs],
  );
  const existingCustomerNames = useMemo(
    () =>
      items
        .filter((item) => item.module === "commercial")
        .map(
          (item) =>
            parseCommercialLead(item.description)?.customer ||
            item.customer_name,
        )
        .map((name) => name.trim().toLocaleLowerCase("pt-BR"))
        .filter(Boolean),
    [items],
  );
  const allFunnels = useMemo(
    () =>
      activeCatalogs
        .filter((entry) => entry.catalog === "funnelStage")
        .map((entry) => ({
          entry,
          details: commercialDetails(entry.description),
        })),
    [activeCatalogs],
  );
  const funnels = useMemo(() => {
    const configured = allFunnels.filter(
      (entry) => entry.details.functionality === commercialFlowLabel(flow),
    );
    // Ordem preferida dos funis; os demais seguem depois na ordem original.
    const preferred = ["vendas", "trafego pago", "modulos"];
    const rank = (name: string) => {
      const index = preferred.indexOf(
        name.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase(),
      );
      return index < 0 ? preferred.length : index;
    };
    return [...configured].sort(
      (a, b) => rank(a.entry.name) - rank(b.entry.name),
    );
  }, [allFunnels, flow]);
  const activeFunnel =
    funnels.find((entry) => entry.entry.id === selectedFunnel) ?? funnels[0];
  const leads = useMemo(
    () =>
      items
        .filter(
          (item) =>
            item.module === "commercial" &&
            item.record_type === commercialRecordType(flow),
        )
        .filter((item) => {
          const details = parseCommercialLead(item.description);
          if (flow === "crm" && !commercialLeadInPeriod(item, details, period))
            return false;
          if (
            view === "kanban" &&
            flow !== "retention" &&
            flow !== "crm" &&
            !visibleAfterMonthlyReset(
              item,
              details,
              activeFunnel?.details.stages?.find(
                (stage) => stage.name === details?.stage,
              ),
              now,
            )
          )
            return false;
          if (
            activeFunnel &&
            activeFunnel.entry.id !== "retention-default" &&
            details?.funnel !== activeFunnel.entry.name
          )
            return false;
          if (!matchesCrmResponsible(item, owner)) return false;
          if (temperature !== "all" && details?.temperature !== temperature)
            return false;
          if (!matchesCrmProduct(details?.products, productFilter))
            return false;
          if (flow === "retention" && retentionStatusFilter !== "all") {
            const current = details?.retentionStatus?.trim() ?? "";
            if (
              retentionStatusFilter === "__none__"
                ? current
                : current !== retentionStatusFilter
            )
              return false;
          }
          const linked = remindersByLead.get(item.id) ?? [];
          if (
            reminderFilter === "today" &&
            !linked.some((reminder) => isReminderForToday(reminder, now))
          )
            return false;
          if (reminderFilter === "scheduled" && linked.length === 0)
            return false;
          if (reminderFilter === "none" && linked.length > 0) return false;
          return matchesCommercialLeadSearch(item, details, query);
        }),
    [
      items,
      flow,
      view,
      activeFunnel,
      owner,
      temperature,
      productFilter,
      retentionStatusFilter,
      query,
      period,
      remindersByLead,
      reminderFilter,
      now,
    ],
  );
  const stages =
    activeFunnel?.details.stages?.filter((stage) => stage.name.trim()) ?? [];
  const boardStages =
    flow === "qualification"
      ? [
          ...stages,
          ...(!stages.some((stage) => /desqualificado/i.test(stage.name))
            ? [
                {
                  name: "Desqualificado",
                  color: "#64748b",
                  won: false,
                  lost: true,
                  automation: false,
                  alertDays: 0,
                },
              ]
            : []),
          ...(!stages.some((stage) => /qualificado/i.test(stage.name))
            ? [
                {
                  name: "Qualificado",
                  color: "#16a34a",
                  won: true,
                  lost: false,
                  automation: false,
                  alertDays: 0,
                },
              ]
            : []),
        ]
      : stages;
  const temperatures = activeCatalogs.filter(
    (entry) => entry.catalog === "temperature",
  );
  const flowSellers =
    flow === "retention" ? employees.filter(isCsEmployee) : sellers;
  const owners = crmResponsibleOptions(
    flowSellers,
    items.filter(
      (item) =>
        item.module === "commercial" &&
        item.record_type === commercialRecordType(flow),
    ),
  );
  const totalPipelineValue = leads.reduce(
    (sum, lead) => sum + commercialAmountCents(lead),
    0,
  );
  useEffect(() => {
    if (funnels.length === 0) {
      if (selectedFunnel) setSelectedFunnel("");
      return;
    }
    if (!funnels.some(({ entry }) => entry.id === selectedFunnel))
      setSelectedFunnel(funnels[0].entry.id);
  }, [funnels, selectedFunnel]);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedLeadId = params.get("lead") || params.get("card");
    if (!requestedLeadId || selected) return;
    const requestedLead = items.find(
      (item) =>
        item.id === requestedLeadId &&
        item.module === "commercial" &&
        item.record_type === commercialRecordType(flow),
    );
    if (requestedLead) {
      const requestedFunnel = funnels.find(
        (entry) =>
          entry.entry.name ===
          parseCommercialLead(requestedLead.description)?.funnel,
      );
      if (requestedFunnel) setSelectedFunnel(requestedFunnel.entry.id);
      setSelected(requestedLead);
    }
  }, [items, flow, selected, funnels]);
  const closeSelectedLead = () => {
    setEditRequested(false);
    setLossReasonRequested("");
    setSelected(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("lead");
    url.searchParams.delete("card");
    window.history.replaceState(window.history.state, "", url);
  };
  const chooseFunnel = (id: string) => {
    setSelectedFunnel(id);
    setDraggedLead(null);
    setStageLimits({});
  };
  const moveLeadToStage = async (leadItem: WorkItem, nextStage: string) => {
    if (!canEdit || busy) return;
    const lead = parseCommercialLead(leadItem.description);
    if (!lead || lead.stage === nextStage) return;
    const targetStage = boardStages.find((entry) => entry.name === nextStage);
    if (
      targetStage?.lost ||
      (flow === "qualification" && /desqualificado/i.test(nextStage)) ||
      (flow !== "qualification" && /perdido/i.test(nextStage))
    ) {
      setLossReasonRequested(nextStage);
      setSelected(leadItem);
      return;
    }
    const movedAt = new Date().toISOString();
    const completesRetentionReturn =
      flow === "retention" &&
      Boolean(targetStage?.won) &&
      Boolean(lead.sourceJourneyId);
    const next = {
      ...lead,
      stage: nextStage,
      ...(nextStage === "Desqualificado"
        ? { qualification: "disqualified" as const }
        : {}),
      follows: [
        ...lead.follows,
        {
          type: completesRetentionReturn
            ? "Retorno ao acompanhamento"
            : "Movimentação",
          text: completesRetentionReturn
            ? `Contato concluído no CRM Retenção. Cliente devolvido ao Onboarding do Acompanhamento Retenção.`
            : `Lead movido para ${nextStage}.`,
          createdAt: movedAt,
          author: currentUser.displayName,
        },
      ],
    };
    const moved = await operate(
      {
        action: "updateWorkItem",
        id: leadItem.id,
        title: leadItem.title,
        owner: leadItem.owner,
        amountCents: leadItem.amount_cents,
        description: JSON.stringify(next),
        version: leadItem.version,
      },
      completesRetentionReturn
        ? "Contato concluído e retorno ao acompanhamento iniciado."
        : "Lead movido com sucesso.",
    );
    if (moved && flow === "crm" && targetStage?.won) setSelected(leadItem);
    if (!moved || !completesRetentionReturn) return;
    const sourceJourney = items.find(
      (entry) => entry.id === lead.sourceJourneyId,
    );
    if (!sourceJourney) return;
    try {
      const journey = JSON.parse(sourceJourney.description) as Record<
        string,
        unknown
      > & {
        follows?: Array<Record<string, unknown>>;
        cycles?: Array<Record<string, unknown>>;
      };
      const cycles = Array.isArray(journey.cycles) ? journey.cycles : [];
      const follows = Array.isArray(journey.follows) ? journey.follows : [];
      const restarted = {
        ...journey,
        phase: "onboarding",
        status: "Retomado pelo CRM Retenção",
        sourceLeadId: leadItem.id,
        onboardingStartedAt: movedAt,
        trackingStartedAt: undefined,
        checkedAt: movedAt,
        checkedBy: currentUser.displayName,
        firstMeetingAt: "",
        firstMeetingTime: "",
        firstMeetingCommitmentId: undefined,
        firstMeetingCompletedAt: undefined,
        trainingAt: "",
        trainingTime: "",
        trainingCommitmentId: undefined,
        trainingCompletedAt: undefined,
        singleAlignmentAt: "",
        singleAlignmentTime: "",
        singleAlignmentCommitmentId: undefined,
        singleAlignmentCompletedAt: undefined,
        conferenceRequestedAt: undefined,
        conferenceConfirmedAt: undefined,
        cycles: [
          ...cycles,
          {
            restartedAt: movedAt,
            sourceRetentionLeadId: leadItem.id,
            previousStatus: journey.status,
            previousPhase: journey.phase,
            actor: currentUser.displayName,
          },
        ],
        follows: [
          ...follows,
          {
            kind: "Retorno do CRM Retenção",
            text: `Contato concluído na etapa ${nextStage}. Processo reiniciado no Onboarding do Acompanhamento Retenção.`,
            createdAt: movedAt,
            actor: currentUser.displayName,
          },
        ],
      };
      await operate(
        {
          action: "updateWorkItem",
          id: sourceJourney.id,
          title: sourceJourney.title,
          owner: sourceJourney.owner,
          customerName: sourceJourney.customer_name,
          amountCents: sourceJourney.amount_cents,
          description: JSON.stringify(restarted),
          version: sourceJourney.version,
        },
        "Cliente retornou ao Onboarding do Acompanhamento Retenção.",
      );
    } catch {
      /* O card comercial permanece concluído se o vínculo legado não puder ser interpretado. */
    }
  };

  if (directSalesOpen && flow !== "qualification")
    return (
      <DirectSalesView
        commercialSellers={sellers}
        flow={flow}
        catalogs={activeCatalogs}
        customers={customers}
        items={items}
        currentUser={currentUser}
        busy={busy}
        canCreate={canCreate}
        canEdit={canEdit}
        canDelete={canDelete}
        operate={operate}
        onBack={() => setDirectSalesOpen(false)}
        onOpenSettings={onOpenSettings}
      />
    );

  const canSwitchView = Boolean(
    activeFunnel && stages.length && flow !== "retention",
  );
  const clearCrmFilters = () => {
    setQuery("");
    chooseFunnel(funnels[0]?.entry.id ?? "");
    setOwner("all");
    setTemperature("all");
    setProductFilter("all");
    setRetentionStatusFilter("all");
    setReminderFilter("all");
    onPeriodChange(brasiliaMonthKey());
  };
  const pageHeader = (
    <PageHeader
      eyebrow={`OPERAÇÃO · ${commercialFlowLabel(flow).toUpperCase()}`}
      title={commercialFlowLabel(flow)}
      description={
        flow === "retention"
          ? "Gerencie clientes, tratativas e etapas do processo de retenção."
          : "Acompanhe oportunidades, etapas, interações e próximos follow-ups em um só fluxo."
      }
      action={
        <span className="commercial-header-actions">
          {onOpenSettings && (
            <button
              className="icon-button commercial-settings-button"
              type="button"
              onClick={() => {
                window.sessionStorage.setItem(
                  "dontus:commercial-settings-area",
                  flow === "retention" ? "retention" : "crm",
                );
                if (flow === "retention")
                  window.sessionStorage.setItem(
                    "dontus:commercial-settings-tab",
                    "funnelStage",
                  );
                onOpenSettings();
              }}
              aria-label={`Configurar ${commercialFlowLabel(flow)}`}
              title={`Configurar ${commercialFlowLabel(flow)}`}
            >
              <Settings size={18} />
            </button>
          )}
          {flow !== "qualification" && flow !== "retention" && (
            <button
              className="secondary-button direct-sales-shortcut"
              type="button"
              onClick={() => setDirectSalesOpen(true)}
            >
              <CircleDollarSign size={17} /> Venda direta
            </button>
          )}
          {canCreate &&
            (flow === "retention" ? (
              <span className="retention-add-wrap">
                <button
                  className="primary-button"
                  type="button"
                  aria-expanded={retentionAddMenuOpen}
                  onClick={() => setRetentionAddMenuOpen((open) => !open)}
                >
                  <Plus size={17} /> Adicionar cliente <ChevronDown size={15} />
                </button>
                {retentionAddMenuOpen && (
                  <span className="retention-add-menu">
                    <button
                      type="button"
                      onClick={() => {
                        setRetentionAddMenuOpen(false);
                        setCreating(true);
                      }}
                    >
                      <UserRound size={15} /> Cliente individual
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRetentionAddMenuOpen(false);
                        setRetentionBulkOpen(true);
                      }}
                    >
                      <UsersRound size={15} /> Inserção em massa
                    </button>
                  </span>
                )}
              </span>
            ) : (
              <button
                className="primary-button"
                onClick={() => setCreating(true)}
              >
                <Plus size={17} /> Novo lead
              </button>
            ))}
        </span>
      }
    />
  );
  const summary = flow !== "retention" && (
    <section className="commercial-value-summary" aria-label="Resumo comercial">
      {flow === "qualification" && (
        <span>
          Oportunidades visíveis <b>{leads.length}</b>
        </span>
      )}
      <strong>
        Valor total <b>{formatMoney(totalPipelineValue)}</b>
      </strong>
    </section>
  );
  const filters = (
    <section
      className="commercial-lead-filters panel"
      aria-label="Filtros do CRM"
    >
      <label className="crm-search-field">
        Pesquisar
        <span className="crm-search-control">
          <Search size={17} />
          <input
            aria-label="Pesquisar no CRM"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Nome, telefone ou cliente"
          />
        </span>
      </label>
      <label>
        {flow === "crm" ? "Funil" : "Funil selecionado"}
        <select
          value={activeFunnel?.entry.id ?? ""}
          onChange={(event) => chooseFunnel(event.target.value)}
          disabled={funnels.length === 0}
        >
          {funnels.length === 0 && (
            <option value="">Nenhum funil disponível</option>
          )}
          {funnels.map(({ entry }) => (
            <option value={entry.id} key={entry.id}>
              {entry.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Responsável
        <SearchablePeopleSelect
          searchLabel="Responsável"
          value={owner}
          onChange={(event) => setOwner(event.target.value)}
        >
          <option value="all">Todos</option>
          {owners.map((entry) => (
            <option key={entry}>{entry}</option>
          ))}
        </SearchablePeopleSelect>
      </label>
      <label>
        Temperatura
        <select
          value={temperature}
          onChange={(event) => setTemperature(event.target.value)}
        >
          <option value="all">Todas</option>
          {temperatures.map((entry) => (
            <option value={entry.name} key={entry.id}>
              {entry.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Produto
        <select
          aria-label="Filtrar CRM por produto"
          value={productFilter}
          onChange={(event) => setProductFilter(event.target.value)}
        >
          <option value="all">Todos os produtos</option>
          {[
            ...new Set([
              ...activeCatalogs
                .filter((entry) => entry.catalog === "commercialProduct")
                .map((entry) => entry.name),
              ...items.flatMap(
                (item) =>
                  parseCommercialLead(item.description)?.products.map(
                    (product) => product.product,
                  ) || [],
              ),
            ]),
          ]
            .sort()
            .map((product) => (
              <option key={product}>{product}</option>
            ))}
        </select>
      </label>
      {flow === "retention" && (
        <label>
          Status da retenção
          <select
            aria-label="Filtrar retenção por status"
            value={retentionStatusFilter}
            onChange={(event) => setRetentionStatusFilter(event.target.value)}
          >
            <option value="all">Todos os status</option>
            {activeCatalogs
              .filter((entry) => entry.catalog === "retentionStatus")
              .map((entry) => (
                <option value={entry.name} key={entry.id}>
                  {entry.name}
                </option>
              ))}
            <option value="__none__">Sem status definido</option>
          </select>
        </label>
      )}
      <label>
        Lembretes
        <select
          aria-label="Filtrar CRM por lembretes"
          value={reminderFilter}
          onChange={(event) => setReminderFilter(event.target.value)}
        >
          <option value="all">Todos</option>
          <option value="today">Lembretes para hoje</option>
          <option value="scheduled">Com lembrete agendado</option>
          <option value="none">Sem lembrete agendado</option>
        </select>
      </label>
    </section>
  );
  const viewSwitch = canSwitchView && (
    <div
      className="commercial-view-switch segmented"
      role="tablist"
      aria-label="Visualização dos leads"
    >
      <button
        className={view === "list" ? "active" : ""}
        onClick={() => setView("list")}
      >
        <List size={15} /> Lista
      </button>
      <button
        className={view === "kanban" ? "active" : ""}
        onClick={() => setView("kanban")}
      >
        <Columns3 size={15} /> Kanban
      </button>
    </div>
  );
  return (
    <section
      className={`commercial-leads-module commercial-${view}-view ${flow === "crm" ? "commercial-original-layout" : ""} ${flow === "retention" ? "retention-crm-module" : ""}`}
    >
      {flow !== "qualification" ? (
        <section
          className="operation-board-panel"
          aria-label={commercialFlowLabel(flow)}
        >
          {pageHeader}
          {filters}
          <div className="crm-filter-period">
            <DateRangeFilter
              value={period}
              onChange={onPeriodChange}
              label="Datas do CRM"
              showClear={false}
            />
            <button
              type="button"
              className="secondary-button"
              aria-label="Limpar todos os filtros"
              onClick={clearCrmFilters}
            >
              Limpar
            </button>
            {flow === "crm" && (
              <div className="operation-board-footer filter-row-summary">
                {summary}
                {viewSwitch}
              </div>
            )}
          </div>
        </section>
      ) : (
        <>
          {pageHeader}
          {summary}
          {filters}
          {viewSwitch}
        </>
      )}
      {canSwitchView && (
        <>
          {view === "list" && (
            <CommercialLeadList
              leads={leads}
              stages={boardStages}
              remindersByLead={remindersByLead}
              now={now}
              canEdit={canEdit}
              onOpen={setSelected}
              onEdit={(item) => {
                setEditRequested(true);
                setSelected(item);
              }}
              onDelete={(item) => {
                void operate(
                  { action: "deleteWorkItem", id: item.id },
                  "Lead excluído com sucesso.",
                );
              }}
            />
          )}
        </>
      )}
      {!activeFunnel || stages.length === 0 ? (
        <section className="commercial-empty panel">
          <BadgeCheck size={23} />
          <h2>Configure o funil de {commercialFlowLabel(flow)}</h2>
          <p>
            Crie um funil em Administração › Cadastros › Comercial ›
            Configuração para visualizar os cards nesta funcionalidade.
          </p>
        </section>
      ) : view === "kanban" ? (
        <section
          className="commercial-board"
          aria-label={`Funil ${activeFunnel.entry.name}`}
        >
          {boardStages.map((stage) => {
            const stageLeads = leads.filter((item) => {
              const detail = parseCommercialLead(item.description);
              if (
                flow === "retention" &&
                stage.name === boardStages[0]?.name &&
                !boardStages.some((entry) => entry.name === detail?.stage)
              )
                return true;
              return stage.name === "Desqualificado"
                ? detail?.qualification === "disqualified" ||
                    detail?.stage === "Desqualificado"
                : detail?.stage === stage.name;
            });
            const stageValue = stageLeads.reduce(
              (total, lead) => total + commercialAmountCents(lead),
              0,
            );
            const limit = stageLimits[stage.name] ?? 10;
            const visibleLeads = stageLeads.slice(0, limit);
            return (
              <article
                className="commercial-column"
                key={stage.name}
                style={{ "--stage-color": stage.color } as CSSProperties}
                onDragOver={(event) => {
                  if (canEdit) {
                    event.preventDefault();
                    event.currentTarget.classList.add("drag-over");
                  }
                }}
                onDragLeave={(event) =>
                  event.currentTarget.classList.remove("drag-over")
                }
                onDrop={(event) => {
                  event.preventDefault();
                  event.currentTarget.classList.remove("drag-over");
                  const dragged =
                    leads.find(
                      (entry) =>
                        entry.id === readKanbanDrop(event, "workItemId"),
                    ) ?? draggedLead;
                  if (dragged) void moveLeadToStage(dragged, stage.name);
                  setDraggedLead(null);
                }}
              >
                <header>
                  <span>
                    <i />
                    {stage.name}
                  </span>
                  <span className="commercial-column-totals">
                    {flow !== "retention" && (
                      <small>{formatMoney(stageValue)}</small>
                    )}
                    <b>{stageLeads.length}</b>
                  </span>
                </header>
                <div>
                  {stageLeads.length === 0 ? (
                    <p className="commercial-column-empty">
                      Arraste um card para esta etapa.
                    </p>
                  ) : (
                    <>
                      {visibleLeads.map((lead) =>
                        flow === "retention" ? (
                          <RetentionLeadCard
                            item={lead}
                            stages={boardStages}
                            reminders={remindersByLead.get(lead.id) ?? []}
                            now={now}
                            key={lead.id}
                            statuses={activeCatalogs.filter(
                              (entry) => entry.catalog === "retentionStatus",
                            )}
                            canEdit={canEdit}
                            canDelete={canDelete}
                            onOpen={() => setSelected(lead)}
                            onEdit={() => {
                              setEditRequested(true);
                              setSelected(lead);
                            }}
                            onDelete={() => {
                              void operate(
                                { action: "deleteWorkItem", id: lead.id },
                                "Cliente excluído com sucesso.",
                              );
                            }}
                            onStatusChange={(status) => {
                              const detail = parseCommercialLead(
                                lead.description,
                              );
                              if (detail)
                                void operate(
                                  {
                                    action: "updateWorkItem",
                                    id: lead.id,
                                    title: lead.title,
                                    owner: lead.owner,
                                    amountCents: lead.amount_cents,
                                    version: lead.version,
                                    description: JSON.stringify({
                                      ...detail,
                                      retentionStatus: status,
                                    }),
                                  },
                                  "Status atualizado.",
                                );
                            }}
                            onDragStart={(event) => {
                              event.dataTransfer.effectAllowed = "move";
                              beginKanbanDrag(event, "workItemId", lead.id);
                              setDraggedLead(lead);
                            }}
                            onDragEnd={() => setDraggedLead(null)}
                          />
                        ) : (
                          <CommercialLeadCard
                            item={lead}
                            stages={boardStages}
                            reminders={remindersByLead.get(lead.id) ?? []}
                            now={now}
                            key={lead.id}
                            canEdit={canEdit}
                            canDelete={canDelete}
                            onOpen={() => setSelected(lead)}
                            onEdit={() => {
                              setEditRequested(true);
                              setSelected(lead);
                            }}
                            onDelete={() => {
                              void operate(
                                { action: "deleteWorkItem", id: lead.id },
                                "Lead excluído com sucesso.",
                              );
                            }}
                            onDragStart={(event) => {
                              event.dataTransfer.effectAllowed = "move";
                              beginKanbanDrag(event, "workItemId", lead.id);
                              setDraggedLead(lead);
                            }}
                            onDragEnd={() => setDraggedLead(null)}
                          />
                        ),
                      )}
                    </>
                  )}
                  {stageLeads.length > visibleLeads.length && (
                    <button
                      type="button"
                      className="commercial-column-more"
                      onClick={() =>
                        setStageLimits((current) => ({
                          ...current,
                          [stage.name]: limit + 10,
                        }))
                      }
                    >
                      Ver mais ({stageLeads.length - visibleLeads.length})
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      ) : null}
      {creating &&
        activeFunnel &&
        (flow === "retention" ? (
          <RetentionLeadModal
            funnel={activeFunnel.entry}
            details={activeFunnel.details}
            catalogs={activeCatalogs}
            employees={employees}
            currentUser={currentUser}
            busy={busy}
            onClose={() => setCreating(false)}
            onSave={async (payload) => {
              const result = await operate(
                {
                  action: "createWorkItem",
                  module: "commercial",
                  recordType: commercialRecordType(flow),
                  ...payload,
                },
                "Cliente cadastrado no CRM de retenção.",
              );
              if (result) setCreating(false);
            }}
          />
        ) : (
          <CommercialLeadModal
            sellers={sellers}
            flow={flow}
            catalogs={activeCatalogs}
            funnel={activeFunnel.entry}
            details={activeFunnel.details}
            existingCustomerNames={existingCustomerNames}
            busy={busy}
            onClose={() => setCreating(false)}
            onSave={async (payload) => {
              const choice = await operate(
                {
                  ...payload,
                  action: "chooseCommercialWinNotification",
                  module: "commercial",
                  recordType: commercialRecordType(flow),
                },
                "",
              );
              if (!choice) return;
              if (typeof choice.notifyPublicWin === "boolean")
                payload = {
                  ...payload,
                  notifyPublicWin: choice.notifyPublicWin,
                  description: JSON.stringify({
                    ...JSON.parse(String(payload.description || "{}")),
                    notifyPublicWin: choice.notifyPublicWin,
                  }),
                };
              const detail = parseCommercialLead(
                String(payload.description ?? ""),
              );
              const customerName =
                detail?.customer ||
                String(payload.customerName || payload.title || "Lead");
              const customer = await operate(
                {
                  action: "createCustomer",
                  legalName: customerName,
                  tradeName: customerName,
                  phone: detail?.phone || "",
                  owner:
                    detail?.seller ||
                    String(payload.owner || currentUser.displayName),
                  status: "Lead",
                  monthlyRevenueCents: Number(payload.amountCents || 0),
                  clinicsCount: 1,
                  notes: `Lead criado no ${commercialFlowLabel(flow)}.`,
                },
                "Lead adicionado à tela de clientes.",
              );
              const customerId =
                customer && typeof customer === "object"
                  ? customer.id
                  : undefined;
              if (!customerId) return;
              const result = await operate(
                {
                  action: "createWorkItem",
                  module: "commercial",
                  recordType: commercialRecordType(flow),
                  customerId,
                  ...payload,
                },
                "Lead criado com sucesso.",
              );
              if (result) setCreating(false);
            }}
          />
        ))}
      {flow === "retention" && retentionBulkOpen && activeFunnel && (
        <RetentionBulkModal
          funnel={activeFunnel.entry}
          stages={stages}
          employees={employees}
          currentUser={currentUser}
          catalogs={activeCatalogs}
          busy={busy}
          onClose={() => setRetentionBulkOpen(false)}
          onCreate={async (payload) =>
            Boolean(
              await operate(
                {
                  action: "createWorkItem",
                  module: "commercial",
                  recordType: commercialRecordType(flow),
                  ...payload,
                },
                "Cliente cadastrado no CRM de retenção.",
              ),
            )
          }
        />
      )}
      {creating && !activeFunnel && (
        <ModalShell
          title="Funil necessário"
          subtitle="Crie e ative um funil antes de cadastrar um lead."
          onClose={() => setCreating(false)}
        >
          <div className="empty-state">
            <p>Não há funil ativo para esta funcionalidade.</p>
            <div className="form-actions">
              <button
                className="primary-button"
                type="button"
                onClick={() => setCreating(false)}
              >
                Entendi
              </button>
            </div>
          </div>
        </ModalShell>
      )}
      {selected && (
        <CommercialLeadDrawer
          currentUserName={currentUser.displayName}
          sellers={flowSellers}
          item={selected}
          customers={customers}
          strategicNetworks={items.filter(
            (entry) =>
              entry.module === "cs" &&
              Boolean(parseEnterpriseNetwork(entry.description)),
          )}
          employees={employees}
          marketingCampaigns={marketingCampaigns}
          busy={busy}
          canEdit={canEdit}
          canDelete={canDelete}
          startEditing={editRequested}
          startLossReason={Boolean(lossReasonRequested)}
          requestedLossStage={lossReasonRequested}
          catalogs={catalogs}
          agendaModule={agendaModule}
          funnels={allFunnels}
          funnel={activeFunnel?.entry}
          details={activeFunnel?.details}
          onClose={closeSelectedLead}
          onMoveStage={(stage) => moveLeadToStage(selected, stage)}
          onSave={async (payload) => {
            const result = await operate(
              {
                action: "updateWorkItem",
                id: selected.id,
                title: selected.title,
                owner: selected.owner,
                amountCents: selected.amount_cents,
                version: selected.version,
                ...payload,
              },
              "Lead atualizado com sucesso.",
            );
            if (result && selected.customer_id) {
              const detail = parseCommercialLead(
                String(payload.description ?? selected.description),
              );
              await operate(
                {
                  action: "updateCustomer",
                  id: selected.customer_id,
                  tradeName:
                    detail?.customer ||
                    String(
                      payload.customerName ||
                        selected.customer_name ||
                        selected.title,
                    ),
                  legalName:
                    detail?.customer ||
                    String(
                      payload.customerName ||
                        selected.customer_name ||
                        selected.title,
                    ),
                  phone: detail?.phone ?? undefined,
                  owner:
                    detail?.seller || String(payload.owner || selected.owner),
                  monthlyRevenueCents: Number(
                    payload.amountCents ?? selected.amount_cents,
                  ),
                },
                "Cadastro do cliente sincronizado.",
              );
            }
            if (result)
              setSelected((current) =>
                current
                  ? {
                      ...current,
                      ...("title" in payload
                        ? { title: String(payload.title) }
                        : {}),
                      ...("owner" in payload
                        ? { owner: String(payload.owner) }
                        : {}),
                      ...("customerName" in payload
                        ? { customer_name: String(payload.customerName) }
                        : {}),
                      ...("amountCents" in payload
                        ? { amount_cents: Number(payload.amountCents) }
                        : {}),
                      ...("recordType" in payload
                        ? { record_type: String(payload.recordType) }
                        : {}),
                      ...("description" in payload
                        ? { description: String(payload.description) }
                        : {}),
                      version: current.version + 1,
                      updated_at: new Date().toISOString(),
                    }
                  : current,
              );
            return result;
          }}
          onAgendaOperation={operate}
          onDelete={async () => {
            const result = await operate(
              { action: "deleteWorkItem", id: selected.id },
              "Lead excluído com sucesso.",
            );
            if (result) closeSelectedLead();
          }}
        />
      )}
    </section>
  );
}

function DirectSalesView({
  commercialSellers,
  flow,
  catalogs,
  customers,
  items,
  currentUser,
  busy,
  canCreate,
  canEdit,
  canDelete,
  operate,
  onBack,
  onOpenSettings,
}: {
  commercialSellers: CommercialSeller[];
  flow: Exclude<CommercialFlow, "qualification">;
  catalogs: CustomerCatalogOption[];
  customers: Customer[];
  items: WorkItem[];
  currentUser: AppData["user"];
  busy: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  operate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<OperationResult>;
  onBack: () => void;
  onOpenSettings?: () => void;
}) {
  const today = new Date().toLocaleDateString("en-CA");
  const [month, setMonth] = useState(today.slice(0, 7));
  const [seller, setSeller] = useState("all");
  const [product, setProduct] = useState("all");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<{
    item: WorkItem;
    detail: DirectSale;
  } | null>(null);
  async function saveEditedSale(detail: DirectSale) {
    if (!editing) return;
    const result = await operate(
      {
        action: "updateWorkItem",
        requireConfirmation: true,
        id: editing.item.id,
        title: `${detail.name} · ${detail.saleId}`,
        customerName: detail.name,
        owner: detail.seller,
        amountCents: detail.totalCents,
        version: editing.item.version,
        description: JSON.stringify(detail),
      },
      "Venda direta atualizada com sucesso.",
    );
    if (!result) return;
    setEditing((current) =>
      current
        ? {
            ...current,
            item: { ...current.item, version: current.item.version + 1 },
          }
        : current,
    );
    const phoneChanged = (detail.phone || "") !== (editing.detail.phone || "");
    const observationChanged =
      (detail.observation || "") !== (editing.detail.observation || "");
    if (phoneChanged || observationChanged) {
      for (const item of items.filter(
        (item) => item.module === "lia" || item.module === "cs",
      )) {
        let linked: Record<string, unknown>;
        try {
          linked = JSON.parse(item.description);
        } catch {
          continue;
        }
        if (!linked || linked.sourceLeadId !== editing.item.id) continue;
        const saved = await operate(
          {
            action: "updateWorkItem",
            id: item.id,
            title: item.title,
            owner: item.owner,
            customerName: item.customer_name,
            amountCents: item.amount_cents,
            version: item.version,
            description: JSON.stringify({
              ...linked,
              ...(phoneChanged
                ? { phone: detail.phone || "", whatsapp: detail.phone || "" }
                : {}),
              ...(observationChanged
                ? { saleObservation: detail.observation || "" }
                : {}),
            }),
          },
          "Dados da venda atualizados no acompanhamento.",
        );
        if (!saved) return;
      }
      if (detail.networkId) {
        const item = items.find((item) => item.id === detail.networkId);
        const network = item && parseEnterpriseNetwork(item.description);
        if (item && network) {
          const units = network.units.map((unit) =>
            unit.sourceLeadId === editing.item.id ||
            (unit.externalId === directSaleClientId(detail) &&
              unit.notes.includes(`Venda ${detail.saleId} ·`))
              ? {
                  ...unit,
                  ...(phoneChanged ? { phone: detail.phone || "" } : {}),
                  ...(observationChanged
                    ? { saleObservation: detail.observation || "" }
                    : {}),
                }
              : unit,
          );
          const saved = await operate(
            {
              action: "updateWorkItem",
              id: item.id,
              title: item.title,
              owner: item.owner,
              customerName: item.customer_name,
              amountCents: item.amount_cents,
              version: item.version,
              description: JSON.stringify({ ...network, units }),
            },
            "Dados da venda atualizados na unidade estratégica.",
          );
          if (!saved) return;
        }
      }
      if (phoneChanged && editing.item.customer_id) {
        const saved = await operate(
          {
            action: "updateCustomer",
            id: editing.item.customer_id,
            phone: detail.phone || "",
          },
          "Telefone do cliente atualizado.",
        );
        if (!saved) return;
      }
    }
    setEditing(null);
  }
  const sales = useMemo(
    () =>
      items
        .map((item) => ({ item, detail: parseDirectSale(item.description) }))
        .filter((entry): entry is { item: WorkItem; detail: DirectSale } =>
          Boolean(
            entry.detail &&
            entry.item.record_type === directSaleRecordType(flow) &&
            entry.detail.flow === flow,
          ),
        ),
    [items, flow],
  );
  const sellers = [
    ...new Set(commercialSellers.map((seller) => seller.displayName)),
  ];
  const products = [
    ...new Set(
      sales
        .flatMap(({ detail }) => detail.products.map((entry) => entry.product))
        .filter(Boolean),
    ),
  ];
  const filtered = sales.filter(({ item, detail }) => {
    if (!inDateRange(detail.saleDate, month)) return false;
    if (seller !== "all" && detail.seller !== seller) return false;
    if (
      product !== "all" &&
      !detail.products.some((entry) => entry.product === product)
    )
      return false;
    const search =
      `${detail.saleId} ${detail.clientId || ""} ${detail.name} ${detail.origin} ${detail.version} ${detail.seller} ${item.title}`.toLocaleLowerCase(
        "pt-BR",
      );
    return (
      !query.trim() || search.includes(query.trim().toLocaleLowerCase("pt-BR"))
    );
  });
  const total = filtered.reduce(
    (sum, entry) => sum + entry.detail.totalCents,
    0,
  );
  return (
    <section className="commercial-leads-module direct-sales-module">
      <PageHeader
        eyebrow={`OPERAÇÃO · ${commercialFlowLabel(flow).toUpperCase()}`}
        title="Vendas diretas"
        description={`Vendas registradas diretamente no ${commercialFlowLabel(flow)}, sem passagem pelo funil de leads.`}
        action={
          <span className="commercial-header-actions">
            {onOpenSettings && (
              <button
                className="icon-button commercial-settings-button"
                type="button"
                onClick={onOpenSettings}
                aria-label="Configurar cadastros comerciais"
              >
                <Settings size={18} />
              </button>
            )}
            <button className="secondary-button" type="button" onClick={onBack}>
              <ChevronRight className="direct-sales-back-icon" size={17} />{" "}
              Voltar ao CRM
            </button>
            {canCreate && (
              <button
                className="primary-button"
                type="button"
                onClick={() => setCreating(true)}
              >
                <Plus size={17} /> Adicionar venda direta
              </button>
            )}
          </span>
        }
      />
      <section className="direct-sales-summary panel">
        <div>
          <span>Período selecionado</span>
          <strong>{dateRangeLabel(month)}</strong>
        </div>
        <div>
          <span>Vendas encontradas</span>
          <strong>{filtered.length}</strong>
        </div>
        <div className="direct-sales-total">
          <span>Valor total do período</span>
          <strong>{formatMoney(total)}</strong>
          <small>Descontos já aplicados</small>
        </div>
      </section>
      <section className="commercial-lead-filters direct-sales-filters panel">
        <label className="commercial-search">
          <Search size={17} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Pesquisar por ID, nome, origem ou versão"
          />
        </label>
        <DateRangeFilter
          value={month}
          onChange={setMonth}
          label="Período das vendas"
        />
        <label>
          Vendedor
          <SearchablePeopleSelect
            searchLabel="Vendedor"
            value={seller}
            onChange={(event) => setSeller(event.target.value)}
          >
            <option value="all">Todos</option>
            {sellers.map((entry) => (
              <option key={entry}>{entry}</option>
            ))}
          </SearchablePeopleSelect>
        </label>
        <label>
          Produto
          <select
            value={product}
            onChange={(event) => setProduct(event.target.value)}
          >
            <option value="all">Todos</option>
            {products.map((entry) => (
              <option key={entry}>{entry}</option>
            ))}
          </select>
        </label>
      </section>
      <section className="direct-sales-list panel">
        <div className="direct-sales-row direct-sales-head">
          <span>ID · DATA</span>
          <span>CLIENTE</span>
          <span>ORIGEM · ID DO CLIENTE</span>
          <span>PRODUTOS</span>
          <span>VERSÃO</span>
          <span>VENDEDOR</span>
          <span>DESCONTO</span>
          <span>VALOR FINAL</span>
          <span>AÇÕES</span>
        </div>
        {filtered.length === 0 ? (
          <EmptyState text="Nenhuma venda direta encontrada para os filtros selecionados." />
        ) : (
          <PaginatedItems label="registros">
            {filtered.map(({ item, detail }) => (
              <article
                data-reminder-entity-id={item.id}
                className="direct-sales-row"
                key={item.id}
              >
                <span>
                  <strong>{detail.saleId}</strong>
                  <small>
                    {detail.saleDate
                      ? new Date(
                          `${detail.saleDate}T12:00:00`,
                        ).toLocaleDateString("pt-BR")
                      : "—"}
                  </small>
                </span>
                <span>
                  <strong>{detail.name}</strong>
                  <small>{commercialFlowLabel(flow)}</small>
                </span>
                <span>
                  <strong>{detail.origin || "—"}</strong>
                  <small>ID do cliente: {directSaleClientId(detail)}</small>
                </span>
                <span>
                  <strong>{detail.products.length} produto(s)</strong>
                  <small>
                    {detail.products
                      .map(
                        (entry) =>
                          `${entry.product}${entry.plan ? ` · ${entry.plan}` : ""}`,
                      )
                      .join(", ")}
                  </small>
                </span>
                <span>{detail.version || "—"}</span>
                <span>{detail.seller || item.owner}</span>
                <span>
                  {detail.discountCents
                    ? `− ${formatMoney(detail.discountCents)}`
                    : "—"}
                </span>
                <span className="direct-sale-value">
                  <small>{formatMoney(detail.subtotalCents)}</small>
                  <strong>{formatMoney(detail.totalCents)}</strong>
                </span>
                <span className="direct-sales-actions">
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => setEditing({ item, detail })}
                      title="Editar venda direta"
                      aria-label={`Editar venda direta ${detail.saleId}`}
                    >
                      <Pencil size={14} />
                    </button>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      className="delete"
                      onClick={() =>
                        void operate(
                          { action: "deleteWorkItem", id: item.id },
                          "Venda direta excluída com sucesso.",
                        )
                      }
                      title="Excluir venda direta"
                      aria-label={`Excluir venda direta ${detail.saleId}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                  {!canEdit && !canDelete && <small>—</small>}
                </span>
              </article>
            ))}
          </PaginatedItems>
        )}
      </section>
      {creating && (
        <DirectSaleModal
          flow={flow}
          catalogs={catalogs}
          items={items}
          currentUser={currentUser}
          busy={busy}
          onClose={() => setCreating(false)}
          onSave={async (detail) => {
            const targetNetwork =
              detail.followUpTrack === "enterprise"
                ? items.find(
                    (item) =>
                      item.id === detail.networkId &&
                      parseEnterpriseNetwork(item.description),
                  )
                : undefined;
            if (detail.followUpTrack === "enterprise" && !targetNetwork) return;
            const existingCustomer =
              customers.find(
                (entry) =>
                  entry.document_masked?.replace(/\D/g, "") ===
                  directSaleClientId(detail),
              ) ??
              customers.find(
                (entry) =>
                  entry.trade_name.localeCompare(detail.name, "pt-BR", {
                    sensitivity: "base",
                  }) === 0 ||
                  entry.legal_name.localeCompare(detail.name, "pt-BR", {
                    sensitivity: "base",
                  }) === 0,
              );
            detail = {
              ...detail,
              phone: detail.phone?.trim() || existingCustomer?.phone || "",
            };
            const createdCustomer = existingCustomer
              ? { id: existingCustomer.id }
              : await operate(
                  {
                    action: "createCustomer",
                    legalName: detail.name,
                    tradeName: detail.name,
                    phone: detail.phone,
                    documentMasked: directSaleClientId(detail),
                    owner: detail.seller,
                    status: "Cliente",
                    productVersion: detail.version,
                    monthlyRevenueCents: detail.totalCents,
                    clinicsCount: 1,
                    notes: "Cliente originado por venda direta.",
                  },
                  "Cliente adicionado à base.",
                );
            const customerId =
              createdCustomer && typeof createdCustomer === "object"
                ? createdCustomer.id
                : undefined;
            if (!customerId) return;
            const result = await operate(
              {
                action: "createWorkItem",
                module: "commercial",
                recordType: directSaleRecordType(flow),
                title: `${detail.name} · ${detail.saleId}`,
                customerId,
                customerName: detail.name,
                owner: detail.seller,
                team: commercialFlowLabel(flow),
                priority: "P3",
                amountCents: detail.totalCents,
                description: JSON.stringify(detail),
              },
              "Venda direta adicionada com sucesso.",
            );
            if (!result) return;
            const sourceId = typeof result === "object" ? result.id : undefined;
            if (targetNetwork) {
              const network = parseEnterpriseNetwork(
                targetNetwork.description,
              )!;
              const at = new Date().toISOString();
              const unitId = crypto.randomUUID();
              const unit: EnterpriseUnit = {
                id: unitId,
                customerId,
                sourceLeadId: sourceId,
                saleObservation: detail.observation || "",
                pendingFollowUp: true,
                trainingRequired: true,
                name: detail.name,
                externalId: directSaleClientId(detail),
                city: existingCustomer?.city || "",
                state: existingCustomer?.state || "",
                contact: detail.name,
                phone: detail.phone || "",
                email: existingCustomer?.email || "",
                usageStatus: "Não iniciada",
                usagePercent: 0,
                lastAnalysis: "",
                implementationAt: detail.saleDate,
                notes: `Venda ${detail.saleId} · ${detail.saleDate}\nVendedor: ${detail.seller}\nOrigem: ${detail.origin}\nVersão: ${detail.version}\nProdutos: ${detail.products.map((product) => `${product.product} · ${product.plan} · ${product.quantity} × ${formatMoney(Math.round(product.unitValue * 100))}`).join("; ")}\nSubtotal: ${formatMoney(detail.subtotalCents)} · Desconto: ${formatMoney(detail.discountCents)} · Total: ${formatMoney(detail.totalCents)}`,
                status: "Não iniciada",
                active: true,
                features: detail.products.map((product) => ({
                  id: crypto.randomUUID(),
                  name: product.product,
                  category: product.plan || "Base",
                  status: "Contratada",
                  percentage: 0,
                  activatedAt: "",
                  updatedAt: at.slice(0, 10),
                  owner: detail.seller,
                  notes: `${product.quantity} unidade(s) · R$ ${product.unitValue}`,
                })),
              };
              const routed = await operate(
                {
                  action: "updateWorkItem",
                  id: targetNetwork.id,
                  version: targetNetwork.version,
                  title: targetNetwork.title,
                  owner: targetNetwork.owner,
                  customerName: targetNetwork.customer_name,
                  amountCents: targetNetwork.amount_cents,
                  description: JSON.stringify({
                    ...network,
                    units: [...network.units, unit],
                    history: [
                      ...network.history,
                      {
                        id: crypto.randomUUID(),
                        createdAt: at,
                        user: detail.seller,
                        type: "Venda direta",
                        unitId,
                        text: `Unidade ${detail.name} adicionada pela venda ${detail.saleId}, por ${detail.seller}. Total: ${formatMoney(detail.totalCents)}.`,
                      },
                    ],
                  }),
                },
                "Unidade encaminhada à rede estratégica.",
              );
              if (routed) {
                await operate(
                  {
                    action: "updateCustomer",
                    id: customerId,
                    strategic: true,
                    strategicNetworkId: targetNetwork.id,
                    status: "Cliente",
                    phone: detail.phone || undefined,
                    productVersion: detail.version,
                  },
                  "Cliente vinculado à rede.",
                );
                setCreating(false);
              }
              return;
            }
            const isLia = detail.followUpTrack === "lia";
            const journey = directSaleFollowup(
              detail,
              sourceId,
              new Date().toISOString(),
              crypto.randomUUID(),
            );
            const routed = await operate(
              {
                action: "createWorkItem",
                module: isLia ? "lia" : "cs",
                recordType: isLia
                  ? "Projeto LIA"
                  : detail.followUpTrack === "activation"
                    ? "Acompanhamento de ativação"
                    : "Acompanhamento de retenção",
                title: detail.name,
                customerId,
                customerName: detail.name,
                owner: isLia ? "Coordenação de LIA" : "Coordenação de CS",
                team: isLia
                  ? "LIA"
                  : detail.followUpTrack === "activation"
                    ? "Sucesso do Cliente · Ativação"
                    : "Sucesso do Cliente · Retenção",
                status: isLia ? "Validacao" : undefined,
                priority: "P3",
                amountCents: detail.totalCents,
                description: JSON.stringify(journey),
              },
              `Cliente direcionado para acompanhamento ${followUpTrackLabel(detail.followUpTrack)}.`,
            );
            if (routed) {
              await operate(
                {
                  action: "updateCustomer",
                  id: customerId,
                  status: "Cliente",
                  phone: detail.phone || undefined,
                  documentMasked: directSaleClientId(detail),
                  productVersion: detail.version,
                  owner: detail.seller,
                  csOwner: isLia ? "Coordenação de LIA" : "Coordenação de CS",
                  monthlyRevenueCents: detail.totalCents,
                },
                "Status do cliente atualizado.",
              );
              setCreating(false);
            }
          }}
        />
      )}
      {editing && (
        <DirectSaleModal
          flow={flow}
          catalogs={catalogs}
          items={items}
          currentUser={currentUser}
          busy={busy}
          sale={editing.detail}
          onClose={() => setEditing(null)}
          onSave={saveEditedSale}
        />
      )}
    </section>
  );
}

function DirectSaleModal({
  flow,
  catalogs,
  items,
  currentUser,
  busy,
  sale,
  onClose,
  onSave,
}: {
  flow: Exclude<CommercialFlow, "qualification">;
  catalogs: CustomerCatalogOption[];
  items: WorkItem[];
  currentUser: AppData["user"];
  busy: boolean;
  sale?: DirectSale;
  onClose: () => void;
  onSave: (detail: DirectSale) => Promise<void>;
}) {
  const today = new Date().toLocaleDateString("en-CA");
  const existingIds = items
    .map((item) => parseDirectSale(item.description)?.saleId ?? "")
    .filter(Boolean);
  const yearPrefix = String(new Date().getFullYear()).slice(-2);
  const yearNumbers = existingIds
    .filter((id) => id.startsWith(yearPrefix))
    .map((id) => Number(id.slice(2)))
    .filter(Number.isFinite);
  const saleId =
    sale?.saleId ??
    `${yearPrefix}${String(Math.max(0, ...yearNumbers) + 1).padStart(4, "0")}`;
  const origins = catalogs.filter(
    (entry) => entry.active && entry.catalog === "acquisitionChannel",
  );
  const productCatalogs = catalogs.filter(
    (entry) => entry.active && entry.catalog === "commercialProduct",
  );
  const versionOptions = [
    ...new Set(
      [
        ...catalogs
          .filter((entry) => entry.active && /version/i.test(entry.catalog))
          .map((entry) => entry.name),
        ...productCatalogs.flatMap((entry) =>
          (commercialDetails(entry.description).plans ?? [])
            .filter((plan) => plan.active)
            .map((plan) => plan.name),
        ),
      ].filter(Boolean),
    ),
  ];
  const [saleDate, setSaleDate] = useState(sale?.saleDate ?? today);
  const [name, setName] = useState(sale?.name ?? "");
  const [phone, setPhone] = useState(sale?.phone ?? "");
  const [observation, setObservation] = useState(sale?.observation ?? "");
  const [clientId, setClientId] = useState(
    sale ? directSaleClientId(sale) : "",
  );
  const [origin, setOrigin] = useState(sale?.origin ?? "");
  const [version, setVersion] = useState(sale?.version ?? "");
  const [productId, setProductId] = useState("");
  const [plan, setPlan] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [unitValue, setUnitValue] = useState(0);
  const [selectedProducts, setSelectedProducts] = useState<
    DirectSale["products"]
  >(sale?.products ?? []);
  const [discount, setDiscount] = useState((sale?.discountCents ?? 0) / 100);
  const [networkId, setNetworkId] = useState(sale?.networkId || "");
  const activeNetworks = items.filter((item) => {
    const network = parseEnterpriseNetwork(item.description);
    return network && !/inativ|suspens|cancel|conclu/i.test(network.status);
  });
  const [followUpTrack, setFollowUpTrack] = useState<FollowUpTrack>(
    sale?.followUpTrack ?? (flow === "retention" ? "retention" : "lia"),
  );
  const [liaPlan, setLiaPlan] = useState(liaContractedPlan(sale ?? {}));
  const selectedProduct = productCatalogs.find(
    (entry) => entry.id === productId,
  );
  const plans = (
    selectedProduct
      ? (commercialDetails(selectedProduct.description).plans ?? [])
      : []
  ).filter((entry) => entry.active);
  const subtotalCents = selectedProducts.reduce(
    (sum, entry) => sum + Math.round(entry.unitValue * entry.quantity * 100),
    0,
  );
  const discountCents = Math.min(
    subtotalCents,
    Math.max(0, Math.round(discount * 100)),
  );
  const totalCents = Math.max(0, subtotalCents - discountCents);
  const addProduct = () => {
    if (!selectedProduct) return;
    setSelectedProducts((current) => [
      ...current,
      { product: selectedProduct.name, plan, unitValue, quantity },
    ]);
    setProductId("");
    setPlan("");
    setQuantity(1);
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const effectiveProducts = selectedProducts.length
      ? selectedProducts
      : selectedProduct
        ? [{ product: selectedProduct.name, plan, unitValue, quantity }]
        : [];
    if (
      !name.trim() ||
      !origin ||
      !version ||
      !/^\d{6}$/.test(clientId) ||
      effectiveProducts.length === 0 ||
      (followUpTrack === "lia" && !liaPlan.trim())
    )
      return;
    const effectiveSubtotal = effectiveProducts.reduce(
      (sum, entry) => sum + Math.round(entry.unitValue * entry.quantity * 100),
      0,
    );
    const effectiveDiscount = Math.min(effectiveSubtotal, discountCents);
    const effectiveTotal = Math.max(0, effectiveSubtotal - effectiveDiscount);
    await onSave({
      kind: "directSale",
      flow,
      followUpTrack,
      liaPlan: followUpTrack === "lia" ? liaPlan : undefined,
      networkId,
      saleId,
      clientId: clientId.trim(),
      saleDate,
      name: name.trim(),
      phone: phone.trim(),
      observation: observation.trim(),
      origin,
      version,
      seller: sale?.seller || currentUser.displayName,
      products: effectiveProducts,
      subtotalCents: effectiveSubtotal,
      discountCents: effectiveDiscount,
      totalCents: effectiveTotal,
    });
  };
  return (
    <ModalShell
      title={sale ? "Editar venda direta" : "Adicionar venda direta"}
      subtitle={`${commercialFlowLabel(flow)} · ID ${saleId}${sale ? "" : " gerado automaticamente"}`}
      onClose={onClose}
    >
      <form className="form-grid direct-sale-form" onSubmit={submit}>
        <label>
          Data *
          <input
            type="date"
            required
            value={saleDate}
            onChange={(event) => setSaleDate(event.target.value)}
          />
        </label>
        <label>
          ID da venda
          <input readOnly value={saleId} />
        </label>
        <label>
          ID do cliente *
          <input
            name="clientId"
            required
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            value={clientId}
            onChange={(event) =>
              setClientId(event.target.value.replace(/\D/g, "").slice(0, 6))
            }
            placeholder="ID do cliente (6 dígitos)"
          />
        </label>
        <label>
          Nome *
          <input
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Nome do cliente ou empresa"
          />
        </label>
        <label>
          Telefone / WhatsApp
          <input
            name="phone"
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="(11) 99999-9999"
          />
        </label>
        <label>
          Origem *
          <select
            required
            value={origin}
            onChange={(event) => setOrigin(event.target.value)}
          >
            <option value="">Selecionar origem</option>
            {origins.map((entry) => (
              <option value={entry.name} key={entry.id}>
                {entry.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Versão *
          <select
            required
            value={version}
            onChange={(event) => setVersion(event.target.value)}
          >
            <option value="">Selecionar versão</option>
            {versionOptions.map((entry) => (
              <option key={entry}>{entry}</option>
            ))}
          </select>
        </label>
        <label className="wide direct-sale-routing">
          Tipo de acompanhamento *
          <select
            required
            value={followUpTrack}
            disabled={Boolean(sale)}
            onChange={(event) =>
              setFollowUpTrack(event.target.value as FollowUpTrack)
            }
          >
            <option value="activation">Acompanhamento Ativação</option>
            <option value="retention">Acompanhamento Retenção</option>
            <option value="lia">Acompanhamento LIA</option>
            <option value="enterprise">Contas estratégicas</option>
          </select>
          {followUpTrack === "enterprise" && (
            <select
              required
              disabled={Boolean(sale)}
              value={networkId}
              onChange={(event) => setNetworkId(event.target.value)}
            >
              <option value="">Selecionar rede ativa...</option>
              {activeNetworks.map((network) => (
                <option key={network.id} value={network.id}>
                  {network.title}
                </option>
              ))}
            </select>
          )}
          <small>
            {sale
              ? "O encaminhamento original é preservado durante a edição."
              : "Ao salvar, o cliente será encaminhado automaticamente para a fila selecionada."}
          </small>
        </label>
        {followUpTrack === "lia" && (
          <LiaPlanField
            catalogs={catalogs}
            value={liaPlan}
            onChange={setLiaPlan}
          />
        )}
        <fieldset className="wide direct-sale-products">
          <legend>Produtos da venda *</legend>
          <div className="direct-sale-product-picker">
            <label>
              Produto
              <select
                value={productId}
                onChange={(event) => {
                  setProductId(event.target.value);
                  setPlan("");
                  setUnitValue(0);
                }}
              >
                <option value="">Selecionar produto</option>
                {productCatalogs.map((entry) => (
                  <option value={entry.id} key={entry.id}>
                    {entry.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Plano / versão
              <select
                value={plan}
                onChange={(event) => {
                  setPlan(event.target.value);
                  setUnitValue(
                    (parseMoneyInput(
                      String(
                        plans.find((entry) => entry.name === event.target.value)
                          ?.value ?? "0",
                      ),
                    ) ?? 0) / 100,
                  );
                }}
                disabled={!selectedProduct}
              >
                <option value="">Sem plano</option>
                {plans.map((entry) => (
                  <option value={entry.name} key={entry.name}>
                    {entry.name} ·{" "}
                    {formatMoney(parseMoneyInput(String(entry.value)) ?? 0)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Valor unitário (R$)
              <MoneyInput
                key={`${productId}:${plan}`}
                value={unitValue}
                onValueChange={setUnitValue}
              />
            </label>
            <label>
              Qtd.
              <input
                type="number"
                min="1"
                value={quantity}
                onChange={(event) =>
                  setQuantity(Math.max(1, Number(event.target.value) || 1))
                }
              />
            </label>
            <button
              type="button"
              className="secondary-button"
              disabled={!selectedProduct}
              onClick={(event) => {
                const invalid = event.currentTarget
                  .closest("fieldset")
                  ?.querySelector<HTMLInputElement>("input:invalid");
                if (invalid) {
                  invalid.reportValidity();
                  return;
                }
                addProduct();
              }}
            >
              <Plus size={15} /> Adicionar
            </button>
          </div>
          <div className="direct-sale-selected-products">
            {selectedProducts.length === 0 ? (
              <p>Adicione um ou mais produtos para calcular o valor.</p>
            ) : (
              selectedProducts.map((entry, index) => (
                <article key={`${entry.product}-${entry.plan}-${index}`}>
                  <span>
                    <strong>{entry.product}</strong>
                    <small>
                      {entry.plan || "Sem plano"} · {entry.quantity} un.
                    </small>
                  </span>
                  <MoneyInput
                    aria-label={`Valor de ${entry.product}`}
                    value={entry.unitValue}
                    onValueChange={(unitValue) =>
                      setSelectedProducts((current) =>
                        current.map((product, productIndex) =>
                          productIndex === index
                            ? { ...product, unitValue }
                            : product,
                        ),
                      )
                    }
                  />
                  <b>
                    {formatMoney(
                      Math.round(entry.unitValue * entry.quantity * 100),
                    )}
                  </b>
                  <button
                    type="button"
                    aria-label="Remover produto"
                    onClick={() =>
                      setSelectedProducts((current) =>
                        current.filter(
                          (_, currentIndex) => currentIndex !== index,
                        ),
                      )
                    }
                  >
                    <Trash2 size={15} />
                  </button>
                </article>
              ))
            )}
          </div>
        </fieldset>
        <label>
          Subtotal
          <input readOnly value={formatMoney(subtotalCents)} />
        </label>
        <label>
          Desconto (R$)
          <MoneyInput
            value={discount}
            onValueChange={setDiscount}
            placeholder="0,00"
          />
        </label>
        <div className="direct-sale-final-value wide">
          <span>Valor final da venda</span>
          <strong>{formatMoney(totalCents)}</strong>
          <small>
            {discountCents > 0
              ? `${formatMoney(discountCents)} de desconto aplicado`
              : "Sem desconto aplicado"}
          </small>
        </div>
        <label className="wide">
          Observação
          <textarea
            name="observation"
            value={observation}
            onChange={(event) => setObservation(event.target.value)}
            rows={4}
            placeholder="Informações importantes para o acompanhamento do cliente"
          />
          <small>
            Esta informação aparecerá no card do acompanhamento de destino.
          </small>
        </label>
        <div className="form-actions wide">
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button
            className="primary-button"
            type="submit"
            disabled={
              busy ||
              !name.trim() ||
              !origin ||
              !version ||
              !/^\d{6}$/.test(clientId) ||
              (selectedProducts.length === 0 && !selectedProduct)
            }
          >
            <Save size={16} />{" "}
            {busy
              ? "Salvando..."
              : sale
                ? "Salvar alterações"
                : "Salvar venda direta"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function CommercialLeadCard({
  item,
  stages,
  reminders,
  now,
  canEdit,
  canDelete,
  onOpen,
  onEdit,
  onDelete,
  onDragStart,
  onDragEnd,
}: {
  item: WorkItem;
  stages: CrmActivityStage[];
  reminders: ScheduledReminder[];
  now: number;
  canEdit: boolean;
  canDelete: boolean;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onDragStart: (event: React.DragEvent<HTMLElement>) => void;
  onDragEnd: () => void;
}) {
  const lead = parseCommercialLead(item.description);
  if (commercialFlowFromRecordType(item.record_type) === "crm") {
    const customer =
      lead?.customer || item.customer_name || "Lead sem cliente vinculado";
    const score = Math.max(0, Math.min(5, lead?.score ?? 0));
    return (
      <article
        className="commercial-lead-card commercial-card-with-actions"
        data-reminder-entity-id={item.id}
        data-reminder-client-id={lead?.clientId}
        data-reminder-customer-name={
          lead?.customer || item.customer_name || item.title
        }
        draggable={canEdit}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      >
        <div
          className="commercial-card-open"
          role="button"
          tabIndex={0}
          onClick={onOpen}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") onOpen();
          }}
        >
          <span className="commercial-card-top">
            <b>
              {item.title
                .split(" ")
                .slice(0, 2)
                .map((part) => part[0])
                .join("")
                .toUpperCase()}
            </b>
            <span className="commercial-card-heading">
              <strong>{item.title}</strong>
              <small>{customer}</small>
            </span>
            <i aria-label={`Lead score ${score} de 5`}>
              {score > 0 ? "★".repeat(score) : "☆"}
            </i>
          </span>
          <span className="commercial-card-context">
            <BriefcaseBusiness size={14} />
            {customer}
          </span>
          <span className="commercial-card-follow">
            <Clock3 size={14} />
            {lead?.follows.length ? (
              `${lead.follows.length} follow-up(s) registrado(s)`
            ) : (
              <PhoneLink phone={lead?.phone} />
            )}
          </span>
          {lead?.labels.length ? (
            <span className="commercial-card-labels">
              {lead.labels.map((label) => (
                <em
                  key={label}
                  style={
                    {
                      "--label-color": commercialLabelColor(label),
                    } as CSSProperties
                  }
                >
                  {label}
                </em>
              ))}
            </span>
          ) : null}
          <CrmCardActivity
            item={item}
            lead={lead}
            stages={stages}
            reminders={reminders}
            now={now}
          />
          <footer>
            <span>{lead?.temperature || "Sem temperatura"}</span>
            <b>
              <small>Valor estimado</small>
              {commercialAmountCents(item) > 0
                ? formatMoney(commercialAmountCents(item))
                : "—"}
            </b>
          </footer>
        </div>
        {(canEdit || canDelete) && (
          <span className="card-inline-actions">
            {canEdit && (
              <button
                type="button"
                onClick={onEdit}
                title="Editar lead"
                aria-label="Editar lead"
              >
                <Pencil size={14} />
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                className="delete"
                onClick={onDelete}
                title="Excluir lead"
                aria-label="Excluir lead"
              >
                <Trash2 size={14} />
              </button>
            )}
          </span>
        )}
      </article>
    );
  }
  return (
    <article
      className="commercial-lead-card crm-compact-card"
      data-reminder-entity-id={item.id}
      data-reminder-client-id={lead?.clientId}
      data-reminder-customer-name={
        lead?.customer || item.customer_name || item.title
      }
      draggable={canEdit}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    >
      <div
        className="crm-compact-card-open"
        role="button"
        tabIndex={0}
        onClick={onOpen}
        onKeyDown={(event) => {
          if (
            event.target === event.currentTarget &&
            (event.key === "Enter" || event.key === " ")
          ) {
            event.preventDefault();
            onOpen();
          }
        }}
      >
        <strong className="crm-compact-name">{item.title}</strong>
        <span className="crm-compact-days">
          <Clock3 size={14} />
          {showsLastInteractionDate(item, lead, stages)
            ? `Última interação: ${crmLastInteractionDate(item, lead, now)}`
            : `${crmInactivityDays(item, lead, stages, now)} dia(s) sem interação`}
        </span>
        <div className="crm-compact-value">
          <span>{lead?.temperature || "Sem temperatura"}</span>
          <strong>
            {commercialAmountCents(item)
              ? formatMoney(commercialAmountCents(item))
              : "—"}
          </strong>
        </div>
        {!!lead?.labels.length && (
          <span className="commercial-card-labels">
            {lead.labels.map((label) => (
              <em
                key={label}
                style={
                  {
                    "--label-color": commercialLabelColor(label),
                  } as CSSProperties
                }
              >
                {label}
              </em>
            ))}
          </span>
        )}
      </div>
    </article>
  );
}

function CommercialLeadList({
  leads,
  stages,
  remindersByLead,
  now,
  canEdit,
  onOpen,
  onEdit,
  onDelete,
}: {
  leads: WorkItem[];
  stages: CrmActivityStage[];
  remindersByLead: Map<string, ScheduledReminder[]>;
  now: number;
  canEdit: boolean;
  onOpen: (item: WorkItem) => void;
  onEdit: (item: WorkItem) => void;
  onDelete: (item: WorkItem) => void;
}) {
  return (
    <div className="table-card commercial-lead-list">
      <div className="data-table work-table">
        <div className="table-row table-head">
          <span>Lead</span>
          <span>Etapa</span>
          <span>Responsável</span>
          <span>Interações</span>
          <span>Valor</span>
        </div>
        {leads.length === 0 ? (
          <EmptyState text="Nenhum lead encontrado." />
        ) : (
          <>
            <PaginatedItems label="registros">
              {leads.map((item) => {
                const lead = parseCommercialLead(item.description);
                return (
                  <div
                    data-reminder-entity-id={item.id}
                    data-reminder-client-id={
                      lead?.clientId || lead?.onboarding?.clientId
                    }
                    data-reminder-customer-name={
                      lead?.customer || item.customer_name || item.title
                    }
                    className="commercial-list-row"
                    key={item.id}
                  >
                    <button className="table-row" onClick={() => onOpen(item)}>
                      <span>
                        <b className="commercial-list-avatar">
                          {item.title
                            .split(" ")
                            .slice(0, 2)
                            .map((part) => part[0])
                            .join("")
                            .toUpperCase()}
                        </b>
                        <span>
                          <strong>{item.title}</strong>
                          <small>
                            {lead?.customer ||
                              item.customer_name ||
                              "Sem cliente vinculado"}
                          </small>
                        </span>
                      </span>
                      <span>
                        <b className="status-pill neutral">
                          {lead?.stage || "Sem etapa"}
                        </b>
                      </span>
                      <span>{item.owner || "Não atribuído"}</span>
                      <span>
                        <small>
                          {(lead?.follows.length ?? 0) +
                            (lead?.comments.length ?? 0)}{" "}
                          registro(s)
                        </small>
                        <CrmCardActivity
                          item={item}
                          lead={lead}
                          stages={stages}
                          reminders={remindersByLead.get(item.id) ?? []}
                          now={now}
                        />
                      </span>
                      <span>
                        {commercialAmountCents(item)
                          ? formatMoney(commercialAmountCents(item))
                          : "—"}
                        <ChevronRight size={16} />
                      </span>
                    </button>
                    {canEdit && (
                      <span className="card-inline-actions">
                        <button
                          type="button"
                          title="Editar cliente"
                          onClick={() => onEdit(item)}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className="delete"
                          title="Excluir cliente"
                          onClick={() => onDelete(item)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </span>
                    )}
                  </div>
                );
              })}
            </PaginatedItems>
          </>
        )}
      </div>
    </div>
  );
}

function RetentionLeadCard({
  item,
  stages,
  reminders,
  now,
  statuses,
  canEdit,
  canDelete,
  onOpen,
  onEdit,
  onDelete,
  onStatusChange,
  onDragStart,
  onDragEnd,
}: {
  item: WorkItem;
  stages: CrmActivityStage[];
  reminders: ScheduledReminder[];
  now: number;
  statuses: CustomerCatalogOption[];
  canEdit: boolean;
  canDelete: boolean;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onStatusChange: (status: string) => void;
  onDragStart: (event: React.DragEvent<HTMLElement>) => void;
  onDragEnd: () => void;
}) {
  const lead = parseCommercialLead(item.description);
  const temperature = lead?.temperature || "Frio";
  const status = lead?.retentionStatus || "";
  const statusColor =
    commercialDetails(
      statuses.find((entry) => entry.name === status)?.description ?? "",
    ).color || "var(--muted)";
  return (
    <article
      className="retention-lead-card"
      data-reminder-entity-id={item.id}
      data-reminder-client-id={lead?.clientId}
      data-reminder-customer-name={lead?.customer || item.title}
      draggable={canEdit}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      style={{ "--retention-status-color": statusColor } as CSSProperties}
    >
      <div
        className="retention-card-main"
        role="button"
        tabIndex={0}
        onClick={onOpen}
        onKeyDown={(event) => {
          if (
            event.target === event.currentTarget &&
            (event.key === "Enter" || event.key === " ")
          ) {
            event.preventDefault();
            onOpen();
          }
        }}
      >
        <div className="retention-card-head">
          <strong>#{lead?.clientId || item.title}</strong>
          <span
            className="retention-card-status"
            onClick={(event) => event.stopPropagation()}
          >
            <i />
            <select
              aria-label={`Status de ${lead?.customer || item.title}`}
              value={status}
              disabled={!canEdit}
              onChange={(event) => onStatusChange(event.target.value)}
            >
              <option value="">Status</option>
              {status && !statuses.some((entry) => entry.name === status) && (
                <option value={status}>{status}</option>
              )}
              {statuses.map((entry) => (
                <option key={entry.id} value={entry.name}>
                  {entry.name}
                </option>
              ))}
            </select>
          </span>
        </div>
        <span
          className="retention-card-company"
          title={lead?.customer || item.title}
        >
          {lead?.customer || item.title}
        </span>
        <span className="retention-card-phone">
          <PhoneLink phone={lead?.phone || "WhatsApp não informado"} />
        </span>
        <div className="retention-card-meta">
          <span>{lead?.version || "Sem versão"}</span>
          <span
            className={`retention-temperature ${temperature.toLocaleLowerCase("pt-BR")}`}
          >
            <i />
            {temperature}
          </span>
        </div>
        <small className="retention-card-owner">
          <UserRound size={12} />
          {crmResponsible(item) || "Sem responsável"}
        </small>
        <CrmCardActivity
          item={item}
          lead={lead}
          stages={stages}
          reminders={reminders}
          now={now}
        />
      </div>
      {(canEdit || canDelete) && (
        <div className="retention-card-actions">
          {canEdit && (
            <button
              type="button"
              onClick={onEdit}
              title="Editar cliente"
              aria-label="Editar cliente"
            >
              <Pencil size={13} />
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              onClick={onDelete}
              title="Excluir cliente"
              aria-label="Excluir cliente"
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>
      )}
    </article>
  );
}

function RetentionLeadModal({
  funnel,
  details,
  catalogs,
  employees,
  currentUser,
  busy,
  onClose,
  onSave,
}: {
  funnel: CustomerCatalogOption;
  details: CommercialDetails;
  catalogs: CustomerCatalogOption[];
  employees: AssignmentEmployee[];
  currentUser: AppData["user"];
  busy: boolean;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>) => void;
}) {
  const stages = details.stages?.filter((entry) => entry.name.trim()) ?? [];
  const versions = catalogs.filter(
    (entry) => entry.catalog === "retentionVersion" && entry.active,
  );
  const responsible =
    employees.find(
      (entry) =>
        entry.active &&
        entry.email.toLocaleLowerCase() ===
          currentUser.email.toLocaleLowerCase(),
    )?.displayName || currentUser.displayName;
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const company = String(form.get("company") ?? "").trim();
    const owner = responsible;
    const lead: CommercialLead = {
      kind: "commercialLead",
      clientId: String(form.get("clientId") ?? "").trim(),
      customer: company,
      entryDate: String(form.get("entryDate") ?? ""),
      version: String(form.get("version") ?? "").trim(),
      phone: String(form.get("phone") ?? "").trim(),
      seller: owner,
      source: "CRM Retenção",
      funnel: funnel.name,
      stage: stages[0]?.name ?? "",
      temperature: "",
      labels: [],
      products: [],
      score: 0,
      follows: [],
      comments: [],
      retentionStatus: "",
      retentionMarks: [],
    };
    onSave({
      title: company,
      customerName: company,
      owner,
      team: "CRM Retenção",
      priority: "P3",
      amountCents: 0,
      description: JSON.stringify(lead),
    });
  };
  return (
    <ModalShell
      title="Adicionar cliente · CRM Retenção"
      subtitle="Informe os dados para iniciar a tratativa no funil."
      onClose={onClose}
    >
      <form className="form-grid retention-lead-form" onSubmit={submit}>
        <label>
          ID *
          <input
            name="clientId"
            required
            inputMode="numeric"
            maxLength={6}
            pattern="[0-9]{6}"
            placeholder="ID do cliente"
            autoFocus
          />
        </label>
        <label>
          Data de cadastro *
          <input
            name="entryDate"
            type="date"
            required
            defaultValue={new Date().toLocaleDateString("en-CA")}
          />
        </label>
        <label className="wide">
          Razão social *
          <input
            name="company"
            required
            placeholder="Nome da empresa / cliente"
          />
        </label>
        <label>
          Versão *
          {versions.length ? (
            <select name="version" required defaultValue="">
              <option value="">Selecionar versão</option>
              {versions.map((entry) => (
                <option key={entry.id}>{entry.name}</option>
              ))}
            </select>
          ) : (
            <input name="version" required placeholder="Ex.: Essencial" />
          )}
        </label>
        <label>
          WhatsApp *
          <PhoneInput
            name="phone"
            required
            type="tel"
            placeholder="(00) 00000-0000"
          />
        </label>
        <label className="wide">
          Responsável
          <input readOnly value={responsible} />
          <small>
            Preenchido automaticamente pelo colaborador vinculado ao acesso.
          </small>
        </label>
        <div className="form-actions wide">
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="primary-button" type="submit" disabled={busy}>
            <Save size={16} /> Cadastrar cliente
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

type RetentionBulkRow = {
  key: string;
  clientId: string;
  company: string;
  entryDate: string;
  version: string;
  phone: string;
};
const makeRetentionBulkRow = (): RetentionBulkRow => ({
  key: crypto.randomUUID(),
  clientId: "",
  company: "",
  entryDate: new Date().toLocaleDateString("en-CA"),
  version: "",
  phone: "",
});

function RetentionBulkModal({
  funnel,
  stages,
  employees,
  currentUser,
  catalogs,
  busy,
  onClose,
  onCreate,
}: {
  funnel: CustomerCatalogOption;
  stages: NonNullable<CommercialDetails["stages"]>;
  employees: AssignmentEmployee[];
  currentUser: AppData["user"];
  catalogs: CustomerCatalogOption[];
  busy: boolean;
  onClose: () => void;
  onCreate: (payload: Record<string, unknown>) => Promise<boolean>;
}) {
  const [rows, setRows] = useState<RetentionBulkRow[]>([
    makeRetentionBulkRow(),
  ]);
  const [error, setError] = useState("");
  const [processed, setProcessed] = useState(0);
  const [sending, setSending] = useState(false);
  const responsible =
    employees.find(
      (entry) =>
        entry.active &&
        entry.email.toLocaleLowerCase() ===
          currentUser.email.toLocaleLowerCase(),
    )?.displayName || currentUser.displayName;
  const versions = catalogs
    .filter((entry) => entry.catalog === "retentionVersion" && entry.active)
    .map((entry) => entry.name);
  const update = (key: string, patch: Partial<RetentionBulkRow>) => {
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
    setError("");
  };
  const ready = rows.filter(
    (row) =>
      /^\d{6}$/.test(row.clientId) &&
      row.company.trim() &&
      row.entryDate &&
      row.version &&
      row.phone.trim(),
  );
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!rows.length || rows.length > 500 || ready.length !== rows.length) {
      setError(
        "Preencha ID de 6 dígitos, razão social, data, versão e WhatsApp em todos os clientes.",
      );
      return;
    }
    const ids = rows.map((row) => row.clientId);
    if (new Set(ids).size !== ids.length) {
      setError(
        "Existem IDs repetidos na lista. Cada cliente deve aparecer apenas uma vez.",
      );
      return;
    }
    setSending(true);
    setProcessed(0);
    setError("");
    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index];
      const lead: CommercialLead = {
        kind: "commercialLead",
        clientId: row.clientId,
        customer: row.company.trim(),
        entryDate: row.entryDate,
        version: row.version,
        phone: row.phone.trim(),
        seller: responsible,
        source: "CRM Retenção",
        funnel: funnel.name,
        stage: stages[0]?.name ?? defaultRetentionStages[0].name,
        temperature: "",
        labels: [],
        products: [],
        score: 0,
        follows: [],
        comments: [],
        retentionStatus: "",
        retentionMarks: [],
      };
      const saved = await onCreate({
        title: row.company.trim(),
        customerName: row.company.trim(),
        owner: responsible,
        team: "CRM Retenção",
        priority: "P3",
        amountCents: 0,
        description: JSON.stringify(lead),
      });
      if (!saved) {
        setRows((current) => current.slice(index));
        setError(
          `${index} cliente(s) foram salvos. Corrija os registros restantes e tente novamente.`,
        );
        setSending(false);
        setProcessed(0);
        return;
      }
      setProcessed(index + 1);
    }
    setSending(false);
    onClose();
  };
  return (
    <ModalShell
      className="retention-bulk-modal"
      title="Inserção em massa · CRM Retenção"
      subtitle="Adicione cada cliente em uma linha e use o botão + para incluir novos registros."
      onClose={onClose}
    >
      <form
        className="retention-bulk-form"
        onSubmit={(event) => {
          void submit(event).catch((cause: unknown) => {
            setError(
              cause instanceof Error
                ? cause.message
                : "Não foi possível salvar os clientes.",
            );
            setSending(false);
          });
        }}
      >
        <div className="retention-bulk-scroll">
          {rows.map((row, index) => (
            <article className="retention-bulk-row" key={row.key}>
              <header>
                <b>Cliente #{index + 1}</b>
                {rows.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setRows((current) =>
                        current.filter((entry) => entry.key !== row.key),
                      )
                    }
                    aria-label={`Remover cliente ${index + 1}`}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </header>
              <div>
                <label>
                  ID *
                  <input
                    required
                    inputMode="numeric"
                    maxLength={6}
                    pattern="[0-9]{6}"
                    value={row.clientId}
                    onChange={(event) =>
                      update(row.key, {
                        clientId: event.target.value
                          .replace(/\D/g, "")
                          .slice(0, 6),
                      })
                    }
                    placeholder="000000"
                  />
                </label>
                <label className="company">
                  Razão social *
                  <input
                    required
                    value={row.company}
                    onChange={(event) =>
                      update(row.key, { company: event.target.value })
                    }
                    placeholder="Nome da empresa / cliente"
                  />
                </label>
                <label>
                  Data de cadastro *
                  <input
                    required
                    type="date"
                    value={row.entryDate}
                    onChange={(event) =>
                      update(row.key, { entryDate: event.target.value })
                    }
                  />
                </label>
                <label>
                  Versão *
                  {versions.length ? (
                    <select
                      required
                      value={row.version}
                      onChange={(event) =>
                        update(row.key, { version: event.target.value })
                      }
                    >
                      <option value="">Selecionar</option>
                      {versions.map((entry) => (
                        <option key={entry}>{entry}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      required
                      value={row.version}
                      onChange={(event) =>
                        update(row.key, { version: event.target.value })
                      }
                      placeholder="Ex.: Essencial"
                    />
                  )}
                </label>
                <label>
                  WhatsApp *
                  <PhoneInput
                    required
                    type="tel"
                    value={row.phone}
                    onChange={(event) =>
                      update(row.key, { phone: event.target.value })
                    }
                    placeholder="(00) 00000-0000"
                  />
                </label>
                <label>
                  Responsável
                  <input readOnly value={responsible} />
                </label>
              </div>
            </article>
          ))}
          <button
            className="retention-add-entry"
            type="button"
            disabled={rows.length >= 500 || sending}
            onClick={() =>
              setRows((current) => [...current, makeRetentionBulkRow()])
            }
          >
            <Plus size={17} /> Adicionar outro cliente
          </button>
        </div>
        {error && (
          <p role="alert" className="retention-bulk-error">
            {error}
          </p>
        )}
        <footer className="retention-bulk-footer">
          <span>
            <strong>{ready.length}</strong> de {rows.length} pronto(s) para
            envio
          </span>
          <div>
            <button type="button" onClick={onClose}>
              Cancelar
            </button>
            <button
              className="primary-button"
              disabled={busy || sending || ready.length !== rows.length}
            >
              <Save size={15} />
              {sending
                ? `Salvando ${processed} de ${rows.length}...`
                : `Criar ${rows.length} cliente(s)`}
            </button>
          </div>
        </footer>
      </form>
    </ModalShell>
  );
}

// Primeiro dia útil (sem fim de semana nem feriado) a partir da data informada.
function firstBusinessScheduleDate(from: string) {
  const date = new Date(`${from}T12:00:00Z`);
  for (let guard = 0; guard < 14; guard++) {
    const value = date.toISOString().slice(0, 10);
    const weekday = date.getUTCDay();
    if (weekday >= 1 && weekday <= 5 && !isBrazilianHoliday(value))
      return value;
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return from;
}

function CommercialLeadModal({
  flow,
  catalogs,
  funnel,
  details,
  sellers,
  existingCustomerNames,
  initialItem,
  busy,
  onClose,
  onSave,
}: {
  flow: CommercialFlow;
  catalogs: CustomerCatalogOption[];
  funnel: CustomerCatalogOption;
  details: CommercialDetails;
  sellers: CommercialSeller[];
  existingCustomerNames: string[];
  initialItem?: WorkItem;
  busy: boolean;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>) => void;
}) {
  const initialLead = initialItem
    ? parseCommercialLead(initialItem.description)
    : null;
  const [selectedLabels, setSelectedLabels] = useState(
    initialLead?.labels || [],
  );
  const [labelPicker, setLabelPicker] = useState(false);
  const labels = catalogs.filter(
    (entry) => entry.active && entry.catalog === "commercialLabel",
  );
  const products = catalogs.filter(
    (entry) => entry.active && entry.catalog === "commercialProduct",
  );
  const channels = catalogs.filter(
    (entry) => entry.active && entry.catalog === "acquisitionChannel",
  );
  const temperatures = catalogs.filter(
    (entry) => entry.active && entry.catalog === "temperature",
  );
  const stages = details.stages?.filter((entry) => entry.name.trim()) ?? [];
  const [score, setScore] = useState(initialLead?.score || 0);
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [plan, setPlan] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [unitValue, setUnitValue] = useState(0);
  const [selectedProducts, setSelectedProducts] = useState<
    Array<{ product: string; plan: string; value: number; quantity: number }>
  >(initialLead?.products || []);
  const [validationError, setValidationError] = useState("");
  const product = products.find((entry) => entry.id === productId);
  const plans =
    commercialDetails(product?.description ?? "").plans?.filter(
      (entry) => entry.active,
    ) ?? [];
  const total = selectedProducts.reduce(
    (sum, entry) => sum + entry.value * entry.quantity,
    0,
  );
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const customer = String(form.get("customer") ?? "").trim();
    if (
      !initialItem &&
      customer &&
      existingCustomerNames.includes(customer.toLocaleLowerCase("pt-BR"))
    ) {
      setValidationError("Este cliente já possui uma oportunidade cadastrada.");
      return;
    }
    const effectiveProducts = initialItem
      ? selectedProducts
      : selectedProducts.length
        ? selectedProducts
        : product
          ? [{ product: product.name, plan, value: unitValue, quantity }]
          : [];
    const effectiveTotal = effectiveProducts.reduce(
      (sum, entry) => sum + entry.value * entry.quantity,
      0,
    );
    const payload: CommercialLead = {
      ...initialLead,
      kind: "commercialLead",
      phone: String(form.get("phone") ?? ""),
      source: String(form.get("source") ?? ""),
      seller: String(form.get("owner") ?? ""),
      funnel: funnel.name,
      stage: String(form.get("stage") ?? ""),
      temperature: String(form.get("temperature") ?? ""),
      labels: selectedLabels,
      products: effectiveProducts,
      score,
      entryDate: String(form.get("entryDate") ?? ""),
      customer,
      follows: initialLead?.follows || [],
      comments: initialLead?.comments || [],
    };
    onSave({
      title: String(form.get("name") ?? ""),
      customerName: payload.customer,
      owner: payload.seller,
      team: initialItem?.team || "Comercial",
      priority: initialItem?.priority || "P3",
      amountCents: Math.round(effectiveTotal * 100),
      description: JSON.stringify(payload),
    });
  };
  return (
    <ModalShell
      title={initialItem ? "Editar lead" : "Novo lead"}
      eyebrow={initialItem ? "EDITAR LEAD" : "NOVO LEAD"}
      className={`crm-lead-form-modal ${flow === "crm" ? "commercial-original-layout" : ""}`}
      subtitle={
        initialItem
          ? "Atualize os dados da oportunidade, mantendo o histórico."
          : `Inclua a oportunidade no funil de ${commercialFlowLabel(flow)}.`
      }
      onClose={onClose}
    >
      <form className="form-grid commercial-lead-form" onSubmit={submit}>
        <label className="wide">
          Nome *
          <input
            name="name"
            required
            autoFocus
            defaultValue={initialItem?.title}
            placeholder="Nome do lead"
          />
        </label>
        <label className="wide">
          Telefone *
          <PhoneInput
            name="phone"
            required
            defaultValue={initialLead?.phone}
            placeholder="(11) 99999-9999"
          />
        </label>
        <label>
          Cliente / empresa
          <input
            name="customer"
            defaultValue={initialLead?.customer}
            onChange={() => setValidationError("")}
            placeholder="Nome do cliente ou empresa"
          />
        </label>
        <label>
          Origem *
          <select
            name="source"
            defaultValue={initialLead?.source || ""}
            required={channels.length > 0}
          >
            <option value="">Selecionar</option>
            {initialLead?.source &&
              !channels.some((entry) => entry.name === initialLead.source) && (
                <option>{initialLead.source}</option>
              )}
            {channels.map((entry) => (
              <option key={entry.id}>{entry.name}</option>
            ))}
          </select>
        </label>
        {validationError && (
          <small className="field-validation-error wide">
            {validationError}
          </small>
        )}
        <label>
          Vendedor
          <SearchablePeopleSelect
            searchLabel="Vendedor"
            name="owner"
            defaultValue={initialLead?.seller || initialItem?.owner || ""}
          >
            <option value="">Selecionar</option>
            {initialItem &&
              (initialLead?.seller || initialItem.owner) &&
              !sellers.some(
                (entry) =>
                  entry.displayName ===
                  (initialLead?.seller || initialItem.owner),
              ) && <option>{initialLead?.seller || initialItem.owner}</option>}
            {sellers.map((entry) => (
              <option key={entry.id}>{entry.displayName}</option>
            ))}
          </SearchablePeopleSelect>
          {!sellers.length && (
            <small>
              Nenhum colaborador ativo vinculado ao setor Comercial.
            </small>
          )}
        </label>
        <label>
          {initialItem ? "Etapa" : "Etapa inicial"}
          <select name="stage" required defaultValue={initialLead?.stage}>
            {initialLead?.stage &&
              !stages.some((entry) => entry.name === initialLead.stage) && (
                <option>{initialLead.stage}</option>
              )}
            {stages.map((entry) => (
              <option key={entry.name}>{entry.name}</option>
            ))}
          </select>
        </label>
        <label>
          Temperatura
          <select
            name="temperature"
            defaultValue={initialLead?.temperature || ""}
          >
            <option value="">Selecionar</option>
            {temperatures.map((entry) => (
              <option key={entry.id}>{entry.name}</option>
            ))}
          </select>
        </label>
        <label>
          Data de entrada
          <input
            name="entryDate"
            type="date"
            defaultValue={
              initialLead?.entryDate || new Date().toISOString().slice(0, 10)
            }
          />
        </label>
        <fieldset className="wide commercial-products">
          <legend>Produtos do lead</legend>
          {selectedProducts.length === 0 && (
            <p>Nenhum produto vinculado ao lead ainda.</p>
          )}
          {selectedProducts.map((entry, index) => (
            <div key={`${entry.product}-${index}`}>
              <span>
                <strong>{entry.product}</strong>
                <small>
                  {entry.plan || "Plano não definido"} · {entry.quantity} un.
                </small>
              </span>
              <label className="commercial-product-value">
                Valor (R$)
                <MoneyInput
                  aria-label={`Valor de ${entry.product}`}
                  value={entry.value}
                  onValueChange={(value) =>
                    setSelectedProducts((current) =>
                      current.map((product, productIndex) =>
                        productIndex === index
                          ? { ...product, value }
                          : product,
                      ),
                    )
                  }
                />
              </label>
              <input
                aria-label={`Quantidade de ${entry.product}`}
                type="number"
                min="1"
                value={entry.quantity}
                onChange={(event) =>
                  setSelectedProducts((current) =>
                    current.map((product, i) =>
                      i === index
                        ? {
                            ...product,
                            quantity: Math.max(
                              1,
                              Number(event.target.value) || 1,
                            ),
                          }
                        : product,
                    ),
                  )
                }
              />
              <b>
                {formatMoney(Math.round(entry.value * entry.quantity * 100))}
              </b>
              <button
                type="button"
                onClick={() =>
                  setSelectedProducts((current) =>
                    current.filter((_, currentIndex) => currentIndex !== index),
                  )
                }
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
          <section>
            <select
              value={productId}
              onChange={(event) => {
                setProductId(event.target.value);
                setPlan("");
                setUnitValue(0);
              }}
            >
              <option value="">Produto</option>
              {products.map((entry) => (
                <option value={entry.id} key={entry.id}>
                  {entry.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Plano"
              value={plan}
              onChange={(event) => {
                setPlan(event.target.value);
                setUnitValue(
                  (parseMoneyInput(
                    String(
                      plans.find((entry) => entry.name === event.target.value)
                        ?.value ?? "0",
                    ),
                  ) ?? 0) / 100,
                );
              }}
            >
              <option value="">Plano</option>
              {plans.map((entry) => (
                <option key={entry.name} value={entry.name}>
                  {entry.name} ·{" "}
                  {formatMoney(parseMoneyInput(String(entry.value)) ?? 0)}
                </option>
              ))}
            </select>
            <label className="commercial-product-value">
              Valor (R$)
              <MoneyInput
                key={`${productId}:${plan}`}
                value={unitValue}
                onValueChange={setUnitValue}
              />
            </label>
            <input
              value={quantity}
              type="number"
              min="1"
              aria-label="Quantidade"
              onChange={(event) =>
                setQuantity(Math.max(1, Number(event.target.value) || 1))
              }
            />
            <button
              type="button"
              disabled={!product}
              onClick={(event) => {
                const invalid = event.currentTarget
                  .closest("fieldset")
                  ?.querySelector<HTMLInputElement>("input:invalid");
                if (invalid) {
                  invalid.reportValidity();
                  return;
                }
                setSelectedProducts((current) => [
                  ...current,
                  {
                    product: product?.name ?? "",
                    plan,
                    value: unitValue,
                    quantity,
                  },
                ]);
              }}
            >
              Adicionar
            </button>
          </section>
          {total > 0 && (
            <footer>
              Total: <b>{formatMoney(Math.round(total * 100))}</b>
            </footer>
          )}
        </fieldset>
        <fieldset className="wide lead-score">
          <legend>Lead score</legend>
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              type="button"
              className={value <= score ? "selected" : ""}
              key={value}
              onClick={() => setScore(value)}
              aria-label={`${value} estrelas`}
            >
              ★
            </button>
          ))}
        </fieldset>
        <fieldset className="wide lead-edit-labels">
          <legend>Etiquetas</legend>
          <button
            type="button"
            className="secondary-button"
            onClick={() => setLabelPicker(true)}
          >
            Selecionar etiquetas
          </button>
          <div className="selected-label-list">
            {selectedLabels.map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>
        </fieldset>
        <div className="form-actions wide">
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="primary-button" disabled={busy} type="submit">
            <Save size={16} />{" "}
            {busy
              ? "Salvando..."
              : initialItem
                ? "Salvar alterações"
                : "Criar lead"}
          </button>
        </div>
      </form>
      {labelPicker && (
        <LeadLabelPicker
          selected={selectedLabels}
          labels={labels}
          busy={busy}
          onClose={() => setLabelPicker(false)}
          onChange={(next) => {
            setSelectedLabels(next);
            setLabelPicker(false);
          }}
        />
      )}
    </ModalShell>
  );
}

function LeadLabelPicker({
  selected,
  labels,
  busy,
  onClose,
  onChange,
}: {
  selected: string[];
  labels: CustomerCatalogOption[];
  busy: boolean;
  onClose: () => void;
  onChange: (labels: string[]) => void;
}) {
  const [values, setValues] = useState(selected);
  const toggle = (label: string) =>
    setValues((current) =>
      current.includes(label)
        ? current.filter((entry) => entry !== label)
        : [...current, label],
    );
  return (
    <div
      className="modal-backdrop label-picker-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <section
        className="modal lead-label-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Selecionar etiquetas"
      >
        <div className="modal-head">
          <div>
            <span className="eyebrow">ETIQUETAS</span>
            <h2>Selecionar etiquetas</h2>
            <p>Escolha uma ou mais sinalizações para o card.</p>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Fechar"
          >
            <X size={18} />
          </button>
        </div>
        <div className="label-picker-options">
          {labels.map((entry) => {
            const checked = values.includes(entry.name);
            return (
              <button
                type="button"
                className={checked ? "selected" : ""}
                key={entry.id}
                onClick={() => toggle(entry.name)}
              >
                <i style={{ background: commercialLabelColor(entry.name) }} />
                {checked && <Check size={14} />}
                {entry.name}
              </button>
            );
          })}
        </div>
        <div className="form-actions">
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            className="primary-button"
            disabled={busy}
            onClick={() => onChange(values)}
          >
            <Save size={15} /> Salvar etiquetas
          </button>
        </div>
      </section>
    </div>
  );
}

function CommercialLeadDrawer({
  item,
  currentUserName,
  customers,
  strategicNetworks,
  sellers,
  employees,
  marketingCampaigns,
  catalogs,
  agendaModule,
  funnels,
  funnel,
  details,
  busy,
  canEdit,
  canDelete,
  startEditing,
  startLossReason,
  requestedLossStage,
  onClose,
  onMoveStage,
  onSave,
  onAgendaOperation,
  onDelete,
}: {
  item: WorkItem;
  currentUserName?: string;
  customers: Customer[];
  strategicNetworks: WorkItem[];
  sellers: CommercialSeller[];
  employees: AssignmentEmployee[];
  marketingCampaigns: WorkItem[];
  catalogs: CustomerCatalogOption[];
  agendaModule: AgendaModuleData | null;
  funnels: Array<{ entry: CustomerCatalogOption; details: CommercialDetails }>;
  funnel?: CustomerCatalogOption;
  details?: CommercialDetails;
  busy: boolean;
  canEdit: boolean;
  canDelete: boolean;
  startEditing: boolean;
  startLossReason: boolean;
  requestedLossStage?: string;
  onClose: () => void;
  onMoveStage?: (stage: string) => Promise<void>;
  onSave: (payload: Record<string, unknown>) => Promise<OperationResult>;
  onAgendaOperation: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<OperationResult>;
  onDelete: () => Promise<void>;
}) {
  const lead = parseCommercialLead(item.description) ?? {
    kind: "commercialLead",
    phone: "",
    source: "",
    seller: item.owner,
    funnel: funnel?.name ?? "",
    stage: "",
    temperature: "",
    labels: [],
    products: [],
    score: 0,
    entryDate: "",
    customer: item.customer_name,
    follows: [],
    comments: [],
  };
  const flow = commercialFlowFromRecordType(item.record_type);
  const stages = details?.stages?.filter((entry) => entry.name.trim()) ?? [];
  const labelCatalogs = catalogs.filter(
    (entry) => entry.active && entry.catalog === "commercialLabel",
  );
  const followTypes = catalogs.filter(
    (entry) => entry.active && entry.catalog === "followUpType",
  );
  const lossReasons = crmLossReasons(
    catalogs,
    funnels.find((entry) => entry.entry.name === lead.funnel)?.entry.id ||
      funnel?.id ||
      "",
  ).filter((entry) => entry.active);
  const publishedCampaigns = useMemo(
    () =>
      marketingCampaigns
        .flatMap((campaign) => {
          try {
            const parsed = JSON.parse(campaign.description) as {
              kind?: string;
              name?: string;
            };
            return parsed.kind === "marketingCampaign" &&
              campaign.status === "Publicada"
              ? [{ id: campaign.id, name: parsed.name || campaign.title }]
              : [];
          } catch {
            return [];
          }
        })
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    [marketingCampaigns],
  );
  const crmFunnels = funnels.filter(
    (entry) =>
      entry.details.functionality === commercialFlowLabel("crm") ||
      entry.details.functionality === commercialFlowLabel("retention"),
  );
  const transferableFunnels = crmFunnels.filter(
    (entry) => entry.entry.name !== lead.funnel,
  );
  const [editing, setEditing] = useState(startEditing);
  const [inlineEdit, setInlineEdit] = useState<"name" | "phone" | null>(null);
  const [identityName, setIdentityName] = useState(item.title);
  const [identityPhone, setIdentityPhone] = useState(lead.phone);
  const saveIdentity = async (field: "name" | "phone") => {
    if (field === "name" && !identityName.trim()) return;
    const result = await onSave({
      title: field === "name" ? identityName.trim() : item.title,
      description: JSON.stringify({
        ...lead,
        phone: field === "phone" ? identityPhone : lead.phone,
      }),
    });
    if (result) setInlineEdit(null);
  };
  const [labelPicker, setLabelPicker] = useState(false);
  const [qualifying, setQualifying] = useState(false);
  const [lossPrompt, setLossPrompt] = useState(startLossReason);
  const [lossTargetStage, setLossTargetStage] = useState(
    requestedLossStage || "",
  );
  const [lossReason, setLossReason] = useState("");
  const [targetFunnelId, setTargetFunnelId] = useState("");
  const [transferFunnelId, setTransferFunnelId] = useState("");
  const [transferStage, setTransferStage] = useState("");
  const [showTransfer, setShowTransfer] = useState(false);
  const [followText, setFollowText] = useState("");
  const [followType, setFollowType] = useState("");
  const [commentText, setCommentText] = useState("");
  const [leadCampaignProfile, setLeadCampaignProfile] = useState({
    qualification: lead.leadQualification ?? "",
    postUrl: lead.postUrl ?? "",
    region: lead.region ?? "",
    campaignId: lead.campaignId ?? "",
  });
  const [linkCopied, setLinkCopied] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(
    () =>
      flow === "crm" &&
      !lead.onboarding &&
      stages.some((entry) => entry.name === lead.stage && entry.won),
  );
  const [showAvailability, setShowAvailability] = useState(false);
  const [followUpTrack, setFollowUpTrack] = useState<FollowUpTrack>(
    flow === "retention" ? "retention" : "activation",
  );
  const schedulingNow = useActivityClock();
  const minimumScheduleDate = commercialMinimumDateKey(schedulingNow);
  const [slotDate, setSlotDate] = useState(() =>
    firstBusinessScheduleDate(minimumScheduleDate),
  );
  const [slot, setSlot] = useState("");
  useEffect(() => {
    if (slotDate && slotDate < minimumScheduleDate) {
      setSlotDate(firstBusinessScheduleDate(minimumScheduleDate));
      setSlot("");
    }
  }, [minimumScheduleDate, slotDate]);
  const [checkingSlots, setCheckingSlots] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [clientId, setClientId] = useState(
    lead.onboarding?.clientId || lead.clientId || "",
  );
  const [releaseVersion, setReleaseVersion] = useState(
    lead.onboarding?.version || lead.version || "",
  );
  const [commercialObservation, setCommercialObservation] = useState(
    lead.saleObservation || "",
  );
  const [clientIdError, setClientIdError] = useState("");
  const [routingBusy, setRoutingBusy] = useState(false);
  const routingInFlight = useRef(false);
  const linkedCustomer =
    customers.find((entry) => entry.id === item.customer_id) ??
    customers.find(
      (entry) =>
        entry.trade_name.localeCompare(
          lead.customer || item.customer_name,
          "pt-BR",
          { sensitivity: "base" },
        ) === 0,
    );
  const [strategicNetworkId, setStrategicNetworkId] = useState(
    lead.strategicNetworkId || linkedCustomer?.strategic_network_id || "",
  );
  const [networkLinkOpen, setNetworkLinkOpen] = useState(false);
  const [networkTraining, setNetworkTraining] = useState("");
  const [networkObservation, setNetworkObservation] = useState("");
  const transferFunnel = transferableFunnels.find(
    (entry) => entry.entry.id === transferFunnelId,
  );
  const transferStages =
    transferFunnel?.details.stages?.filter((entry) => entry.name.trim()) ?? [];
  useEffect(() => {
    setTransferStage(transferStages[0]?.name ?? "");
  }, [transferFunnelId]);
  const copyLeadLink = async () => {
    const url = new URL(window.location.href);
    url.searchParams.set("mod", "commercial");
    url.searchParams.set("commercialFlow", flow);
    url.searchParams.set("lead", item.id);
    await navigator.clipboard.writeText(url.toString());
    setLinkCopied(true);
    window.setTimeout(() => setLinkCopied(false), 2200);
  };
  const normalizeAgendaName = (value: string) =>
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const activationCalendar =
    agendaModule?.calendars.find((calendar) => {
      const value = normalizeAgendaName(
        `${calendar.name} ${calendar.departmentName}`,
      );
      return (
        calendar.active &&
        (followUpTrack === "lia"
          ? value.includes("lia")
          : value.includes("sucesso do cliente") &&
            value.includes(
              followUpTrack === "retention" ? "retencao" : "ativacao",
            ))
      );
    }) ??
    agendaModule?.calendars.find(
      (calendar) =>
        calendar.active &&
        followUpTrack !== "lia" &&
        normalizeAgendaName(
          `${calendar.name} ${calendar.departmentName}`,
        ).includes("sucesso do cliente"),
    );
  const destinationTerms =
    followUpTrack === "lia"
      ? ["lia"]
      : followUpTrack === "retention"
        ? ["sucesso", "retenc"]
        : ["sucesso", "ativa"];
  const destinationEmployee =
    employees.find(
      (entry) =>
        entry.active &&
        entry.isCoordinator &&
        destinationTerms.every((term) =>
          normalizeAgendaName(
            `${entry.departmentName} ${entry.departmentNames.join(" ")}`,
          ).includes(term),
        ),
    ) ??
    employees.find(
      (entry) =>
        entry.active &&
        entry.isCoordinator &&
        destinationTerms.some((term) =>
          normalizeAgendaName(
            `${entry.departmentName} ${entry.departmentNames.join(" ")}`,
          ).includes(term),
        ),
    ) ??
    employees.find(
      (entry) =>
        entry.active &&
        destinationTerms.some((term) =>
          normalizeAgendaName(
            `${entry.departmentName} ${entry.departmentNames.join(" ")}`,
          ).includes(term),
        ),
    );
  const destinationOwner =
    destinationEmployee?.displayName ||
    (followUpTrack === "lia" ? "Coordenação de LIA" : "Coordenação de CS");
  const isBusinessDay = (date: string) => {
    const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
    return weekday >= 1 && weekday <= 5 && !isBrazilianHoliday(date);
  };
  const availableSlotsFor = (date: string, now = schedulingNow) =>
    availableCommercialSlots({
      date,
      agendaId: activationCalendar?.id,
      commitments: agendaModule?.commitments ?? [],
      now,
      holiday: isBrazilianHoliday(date),
    });
  const availableSlots = availableSlotsFor(slotDate);
  const nextAvailableDays = (() => {
    const days: Array<{ date: string; slots: string[] }> = [];
    const date = new Date(`${minimumScheduleDate}T12:00:00Z`);
    while (days.length < 5) {
      const value = date.toISOString().slice(0, 10);
      if (isBusinessDay(value))
        days.push({ date: value, slots: availableSlotsFor(value) });
      date.setUTCDate(date.getUTCDate() + 1);
    }
    return days;
  })();
  const saveLead = async (next: CommercialLead) =>
    onSave({ description: JSON.stringify(next) });
  const saveCampaignProfile = async () => {
    const campaignName =
      publishedCampaigns.find(
        (entry) => entry.id === leadCampaignProfile.campaignId,
      )?.name ?? "";
    const qualification =
      leadCampaignProfile.qualification === "qualified" ||
      leadCampaignProfile.qualification === "not-qualified"
        ? leadCampaignProfile.qualification
        : undefined;
    await saveLead({
      ...lead,
      leadQualification: qualification,
      postUrl: leadCampaignProfile.postUrl.trim(),
      region: leadCampaignProfile.region,
      campaignId: leadCampaignProfile.campaignId,
      campaignName,
      follows: [
        ...lead.follows,
        {
          type: "Dados de campanha",
          text: `Qualificação: ${qualification === "qualified" ? "Qualificado" : qualification === "not-qualified" ? "Não qualificado" : "Não informada"} · Campanha: ${campaignName || "Não informada"} · Região: ${leadCampaignProfile.region || "Não informada"}.`,
          createdAt: new Date().toISOString(),
          author: lead.seller || item.owner,
        },
      ],
    });
  };
  const saveStrategicNetwork = async (
    trainingRequired?: boolean,
    observation?: string,
  ) => {
    if (!linkedCustomer) return false;
    const networkName =
      strategicNetworks.find((entry) => entry.id === strategicNetworkId)
        ?.title || "nenhuma rede";
    const result = await onAgendaOperation(
      {
        action: "updateCustomer",
        id: linkedCustomer.id,
        strategic: Boolean(strategicNetworkId),
        strategicNetworkId: strategicNetworkId || null,
        strategicLeadId: item.id,
        strategicLeadVersion: item.version,
        ...(strategicNetworkId
          ? {
              strategicTrainingRequired: trainingRequired,
              strategicObservation: observation?.trim(),
            }
          : {}),
      },
      strategicNetworkId
        ? `Cliente vinculado à rede ${networkName} e criado como unidade.`
        : "Vínculo com a rede estratégica removido.",
    );
    return Boolean(result);
  };
  const qualifiedStage =
    stages.find((entry) => /qualificado|conclu/i.test(entry.name))?.name ??
    "Qualificado";
  const wonStage =
    stages.find((entry) => entry.won || /ganho|conclu/i.test(entry.name))
      ?.name ?? lead.stage;
  const lostStage =
    lossTargetStage ||
    stages.find((entry) => entry.lost || /perd/i.test(entry.name))?.name ||
    "Perdido";
  const selectLeadStage = async (stage: string) => {
    if (busy || !canEdit || stage === lead.stage) return;
    const target = stages.find((entry) => entry.name === stage);
    if (target?.lost || /perdid|desqualific/i.test(stage)) {
      setLossTargetStage(stage);
      setLossPrompt(true);
      return;
    }
    if (onMoveStage) await onMoveStage(stage);
    else
      await saveLead({
        ...lead,
        stage,
        follows: [
          ...lead.follows,
          {
            type: "Movimentação",
            text: `Lead movido para ${stage}.`,
            author: currentUserName || item.owner,
            createdAt: new Date().toISOString(),
          },
        ],
      });
  };
  const sendToOnboarding = async (
    scheduled?: {
      date: string;
      time: string;
      description: string;
      agendaTypeId: string;
    },
    details?: { clientId: string; version: string; observation?: string },
  ) => {
    if (routingInFlight.current) return false;
    const cleanClientId = (details?.clientId ?? clientId).replace(/\D/g, "");
    const version = (details?.version ?? releaseVersion).trim();
    if (scheduled && !/^\d{6}$/.test(cleanClientId))
      throw new Error("Informe o ID do cliente com 6 números.");
    if (scheduled && !version) throw new Error("Informe a versão do cliente.");
    const responsible = scheduled
      ? (agendaModule?.collaborators.find(
          (entry) =>
            entry.agendaIds?.includes(activationCalendar?.id ?? "") &&
            (entry.id === destinationEmployee?.id ||
              entry.name === destinationEmployee?.displayName),
        ) ??
        agendaModule?.collaborators.find((entry) =>
          entry.agendaIds?.includes(activationCalendar?.id ?? ""),
        ))
      : undefined;
    if (scheduled && !activationCalendar)
      throw new Error(
        "Nenhuma agenda do destino está disponível para agendamento.",
      );
    if (scheduled && !responsible)
      throw new Error(
        "Nenhum responsável está vinculado à agenda do destino. Confira o cadastro da Agenda.",
      );
    if (
      scheduled &&
      !availableSlotsFor(scheduled.date, schedulingNow).includes(scheduled.time)
    )
      throw new Error(
        "Este horário não está mais disponível. Escolha outro horário.",
      );
    routingInFlight.current = true;
    setRoutingBusy(true);
    try {
      const result = await onAgendaOperation(
        {
          action: "sendCommercialAgendaFollowup",
          id: item.id,
          version: item.version,
          commercialFollowupTrack: followUpTrack,
          commercialClientId: cleanClientId || undefined,
          commercialObservation: details?.observation ?? commercialObservation,
          productVersion: version || undefined,
          owner: destinationOwner,
          ...(scheduled
            ? {
                agendaId: activationCalendar!.id,
                responsibleUserId: responsible!.id,
                startsAt: commercialSlotStartsAt(
                  scheduled.date,
                  scheduled.time,
                ),
                description: scheduled.description,
                agendaTypeId: scheduled.agendaTypeId,
              }
            : {}),
        },
        scheduled
          ? "Compromisso agendado e cliente encaminhado com sucesso."
          : "Cliente encaminhado para acompanhamento.",
      );
      if (!result)
        throw new Error(
          "Não foi possível concluir o encaminhamento. Tente novamente.",
        );
      return true;
    } finally {
      routingInFlight.current = false;
      setRoutingBusy(false);
    }
  };
  const scheduleOnboarding = (details: {
    description: string;
    customerId: string;
    version: string;
    agendaTypeId: string;
    observation: string;
  }) =>
    sendToOnboarding(
      {
        date: slotDate,
        time: slot,
        description: details.description,
        agendaTypeId: details.agendaTypeId,
      },
      {
        clientId: details.customerId,
        version: details.version,
        observation: details.observation,
      },
    );
  const qualifyAndCopy = async () => {
    const target = crmFunnels.find(
      (entry) => entry.entry.id === targetFunnelId,
    );
    const targetStage = target?.details.stages?.find((entry) =>
      entry.name.trim(),
    )?.name;
    if (!target || !targetStage) return;
    const now = new Date().toISOString();
    const note = {
      type: "Qualificação",
      text: `Lead qualificado e enviado para ${target.entry.name}.`,
      createdAt: now,
    };
    const paidTraffic = /tr[aá]fego pago/i.test(lead.funnel);
    const copy = {
      ...lead,
      ...(paidTraffic
        ? {
            paidTrafficOriginId: item.id,
            paidTrafficEntryDate: lead.entryDate,
            originCrm: lead.funnel,
          }
        : {}),
      sourceQualificationId: item.id,
      qualification: "qualified" as const,
      funnel: target.entry.name,
      stage: targetStage,
      follows: [...lead.follows, note],
    };
    const created = await onAgendaOperation(
      {
        action: "createWorkItem",
        module: "commercial",
        recordType: commercialRecordType("crm"),
        title: item.title,
        customerId: item.customer_id,
        customerName: lead.customer || item.customer_name,
        owner: lead.seller || item.owner,
        team: item.team || "Comercial",
        priority: item.priority || "P3",
        amountCents: item.amount_cents,
        description: JSON.stringify(copy),
      },
      "Lead enviado para o CRM.",
    );
    if (created) {
      await saveLead({
        ...lead,
        qualification: "qualified",
        stage: qualifiedStage,
        follows: [...lead.follows, note],
      });
      onClose();
    }
  };
  const recordContext: ReminderContext = {
    module: "commercial",
    entityId: item.id,
    clientId: lead.clientId || lead.onboarding?.clientId,
    customerName: lead.customer || item.customer_name || item.title,
    title: item.title,
  };
  const markWon = async () => {
    if (!canEdit || busy) return;
    const saved = await saveLead({
      ...lead,
      stage: wonStage,
      follows: [
        ...lead.follows,
        {
          type: "Resultado comercial",
          text: "Lead marcado como ganho. Comissão comercial disponibilizada para conferência.",
          author: currentUserName || item.owner,
          createdAt: new Date().toISOString(),
        },
      ],
    });
    if (saved) {
      setCheckingSlots(false);
      setShowAvailability(false);
      setSlot("");
      setShowOnboarding(true);
    }
  };
  const confirmLoss = async () => {
    if (!lossReason) return;
    const label = flow === "qualification" ? "desqualificado" : "perdido";
    const result = await saveLead({
      ...lead,
      closedAt: new Date().toISOString(),
      lossReason,
      stage: flow === "qualification" ? "Desqualificado" : lostStage,
      qualification:
        flow === "qualification" ? "disqualified" : lead.qualification,
      comments: [
        ...lead.comments,
        {
          text: `Motivo ${label}: ${lossReason}`,
          author: currentUserName || item.owner,
          createdAt: new Date().toISOString(),
        },
      ],
    });
    if (result) setLossPrompt(false);
  };
  const transferLead = async () => {
    if (!transferFunnel || !transferStage) return;
    const previousFunnel = lead.funnel || funnel?.name || "funil anterior";
    const targetFlow: CommercialFlow =
      transferFunnel.details.functionality === commercialFlowLabel("retention")
        ? "retention"
        : "crm";
    const next = {
      ...lead,
      ...(/tr[aá]fego pago/i.test(previousFunnel)
        ? {
            paidTrafficOriginId: lead.paidTrafficOriginId || item.id,
            paidTrafficEntryDate: lead.paidTrafficEntryDate || lead.entryDate,
            originCrm: lead.originCrm || previousFunnel,
          }
        : {}),
      funnel: transferFunnel.entry.name,
      stage: transferStage,
      follows: [
        ...lead.follows,
        {
          type: "Transferência de CRM",
          text: `Card transferido de ${previousFunnel} para ${commercialFlowLabel(targetFlow)} · ${transferFunnel.entry.name}, na etapa ${transferStage}.`,
          createdAt: new Date().toISOString(),
        },
      ],
    };
    const moved = await onSave({
      recordType: commercialRecordType(targetFlow),
      description: JSON.stringify(next),
    });
    if (moved) onClose();
  };
  if (flow === "retention")
    return (
      <>
        <RetentionLeadDetail
          currentUserName={currentUserName}
          item={item}
          lead={lead}
          stages={stages}
          catalogs={catalogs}
          busy={busy}
          canEdit={canEdit}
          canDelete={canDelete}
          onClose={onClose}
          onEdit={() => setEditing(true)}
          onDelete={onDelete}
          onMove={async (stage) => {
            if (onMoveStage) await onMoveStage(stage);
            else
              await saveLead({
                ...lead,
                stage,
                follows: [
                  ...lead.follows,
                  {
                    type: "Movimentação",
                    text: `Cliente movido para ${stage}.`,
                    createdAt: new Date().toISOString(),
                    author: lead.seller || item.owner,
                  },
                ],
              });
          }}
          onSave={saveLead}
          onSendToOnboarding={async () => {
            try {
              await sendToOnboarding(undefined, {
                clientId: lead.clientId || clientId,
                version: lead.version || releaseVersion,
              });
            } catch {
              // The operation already displays the backend error in the notification toast.
            }
          }}
        />
        {editing && (
          <RetentionLeadEditModal
            item={item}
            lead={lead}
            employees={employees}
            currentUserName={currentUserName}
            busy={busy}
            onClose={() => setEditing(false)}
            onSave={async (payload) => {
              const saved = await onSave({
                ...payload,
                requireConfirmation: true,
              });
              if (saved) setEditing(false);
              return saved;
            }}
          />
        )}
      </>
    );
  return (
    <div
      className="drawer-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <aside
        className={`drawer commercial-lead-drawer ${flow === "crm" ? "commercial-original-layout reference-commercial-modal reference-record-modal" : ""}`}
        data-reminder-enhanced={flow === "crm" ? "true" : undefined}
        data-detail-enhancement={flow === "crm" ? "disabled" : undefined}
        role="dialog"
        aria-modal="true"
        aria-label="Detalhes da oportunidade comercial"
        data-reminder-source-module="commercial"
        data-reminder-source-entity-id={item.id}
        data-reminder-source-client-id={
          lead.clientId || lead.onboarding?.clientId || undefined
        }
        data-reminder-source-customer-name={
          lead.customer || item.customer_name || item.title
        }
        data-reminder-source-title={item.title}
      >
        <header
          className="drawer-head simple reference-record-header"
          data-layout-owned={flow === "crm" ? "commercial" : undefined}
        >
          {flow === "crm" && (
            <span className="reference-record-icon">
              <UsersRound size={32} />
            </span>
          )}
          <div className="reference-record-heading">
            <span className="eyebrow">
              {commercialFlowLabel(flow)} · {lead.stage || "Sem etapa"}
            </span>
            <div className="crm-editable-name">
              {inlineEdit === "name" ? (
                <form
                  className="crm-inline-identity"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void saveIdentity("name");
                  }}
                >
                  <input
                    aria-label="Nome do lead"
                    required
                    autoFocus
                    value={identityName}
                    onChange={(event) => setIdentityName(event.target.value)}
                  />
                  <button
                    type="submit"
                    disabled={busy || !identityName.trim()}
                    aria-label="Salvar nome"
                  >
                    <Check size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setInlineEdit(null)}
                    aria-label="Cancelar edição do nome"
                  >
                    <X size={16} />
                  </button>
                </form>
              ) : (
                <>
                  <h2>{item.title}</h2>
                  {canEdit && (
                    <button
                      type="button"
                      className="icon-button"
                      aria-label="Editar nome"
                      onClick={() => {
                        setIdentityName(item.title);
                        setInlineEdit("name");
                      }}
                    >
                      <Pencil size={15} />
                    </button>
                  )}
                </>
              )}
            </div>
            <p>{lead.customer || "Lead sem cliente vinculado"}</p>
          </div>
          {flow === "crm" ? (
            <div className="lead-header-actions reference-record-actions">
              <button
                className="secondary-button commercial-copy-link"
                type="button"
                onClick={() => void copyLeadLink()}
              >
                <ClipboardCheck size={18} />
                {linkCopied ? "Link copiado" : "Copiar link"}
              </button>
              <div className="record-outcome-actions">
                <button
                  type="button"
                  className="record-won-button"
                  disabled={!canEdit || busy}
                  onClick={() => void markWon()}
                >
                  <CheckCircle2 size={18} />
                  Ganho
                </button>
                <button
                  type="button"
                  className="record-lost-button"
                  disabled={!canEdit || busy}
                  onClick={() => setLossPrompt(true)}
                >
                  <XCircle size={18} />
                  Perdido
                </button>
              </div>
              <RecordOptionsMenu name="Opções do CRM comercial">
                <RecordContextActions context={recordContext} />
                <button
                  type="button"
                  disabled={!canEdit || busy || !labelCatalogs.length}
                  onClick={() => setLabelPicker(true)}
                >
                  <Tag size={18} />
                  Etiquetar
                </button>
                <button
                  type="button"
                  disabled={!canEdit || busy}
                  onClick={() => {
                    setShowAvailability(true);
                    setCheckingSlots(true);
                    setClientIdError("");
                  }}
                >
                  <CalendarDays size={18} />
                  Verificar horários CS
                </button>
                <button
                  type="button"
                  disabled={!canEdit || busy}
                  onClick={() => setShowTransfer(true)}
                >
                  <ArrowRightLeft size={18} />
                  Transferir CRM
                </button>
                <button
                  type="button"
                  disabled={!canEdit || busy}
                  onClick={() => setEditing(true)}
                >
                  <Pencil size={18} />
                  Editar
                </button>
                <button
                  type="button"
                  className="danger-action"
                  disabled={!canDelete || busy}
                  onClick={() => void onDelete()}
                >
                  <Trash2 size={18} />
                  Excluir
                </button>
              </RecordOptionsMenu>
              <button
                type="button"
                className="icon-button reference-record-close"
                onClick={onClose}
                aria-label="Fechar"
              >
                <X size={26} />
              </button>
            </div>
          ) : (
            <div className="lead-header-actions">
              {
                <details className="crm-actions-menu">
                  <summary>
                    Ações <ChevronDown size={15} />
                  </summary>
                  <div
                    onClick={(event) => {
                      if ((event.target as HTMLElement).closest("button"))
                        event.currentTarget
                          .closest("details")
                          ?.removeAttribute("open");
                    }}
                  >
                    {canEdit && (
                      <button
                        className="secondary-button commercial-transfer-trigger"
                        type="button"
                        aria-expanded={showTransfer}
                        onClick={() => setShowTransfer((current) => !current)}
                      >
                        <ArrowRightLeft size={15} /> Transferir CRM
                      </button>
                    )}
                    {canEdit && (
                      <button
                        className="secondary-button"
                        onClick={() => setEditing(true)}
                      >
                        <Pencil size={15} /> Editar
                      </button>
                    )}
                    {canDelete && (
                      <button
                        className="secondary-button danger-action"
                        disabled={busy}
                        onClick={() => void onDelete()}
                      >
                        <Trash2 size={15} /> Excluir
                      </button>
                    )}
                  </div>
                </details>
              }
              <button
                className="secondary-button commercial-copy-link"
                type="button"
                onClick={() => void copyLeadLink()}
              >
                <ClipboardCheck size={15} />{" "}
                {linkCopied ? "Link copiado" : "Copiar link"}
              </button>
              <button
                className="icon-button"
                onClick={onClose}
                aria-label="Fechar"
              >
                <X size={20} />
              </button>
            </div>
          )}
        </header>
        <div className="commercial-lead-drawer-content">
          <section className="lead-summary-grid">
            <div>
              <UsersRound className="record-summary-icon" size={30} />
              <span>Contato</span>
              <div className="crm-contact-inline">
                {inlineEdit === "phone" ? (
                  <form
                    className="crm-inline-identity"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void saveIdentity("phone");
                    }}
                  >
                    <PhoneInput
                      aria-label="Contato do lead"
                      required
                      autoFocus
                      value={identityPhone}
                      onChange={(event) => setIdentityPhone(event.target.value)}
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      aria-label="Salvar contato"
                    >
                      <Check size={18} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setInlineEdit(null)}
                      aria-label="Cancelar edição do contato"
                    >
                      <X size={16} />
                    </button>
                  </form>
                ) : (
                  <>
                    <strong>
                      <PhoneLink phone={lead.phone || "Não informado"} />
                    </strong>
                    {canEdit && (
                      <button
                        type="button"
                        className="icon-button"
                        aria-label="Editar contato"
                        onClick={() => {
                          setIdentityPhone(lead.phone);
                          setInlineEdit("phone");
                        }}
                      >
                        <Pencil size={14} />
                      </button>
                    )}
                  </>
                )}
              </div>
              <small>{lead.source || "Origem não definida"}</small>
            </div>
            <div>
              <UserRound className="record-summary-icon" size={30} />
              <span>Responsável</span>
              <strong>{crmResponsible(item) || "Não definido"}</strong>
              <small>{lead.temperature || "Sem temperatura"}</small>
            </div>
            <div>
              <Layers className="record-summary-icon" size={30} />
              <span>Valor estimado</span>
              <strong>
                {item.amount_cents ? formatMoney(item.amount_cents) : "—"}
              </strong>
              <small>Score {"★".repeat(lead.score || 0) || "—"}</small>
            </div>
            {flow !== "crm" && (lead.clientId || lead.onboarding?.clientId) && (
              <div className="lead-client-id-summary">
                <span>ID do cliente</span>
                <strong>{lead.clientId || lead.onboarding?.clientId}</strong>
                <button
                  type="button"
                  onClick={() =>
                    void navigator.clipboard?.writeText(
                      lead.clientId || lead.onboarding?.clientId || "",
                    )
                  }
                >
                  Copiar ID
                </button>
              </div>
            )}
          </section>
          {flow === "crm" && (
            <section className="lead-drawer-section commercial-campaign-profile">
              <h3 className="record-section-heading">
                <Target size={28} /> Origem da campanha
              </h3>
              <h4>Qualificação e atribuição do lead</h4>
              <p>
                Classifique o lead e relacione a campanha publicada que gerou a
                oportunidade.
              </p>
              <div className="commercial-campaign-fields">
                <label>
                  Qualificação do lead
                  <select
                    value={leadCampaignProfile.qualification}
                    onChange={(event) =>
                      setLeadCampaignProfile((current) => ({
                        ...current,
                        qualification: event.target.value as
                          "" | "qualified" | "not-qualified",
                      }))
                    }
                  >
                    <option value="">Selecionar</option>
                    <option value="qualified">Qualificado</option>
                    <option value="not-qualified">Não qualificado</option>
                  </select>
                </label>
                <label>
                  Link do post
                  <input
                    type="url"
                    value={leadCampaignProfile.postUrl}
                    onChange={(event) =>
                      setLeadCampaignProfile((current) => ({
                        ...current,
                        postUrl: event.target.value,
                      }))
                    }
                    placeholder="https://..."
                  />
                </label>
                <label>
                  Região
                  <select
                    value={leadCampaignProfile.region}
                    onChange={(event) =>
                      setLeadCampaignProfile((current) => ({
                        ...current,
                        region: event.target.value,
                      }))
                    }
                  >
                    <option value="">Selecionar</option>
                    <option>Norte</option>
                    <option>Nordeste</option>
                    <option>Centro-Oeste</option>
                    <option>Sudeste</option>
                    <option>Sul</option>
                    <option>Internacional</option>
                  </select>
                </label>
                <label>
                  Campanha
                  <select
                    value={leadCampaignProfile.campaignId}
                    onChange={(event) =>
                      setLeadCampaignProfile((current) => ({
                        ...current,
                        campaignId: event.target.value,
                      }))
                    }
                  >
                    <option value="">
                      {publishedCampaigns.length
                        ? "Selecionar campanha publicada"
                        : "Sem campanhas publicadas"}
                    </option>
                    {publishedCampaigns.map((campaign) => (
                      <option key={campaign.id} value={campaign.id}>
                        {campaign.name}
                      </option>
                    ))}
                  </select>
                  {publishedCampaigns.length === 0 && (
                    <small>Nenhuma campanha publicada no Marketing.</small>
                  )}
                </label>
              </div>
              <div className="drawer-actions">
                <button
                  type="button"
                  className="primary-button"
                  disabled={!canEdit || busy}
                  onClick={() => void saveCampaignProfile()}
                >
                  <Save size={15} /> Salvar dados da campanha
                </button>
              </div>
            </section>
          )}
          {flow !== "crm" && (
            <section className="lead-drawer-section lead-labels-section">
              <div className="panel-header">
                <div>
                  <span className="eyebrow">ETIQUETAS</span>
                  <h3>Classificar lead</h3>
                  <p>As etiquetas selecionadas ficam visíveis no card.</p>
                </div>
                <button
                  type="button"
                  className="secondary-button"
                  disabled={!canEdit || busy || labelCatalogs.length === 0}
                  onClick={() => setLabelPicker(true)}
                >
                  <Plus size={15} /> Selecionar etiquetas
                </button>
              </div>
              {lead.labels.length > 0 && (
                <div className="selected-label-list">
                  {lead.labels.map((label) => (
                    <span
                      key={label}
                      style={
                        {
                          "--label-color": commercialLabelColor(label),
                        } as CSSProperties
                      }
                    >
                      <i />
                      {label}
                    </span>
                  ))}
                </div>
              )}
            </section>
          )}
          {flow === "crm" && (
            <section
              className="lead-network-panel"
              aria-labelledby="lead-network-title"
            >
              <header>
                <span className="lead-network-icon">
                  <UsersRound size={21} />
                </span>
                <div>
                  <span className="eyebrow">CONTA ESTRATÉGICA</span>
                  <h3 id="lead-network-title">Vincular cliente a uma rede</h3>
                  <p>
                    Direcione este cliente para uma conta estratégica e mantenha
                    o vínculo no acompanhamento.
                  </p>
                </div>
              </header>
              <div className="lead-network-controls">
                <label htmlFor={`lead-network-${item.id}`}>
                  Rede estratégica
                  <select
                    id={`lead-network-${item.id}`}
                    value={strategicNetworkId}
                    disabled={!canEdit || busy || !linkedCustomer}
                    onChange={(event) =>
                      setStrategicNetworkId(event.target.value)
                    }
                    aria-describedby="lead-network-help"
                  >
                    <option value="">Selecione uma rede estratégica</option>
                    {strategicNetworks.map((network) => (
                      <option key={network.id} value={network.id}>
                        {network.title}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="primary-button"
                  disabled={
                    !canEdit ||
                    busy ||
                    !linkedCustomer ||
                    strategicNetworkId ===
                      (lead.strategicNetworkId ||
                        linkedCustomer?.strategic_network_id ||
                        "")
                  }
                  onClick={() => {
                    if (!strategicNetworkId) {
                      void saveStrategicNetwork();
                      return;
                    }
                    setNetworkTraining("");
                    setNetworkObservation("");
                    setNetworkLinkOpen(true);
                  }}
                >
                  <UsersRound size={17} />
                  Vincular rede
                </button>
              </div>
              <p id="lead-network-help" className="lead-network-help">
                {!linkedCustomer ? (
                  "Vincule um cliente ao lead para selecionar a rede."
                ) : strategicNetworkId ? (
                  <>
                    Rede selecionada:{" "}
                    <strong>
                      {strategicNetworks.find(
                        (network) => network.id === strategicNetworkId,
                      )?.title || "Rede vinculada"}
                    </strong>
                    {linkedCustomer.document_masked && (
                      <>
                        {" "}
                        · ID do cliente:{" "}
                        <strong>{linkedCustomer.document_masked}</strong>
                      </>
                    )}
                  </>
                ) : (
                  "Escolha a rede na lista e clique em Vincular rede para confirmar."
                )}
              </p>
            </section>
          )}
          {flow === "qualification" && (
            <section className="lead-drawer-section commercial-outcome-section">
              <span className="eyebrow">VALIDAÇÃO</span>
              <h3>Qualificação do lead</h3>
              {!qualifying && !lossPrompt ? (
                <div className="drawer-actions">
                  <button
                    className="secondary-button danger-action"
                    disabled={!canEdit || busy}
                    onClick={() => setLossPrompt(true)}
                  >
                    Desqualificado
                  </button>
                  <button
                    className="primary-button"
                    disabled={!canEdit || busy}
                    onClick={() => setQualifying(true)}
                  >
                    Qualificado (com envio para CRM)
                  </button>
                </div>
              ) : qualifying ? (
                <div className="lead-control-grid">
                  <label className="wide">
                    Enviar para o CRM
                    <select
                      value={targetFunnelId}
                      onChange={(event) =>
                        setTargetFunnelId(event.target.value)
                      }
                    >
                      <option value="">Selecione o CRM</option>
                      {crmFunnels.map(({ entry }) => (
                        <option key={entry.id} value={entry.id}>
                          {entry.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="drawer-actions wide">
                    <button
                      className="secondary-button"
                      onClick={() => setQualifying(false)}
                    >
                      Cancelar
                    </button>
                    <button
                      className="primary-button"
                      disabled={!targetFunnelId || busy}
                      onClick={() => void qualifyAndCopy()}
                    >
                      Enviar para o CRM
                    </button>
                  </div>
                </div>
              ) : null}
            </section>
          )}
          {lossPrompt && (
            <ModalShell
              className="record-action-dialog"
              title="Motivo da perda"
              eyebrow={commercialFlowLabel(flow)}
              subtitle="Selecione o motivo para registrar o resultado da oportunidade."
              onClose={() => setLossPrompt(false)}
            >
              <div className="lead-control-grid">
                <label className="wide">
                  Motivo da perda
                  <select
                    autoFocus
                    value={lossReason}
                    onChange={(event) => setLossReason(event.target.value)}
                  >
                    <option value="">Selecione o motivo</option>
                    {lossReasons.map((entry) => (
                      <option key={entry.id}>{entry.name}</option>
                    ))}
                  </select>
                  {lossReasons.length === 0 && (
                    <small>
                      Cadastre os motivos em Comercial › Configuração › Motivos
                      de perda.
                    </small>
                  )}
                </label>
                <div className="drawer-actions wide">
                  <button
                    className="secondary-button"
                    onClick={() => setLossPrompt(false)}
                  >
                    Cancelar
                  </button>
                  <button
                    className="secondary-button danger-action"
                    disabled={!lossReason || busy}
                    onClick={() => void confirmLoss()}
                  >
                    Confirmar perda
                  </button>
                </div>
              </div>
            </ModalShell>
          )}
          {flow === "crm" && (showOnboarding || showAvailability) && (
            <ModalShell
              className="record-action-dialog commercial-routing-dialog"
              eyebrow={commercialFlowLabel(flow)}
              subtitle="Defina o acompanhamento e consulte os horários disponíveis."
              title={
                showOnboarding ? "Direcionar acompanhamento" : "Horários do CS"
              }
              onClose={() => {
                setShowOnboarding(false);
                setShowAvailability(false);
                setCheckingSlots(false);
              }}
            >
              {" "}
              <div className="commercial-routing-grid">
                <label className="commercial-followup-track">
                  Tipo de acompanhamento *
                  <select
                    value={followUpTrack}
                    onChange={(event) => {
                      setFollowUpTrack(event.target.value as FollowUpTrack);
                      setSlot("");
                      setClientIdError("");
                    }}
                  >
                    <option value="activation">Acompanhamento Ativação</option>
                    <option value="retention">Acompanhamento Retenção</option>
                    {showOnboarding && (
                      <option value="lia">Acompanhamento LIA</option>
                    )}
                  </select>
                </label>
                {showOnboarding && (
                  <label className="wide">
                    Observação comercial
                    <textarea
                      rows={3}
                      value={commercialObservation}
                      onChange={(event) =>
                        setCommercialObservation(event.target.value)
                      }
                      disabled={busy || routingBusy}
                      placeholder="Informações para o time de acompanhamento."
                    />
                  </label>
                )}
              </div>
              <p>
                {!showOnboarding
                  ? "Consulte os horários disponíveis do CS antes de fechar a oportunidade."
                  : lead.onboarding?.status === "scheduled"
                    ? `Agendado para ${lead.onboarding.date} às ${lead.onboarding.time}.`
                    : "Selecione o destino e reserve um horário para encaminhar o cliente à fila correta."}
              </p>
              {clientIdError && (
                <p className="commercial-schedule-error" role="alert">
                  {clientIdError}
                </p>
              )}
              {showOnboarding && (
                <div className="drawer-actions">
                  <button
                    className="secondary-button"
                    disabled={busy || routingBusy}
                    onClick={() =>
                      void sendToOnboarding()
                        .then((sent) => {
                          if (sent) onClose();
                        })
                        .catch((error: unknown) =>
                          setClientIdError(
                            error instanceof Error
                              ? error.message
                              : "Não foi possível encaminhar o cliente.",
                          ),
                        )
                    }
                  >
                    {routingBusy ? "Enviando…" : "Enviar sem agendamento"}
                  </button>
                  <button
                    className="primary-button"
                    disabled={busy}
                    onClick={() => {
                      setCheckingSlots(true);
                      setClientIdError("");
                    }}
                  >
                    Verificar horários disponíveis
                  </button>
                </div>
              )}
              {!activationCalendar && (
                <p role="status">
                  Nenhuma agenda do CS disponível para consulta.
                </p>
              )}
              {checkingSlots && activationCalendar && (
                <div className="commercial-schedule-controls">
                  <p className="commercial-schedule-rule">
                    Disponibilidade: segunda a sexta, exceto feriados e períodos
                    bloqueados. Cada horário aceita no máximo 3 compromissos.
                  </p>
                  <label>
                    Data disponível a partir de hoje
                    <input
                      type="date"
                      min={minimumScheduleDate}
                      value={slotDate}
                      onChange={(event) => {
                        setSlotDate(event.target.value);
                        setSlot("");
                        setClientIdError("");
                      }}
                    />
                  </label>
                  <div>
                    <span>Horários disponíveis</span>
                    <div className="commercial-slot-list">
                      {availableSlots.map((candidate) => (
                        <button
                          type="button"
                          key={candidate}
                          className={slot === candidate ? "selected" : ""}
                          onClick={() => {
                            setSlot(candidate);
                            setClientIdError("");
                          }}
                        >
                          {candidate}
                        </button>
                      ))}
                    </div>
                    {availableSlots.length === 0 && (
                      <small>
                        Não há vaga neste dia. Veja os próximos cinco dias
                        úteis.
                      </small>
                    )}
                  </div>
                  <div className="commercial-next-slots">
                    <span>Próximos 5 dias úteis</span>
                    {nextAvailableDays.map((day) => (
                      <div key={day.date}>
                        <b>
                          {new Intl.DateTimeFormat("pt-BR", {
                            weekday: "short",
                            day: "2-digit",
                            month: "2-digit",
                          }).format(new Date(`${day.date}T12:00:00`))}
                        </b>
                        {day.slots.length ? (
                          day.slots.map((candidate) => (
                            <button
                              type="button"
                              key={candidate}
                              onClick={() => {
                                setSlotDate(day.date);
                                setSlot(candidate);
                                setClientIdError("");
                              }}
                            >
                              {candidate}
                            </button>
                          ))
                        ) : (
                          <small>Sem vagas</small>
                        )}
                      </div>
                    ))}
                  </div>
                  {showOnboarding && slot && (
                    <button
                      type="button"
                      className="primary-button commercial-schedule-submit"
                      disabled={busy || routingBusy}
                      onClick={() => setShowScheduleModal(true)}
                    >
                      Agendar e enviar
                    </button>
                  )}
                </div>
              )}
              {!showOnboarding && (
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setShowAvailability(false)}
                >
                  Fechar consulta
                </button>
              )}
            </ModalShell>
          )}
          {flow === "crm" && showTransfer && canEdit && (
            <ModalShell
              className="record-action-dialog"
              title="Transferir CRM"
              eyebrow={commercialFlowLabel(flow)}
              subtitle="Selecione o CRM e a etapa de destino."
              onClose={() => setShowTransfer(false)}
            >
              {" "}
              <div className="commercial-transfer-controls">
                <label>
                  CRM / funil de destino
                  <select
                    value={transferFunnelId}
                    onChange={(event) =>
                      setTransferFunnelId(event.target.value)
                    }
                  >
                    <option value="">Selecionar CRM</option>
                    {transferableFunnels.map(
                      ({ entry, details: targetDetails }) => (
                        <option key={entry.id} value={entry.id}>
                          {targetDetails.functionality} · {entry.name}
                        </option>
                      ),
                    )}
                  </select>
                </label>
                <label>
                  Etapa de destino
                  <select
                    value={transferStage}
                    disabled={!transferFunnelId}
                    onChange={(event) => setTransferStage(event.target.value)}
                  >
                    <option value="">Selecionar etapa</option>
                    {transferStages.map((entry) => (
                      <option key={entry.name} value={entry.name}>
                        {entry.name}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="primary-button"
                  disabled={busy || !transferFunnelId || !transferStage}
                  onClick={() => void transferLead()}
                >
                  Confirmar transferência <ChevronRight size={16} />
                </button>
              </div>
            </ModalShell>
          )}
          {flow !== "crm" && showTransfer && (canEdit || canDelete) && (
            <section
              className={`lead-drawer-section commercial-drawer-management${showTransfer ? " transfer-open" : ""}`}
            >
              {showTransfer && (
                <div className="commercial-transfer-controls">
                  <label>
                    CRM / funil de destino
                    <select
                      value={transferFunnelId}
                      onChange={(event) =>
                        setTransferFunnelId(event.target.value)
                      }
                    >
                      <option value="">Selecionar CRM</option>
                      {transferableFunnels.map(
                        ({ entry, details: targetDetails }) => (
                          <option key={entry.id} value={entry.id}>
                            {targetDetails.functionality} · {entry.name}
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                  <label>
                    Etapa de destino
                    <select
                      value={transferStage}
                      disabled={!transferFunnelId}
                      onChange={(event) => setTransferStage(event.target.value)}
                    >
                      <option value="">Selecionar etapa</option>
                      {transferStages.map((entry) => (
                        <option key={entry.name} value={entry.name}>
                          {entry.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    className="primary-button"
                    disabled={busy || !transferFunnelId || !transferStage}
                    onClick={() => void transferLead()}
                  >
                    Confirmar transferência <ChevronRight size={16} />
                  </button>
                </div>
              )}
            </section>
          )}
          <section
            data-comment-composer="true"
            className="lead-drawer-section commercial-interactions"
          >
            <h3 className="record-interactions-title">
              <MessageSquareText size={25} /> Interações
            </h3>
            <h4>Follow-up e comentários</h4>
            <div className="lead-control-grid">
              <label>
                Tipo de follow-up
                <select
                  value={followType}
                  onChange={(event) => setFollowType(event.target.value)}
                >
                  <option value="">Selecionar</option>
                  {followTypes.map((entry) => (
                    <option key={entry.id}>{entry.name}</option>
                  ))}
                </select>
              </label>
              <label>
                Nova etapa
                <select
                  value={lead.stage}
                  disabled={busy || !canEdit}
                  aria-label="Movimentar para nova etapa"
                  onChange={(event) => void selectLeadStage(event.target.value)}
                  id={`lead-stage-${item.id}`}
                >
                  {!stages.some((entry) => entry.name === lead.stage) && (
                    <option value={lead.stage}>
                      {lead.stage || "Selecionar etapa"}
                    </option>
                  )}
                  {stages.map((entry) => (
                    <option key={entry.name}>{entry.name}</option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Registrar follow-up
              <CommentInput
                disabled={busy}
                data-comment-input="true"
                data-comment-kind="follow"
                value={followText}
                onChange={(event) => setFollowText(event.target.value)}
                rows={3}
                placeholder="Registre o que aconteceu e o próximo passo."
              />
            </label>
            <div className="drawer-actions">
              <button
                className="primary-button"
                disabled={!followText.trim() || busy}
                onClick={() => {
                  void saveLead({
                    ...lead,
                    follows: [
                      ...lead.follows,
                      {
                        type: followType || "Atualização",
                        text: followText.trim(),
                        author: currentUserName || item.owner,
                        createdAt: new Date().toISOString(),
                      },
                    ],
                  });
                }}
              >
                Registrar follow-up
              </button>
            </div>
            <label>
              Comentário interno
              <CommentInput
                disabled={busy}
                data-comment-input="true"
                value={commentText}
                onChange={(event) => setCommentText(event.target.value)}
                rows={3}
                placeholder="Adicione uma observação para o histórico."
              />
            </label>
            <div className="drawer-actions">
              <button
                className="secondary-button"
                disabled={!commentText.trim() || busy}
                onClick={() =>
                  void saveLead({
                    ...lead,
                    comments: [
                      ...lead.comments,
                      {
                        text: commentText,
                        author: currentUserName || item.owner,
                        createdAt: new Date().toISOString(),
                      },
                    ],
                  })
                }
              >
                <MessageSquareText size={15} /> Adicionar comentário
              </button>
            </div>
            <CommentHistory
              key={item.id}
              progressive
              pageSize={3}
              label="comentários e follow-ups"
            >
              {[
                ...lead.follows.map((entry) => ({
                  ...entry,
                  kind: "Follow-up",
                })),
                ...lead.comments.map((entry) => ({
                  ...entry,
                  kind: "Comentário",
                })),
              ]
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                .map((entry, index) => (
                  <article
                    className="lead-history-item"
                    key={`${entry.createdAt}-${index}`}
                  >
                    <header>
                      <strong>
                        {entry.author || item.owner || "Colaborador"}
                      </strong>
                      <span>
                        {entry.kind}
                        {entry.type ? ` · ${entry.type}` : ""}
                      </span>
                      <time>{dateTime(entry.createdAt)}</time>
                    </header>
                    <p>
                      <CommentContent text={entry.text} />
                    </p>
                  </article>
                ))}
            </CommentHistory>
          </section>
        </div>
        {labelPicker && (
          <LeadLabelPicker
            selected={lead.labels}
            labels={labelCatalogs}
            busy={busy}
            onClose={() => setLabelPicker(false)}
            onChange={(labels) => {
              void saveLead({ ...lead, labels }).then((saved) => {
                if (saved) setLabelPicker(false);
              });
            }}
          />
        )}
        {showScheduleModal && slot && activationCalendar && (
          <CommercialAgendaScheduleModal
            types={agendaModule?.types ?? []}
            calendarName={activationCalendar.name}
            date={slotDate}
            time={slot}
            initialClientId={clientId}
            initialVersion={releaseVersion}
            initialObservation={commercialObservation}
            busy={busy || routingBusy}
            onClose={() => setShowScheduleModal(false)}
            onConfirm={async (details) => {
              setClientId(details.clientId);
              setReleaseVersion(details.version);
              setCommercialObservation(details.observation);
              const saved = await scheduleOnboarding({
                description: details.description,
                customerId: details.clientId,
                version: details.version,
                agendaTypeId: details.agendaTypeId,
                observation: details.observation,
              });
              if (saved) {
                setShowScheduleModal(false);
                onClose();
              }
            }}
          />
        )}
        {networkLinkOpen && (
          <ModalShell
            title="Vincular cliente à rede"
            eyebrow="CONTA ESTRATÉGICA"
            subtitle={
              strategicNetworks.find((entry) => entry.id === strategicNetworkId)
                ?.title || "Confirme os dados da unidade."
            }
            className="strategic-network-link-modal"
            onClose={() => !busy && setNetworkLinkOpen(false)}
          >
            <form
              className="form-grid"
              onSubmit={async (event) => {
                event.preventDefault();
                if (!networkTraining || busy) return;
                const saved = await saveStrategicNetwork(
                  networkTraining === "yes",
                  networkObservation,
                );
                if (saved) setNetworkLinkOpen(false);
              }}
            >
              <label className="span-2">
                O cliente vai precisar de treinamento? *
                <select
                  required
                  value={networkTraining}
                  disabled={busy}
                  onChange={(event) => setNetworkTraining(event.target.value)}
                >
                  <option value="">Selecione</option>
                  <option value="yes">Sim</option>
                  <option value="no">Não</option>
                </select>
              </label>
              <label className="span-2">
                Observação comercial
                <textarea
                  rows={4}
                  maxLength={4000}
                  value={networkObservation}
                  disabled={busy}
                  onChange={(event) =>
                    setNetworkObservation(event.target.value)
                  }
                  placeholder="Informações para o acompanhamento nas contas estratégicas."
                />
              </label>
              <div className="form-actions">
                <button
                  type="button"
                  className="secondary-button"
                  disabled={busy}
                  onClick={() => setNetworkLinkOpen(false)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={busy || !networkTraining}
                >
                  Confirmar vínculo
                </button>
              </div>
            </form>
          </ModalShell>
        )}
        {editing && (
          <CommercialLeadEditModal
            sellers={sellers}
            item={item}
            lead={lead}
            catalogs={catalogs}
            stages={stages}
            busy={busy}
            onClose={() => setEditing(false)}
            onSave={async (payload) => {
              const saved = await onSave({
                ...payload,
                requireConfirmation: true,
              });
              if (saved) setEditing(false);
              return saved;
            }}
          />
        )}
      </aside>
    </div>
  );
}

type RetentionConfigTab = "stages" | "comments" | "statuses" | "versions";

function RetentionCrmSettings({
  catalogs,
  funnel,
  leads,
  busy,
  onClose,
  operate,
}: {
  catalogs: CustomerCatalogOption[];
  funnel?: { entry: CustomerCatalogOption; details: CommercialDetails };
  leads: WorkItem[];
  busy: boolean;
  onClose: () => void;
  operate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<OperationResult>;
}) {
  const initialStages = funnel?.details.stages?.length
    ? funnel.details.stages
    : defaultRetentionStages;
  const [tab, setTab] = useState<RetentionConfigTab>("stages");
  const [stages, setStages] = useState<
    NonNullable<CommercialDetails["stages"]>
  >(initialStages.map((stage) => ({ ...stage })));
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState("#3b82f6");
  const definitions: Record<
    Exclude<RetentionConfigTab, "stages">,
    { catalog: string; label: string; placeholder: string; color: boolean }
  > = {
    comments: {
      catalog: "retentionCommentType",
      label: "Novo tipo de comentário",
      placeholder: "Ex.: Ligação, E-mail, Visita...",
      color: false,
    },
    statuses: {
      catalog: "retentionStatus",
      label: "Novo status",
      placeholder: "Ex.: Em dia, Atrasado, Prioritário...",
      color: true,
    },
    versions: {
      catalog: "retentionVersion",
      label: "Nova versão",
      placeholder: "Ex.: Ultra, Maxi, Essencial...",
      color: false,
    },
  };
  const currentDefinition = tab === "stages" ? null : definitions[tab];
  const currentEntries = currentDefinition
    ? catalogs.filter((entry) => entry.catalog === currentDefinition.catalog)
    : [];
  const addCatalogEntry = async () => {
    if (!currentDefinition || !newName.trim()) return;
    const description = currentDefinition.color
      ? JSON.stringify({ color: newColor })
      : "";
    const result = await operate(
      {
        action: "saveCustomerCatalog",
        catalog: currentDefinition.catalog,
        name: newName.trim(),
        catalogDescription: description,
        active: true,
      },
      `${tab === "comments" ? "Tipo de comentário" : tab === "statuses" ? "Status" : "Versão"} adicionado com sucesso.`,
    );
    if (result) setNewName("");
  };
  const removeCatalogEntry = async (entry: CustomerCatalogOption) => {
    if (!window.confirm(`Excluir \"${entry.name}\"?`)) return;
    await operate(
      { action: "deleteCustomerCatalog", id: entry.id },
      "Opção excluída com sucesso.",
    );
  };
  const addStage = () => {
    if (!newName.trim()) return;
    setStages((current) => [
      ...current,
      {
        name: newName.trim(),
        color: newColor,
        won: false,
        lost: false,
        automation: false,
      },
    ]);
    setNewName("");
  };
  const removeStage = (index: number) => {
    const stage = stages[index];
    const isUsed = leads.some(
      (item) => parseCommercialLead(item.description)?.stage === stage.name,
    );
    if (
      isUsed &&
      !window.confirm(
        `A etapa \"${stage.name}\" possui clientes. Excluir mesmo assim?`,
      )
    )
      return;
    setStages((current) =>
      current.filter((_, currentIndex) => currentIndex !== index),
    );
  };
  const saveStages = async () => {
    if (!stages.length || stages.some((stage) => !stage.name.trim())) return;
    const normalizedStages = stages.map((stage, order) => {
      const normalized = stage.name
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLocaleLowerCase("pt-BR");
      return {
        ...stage,
        name: stage.name.trim(),
        won:
          stage.won ||
          (/concluido|sucesso/.test(normalized) &&
            !/sem sucesso/.test(normalized)),
        lost: stage.lost || /sem sucesso|perdido|cancelado/.test(normalized),
      };
    });
    const realFunnel =
      funnel?.entry.id && funnel.entry.id !== "retention-default";
    const result = await operate(
      {
        action: "saveCustomerCatalog",
        ...(realFunnel ? { id: funnel?.entry.id } : {}),
        catalog: "funnelStage",
        name: funnel?.entry.name || "CRM Retenção",
        catalogDescription: JSON.stringify({
          f: "r",
          s: normalizedStages.map((stage) => [
            stage.name,
            stage.color,
            Boolean(stage.won),
            Boolean(stage.lost),
            Boolean(stage.automation),
            stage.alertDays || 1,
          ]),
        }),
        active: true,
      },
      "Etapas do CRM Retenção atualizadas com sucesso.",
    );
    if (result) onClose();
  };
  const chooseTab = (next: RetentionConfigTab) => {
    setTab(next);
    setNewName("");
    setNewColor("#3b82f6");
  };
  return (
    <div
      className="modal-backdrop retention-settings-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <section
        className="modal retention-settings-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Configurar funil CRM Retenção"
      >
        <header>
          <div>
            <span className="eyebrow">CONFIGURAÇÃO</span>
            <h2>Configurar Funil CRM</h2>
          </div>
          <button
            className="icon-button"
            type="button"
            onClick={onClose}
            aria-label="Fechar"
          >
            <X size={19} />
          </button>
        </header>
        <nav
          className="retention-settings-tabs"
          aria-label="Seções da configuração"
        >
          <button
            type="button"
            className={tab === "stages" ? "active" : ""}
            onClick={() => chooseTab("stages")}
          >
            Etapas
          </button>
          <button
            type="button"
            className={tab === "comments" ? "active" : ""}
            onClick={() => chooseTab("comments")}
          >
            Comentários
          </button>
          <button
            type="button"
            className={tab === "statuses" ? "active" : ""}
            onClick={() => chooseTab("statuses")}
          >
            Status
          </button>
          <button
            type="button"
            className={tab === "versions" ? "active" : ""}
            onClick={() => chooseTab("versions")}
          >
            Versões
          </button>
        </nav>
        {tab === "stages" ? (
          <div className="retention-settings-content">
            <label>Nova etapa</label>
            <div className="retention-settings-create">
              <input
                value={newName}
                onChange={(event) => setNewName(event.target.value)}
                placeholder="Nome da etapa"
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addStage();
                  }
                }}
              />
              <label className="retention-color-field">
                Cor
                <input
                  type="color"
                  value={newColor}
                  onChange={(event) => setNewColor(event.target.value)}
                />
              </label>
              <button
                className="primary-button"
                type="button"
                disabled={!newName.trim()}
                onClick={addStage}
              >
                <Plus size={17} />
              </button>
            </div>
            <div className="retention-settings-list">
              {stages.map((stage, index) => (
                <article key={`${stage.name}-${index}`}>
                  <span className="retention-stage-order">{index + 1}.</span>
                  <input
                    type="color"
                    aria-label={`Cor de ${stage.name}`}
                    value={stage.color || "#3b82f6"}
                    onChange={(event) =>
                      setStages((current) =>
                        current.map((entry, currentIndex) =>
                          currentIndex === index
                            ? { ...entry, color: event.target.value }
                            : entry,
                        ),
                      )
                    }
                  />
                  <input
                    aria-label={`Nome da etapa ${index + 1}`}
                    value={stage.name}
                    onChange={(event) =>
                      setStages((current) =>
                        current.map((entry, currentIndex) =>
                          currentIndex === index
                            ? { ...entry, name: event.target.value }
                            : entry,
                        ),
                      )
                    }
                  />
                  <button
                    className="retention-settings-delete"
                    type="button"
                    onClick={() => removeStage(index)}
                    aria-label={`Excluir ${stage.name}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </article>
              ))}
            </div>
          </div>
        ) : (
          currentDefinition && (
            <div className="retention-settings-content">
              <label>{currentDefinition.label}</label>
              <div className="retention-settings-create">
                <input
                  value={newName}
                  onChange={(event) => setNewName(event.target.value)}
                  placeholder={currentDefinition.placeholder}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      void addCatalogEntry();
                    }
                  }}
                />
                {currentDefinition.color && (
                  <label className="retention-color-field">
                    Cor
                    <input
                      type="color"
                      value={newColor}
                      onChange={(event) => setNewColor(event.target.value)}
                    />
                  </label>
                )}
                <button
                  className="primary-button retention-settings-add"
                  type="button"
                  disabled={!newName.trim() || busy}
                  onClick={() => void addCatalogEntry()}
                >
                  <Plus size={16} /> Adicionar
                </button>
              </div>
              <div className="retention-settings-list">
                {currentEntries.length ? (
                  <PaginatedItems label="registros">
                    {currentEntries.map((entry) => {
                      const color =
                        commercialDetails(entry.description).color || "#3b82f6";
                      return (
                        <article
                          data-reminder-entity-id={entry.id}
                          key={entry.id}
                        >
                          {currentDefinition.color && (
                            <i
                              className="retention-config-swatch"
                              style={{ background: color }}
                            />
                          )}
                          <strong>{entry.name}</strong>
                          <span
                            className={
                              entry.active
                                ? "retention-active-label"
                                : "retention-inactive-label"
                            }
                          >
                            {entry.active ? "Ativo" : "Inativo"}
                          </span>
                          <button
                            className="retention-settings-delete"
                            type="button"
                            disabled={busy}
                            onClick={() => void removeCatalogEntry(entry)}
                            aria-label={`Excluir ${entry.name}`}
                          >
                            <Trash2 size={15} />
                          </button>
                        </article>
                      );
                    })}
                  </PaginatedItems>
                ) : (
                  <EmptyState compact text="Nenhuma opção cadastrada." />
                )}
              </div>
            </div>
          )
        )}
        <footer>
          <button type="button" className="secondary-button" onClick={onClose}>
            Cancelar
          </button>
          {tab === "stages" ? (
            <button
              type="button"
              className="primary-button"
              disabled={busy || !stages.length}
              onClick={() => void saveStages()}
            >
              <Save size={15} /> Concluir
            </button>
          ) : (
            <button type="button" className="primary-button" onClick={onClose}>
              Concluir
            </button>
          )}
        </footer>
      </section>
    </div>
  );
}

function RetentionLeadDetail({
  item,
  currentUserName,
  lead,
  stages,
  catalogs,
  busy,
  canEdit,
  canDelete,
  onClose,
  onEdit,
  onDelete,
  onMove,
  onSave,
  onSendToOnboarding,
}: {
  item: WorkItem;
  currentUserName?: string;
  lead: CommercialLead;
  stages: NonNullable<CommercialDetails["stages"]>;
  catalogs: CustomerCatalogOption[];
  busy: boolean;
  canEdit: boolean;
  canDelete: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => Promise<void>;
  onMove: (stage: string) => Promise<void>;
  onSave: (lead: CommercialLead) => Promise<OperationResult>;
  onSendToOnboarding: () => Promise<void>;
}) {
  const recordContext: ReminderContext = {
    module: "commercial",
    entityId: item.id,
    clientId: lead.clientId || lead.onboarding?.clientId,
    customerName: lead.customer || item.customer_name || item.title,
    title: item.title,
  };
  const commentTypes = catalogs.filter(
    (entry) => entry.active && entry.catalog === "retentionCommentType",
  );
  const temperatures = catalogs.filter(
    (entry) => entry.active && entry.catalog === "temperature",
  );
  const statuses = catalogs.filter(
    (entry) => entry.active && entry.catalog === "retentionStatus",
  );
  const [type, setType] = useState("");
  const [text, setText] = useState("");
  const [temperature, setTemperature] = useState(lead.temperature || "");
  const [editingCommentIndex, setEditingCommentIndex] = useState<number | null>(
    null,
  );
  const [editingCommentType, setEditingCommentType] = useState("");
  const [editingCommentText, setEditingCommentText] = useState("");
  const [editingCommentTemperature, setEditingCommentTemperature] =
    useState("");
  const history = [
    ...lead.follows.map((entry, sourceIndex) => ({
      ...entry,
      kind: entry.type || "Tratativa",
      source: "follow" as const,
      sourceIndex,
    })),
    ...lead.comments.map((entry, sourceIndex) => ({
      ...entry,
      kind: entry.type || "Comentário",
      source: "comment" as const,
      sourceIndex,
    })),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const statusColor =
    commercialDetails(
      statuses.find((entry) => entry.name === lead.retentionStatus)
        ?.description ?? "",
    ).color ||
    stages.find((entry) => entry.name === lead.stage)?.color ||
    "var(--primary)";
  const submitComment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!text.trim() || !type) return;
    const next = {
      ...lead,
      temperature,
      comments: [
        ...lead.comments,
        {
          type,
          text: text.trim(),
          temperature,
          author: currentUserName || lead.seller || item.owner,
          createdAt: new Date().toISOString(),
        },
      ],
    };
    const saved = await onSave(next);
    if (saved) setText("");
  };
  const openCommentEditor = (sourceIndex: number) => {
    const comment = lead.comments[sourceIndex];
    setEditingCommentIndex(sourceIndex);
    setEditingCommentType(comment.type || "Comentário");
    setEditingCommentText(comment.text);
    setEditingCommentTemperature(comment.temperature || lead.temperature || "");
  };
  const saveEditedComment = async () => {
    if (editingCommentIndex === null || !editingCommentText.trim()) return;
    const comments = lead.comments.map((entry, index) =>
      index === editingCommentIndex
        ? {
            ...entry,
            type: editingCommentType || "Comentário",
            text: editingCommentText,
            temperature: editingCommentTemperature,
          }
        : entry,
    );
    const saved = await onSave({ ...lead, comments });
    if (saved) setEditingCommentIndex(null);
  };
  return (
    <>
      <div
        className="retention-detail-backdrop"
        onMouseDown={(event) =>
          event.currentTarget === event.target && onClose()
        }
      >
        <section
          role="dialog"
          aria-modal="true"
          aria-label="Detalhes do cliente de retenção"
          className="retention-detail-page reference-retention-modal reference-record-modal"
          data-reminder-enhanced="true"
          data-detail-enhancement="disabled"
          data-reminder-source-module="commercial"
          data-reminder-source-entity-id={item.id}
          data-reminder-source-client-id={
            lead.clientId || lead.onboarding?.clientId || undefined
          }
          data-reminder-source-customer-name={
            lead.customer || item.customer_name || item.title
          }
          data-reminder-source-title={item.title}
        >
          <header
            className="reference-record-header"
            data-layout-owned="retention"
          >
            <span className="reference-record-icon">
              <UserRound size={32} />
            </span>
            <div className="reference-record-heading">
              <h2 title={"Cliente #" + (lead.clientId || item.title)}>
                <i
                  className="retention-detail-dot"
                  style={{ background: statusColor }}
                />
                Cliente #{lead.clientId || item.title}
              </h2>
              <span className="reference-stage-badge">
                {lead.stage || "Sem etapa"}
              </span>
            </div>
            <div className="reference-record-actions lead-header-actions">
              <RecordCopyLink module="commercial" id={item.id} />
              <RecordOptionsMenu name="Opções do CRM retenção">
                <RecordContextActions
                  context={recordContext}
                  retention
                  customerId={item.customer_id}
                />
              </RecordOptionsMenu>
              <button
                type="button"
                className="icon-button reference-record-close"
                onClick={onClose}
                aria-label="Fechar"
              >
                <X size={26} />
              </button>
            </div>
          </header>
          <div className="retention-detail-grid">
            <main>
              <section className="retention-detail-panel">
                <h3>
                  <FileText size={22} />
                  Informações do cliente
                </h3>
                <dl>
                  <div>
                    <dt>ID</dt>
                    <dd>#{lead.clientId || "Não informado"}</dd>
                  </div>
                  <div>
                    <dt>Razão social</dt>
                    <dd>{lead.customer || item.title}</dd>
                  </div>
                  <div>
                    <dt>Contato</dt>
                    <dd>
                      <PhoneLink phone={lead.phone || "Não informado"} />
                    </dd>
                  </div>
                  <div>
                    <dt>Data de cadastro</dt>
                    <dd>
                      {lead.entryDate
                        ? shortDate(lead.entryDate)
                        : shortDate(item.created_at)}
                    </dd>
                  </div>
                  <div>
                    <dt>Versão</dt>
                    <dd>
                      <b>{lead.version || "Não informada"}</b>
                    </dd>
                  </div>
                  <div>
                    <dt>Responsável</dt>
                    <dd>
                      <UserRound size={13} />
                      {lead.seller || item.owner}
                    </dd>
                  </div>
                  <div>
                    <dt>Status</dt>
                    <dd>{lead.retentionStatus || "Não definido"}</dd>
                  </div>
                  <div>
                    <dt>Temperatura</dt>
                    <dd>{lead.temperature || "Não definida"}</dd>
                  </div>
                </dl>
              </section>
              <form
                data-comment-composer="true"
                className="retention-comment-form retention-detail-panel"
                onSubmit={(event) => void submitComment(event)}
              >
                <h3>
                  <MessageSquareText size={22} />
                  Adicionar comentário
                </h3>
                <label>
                  Tipo *
                  <select
                    required
                    value={type}
                    onChange={(event) => setType(event.target.value)}
                  >
                    <option value="">Selecione o tipo</option>
                    {commentTypes.map((entry) => (
                      <option key={entry.id}>{entry.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Comentário *
                  <CommentInput
                    disabled={busy}
                    data-comment-input="true"
                    required
                    rows={4}
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    placeholder="Digite o comentário..."
                  />
                </label>
                <fieldset>
                  <legend>Temperatura do cliente</legend>
                  <div>
                    {temperatures
                      .map((entry) => entry.name)
                      .map((entry) => (
                        <label key={entry}>
                          <input
                            type="radio"
                            name="retention-temperature"
                            value={entry}
                            checked={temperature === entry}
                            onChange={() => setTemperature(entry)}
                          />
                          <i />
                          {entry}
                        </label>
                      ))}
                  </div>
                </fieldset>
                <button
                  className="primary-button"
                  disabled={!canEdit || busy || !type || !text.trim()}
                >
                  Registrar comentário
                </button>
              </form>
            </main>
            <aside>
              <h3>
                <CalendarDays size={22} />
                Histórico de tratativas ({history.length})
              </h3>
              <div className="retention-history-list">
                <CommentHistory>
                  {history.length ? (
                    history.map((entry, index) => (
                      <article key={`${entry.createdAt}-${index}`}>
                        <header>
                          <b>{entry.kind}</b>
                          <span>
                            <time>
                              <CalendarDays size={12} />
                              {dateTime(entry.createdAt)}
                            </time>
                            {canEdit && entry.source === "comment" && (
                              <button
                                type="button"
                                className="retention-comment-edit"
                                onClick={() =>
                                  openCommentEditor(entry.sourceIndex)
                                }
                                title="Editar comentário"
                                aria-label="Editar comentário"
                              >
                                <Pencil size={13} />
                              </button>
                            )}
                          </span>
                        </header>
                        <p>
                          <CommentContent text={entry.text} />
                        </p>
                        <footer>
                          <span
                            className={`retention-history-temperature ${(entry.temperature || lead.temperature || "").toLocaleLowerCase("pt-BR")}`}
                          >
                            <i />
                            {entry.temperature ||
                              lead.temperature ||
                              "Sem temperatura"}
                          </span>
                          <small>
                            por {entry.author || lead.seller || item.owner}
                          </small>
                        </footer>
                      </article>
                    ))
                  ) : (
                    <div className="empty-state">
                      <MessageSquareText />
                      <strong>Nenhuma tratativa registrada.</strong>
                    </div>
                  )}
                </CommentHistory>
              </div>
            </aside>
          </div>
          <footer className="retention-detail-footer">
            {canEdit && (
              <>
                <button
                  type="button"
                  className="secondary-button retention-send-onboarding"
                  disabled={
                    busy ||
                    !/^\d{6}$/.test(lead.clientId || "") ||
                    !lead.version ||
                    Boolean(lead.onboarding)
                  }
                  onClick={() => void onSendToOnboarding()}
                >
                  <UserPlus size={18} />
                  {lead.onboarding
                    ? "Cliente já encaminhado"
                    : "Enviar para onboarding"}
                </button>
                <RecordOptionsMenu
                  label="Alterar etapa"
                  name="Alterar etapa do CRM retenção"
                  icon={<Layers size={18} />}
                  upward
                >
                  {stages.map((stage) => (
                    <button
                      type="button"
                      key={stage.name}
                      aria-current={
                        lead.stage === stage.name ? "step" : undefined
                      }
                      disabled={busy || lead.stage === stage.name}
                      onClick={() => void onMove(stage.name)}
                    >
                      <i style={{ background: stage.color }} />
                      {stage.name}
                    </button>
                  ))}
                </RecordOptionsMenu>
              </>
            )}
            {canEdit && (
              <button
                type="button"
                className="secondary-button"
                disabled={busy}
                onClick={onEdit}
              >
                <Pencil size={15} /> Editar cliente
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                className="secondary-button danger-action"
                disabled={busy}
                onClick={() => void onDelete()}
              >
                <Trash2 size={15} /> Excluir cliente
              </button>
            )}
          </footer>
        </section>
      </div>
      {editingCommentIndex !== null && (
        <ModalShell
          className="retention-comment-edit-modal"
          eyebrow="CRM RETENÇÃO · HISTÓRICO"
          title="Editar comentário"
          subtitle="Atualize a comunicação registrada sem perder a autoria e a data originais."
          onClose={() => setEditingCommentIndex(null)}
        >
          <div data-comment-composer="true" className="form-grid">
            <label>
              Tipo
              <select
                value={editingCommentType}
                onChange={(event) => setEditingCommentType(event.target.value)}
              >
                {commentTypes.map((entry) => (
                  <option key={entry.id}>{entry.name}</option>
                ))}
              </select>
            </label>
            <label>
              Temperatura
              <select
                value={editingCommentTemperature}
                onChange={(event) =>
                  setEditingCommentTemperature(event.target.value)
                }
              >
                <option value="">Sem temperatura</option>
                {temperatures
                  .map((entry) => entry.name)
                  .map((entry) => (
                    <option key={entry}>{entry}</option>
                  ))}
              </select>
            </label>
            <label className="wide">
              Comentário
              <CommentInput
                disabled={busy}
                data-comment-input="true"
                rows={5}
                value={editingCommentText}
                onChange={(event) => setEditingCommentText(event.target.value)}
              />
            </label>
            <div className="form-actions wide">
              <button
                type="button"
                onClick={() => setEditingCommentIndex(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="primary-button"
                disabled={busy || !editingCommentText.trim()}
                onClick={() => void saveEditedComment()}
              >
                <Save size={15} /> Salvar comentário
              </button>
            </div>
          </div>
        </ModalShell>
      )}
    </>
  );
}

function RetentionStatusPanel({
  lead,
  catalogs,
  canEdit,
  busy,
  onSave,
}: {
  lead: CommercialLead;
  catalogs: CustomerCatalogOption[];
  canEdit: boolean;
  busy: boolean;
  onSave: (lead: CommercialLead) => Promise<OperationResult>;
}) {
  const statuses = catalogs.filter(
    (entry) => entry.active && entry.catalog === "retentionStatus",
  );
  const flags = catalogs.filter(
    (entry) => entry.active && entry.catalog === "retentionFlag",
  );
  const [status, setStatus] = useState(lead.retentionStatus || "");
  const [marks, setMarks] = useState(lead.retentionMarks || []);
  const changed =
    status !== (lead.retentionStatus || "") ||
    JSON.stringify([...marks].sort()) !==
      JSON.stringify([...(lead.retentionMarks || [])].sort());
  return (
    <section className="lead-drawer-section retention-status-panel">
      <div className="panel-header">
        <div>
          <span className="eyebrow">CRM RETENÇÃO</span>
          <h3>Status e marcações</h3>
        </div>
        {canEdit && (
          <button
            className="primary-button"
            disabled={!changed || busy}
            onClick={() =>
              void onSave({
                ...lead,
                retentionStatus: status,
                retentionMarks: marks,
              })
            }
          >
            <Save size={15} /> Salvar
          </button>
        )}
      </div>
      <div className="retention-status-controls">
        <label>
          Status
          <select
            disabled={!canEdit}
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">Selecionar status</option>
            {status && !statuses.some((entry) => entry.name === status) && (
              <option>{status}</option>
            )}
            {statuses.map((entry) => (
              <option key={entry.id}>{entry.name}</option>
            ))}
          </select>
        </label>
        <div className="retention-mark-options">
          <span>Marcações</span>
          {flags.length ? (
            flags.map((flag) => (
              <label key={flag.id}>
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={marks.includes(flag.name)}
                  onChange={() =>
                    setMarks((current) =>
                      current.includes(flag.name)
                        ? current.filter((entry) => entry !== flag.name)
                        : [...current, flag.name],
                    )
                  }
                />
                {flag.name}
              </label>
            ))
          ) : (
            <small>
              Cadastre as opções em Configurações › Comercial › Marcações da
              retenção.
            </small>
          )}
        </div>
      </div>
    </section>
  );
}

function RetentionLeadEditModal({
  item,
  lead,
  employees,
  currentUserName,
  busy,
  onClose,
  onSave,
}: {
  item: WorkItem;
  lead: CommercialLead;
  employees: AssignmentEmployee[];
  currentUserName?: string;
  busy: boolean;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>) => Promise<OperationResult>;
}) {
  const currentOwner = crmResponsible(item);
  const responsibleOptions = crmReassignmentOptions(employees, currentOwner);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const company = String(form.get("company") || "").trim();
    const owner = String(form.get("owner") || currentOwner).trim();
    if (
      owner !== currentOwner &&
      !responsibleOptions.some((person) => person.displayName === owner)
    )
      return;
    const next: CommercialLead = {
      ...lead,
      seller: owner,
      follows:
        owner === currentOwner
          ? lead.follows
          : [
              ...lead.follows,
              {
                type: "Responsável alterado",
                text: `Responsável alterado de ${currentOwner} para ${owner}.`,
                author: currentUserName || currentOwner,
                createdAt: new Date().toISOString(),
              },
            ],
      clientId: String(form.get("clientId") || "").trim(),
      customer: company,
      entryDate: String(form.get("entryDate") || ""),
      version: String(form.get("version") || "").trim(),
      phone: String(form.get("phone") || "").trim(),
    };
    void onSave({
      title: company,
      customerName: company,
      owner,
      description: JSON.stringify(next),
    });
  };
  return (
    <ModalShell
      className="retention-lead-edit-modal"
      title="Editar cliente · CRM Retenção"
      subtitle="Atualize os dados cadastrais sem perder o histórico do card."
      onClose={onClose}
    >
      <form className="form-grid commercial-lead-form" onSubmit={submit}>
        <label>
          ID *
          <input
            name="clientId"
            required
            inputMode="numeric"
            maxLength={6}
            pattern="[0-9]{6}"
            defaultValue={lead.clientId || lead.onboarding?.clientId || ""}
          />
        </label>
        <label>
          Razão social *
          <input
            name="company"
            required
            defaultValue={lead.customer || item.title}
          />
        </label>
        <label>
          Data de cadastro *
          <input
            name="entryDate"
            type="date"
            required
            defaultValue={lead.entryDate || item.created_at.slice(0, 10)}
          />
        </label>
        <label>
          Versão *
          <input
            name="version"
            required
            defaultValue={lead.version || lead.onboarding?.version || ""}
          />
        </label>
        <label>
          WhatsApp *
          <PhoneInput
            name="phone"
            required
            type="tel"
            defaultValue={lead.phone}
          />
        </label>
        <label>
          Responsável
          <SearchablePeopleSelect
            name="owner"
            searchLabel="Responsável pelo cliente de retenção"
            defaultValue={currentOwner}
            required
            disabled={busy}
          >
            {!responsibleOptions.some(
              (person) => person.displayName === currentOwner,
            ) && <option value={currentOwner}>{currentOwner}</option>}
            {responsibleOptions.map((person) => (
              <option key={person.id} value={person.displayName}>
                {person.displayName}
              </option>
            ))}
          </SearchablePeopleSelect>
          <small>
            Selecione um colaborador ativo do mesmo setor do responsável atual.
          </small>
        </label>
        <div className="form-actions wide">
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="primary-button" type="submit" disabled={busy}>
            <Save size={16} /> Salvar alterações
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function CommercialAgendaScheduleModal({
  types,
  calendarName,
  date,
  time,
  initialClientId,
  initialVersion,
  initialObservation,
  busy,
  onClose,
  onConfirm,
}: {
  types: Array<{ id: string; name: string; active: boolean }>;
  calendarName: string;
  date: string;
  time: string;
  initialClientId: string;
  initialVersion: string;
  initialObservation: string;
  busy: boolean;
  onClose: () => void;
  onConfirm: (details: {
    description: string;
    clientId: string;
    version: string;
    agendaTypeId: string;
    observation: string;
  }) => Promise<void>;
}) {
  const [description, setDescription] = useState("");
  const [clientId, setClientId] = useState(initialClientId);
  const [version, setVersion] = useState(initialVersion);
  const [observation, setObservation] = useState(initialObservation);
  const [agendaTypeId, setAgendaTypeId] = useState("");
  const agendaTypes = selectableAgendaTypes(types);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const submittingRef = useRef(false);
  const valid =
    /^\d{6}$/.test(clientId.replace(/\D/g, "")) &&
    Boolean(version.trim()) &&
    agendaTypes.some((type) => type.id === agendaTypeId);
  return (
    <ModalShell
      title="Agendar e enviar para acompanhamento"
      subtitle={`${calendarName} · ${date} às ${time}`}
      onClose={onClose}
    >
      <form
        className="form-grid"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!valid || busy || submittingRef.current) return;
          submittingRef.current = true;
          setSubmitting(true);
          setError("");
          try {
            await onConfirm({
              description,
              clientId,
              version,
              agendaTypeId,
              observation,
            });
          } catch (caught) {
            setError(
              caught instanceof Error
                ? caught.message
                : "Não foi possível agendar e enviar. Tente novamente.",
            );
          } finally {
            submittingRef.current = false;
            setSubmitting(false);
          }
        }}
      >
        <label>
          Versão *
          <input
            value={version}
            onChange={(event) => setVersion(event.target.value)}
            placeholder="Ex.: Essencial"
          />
        </label>
        <label>
          ID do cliente *
          <input
            inputMode="numeric"
            maxLength={6}
            value={clientId}
            onChange={(event) =>
              setClientId(event.target.value.replace(/\D/g, "").slice(0, 6))
            }
            placeholder="000000"
          />
        </label>
        <label className="wide">
          Tipo de agendamento *
          <select
            aria-label="Tipo de agendamento *"
            value={agendaTypeId}
            onChange={(event) => setAgendaTypeId(event.target.value)}
            required
          >
            <option value="">Selecione o tipo</option>
            {agendaTypes.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </select>
          {!agendaTypes.length && (
            <small role="status">
              Nenhum tipo ativo. Cadastre um tipo nas configurações da Agenda.
            </small>
          )}
        </label>
        <label className="wide">
          Descrição do compromisso
          <textarea
            rows={4}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Adicione os detalhes para a agenda."
          />
        </label>
        <label className="wide">
          Observação comercial
          <textarea
            rows={3}
            value={observation}
            onChange={(event) => setObservation(event.target.value)}
            placeholder="Informações para o time de acompanhamento."
          />
        </label>
        {error && (
          <p className="commercial-schedule-error wide" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions wide">
          <button type="button" onClick={onClose} disabled={submitting || busy}>
            Cancelar
          </button>
          <button
            className="primary-button"
            type="submit"
            disabled={busy || submitting || !valid}
          >
            <Save size={15} />{" "}
            {submitting ? "Agendando e enviando…" : "Agendar e enviar"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function CommercialLeadDrawerLegacy({
  item,
  catalogs,
  agendaModule,
  funnels,
  funnel,
  details,
  busy,
  canEdit,
  canDelete,
  startEditing,
  startLossReason,
  onClose,
  onSave,
  onAgendaOperation,
  onDelete,
}: {
  item: WorkItem;
  catalogs: CustomerCatalogOption[];
  agendaModule: AgendaModuleData | null;
  funnels: Array<{ entry: CustomerCatalogOption; details: CommercialDetails }>;
  funnel?: CustomerCatalogOption;
  details?: CommercialDetails;
  busy: boolean;
  canEdit: boolean;
  canDelete: boolean;
  startEditing: boolean;
  startLossReason: boolean;
  requestedLossStage?: string;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>) => Promise<OperationResult>;
  onAgendaOperation: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<OperationResult>;
  onDelete: () => Promise<void>;
}) {
  const lead = parseCommercialLead(item.description) ?? {
    kind: "commercialLead",
    phone: "",
    source: "",
    seller: item.owner,
    funnel: funnel?.name ?? "",
    stage: "",
    temperature: "",
    labels: [],
    products: [],
    score: 0,
    entryDate: "",
    customer: item.customer_name,
    follows: [],
    comments: [],
  };
  const [followText, setFollowText] = useState("");
  const [commentText, setCommentText] = useState("");
  const [editing, setEditing] = useState(startEditing);
  const stages = details?.stages?.filter((entry) => entry.name.trim()) ?? [];
  const followTypes = catalogs.filter(
    (entry) => entry.active && entry.catalog === "followUpType",
  );
  const labelCatalogs = catalogs.filter(
    (entry) => entry.active && entry.catalog === "commercialLabel",
  );
  const [stage, setStage] = useState(lead.stage);
  const flow: CommercialFlow =
    item.record_type === commercialRecordType("qualification")
      ? "qualification"
      : "crm";
  const [showQualification, setShowQualification] = useState(false);
  const [showLossReason, setShowLossReason] = useState(startLossReason);
  const [showLabelPicker, setShowLabelPicker] = useState(false);
  const [lossReason, setLossReason] = useState("");
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [targetFunnelId, setTargetFunnelId] = useState("");
  const schedulingNow = useActivityClock();
  const minimumScheduleDate = commercialMinimumDateKey(schedulingNow);
  const [slotDate, setSlotDate] = useState(() =>
    firstBusinessScheduleDate(minimumScheduleDate),
  );
  const [slot, setSlot] = useState("");
  useEffect(() => {
    if (slotDate && slotDate < minimumScheduleDate) {
      setSlotDate(firstBusinessScheduleDate(minimumScheduleDate));
      setSlot("");
    }
  }, [minimumScheduleDate, slotDate]);
  const [scheduleMessage, setScheduleMessage] = useState("");
  const crmFunnels = funnels.filter(
    (entry) => entry.details.functionality === commercialFlowLabel("crm"),
  );
  const lossReasons = catalogs.filter(
    (entry) => entry.active && entry.catalog === "lossReason",
  );
  const wonStage =
    stages.find((entry) => entry.won)?.name ??
    stages.find((entry) => /ganho|conclu/i.test(entry.name))?.name ??
    lead.stage;
  const lostStage =
    stages.find((entry) => entry.lost)?.name ??
    stages.find((entry) => /perd/i.test(entry.name))?.name ??
    lead.stage;
  const activationCalendar = agendaModule?.calendars.find((calendar) =>
    `${calendar.name} ${calendar.departmentName}`
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .includes("sucesso do cliente ativacao"),
  );
  const availableSlots = availableCommercialSlots({
    date: slotDate,
    agendaId: activationCalendar?.id,
    commitments: agendaModule?.commitments ?? [],
    now: schedulingNow,
    holiday: isBrazilianHoliday(slotDate),
  });
  const saveLead = async (next: CommercialLead) => {
    const result = await onSave({ description: JSON.stringify(next) });
    if (result) {
      setFollowText("");
      setCommentText("");
    }
    return result;
  };
  const qualifiedStage =
    stages.find((entry) => /qualificado|conclu/i.test(entry.name))?.name ??
    "Qualificado";
  const sendQualifiedCopyToCrm = async () => {
    const target = crmFunnels.find(
      (entry) => entry.entry.id === targetFunnelId,
    );
    const targetStage = target?.details.stages?.find((entry) =>
      entry.name.trim(),
    )?.name;
    if (!target || !targetStage) return;
    const now = new Date().toISOString();
    const note = {
      type: "Qualificação",
      text: `Lead qualificado e enviado para ${target.entry.name}.`,
      createdAt: now,
    };
    const copy = {
      ...lead,
      sourceQualificationId: item.id,
      qualification: "qualified" as const,
      funnel: target.entry.name,
      stage: targetStage,
      follows: [...lead.follows, note],
    };
    const copied = await onAgendaOperation(
      {
        action: "createWorkItem",
        module: "commercial",
        recordType: commercialRecordType("crm"),
        title: item.title,
        customerName: lead.customer || item.customer_name,
        owner: lead.seller || item.owner,
        team: item.team || "Comercial",
        priority: item.priority || "P3",
        amountCents: item.amount_cents,
        description: JSON.stringify(copy),
      },
      "Lead enviado para o CRM.",
    );
    if (copied)
      await saveLead({
        ...lead,
        qualification: "qualified",
        stage: qualifiedStage,
        follows: [...lead.follows, note],
      });
  };
  return (
    <div
      className="drawer-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <aside
        className="drawer commercial-lead-drawer"
        data-reminder-source-module="commercial"
        data-reminder-source-entity-id={item.id}
        data-reminder-source-client-id={
          lead.clientId || lead.onboarding?.clientId || undefined
        }
        data-reminder-source-customer-name={
          lead.customer || item.customer_name || item.title
        }
        data-reminder-source-title={item.title}
      >
        <header className="drawer-head simple">
          <div>
            <span className="eyebrow">
              {commercialFlowLabel(
                item.record_type.includes("qualificação")
                  ? "qualification"
                  : "crm",
              )}{" "}
              · {lead.stage || "Sem etapa"}
            </span>
            <h2>{item.title}</h2>
            <p>{lead.customer || "Lead sem cliente vinculado"}</p>
          </div>
          <div className="lead-header-actions">
            {canEdit && (
              <button
                className="secondary-button"
                onClick={() => setEditing(true)}
              >
                <Pencil size={15} /> Editar
              </button>
            )}
            {canDelete && (
              <button
                className="secondary-button danger-action"
                disabled={busy}
                onClick={() => void onDelete()}
              >
                <Trash2 size={15} /> Excluir
              </button>
            )}
            <button
              className="icon-button"
              onClick={onClose}
              aria-label="Fechar"
            >
              <X size={20} />
            </button>
          </div>
        </header>
        <div className="commercial-lead-drawer-content">
          <section className="lead-summary-grid">
            <div>
              <span>Contato</span>
              <strong>
                <PhoneLink phone={lead.phone || "Não informado"} />
              </strong>
              <small>{lead.source || "Origem não definida"}</small>
            </div>
            <div>
              <span>Responsável</span>
              <strong>{crmResponsible(item) || "Não definido"}</strong>
              <small>{lead.temperature || "Sem temperatura"}</small>
            </div>
            <div>
              <span>Valor estimado</span>
              <strong>
                {item.amount_cents ? formatMoney(item.amount_cents) : "—"}
              </strong>
              <small>Score {"★".repeat(lead.score || 0) || "—"}</small>
            </div>
          </section>
          <section className="lead-drawer-section lead-labels-section">
            <div className="panel-header">
              <div>
                <span className="eyebrow">ETIQUETAS</span>
                <h3>Classificar lead</h3>
                <p>
                  As etiquetas selecionadas ficam visíveis diretamente no card.
                </p>
              </div>
              <button
                type="button"
                className="secondary-button"
                disabled={!canEdit || busy || labelCatalogs.length === 0}
                onClick={() => setShowLabelPicker(true)}
              >
                <Plus size={15} /> Selecionar etiquetas
              </button>
            </div>
            {lead.labels.length > 0 && (
              <div className="selected-label-list">
                {lead.labels.map((label) => (
                  <span
                    key={label}
                    style={
                      {
                        "--label-color": commercialLabelColor(label),
                      } as CSSProperties
                    }
                  >
                    <i />
                    {label}
                  </span>
                ))}
              </div>
            )}
            {labelCatalogs.length === 0 && (
              <small>
                Cadastre etiquetas em Comercial › Configuração › Etiquetas.
              </small>
            )}
            {showLabelPicker && (
              <LeadLabelPicker
                selected={lead.labels}
                labels={labelCatalogs}
                busy={busy}
                onClose={() => setShowLabelPicker(false)}
                onChange={(labels) => {
                  void saveLead({ ...lead, labels }).then((result) => {
                    if (result) setShowLabelPicker(false);
                  });
                }}
              />
            )}
          </section>
          {flow === "qualification" && (
            <section className="lead-drawer-section commercial-outcome-section">
              <div className="panel-header">
                <div>
                  <span className="eyebrow">VALIDAÇÃO</span>
                  <h3>Qualificação do lead</h3>
                </div>
              </div>
              {!showQualification && !showLossReason ? (
                <div className="drawer-actions">
                  <button
                    className="secondary-button danger-action"
                    disabled={!canEdit || busy}
                    onClick={() => setShowLossReason(true)}
                  >
                    Desqualificado
                  </button>
                  <button
                    className="primary-button"
                    disabled={!canEdit || busy}
                    onClick={() => setShowQualification(true)}
                  >
                    Qualificado (com envio para CRM)
                  </button>
                </div>
              ) : showLossReason ? (
                <div className="lead-control-grid">
                  <label className="wide">
                    Motivo da perda
                    <select
                      value={lossReason}
                      onChange={(event) => setLossReason(event.target.value)}
                    >
                      <option value="">Selecione o motivo</option>
                      {lossReasons.map((entry) => (
                        <option key={entry.id} value={entry.name}>
                          {entry.name}
                        </option>
                      ))}
                    </select>
                    {lossReasons.length === 0 && (
                      <small>
                        Cadastre os motivos em Comercial › Configuração ›
                        Motivos de perda.
                      </small>
                    )}
                  </label>
                  <div className="drawer-actions wide">
                    <button
                      className="secondary-button"
                      onClick={() => setShowLossReason(false)}
                    >
                      Cancelar
                    </button>
                    <button
                      className="secondary-button danger-action"
                      disabled={!canEdit || busy || !lossReason}
                      onClick={() =>
                        void saveLead({
                          ...lead,
                          qualification: "disqualified",
                          stage: "Desqualificado",
                          comments: [
                            ...lead.comments,
                            {
                              text: `Motivo da perda: ${lossReason}`,
                              createdAt: new Date().toISOString(),
                            },
                          ],
                        })
                      }
                    >
                      Confirmar desqualificação
                    </button>
                  </div>
                </div>
              ) : (
                <div className="lead-control-grid">
                  <label className="wide">
                    Enviar para o CRM
                    <select
                      value={targetFunnelId}
                      onChange={(event) =>
                        setTargetFunnelId(event.target.value)
                      }
                    >
                      <option value="">Selecione o CRM</option>
                      {crmFunnels.map(({ entry }) => (
                        <option key={entry.id} value={entry.id}>
                          {entry.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="drawer-actions wide">
                    <button
                      className="secondary-button"
                      onClick={() => setShowQualification(false)}
                    >
                      Cancelar
                    </button>
                    <button
                      className="primary-button"
                      disabled={!canEdit || busy || !targetFunnelId}
                      onClick={() => {
                        const target = crmFunnels.find(
                          (entry) => entry.entry.id === targetFunnelId,
                        );
                        const targetStage = target?.details.stages?.find(
                          (entry) => entry.name.trim(),
                        )?.name;
                        if (target && targetStage)
                          void onSave({
                            recordType: commercialRecordType("crm"),
                            description: JSON.stringify({
                              ...lead,
                              qualification: "qualified",
                              funnel: target.entry.name,
                              stage: targetStage,
                            }),
                          }).then((result) => {
                            if (result) onClose();
                          });
                      }}
                    >
                      Enviar para o CRM
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}
          {flow === "crm" && (
            <section className="lead-drawer-section commercial-outcome-section">
              <div className="panel-header">
                <div>
                  <span className="eyebrow">RESULTADO COMERCIAL</span>
                  <h3>Fechar oportunidade</h3>
                </div>
              </div>
              <div className="drawer-actions">
                <button
                  className="primary-button"
                  disabled={!canEdit || busy}
                  onClick={() => {
                    setStage(wonStage);
                    setShowOnboarding(true);
                  }}
                >
                  Ganho
                </button>
                <button
                  className="secondary-button danger-action"
                  disabled={!canEdit || busy}
                  onClick={() => void saveLead({ ...lead, stage: lostStage })}
                >
                  Perdido
                </button>
              </div>
              {showOnboarding && (
                <div className="commercial-onboarding-box">
                  <strong>
                    Valor convertido: {formatMoney(item.amount_cents)}
                  </strong>
                  <p>
                    Defina se o onboarding será encaminhado com ou sem um
                    horário reservado.
                  </p>
                  <div className="drawer-actions">
                    <button
                      className="secondary-button"
                      disabled={!canEdit || busy}
                      onClick={() => {
                        const journey = {
                          kind: "csJourney",
                          phase: "validation",
                          sourceLeadId: item.id,
                          firstMeetingAt: "",
                          trainingAt: "",
                          rescheduledAt: "",
                          follows: [],
                        };
                        void onAgendaOperation(
                          {
                            action: "createWorkItem",
                            module: "cs",
                            recordType: "Onboarding",
                            title: item.title,
                            customerName: lead.customer || item.customer_name,
                            owner: "Coordenação de CS",
                            team: "Sucesso do Cliente",
                            priority: "P3",
                            amountCents: item.amount_cents,
                            description: JSON.stringify(journey),
                          },
                          "Cliente enviado para validação de Onboarding.",
                        ).then((result) => {
                          if (result)
                            void saveLead({
                              ...lead,
                              stage: wonStage,
                              onboarding: {
                                status: "sent",
                                sentAt: new Date().toISOString(),
                              },
                            });
                        });
                      }}
                    >
                      Encaminhar para Onboarding
                    </button>
                    <button
                      className="primary-button"
                      type="button"
                      onClick={() =>
                        setScheduleMessage(
                          "Selecione uma data e um dos horários disponíveis.",
                        )
                      }
                    >
                      Verificar horários disponíveis
                    </button>
                  </div>
                  {scheduleMessage && (
                    <div className="commercial-schedule-controls">
                      <label>
                        Data
                        <input
                          type="date"
                          min={minimumScheduleDate}
                          value={slotDate}
                          onChange={(event) => {
                            setSlotDate(event.target.value);
                            setSlot("");
                          }}
                        />
                      </label>
                      <div>
                        <span>Horários disponíveis</span>
                        <div className="commercial-slot-list">
                          {availableSlots.map((option) => (
                            <button
                              type="button"
                              key={option}
                              className={slot === option ? "selected" : ""}
                              onClick={() => setSlot(option)}
                            >
                              {option}
                            </button>
                          ))}
                        </div>
                        {availableSlots.length === 0 && (
                          <small>
                            Não há vaga neste dia. Selecione outra data para ver
                            horários próximos.
                          </small>
                        )}
                      </div>
                      {slot && (
                        <button
                          className="primary-button"
                          disabled={busy || !canEdit}
                          onClick={() => {
                            const type = findJourneyAgendaType(
                              agendaModule?.types ?? [],
                              "Treinamento",
                            );
                            const status = agendaModule?.statuses.find(
                              (entry) => entry.active,
                            );
                            const responsible =
                              agendaModule?.collaborators.find((entry) =>
                                Boolean(
                                  activationCalendar &&
                                  entry.agendaIds?.includes(
                                    activationCalendar.id,
                                  ),
                                ),
                              );
                            if (
                              !activationCalendar ||
                              !type ||
                              !status ||
                              !responsible
                            ) {
                              setScheduleMessage(
                                "Configure agenda, tipo, status e colaborador ativo em Sucesso do Cliente Ativação.",
                              );
                              return;
                            }
                            const startsAt = commercialSlotStartsAt(
                              slotDate,
                              slot,
                            );
                            const endsAt = new Date(
                              new Date(startsAt).getTime() + 60 * 60 * 1000,
                            ).toISOString();
                            void onAgendaOperation(
                              {
                                action: "createAgendaCommitment",
                                agendaId: activationCalendar.id,
                                agendaTypeId: type.id,
                                agendaStatusId: status.id,
                                responsibleUserId: responsible.id,
                                title: `Kick off · ${item.title}`,
                                description: `Kick off agendado pelo Comercial para ${lead.customer || item.title}`,
                                startsAt,
                                endsAt,
                                participantUserIds: [],
                                recurrence: "none",
                              },
                              "Horário de onboarding reservado com sucesso.",
                            ).then((result) => {
                              if (result)
                                void onAgendaOperation(
                                  {
                                    action: "createWorkItem",
                                    module: "cs",
                                    recordType: "Onboarding",
                                    title: item.title,
                                    customerName:
                                      lead.customer || item.customer_name,
                                    owner: "Coordenação de CS",
                                    team: "Sucesso do Cliente",
                                    priority: "P3",
                                    amountCents: item.amount_cents,
                                    description: JSON.stringify({
                                      kind: "csJourney",
                                      phase: "validation",
                                      sourceLeadId: item.id,
                                      scheduledAt: startsAt,
                                      firstMeetingAt: startsAt,
                                      firstMeetingTime: slot,
                                      firstMeetingCommitmentId: result.id,
                                      status: "Pendente",
                                      follows: [
                                        {
                                          kind: "Comercial",
                                          text: `Kick off agendado pelo Comercial para ${new Intl.DateTimeFormat("pt-BR").format(new Date(startsAt))} às ${slot}.`,
                                          createdAt: new Date().toISOString(),
                                          actor: lead.seller || item.owner,
                                        },
                                      ],
                                    }),
                                  },
                                  "Cliente enviado para validação de Onboarding.",
                                ).then((created) => {
                                  if (created)
                                    void saveLead({
                                      ...lead,
                                      stage: wonStage,
                                      onboarding: {
                                        status: "scheduled",
                                        date: slotDate,
                                        time: slot,
                                        commitmentId: result.id,
                                        sentAt: new Date().toISOString(),
                                      },
                                    });
                                });
                            });
                          }}
                        >
                          Marcar como agendado
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
          <section className="lead-drawer-section">
            <div className="panel-header">
              <div>
                <span className="eyebrow">PRODUTOS</span>
                <h3>Interesse do lead</h3>
              </div>
            </div>
            {lead.products.length === 0 ? (
              <p>Nenhum produto vinculado.</p>
            ) : (
              <div className="lead-products-drawer">
                {lead.products.map((product, index) => (
                  <div key={`${product.product}-${index}`}>
                    <span>
                      <strong>{product.product}</strong>
                      <small>
                        {product.plan || "Plano"} · {product.quantity} un.
                      </small>
                    </span>
                    <b>
                      {formatMoney(
                        Math.round(product.value * product.quantity * 100),
                      )}
                    </b>
                  </div>
                ))}
              </div>
            )}
          </section>
          <section
            data-comment-composer="true"
            className="lead-drawer-section lead-interaction-section"
          >
            <div className="panel-header">
              <div>
                <span className="eyebrow">ETAPA E FOLLOW-UP</span>
                <h3>Registrar interação</h3>
              </div>
            </div>
            <div className="lead-control-grid">
              <label>
                Etapa atual
                <select
                  value={stage}
                  disabled={!canEdit}
                  onChange={(event) => setStage(event.target.value)}
                >
                  {stages.map((entry) => (
                    <option key={entry.name}>{entry.name}</option>
                  ))}
                </select>
              </label>
              <label>
                Tipo de follow-up
                <select id="lead-follow-type" disabled={!canEdit}>
                  <option value="">Selecionar</option>
                  {followTypes.map((entry) => (
                    <option key={entry.id}>{entry.name}</option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              O que aconteceu?
              <CommentInput
                data-comment-input="true"
                data-comment-kind="follow"
                value={followText}
                disabled={!canEdit}
                onChange={(event) => setFollowText(event.target.value)}
                placeholder="Registre o contexto, acordo ou próximo passo."
                rows={4}
              />
            </label>
            <div className="drawer-actions">
              <button
                className="primary-button"
                disabled={
                  busy ||
                  !canEdit ||
                  (!followText.trim() && stage === lead.stage)
                }
                onClick={() => {
                  const type =
                    (
                      document.getElementById(
                        "lead-follow-type",
                      ) as HTMLSelectElement | null
                    )?.value || "Atualização";
                  void saveLead({
                    ...lead,
                    stage,
                    follows: followText.trim()
                      ? [
                          ...lead.follows,
                          {
                            type,
                            text: followText.trim(),
                            createdAt: new Date().toISOString(),
                          },
                        ]
                      : lead.follows,
                  });
                }}
              >
                Registrar follow-up
              </button>
            </div>
          </section>
          <section data-comment-composer="true" className="lead-drawer-section">
            <div className="panel-header">
              <div>
                <span className="eyebrow">COMENTÁRIO INTERNO</span>
                <h3>Histórico do lead</h3>
              </div>
            </div>
            <label>
              Adicionar comentário
              <CommentInput
                data-comment-input="true"
                value={commentText}
                disabled={!canEdit}
                onChange={(event) => setCommentText(event.target.value)}
                placeholder="Inclua uma observação avulsa para o histórico."
                rows={3}
              />
            </label>
            <div className="drawer-actions">
              <button
                className="secondary-button"
                disabled={busy || !canEdit || !commentText.trim()}
                onClick={() =>
                  void saveLead({
                    ...lead,
                    comments: [
                      ...lead.comments,
                      {
                        text: commentText,
                        createdAt: new Date().toISOString(),
                      },
                    ],
                  })
                }
              >
                <MessageSquareText size={15} /> Adicionar comentário
              </button>
            </div>
            {lead.comments.length > 0 && (
              <div className="lead-follow-history lead-comments-history">
                <CommentHistory>
                  {lead.comments
                    .slice()
                    .reverse()
                    .map((comment, index) => (
                      <article key={`${comment.createdAt}-${index}`}>
                        <strong>Comentário interno</strong>
                        <time>{dateTime(comment.createdAt)}</time>
                        <p>
                          <CommentContent text={comment.text} />
                        </p>
                      </article>
                    ))}
                </CommentHistory>
              </div>
            )}
          </section>
          <section className="lead-drawer-section">
            <div className="panel-header">
              <div>
                <span className="eyebrow">HISTÓRICO</span>
                <h3>Follow-ups</h3>
              </div>
            </div>
            {lead.follows.length === 0 ? (
              <p>Nenhuma interação registrada.</p>
            ) : (
              <div className="lead-follow-history">
                {lead.follows
                  .slice()
                  .reverse()
                  .map((follow, index) => (
                    <article key={`${follow.createdAt}-${index}`}>
                      <strong>{follow.type}</strong>
                      <time>{dateTime(follow.createdAt)}</time>
                      <p>{follow.text}</p>
                    </article>
                  ))}
              </div>
            )}
          </section>
        </div>
        {editing && (
          <CommercialLeadEditModal
            item={item}
            lead={lead}
            catalogs={catalogs}
            stages={stages}
            busy={busy}
            onClose={() => setEditing(false)}
            onSave={async (payload) => {
              const result = await onSave({
                ...payload,
                requireConfirmation: true,
              });
              if (result) setEditing(false);
              return result;
            }}
          />
        )}
      </aside>
    </div>
  );
}

function CommercialLeadEditModal({
  sellers = [],
  item,
  lead,
  catalogs,
  stages,
  busy,
  onClose,
  onSave,
}: {
  sellers?: CommercialSeller[];
  item: WorkItem;
  lead: CommercialLead;
  catalogs: CustomerCatalogOption[];
  stages: NonNullable<CommercialDetails["stages"]>;
  busy: boolean;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>) => Promise<OperationResult>;
}) {
  return (
    <CommercialLeadModal
      flow={commercialFlowFromRecordType(item.record_type)}
      catalogs={catalogs}
      funnel={{
        id: lead.funnel,
        catalog: "funnelStage",
        name: lead.funnel,
        description: "",
        active: true,
      }}
      details={{ stages }}
      sellers={sellers}
      existingCustomerNames={[]}
      initialItem={item}
      busy={busy}
      onClose={onClose}
      onSave={(payload) => void onSave(payload)}
    />
  );
}

type CsJourney = {
  kind: "csJourney";
  phase:
    "validation" | "activation" | "validationFinal" | "evolution" | "closed";
  sourceLeadId?: string;
  clientId?: string;
  scheduledAt?: string;
  commerciallyApproved?: boolean;
  firstMeetingAt?: string;
  firstMeetingTime?: string;
  firstMeetingCommitmentId?: string;
  trainingAt?: string;
  trainingTime?: string;
  trainingCommitmentId?: string;
  rescheduledAt?: string;
  rescheduledTime?: string;
  meetingLink?: string;
  finalReason?: string;
  approvalReason?: string;
  status?: string;
  usage?: string;
  callStatus?: string;
  conferenceRequestedAt?: string;
  conferenceConfirmedAt?: string;
  features?: string[];
  featuresBase?: string[];
  featuresActive?: string[];
  featuresPlus?: string[];
  labels?: string[];
  follows: Array<{
    text: string;
    createdAt: string;
    type?: string;
    author?: string;
  }>;
};
const parseCsJourney = (value: string): CsJourney | null => {
  try {
    const item = JSON.parse(value) as Partial<CsJourney>;
    return item.kind === "csJourney"
      ? {
          kind: "csJourney",
          phase: item.phase ?? "validation",
          sourceLeadId: item.sourceLeadId,
          clientId: item.clientId,
          scheduledAt: item.scheduledAt,
          commerciallyApproved: Boolean(item.commerciallyApproved),
          firstMeetingAt: item.firstMeetingAt,
          firstMeetingTime: item.firstMeetingTime,
          firstMeetingCommitmentId: item.firstMeetingCommitmentId,
          trainingAt: item.trainingAt,
          trainingTime: item.trainingTime,
          trainingCommitmentId: item.trainingCommitmentId,
          rescheduledAt: item.rescheduledAt,
          rescheduledTime: item.rescheduledTime,
          meetingLink: item.meetingLink,
          finalReason: item.finalReason,
          approvalReason: item.approvalReason,
          status: item.status,
          usage: item.usage,
          callStatus: item.callStatus,
          conferenceRequestedAt: item.conferenceRequestedAt,
          conferenceConfirmedAt: item.conferenceConfirmedAt,
          features: Array.isArray(item.features) ? item.features : [],
          featuresBase: Array.isArray(item.featuresBase)
            ? item.featuresBase
            : [],
          featuresActive: Array.isArray(item.featuresActive)
            ? item.featuresActive
            : [],
          featuresPlus: Array.isArray(item.featuresPlus)
            ? item.featuresPlus
            : [],
          labels: Array.isArray(item.labels) ? item.labels : [],
          follows: Array.isArray(item.follows) ? item.follows : [],
        }
      : null;
  } catch {
    return null;
  }
};

type EnterpriseFeature = {
  id: string;
  name: string;
  category: string;
  status: string;
  percentage: number;
  activatedAt: string;
  updatedAt: string;
  owner: string;
  notes: string;
};
type EnterpriseUnit = {
  followUp?: NonNullable<ReturnType<typeof parseJourney>>;
  followUpOwner?: string;
  followUpUpdatedAt?: string;
  sourceLeadId?: string;
  saleObservation?: string;
  commercialObservation?: string;
  trainingRequired?: boolean;
  trainingPending?: boolean;
  pendingFollowUp?: boolean;
  trackingScore?: number;
  lastInteractionAt?: string;
  id: string;
  customerId?: string;
  name: string;
  externalId: string;
  city: string;
  state: string;
  contact: string;
  phone: string;
  email: string;
  usageStatus: string;
  usagePercent: number;
  lastAnalysis: string;
  implementationAt?: string;
  notes: string;
  status: string;
  active: boolean;
  features: EnterpriseFeature[];
};
type EnterpriseHistory = {
  id: string;
  createdAt: string;
  user: string;
  type: string;
  text: string;
  title?: string;
  participants?: string;
  meetingLink?: string;
  scheduledFor?: string;
  scheduledCommitmentId?: string;
  unitId?: string;
  previousStatus?: string;
  nextStatus?: string;
};
type EnterpriseNetwork = {
  kind: "enterpriseNetwork";
  contact: string;
  phone: string;
  email: string;
  status: string;
  notes: string;
  startedAt: string;
  units: EnterpriseUnit[];
  history: EnterpriseHistory[];
};
const networkId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const parseEnterpriseNetwork = (value: string): EnterpriseNetwork | null => {
  try {
    const entry = JSON.parse(value) as Partial<EnterpriseNetwork>;
    return entry.kind === "enterpriseNetwork"
      ? {
          kind: "enterpriseNetwork",
          contact: entry.contact ?? "",
          phone: entry.phone ?? "",
          email: entry.email ?? "",
          status: entry.status ?? "Em acompanhamento",
          notes: entry.notes ?? "",
          startedAt: entry.startedAt ?? "",
          units: Array.isArray(entry.units)
            ? entry.units.map((unit) => ({
                id: unit.id ?? networkId(),
                customerId: unit.customerId,
                followUp: unit.followUp
                  ? (parseJourney(JSON.stringify(unit.followUp)) ?? undefined)
                  : undefined,
                followUpOwner: unit.followUpOwner,
                followUpUpdatedAt: unit.followUpUpdatedAt,
                sourceLeadId: unit.sourceLeadId,
                saleObservation: unit.saleObservation,
                commercialObservation: unit.commercialObservation,
                trainingRequired:
                  typeof unit.trainingRequired === "boolean"
                    ? unit.trainingRequired
                    : unit.pendingFollowUp === true,
                trainingPending: unit.trainingPending,
                pendingFollowUp: unit.pendingFollowUp === true,
                trackingScore: unit.trackingScore,
                lastInteractionAt: unit.lastInteractionAt,
                name: unit.name ?? "",
                externalId: unit.externalId ?? "",
                city: unit.city ?? "",
                state: unit.state ?? "",
                contact: unit.contact ?? "",
                phone: unit.phone ?? "",
                email: unit.email ?? "",
                usageStatus: unit.usageStatus ?? "Não iniciada",
                usagePercent: Number(unit.usagePercent ?? 0),
                lastAnalysis: unit.lastAnalysis ?? "",
                implementationAt: unit.implementationAt ?? "",
                notes: unit.notes ?? "",
                status: unit.status ?? "Não iniciada",
                active: unit.active !== false,
                features: Array.isArray(unit.features) ? unit.features : [],
              }))
            : [],
          history: Array.isArray(entry.history) ? entry.history : [],
        }
      : null;
  } catch {
    return null;
  }
};
const enterpriseNetworkFor = (
  item: WorkItem,
  records: WorkItem[] = [],
): EnterpriseNetwork => {
  const network = parseEnterpriseNetwork(item.description) ?? {
    kind: "enterpriseNetwork" as const,
    contact: "",
    phone: "",
    email: "",
    status: item.status || "Em acompanhamento",
    notes: item.description || "Registro estratégico importado",
    startedAt: item.created_at.slice(0, 10),
    units: [],
    history: [],
  };
  return {
    ...network,
    units: network.units.map((unit) => ({
      ...unit,
      ...(records.length || unit.followUp
        ? strategicTracking(unit, item.id, records)
        : {
            trainingPending:
              unit.trainingPending ?? unit.trainingRequired === true,
          }),
    })),
  };
};
const enterpriseTone = (percent: number, active = true) =>
  !active
    ? "neutral"
    : percent >= 75
      ? "positive"
      : percent >= 40
        ? "warning"
        : "negative";

function EnterpriseNetworksModule({
  items,
  customers,
  employees,
  catalogs,
  agendaModule,
  taskModule,
  currentUser,
  busy,
  canEdit,
  canDelete,
  canCreateTask,
  operate,
  onOpenSettings,
}: {
  items: WorkItem[];
  customers: Customer[];
  employees: AssignmentEmployee[];
  catalogs: CustomerCatalogOption[];
  agendaModule: AgendaModuleData | null;
  taskModule: TaskModuleData | null;
  currentUser: AppData["user"];
  busy: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canCreateTask: boolean;
  operate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<OperationResult>;
  onOpenSettings?: () => void;
}) {
  const [query, setQuery] = useState("");
  const [owner, setOwner] = useState("all");
  const [status, setStatus] = useState("all");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<WorkItem | null>(null);
  const [selected, setSelected] = useState<WorkItem | null>(null);
  const [enterpriseView, setEnterpriseView] = useState<"grid" | "list">("grid");
  const networks = items
    .filter(
      (item) =>
        item.module === "cs" &&
        (parseEnterpriseNetwork(item.description) ||
          /conta estrat|cliente grande|rede/i.test(item.record_type)),
    )
    .map((item) => ({
      ...item,
      description: JSON.stringify(enterpriseNetworkFor(item, items)),
    }));
  const reminderFilter = useReminderFilter("cs");
  const filtered = networks.filter((item) => {
    const network = enterpriseNetworkFor(item);
    return (
      reminderFilter.matches({ entityId: item.id, title: item.title }) &&
      (!query ||
        `${item.title} ${network.contact} ${network.phone}`
          .toLocaleLowerCase("pt-BR")
          .includes(query.toLocaleLowerCase("pt-BR"))) &&
      (owner === "all" || item.owner === owner) &&
      (status === "all" || network.status === status)
    );
  });
  const save = async (
    item: WorkItem | null,
    payload: Record<string, unknown>,
  ) => {
    const result = item
      ? await operate(
          {
            action: "updateWorkItem",
            requireConfirmation: true,
            id: item.id,
            title: payload.title,
            owner: payload.owner,
            customerName: payload.customerName,
            amountCents: 0,
            version: item.version,
            description: payload.description,
          },
          "Rede atualizada com sucesso.",
        )
      : await operate(
          {
            action: "createWorkItem",
            module: "cs",
            recordType: "Conta estratégica",
            team: "CS",
            priority: "P2",
            amountCents: 0,
            ...payload,
          },
          "Rede cadastrada com sucesso.",
        );
    if (result) {
      setCreating(false);
      setEditing(null);
    }
    return result;
  };
  const configuredFeatures = catalogs.filter(
    (entry) =>
      entry.active &&
      [
        "enterpriseFeatureActive",
        "enterpriseFeatureBase",
        "enterpriseFeaturePlus",
      ].includes(entry.catalog),
  );
  const featureCatalog = configuredFeatures.map((entry) => ({
    name: entry.name,
    category: entry.catalog.toLocaleLowerCase("pt-BR").includes("plus")
      ? "Plus"
      : entry.catalog.toLocaleLowerCase("pt-BR").includes("active")
        ? "Ativa"
        : "Base",
  }));
  const featureOptions = [
    ...new Set(featureCatalog.map((entry) => entry.name)),
  ];
  const totalUnits = networks.reduce(
    (sum, item) => sum + enterpriseNetworkFor(item).units.length,
    0,
  );
  const activeUnits = networks.reduce(
    (sum, item) =>
      sum +
      enterpriseNetworkFor(item).units.filter((unit) => unit.active).length,
    0,
  );
  const owners = new Set(networks.map((item) => item.owner).filter(Boolean))
    .size;
  const average = totalUnits
    ? Math.round(
        networks.reduce(
          (sum, item) =>
            sum +
            enterpriseHealthScore(
              enterpriseNetworkFor(item).units,
              featureOptions,
            ) *
              enterpriseNetworkFor(item).units.length,
          0,
        ) / totalUnits,
      )
    : 0;
  const liveSelected = selected
    ? (items.find((entry) => entry.id === selected.id) ?? selected)
    : null;
  if (liveSelected)
    return (
      <EnterpriseNetworkDrawer
        item={liveSelected}
        network={enterpriseNetworkFor(liveSelected, items)}
        items={items}
        customers={customers}
        catalogs={catalogs}
        employees={employees}
        featureOptions={featureOptions}
        unitStatuses={catalogs
          .filter(
            (entry) => entry.active && entry.catalog === "enterpriseUnitStatus",
          )
          .map((entry) => entry.name)}
        usageStatuses={catalogs
          .filter(
            (entry) =>
              entry.active && entry.catalog === "enterpriseUsageStatus",
          )
          .map((entry) => entry.name)}
        agendaModule={agendaModule}
        taskModule={taskModule}
        currentUser={currentUser}
        busy={busy}
        canEdit={canEdit}
        canDelete={canDelete}
        canCreateTask={canCreateTask}
        onClose={() => setSelected(null)}
        onEdit={() => {
          setEditing(liveSelected);
          setSelected(null);
        }}
        onDelete={async () => {
          const result = await operate(
            { action: "deleteWorkItem", id: liveSelected.id },
            "Rede excluída com sucesso.",
          );
          if (result) setSelected(null);
        }}
        operate={operate}
        onSave={async (next, message) => {
          const result = await operate(
            {
              action: "updateWorkItem",
              id: liveSelected.id,
              title: liveSelected.title,
              owner: liveSelected.owner,
              customerName: liveSelected.customer_name,
              amountCents: 0,
              version: liveSelected.version,
              description: JSON.stringify(next),
            },
            message,
          );
          if (result)
            setSelected((current) =>
              current
                ? {
                    ...current,
                    description: JSON.stringify(next),
                    version: current.version + 1,
                    updated_at: new Date().toISOString(),
                  }
                : current,
            );
          return result;
        }}
      />
    );
  return (
    <section className="enterprise-module">
      <PageHeader
        eyebrow="OPERAÇÃO · CS"
        title="Contas estratégicas"
        description="Gestão de redes, unidades, responsáveis e evolução dos clientes."
        action={
          <div className="commercial-header-actions">
            {onOpenSettings && (
              <button
                className="icon-button commercial-settings-button"
                onClick={onOpenSettings}
                title="Configurações de Contas estratégicas"
                aria-label="Abrir configurações de Contas estratégicas"
              >
                <Settings size={18} />
              </button>
            )}
            {canEdit && (
              <button
                className="primary-button"
                onClick={() => setCreating(true)}
              >
                <Plus size={17} /> Nova rede
              </button>
            )}
          </div>
        }
      />
      <section className="enterprise-kpis">
        <article>
          <span>REDES EXIBIDAS</span>
          <strong>{networks.length}</strong>
          <small>{filtered.length} no filtro atual</small>
        </article>
        <article>
          <span>UNIDADES</span>
          <strong>{totalUnits}</strong>
          <small>{activeUnits} ativas</small>
        </article>
        <article>
          <span>RESPONSÁVEIS INTERNOS</span>
          <strong>{owners}</strong>
          <small>colaboradores vinculados</small>
        </article>
        <article>
          <span>UTILIZAÇÃO MÉDIA</span>
          <strong>{average}%</strong>
          <small>health consolidado</small>
        </article>
      </section>

      <section className="review-workspace-panel review-filter-panel">
        <div className="review-filter-grid cancellation-filter-grid">
          <label>
            <span>Pesquisar</span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Pesquisar rede ou responsável"
            />
          </label>
          {reminderFilter.control}
          <label>
            <span>Status</span>
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="all">Todos os status</option>
              {[
                ...new Set(
                  networks
                    .map(
                      (item) =>
                        parseEnterpriseNetwork(item.description)?.status,
                    )
                    .filter(Boolean),
                ),
              ].map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Responsável</span>
            <SearchablePeopleSelect
              searchLabel="Responsável"
              value={owner}
              onChange={(event) => setOwner(event.target.value)}
            >
              <option value="all">Todos os responsáveis</option>
              {[
                ...new Set(networks.map((item) => item.owner).filter(Boolean)),
              ].map((name) => (
                <option key={name}>{name}</option>
              ))}
            </SearchablePeopleSelect>
          </label>
        </div>
        <div className="review-filter-period">
          <button
            type="button"
            className="secondary-button operation-filter-clear"
            onClick={() => {
              setQuery("");
              setStatus("all");
              setOwner("all");
              reminderFilter.setMode("all");
            }}
          >
            Limpar
          </button>
          <div className="filter-row-summary">
            <div
              className="commercial-view-switch segmented"
              role="group"
              aria-label="Visualização das contas estratégicas"
            >
              <button
                type="button"
                className={enterpriseView === "list" ? "active" : ""}
                onClick={() => setEnterpriseView("list")}
                aria-label="Visualizar em lista"
              >
                <List size={15} /> Lista
              </button>
              <button
                type="button"
                className={enterpriseView === "grid" ? "active" : ""}
                onClick={() => setEnterpriseView("grid")}
                aria-label="Visualizar em cards"
              >
                <Columns3 size={15} /> Cards
              </button>
            </div>
          </div>
        </div>
      </section>
      {enterpriseView === "grid" ? (
        <section className="enterprise-grid">
          {filtered.length === 0 ? (
            <EmptyState text="Nenhuma rede cadastrada." />
          ) : (
            <>
              {filtered.map((item) => (
                <EnterpriseNetworkCard
                  key={item.id}
                  item={item}
                  network={enterpriseNetworkFor(item)}
                  featureOptions={featureOptions}
                  onOpen={() => setSelected(item)}
                />
              ))}
            </>
          )}
        </section>
      ) : (
        <EnterpriseNetworkList
          items={filtered}
          featureOptions={featureOptions}
          canEdit={canEdit}
          canDelete={canDelete}
          onOpen={(item) =>
            setSelected({
              ...item,
              description: JSON.stringify(enterpriseNetworkFor(item)),
            })
          }
          onEdit={setEditing}
          onDelete={(item) =>
            void operate(
              { action: "deleteWorkItem", id: item.id },
              "Rede excluída com sucesso.",
            )
          }
        />
      )}
      {creating && (
        <EnterpriseNetworkModal
          employees={employees}
          networkStatuses={catalogs
            .filter(
              (entry) =>
                entry.active && entry.catalog === "enterpriseNetworkStatus",
            )
            .map((entry) => entry.name)}
          busy={busy}
          currentUser={currentUser}
          onClose={() => setCreating(false)}
          onSave={(payload) => save(null, payload)}
        />
      )}
      {editing && (
        <EnterpriseNetworkModal
          item={editing}
          employees={employees}
          networkStatuses={catalogs
            .filter(
              (entry) =>
                entry.active && entry.catalog === "enterpriseNetworkStatus",
            )
            .map((entry) => entry.name)}
          busy={busy}
          currentUser={currentUser}
          onClose={() => setEditing(null)}
          onSave={(payload) => save(editing, payload)}
        />
      )}
    </section>
  );
}

function EnterpriseNetworkCard({
  item,
  network,
  featureOptions,
  onOpen,
}: {
  item: WorkItem;
  network: EnterpriseNetwork;
  featureOptions: string[];
  onOpen: () => void;
}) {
  const active = network.units.filter((unit) => unit.active);
  const average = enterpriseHealthScore(network.units, featureOptions);
  const lastInteraction = [
    lastStrategicInteraction(network.history),
    ...network.units.map((unit) => unit.lastInteractionAt),
  ]
    .filter((value): value is string => Boolean(value))
    .sort()
    .at(-1);
  const reference = lastInteraction || item.created_at;
  const withoutInteraction = Math.max(
    0,
    Math.floor(
      (useActivityClock() - new Date(reference).getTime()) / 86_400_000,
    ),
  );
  const pending = pendingStrategicUnits(network.units);
  const trainingPending = network.units.filter(
    (unit) => unit.active && unit.trainingPending === true,
  ).length;
  return (
    <article className="enterprise-card" data-reminder-entity-id={item.id}>
      <button type="button" className="enterprise-card-open" onClick={onOpen}>
        {trainingPending > 0 && (
          <span className="training-pending-badge">
            <AlertTriangle size={14} />
            Treinamento em haver · {trainingPending} unidade(s)
          </span>
        )}
        <header>
          <h3>{item.title}</h3>
          <span className="enterprise-card-badges">
            {pending > 0 && (
              <span
                className="enterprise-new-units"
                aria-label={`${pending} unidade(s) nova(s) para acompanhamento`}
                title={`${pending} unidade(s) nova(s) para acompanhamento`}
              >
                {pending}
              </span>
            )}
            <b
              className={`status-pill ${enterpriseTone(average, active.length > 0)}`}
            >
              {network.status}
            </b>
          </span>
        </header>
        <div className="enterprise-card-stats">
          <span>
            <small>Unidades</small>
            <strong>{network.units.length}</strong>
          </span>
          <span>
            <small>Ativas</small>
            <strong>{active.length}</strong>
          </span>
          <span>
            <small>Score</small>
            <strong>{average}%</strong>
          </span>
        </div>
        <footer>
          <span>{withoutInteraction} dia(s) sem interação</span>
          <time>
            {lastInteraction
              ? dateTime(lastInteraction)
              : "Sem interação registrada"}
          </time>
        </footer>
      </button>
    </article>
  );
}

function EnterpriseNetworkModal({
  item,
  employees,
  networkStatuses,
  currentUser,
  busy,
  onClose,
  onSave,
}: {
  item?: WorkItem;
  employees: AssignmentEmployee[];
  networkStatuses: string[];
  currentUser: AppData["user"];
  busy: boolean;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>) => Promise<OperationResult>;
}) {
  const network = item ? parseEnterpriseNetwork(item.description) : null;
  const enterpriseUnitStatuses = ["", ...networkStatuses];
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next: EnterpriseNetwork = {
      kind: "enterpriseNetwork",
      contact: String(form.get("contact") ?? ""),
      phone: String(form.get("phone") ?? ""),
      email: String(form.get("email") ?? ""),
      status: String(form.get("status") ?? "Em acompanhamento"),
      notes: String(form.get("notes") ?? ""),
      startedAt: String(form.get("startedAt") ?? ""),
      units: network?.units ?? [],
      history: [
        ...(network?.history ?? []),
        {
          id: networkId(),
          createdAt: new Date().toISOString(),
          user: currentUser.displayName,
          type: item ? "Atualização interna" : "Cadastro",
          text: item ? "Dados gerais da rede atualizados." : "Rede cadastrada.",
        },
      ],
    };
    void onSave({
      title: String(form.get("title") ?? ""),
      owner: String(form.get("owner") ?? ""),
      customerName: String(form.get("title") ?? ""),
      description: JSON.stringify(next),
    });
  };
  return (
    <ModalShell
      title={item ? "Editar rede" : "Nova rede"}
      subtitle="Dados centrais da rede e do acompanhamento."
      onClose={onClose}
    >
      <form className="form-grid" onSubmit={submit}>
        <label className="wide">
          Nome da rede *
          <input name="title" required defaultValue={item?.title} />
        </label>
        <label>
          Responsável principal *
          <input name="contact" required defaultValue={network?.contact} />
        </label>
        <label>
          Telefone
          <PhoneInput name="phone" defaultValue={network?.phone} />
        </label>
        <label>
          E-mail
          <input name="email" type="email" defaultValue={network?.email} />
        </label>
        <label>
          Responsável interno
          <SearchablePeopleSelect
            searchLabel="Responsável interno"
            name="owner"
            defaultValue={item?.owner || currentUser.displayName}
          >
            {employees.map((employee) => (
              <option key={employee.id}>{employee.displayName}</option>
            ))}
          </SearchablePeopleSelect>
        </label>
        <label>
          Status geral
          <select
            name="status"
            defaultValue={network?.status ?? "Em acompanhamento"}
          >
            {enterpriseUnitStatuses.slice(1).map((entry) => (
              <option key={entry}>{entry}</option>
            ))}
          </select>
        </label>
        <label>
          Início do acompanhamento
          <input
            name="startedAt"
            type="date"
            defaultValue={network?.startedAt}
          />
        </label>
        <label className="wide">
          Observações iniciais
          <textarea name="notes" rows={4} defaultValue={network?.notes} />
        </label>
        <div className="form-actions wide">
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="primary-button" disabled={busy}>
            <Save size={16} /> Salvar
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

const enterpriseDateFormat = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
const enterpriseDateTime = (value: string) =>
  enterpriseDateFormat.format(new Date(value));

function EnterpriseNetworkDrawer({
  item,
  network,
  items,
  customers,
  catalogs,
  employees,
  featureOptions,
  unitStatuses,
  usageStatuses,
  agendaModule,
  taskModule,
  currentUser,
  busy,
  canEdit,
  canDelete,
  canCreateTask,
  onClose,
  onEdit,
  onDelete,
  operate,
  onSave,
}: {
  item: WorkItem;
  network: EnterpriseNetwork;
  items: WorkItem[];
  customers: Customer[];
  catalogs: CustomerCatalogOption[];
  employees: AssignmentEmployee[];
  featureOptions: string[];
  unitStatuses: string[];
  usageStatuses: string[];
  agendaModule: AgendaModuleData | null;
  taskModule: TaskModuleData | null;
  currentUser: AppData["user"];
  busy: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canCreateTask: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => Promise<void>;
  operate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<OperationResult>;
  onSave: (
    network: EnterpriseNetwork,
    message: string,
  ) => Promise<OperationResult>;
}) {
  const [selectedUnitId, setSelectedUnitId] = useState(
    network.units[0]?.id ?? "",
  );
  const [unitEditor, setUnitEditor] = useState<
    EnterpriseUnit | null | undefined
  >(undefined);
  const [interactionsOpen, setInteractionsOpen] = useState(false);
  const [openedJourney, setOpenedJourney] = useState<WorkItem | null>(null);
  const unit =
    network.units.find((entry) => entry.id === selectedUnitId) ??
    network.units[0];
  const average = enterpriseHealthScore(network.units, featureOptions);
  const selectUnit = (id: string) => {
    setSelectedUnitId(id);
    requestAnimationFrame(() =>
      document
        .querySelector(".enterprise-units-section")
        ?.scrollIntoView({ block: "nearest", behavior: "smooth" }),
    );
  };
  const lastUnitInteraction = unit
    ? [
        lastStrategicInteraction(network.history, unit.id),
        unit.lastInteractionAt,
      ]
        .filter((value): value is string => Boolean(value))
        .sort()
        .at(-1)
    : undefined;
  const legacyJourney = unit
    ? (strategicUnitJourney(unit, item.id, items)?.record as
        WorkItem | undefined)
    : undefined;
  const unitJourney = unit?.followUp
    ? {
        ...item,
        title: unit.name,
        customer_id: unit.customerId || null,
        customer_name: unit.name,
        owner: unit.followUpOwner || item.owner,
        description: JSON.stringify(unit.followUp),
        updated_at: unit.followUpUpdatedAt || item.updated_at,
      }
    : legacyJourney;
  const openedJourneyDetail = openedJourney
    ? parseJourney(openedJourney.description)
    : null;
  const save = (next: EnterpriseNetwork, message: string) =>
    onSave(
      {
        ...next,
        history: [
          ...next.history,
          {
            id: networkId(),
            createdAt: new Date().toISOString(),
            user: currentUser.displayName,
            type: "Atualização interna",
            text: message,
          },
        ],
      },
      message,
    );
  const saveUnit = async (draft: EnterpriseUnit) => {
    const exists = network.units.some((entry) => entry.id === draft.id);
    const next = {
      ...network,
      units: exists
        ? network.units.map((entry) => (entry.id === draft.id ? draft : entry))
        : [...network.units, draft],
    };
    const result = await save(
      next,
      exists
        ? `Unidade ${draft.name} atualizada.`
        : `Unidade ${draft.name} adicionada.`,
    );
    if (result) {
      setSelectedUnitId(draft.id);
      setUnitEditor(undefined);
    }
  };
  const openUnitJourney = async () => {
    if (!unit) return;
    const acknowledge = async () => {
      if (unit.pendingFollowUp)
        await operate(
          {
            action: "acknowledgeStrategicUnit",
            id: item.id,
            strategicUnitId: unit.id,
          },
          "Nova unidade visualizada no acompanhamento.",
        );
    };
    if (unitJourney) {
      const detail = parseJourney(unitJourney.description);
      setOpenedJourney(
        detail
          ? {
              ...unitJourney,
              description: JSON.stringify({
                ...detail,
                strategicAccount: true,
                strategicNetworkId: item.id,
                strategicNetworkName: item.title,
                strategicUnitId: unit.id,
                strategicUnitName: unit.name,
              }),
            }
          : unitJourney,
      );
      await acknowledge();
      return;
    }
    if (!canEdit) return;
    const createdAt = new Date().toISOString();
    const linkedCustomer = customers.find(
      (entry) =>
        entry.id === unit.customerId ||
        Boolean(
          unit.externalId &&
          entry.document_masked.replace(/\D/g, "") ===
            unit.externalId.replace(/\D/g, ""),
        ),
    );
    const description = JSON.stringify({
      kind: "csJourney",
      track: "activation",
      sourceLeadId: unit.sourceLeadId,
      saleObservation: unit.saleObservation,
      phase: unit.trainingRequired ? "onboarding" : "tracking",
      clientId: unit.externalId || undefined,
      trainingRequired: unit.trainingRequired === true,
      commerciallyApproved: true,
      ...(unit.trainingRequired
        ? { onboardingStartedAt: createdAt }
        : { trackingStartedAt: createdAt }),
      status: unit.trainingRequired ? "Onboarding" : "Em acompanhamento",
      usage: unit.usageStatus,
      strategicAccount: true,
      strategicNetworkId: item.id,
      strategicNetworkName: item.title,
      strategicUnitId: unit.id,
      strategicUnitName: unit.name,
      featuresBase: unit.features
        .filter((feature) => /base/i.test(feature.category))
        .map((feature) => feature.name),
      featuresActive: unit.features
        .filter(
          (feature) =>
            /ativa/i.test(feature.category) ||
            /em utilização|configurada/i.test(feature.status),
        )
        .map((feature) => feature.name),
      featuresPlus: unit.features
        .filter((feature) => /plus/i.test(feature.category))
        .map((feature) => feature.name),
      scoreEvolution: [],
      labels: [`Conta estratégica: ${item.title}`],
      follows: [
        {
          kind: "Conta estratégica",
          text: `Acompanhamento aberto pela unidade ${unit.name}.`,
          createdAt,
          actor: currentUser.displayName,
        },
      ],
    });
    // The journey belongs to the unit; opening it never creates another board card.
    setOpenedJourney({
      ...item,
      title: unit.name,
      customer_id: linkedCustomer?.id || unit.customerId || null,
      customer_name: unit.name,
      owner: unit.followUpOwner || item.owner || currentUser.displayName,
      description,
      created_at: createdAt,
    });
    await acknowledge();
  };
  return (
    <>
      <section
        className="enterprise-detail-page enterprise-reference-page"
        data-reminder-source-module="cs"
        data-reminder-source-entity-id={item.id}
        data-reminder-source-title={item.title}
        data-reminder-source-customer-name={item.title}
      >
        <div className="enterprise-detail-shell">
          <header
            className="drawer-head enterprise-network-header"
            data-layout-owned="enterprise"
            data-card-detail-id={item.id}
          >
            <button
              type="button"
              className="enterprise-network-close icon-button"
              onClick={onClose}
              aria-label="Fechar"
            >
              <X size={20} />
            </button>
            <div className="enterprise-network-heading">
              <div className="enterprise-network-identity">
                <span className="enterprise-network-symbol">
                  <Building2 size={32} />
                </span>
                <div>
                  <h2>{item.title}</h2>
                  <p>
                    <i />
                    {network.status}
                    <span>
                      {" "}
                      · Atualizado em {enterpriseDateTime(item.updated_at)}
                    </span>
                  </p>
                </div>
              </div>
              <div className="lead-header-actions">
                <BaseAccessButton
                  customerName={item.title}
                  clients={network.units.map((entry) => ({
                    key: entry.id,
                    id: recordBaseIdentification(
                      entry.externalId,
                      entry.customerId,
                      customers,
                    ),
                    name: entry.name,
                  }))}
                />
                {canEdit && (
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={onEdit}
                  >
                    <Pencil size={15} />
                    Editar rede
                  </button>
                )}
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setInteractionsOpen(true)}
                >
                  <MessageSquareText size={15} /> Interações
                </button>
                {canDelete && (
                  <button
                    type="button"
                    className="secondary-button danger-action"
                    onClick={() => void onDelete()}
                  >
                    <Trash2 size={15} />
                    Excluir
                  </button>
                )}
              </div>
            </div>
          </header>
          <div className="enterprise-drawer-content">
            <EnterpriseNetworkInsights
              average={average}
              units={network.units.map((entry) => ({
                id: entry.id,
                name: entry.name,
                active: entry.active,
                status: entry.status,
                score: enterpriseUnitScore(entry, featureOptions),
                trainingPending: entry.trainingPending,
              }))}
              onSelectUnit={selectUnit}
            />
            <section className="enterprise-units-section">
              <div className="panel-header">
                <div className="enterprise-operation-title">
                  <Layers size={29} />
                  <div>
                    <span className="eyebrow">UNIDADES</span>
                    <h3>Operação da rede</h3>
                  </div>
                </div>
                {canEdit && (
                  <button
                    className="primary-button"
                    onClick={() => setUnitEditor(null)}
                  >
                    <Plus size={15} /> Nova unidade
                  </button>
                )}
              </div>
              <div className="enterprise-unit-tabs enterprise-unit-card-grid">
                {network.units.map((entry) => (
                  <button
                    key={entry.id}
                    className={unit?.id === entry.id ? "active" : ""}
                    onClick={() => setSelectedUnitId(entry.id)}
                    aria-pressed={unit?.id === entry.id}
                    title="Visualizar dados da unidade"
                  >
                    <Building2 size={20} />
                    {entry.name}
                    <SaleObservation text={entry.saleObservation} compact />
                    {entry.pendingFollowUp && (
                      <span
                        className="enterprise-new-units"
                        aria-label="Nova unidade para acompanhamento"
                      >
                        1
                      </span>
                    )}
                  </button>
                ))}
              </div>
              {!unit ? (
                <EmptyState
                  compact
                  text="Cadastre a primeira unidade da rede."
                />
              ) : (
                <>
                  <div className="enterprise-unit-head">
                    <div className="enterprise-selected-identity">
                      <span className="enterprise-unit-symbol">
                        <Building2 size={27} />
                      </span>
                      <div>
                        {unit.active &&
                          (unitJourney
                            ? hasTrainingPending(
                                parseJourney(unitJourney.description) || {
                                  track: "activation",
                                },
                              )
                            : unit.trainingPending === true) && (
                            <span className="training-pending-badge">
                              <AlertTriangle size={14} />
                              Treinamento em haver
                            </span>
                          )}
                        <h3>{unit.name}</h3>
                        <p>
                          {unit.city}
                          {unit.state ? ` · ${unit.state}` : ""} · ID{" "}
                          {unit.externalId || "não informado"}
                        </p>
                      </div>
                    </div>
                    <div className="enterprise-unit-actions">
                      <button
                        className="primary-button"
                        disabled={busy || (!unitJourney && !canEdit)}
                        title="Abrir acompanhamento sem sair de Contas estratégicas"
                        onClick={() => void openUnitJourney()}
                      >
                        <Activity size={14} /> Abrir acompanhamento
                      </button>
                      {canEdit && (
                        <button
                          className="secondary-button"
                          onClick={() => setUnitEditor(unit)}
                        >
                          <Pencil size={14} /> Editar
                        </button>
                      )}
                      {canEdit && (
                        <button
                          className="secondary-button"
                          onClick={() =>
                            void save(
                              {
                                ...network,
                                units: network.units.map((entry) =>
                                  entry.id === unit.id
                                    ? {
                                        ...entry,
                                        active: !entry.active,
                                        status: !entry.active
                                          ? "Em acompanhamento"
                                          : "Inativa",
                                      }
                                    : entry,
                                ),
                              },
                              unit.active
                                ? `Unidade ${unit.name} desativada.`
                                : `Unidade ${unit.name} reativada.`,
                            )
                          }
                        >
                          <Ban size={15} />
                          {unit.active ? "Desativar" : "Reativar"}
                        </button>
                      )}
                      {canDelete && (
                        <button
                          className="secondary-button danger-action"
                          onClick={() =>
                            void save(
                              {
                                ...network,
                                units: network.units.filter(
                                  (entry) => entry.id !== unit.id,
                                ),
                              },
                              `Unidade ${unit.name} excluída.`,
                            )
                          }
                        >
                          <Trash2 size={14} /> Excluir
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="enterprise-unit-details">
                    <span>
                      <i className="enterprise-detail-icon">
                        <ClipboardCheck size={22} />
                      </i>
                      <div>
                        <small>Status</small>
                        <b
                          className={`status-pill ${enterpriseTone(enterpriseUnitScore(unit, featureOptions), unit.active)}`}
                        >
                          {unit.active ? "Ativa" : "Inativa"} · {unit.status}
                        </b>
                      </div>
                    </span>
                    <span>
                      <i className="enterprise-detail-icon">
                        <ChartNoAxesCombined size={22} />
                      </i>
                      <div>
                        <small>Utilização</small>
                        <strong>
                          {enterpriseUnitScore(unit, featureOptions)}% ·{" "}
                          {unit.usageStatus}
                        </strong>
                      </div>
                    </span>
                    <span>
                      <i className="enterprise-detail-icon">
                        <UserRound size={22} />
                      </i>
                      <div>
                        <small>Responsável local</small>
                        <strong>{unit.contact || "Não informado"}</strong>
                      </div>
                    </span>
                    <span>
                      <i className="enterprise-detail-icon">
                        <MessageCircleMore size={22} />
                      </i>
                      <div>
                        <small>WhatsApp</small>
                        <strong>
                          <PhoneLink phone={unit.phone || "Não informado"} />
                        </strong>
                      </div>
                    </span>
                    <span>
                      <i className="enterprise-detail-icon">
                        <CalendarDays size={22} />
                      </i>
                      <div>
                        <small>Última interação</small>
                        <strong>
                          {lastUnitInteraction
                            ? enterpriseDateTime(lastUnitInteraction)
                            : "Não realizada"}
                        </strong>
                      </div>
                    </span>
                  </div>
                  <SaleObservation text={unit.saleObservation} />
                  <SaleObservation
                    text={unit.commercialObservation}
                    label="Observação comercial"
                  />
                  <UnitObservation text={unit.notes} />
                </>
              )}
            </section>
          </div>
        </div>
      </section>
      {interactionsOpen && (
        <EnterpriseInteractionsModal
          item={item}
          network={network}
          unit={unit}
          agendaModule={agendaModule}
          currentUser={currentUser}
          busy={busy}
          canEdit={canEdit}
          operate={operate}
          onClose={() => setInteractionsOpen(false)}
          onSave={onSave}
        />
      )}
      {unitEditor !== undefined && (
        <EnterpriseUnitModal
          unit={unitEditor ?? undefined}
          unitStatuses={unitStatuses}
          usageStatuses={usageStatuses}
          busy={busy}
          onClose={() => setUnitEditor(undefined)}
          onSave={saveUnit}
        />
      )}
      {openedJourney && openedJourneyDetail && unit && (
        <JourneyDrawer
          item={openedJourney}
          relatedItems={items}
          journey={openedJourneyDetail}
          commercialSource={items.find(
            (entry) => entry.id === openedJourneyDetail.sourceLeadId,
          )}
          catalogs={catalogs.filter((entry) => entry.active)}
          customers={customers}
          agendaModule={agendaModule}
          taskModule={taskModule}
          employees={employees.filter((entry) => entry.active)}
          currentUser={currentUser}
          busy={busy}
          canEdit={canEdit}
          canCreateTask={canCreateTask}
          strategicContext={{
            networkId: item.id,
            networkName: item.title,
            unitId: unit.id,
            unitName: unit.name,
            phone: unit.phone,
          }}
          onClose={() => setOpenedJourney(null)}
          operate={operate}
          onSave={async (
            payload,
            success = "Acompanhamento atualizado com sucesso.",
          ) => {
            const nextJourney = parseJourney(
              String(payload.description || openedJourney.description),
            );
            if (!nextJourney) return false;
            const updatedAt = new Date().toISOString();
            const result = await save(
              {
                ...network,
                units: network.units.map((entry) =>
                  entry.id === unit.id
                    ? {
                        ...entry,
                        followUp: nextJourney,
                        followUpOwner: String(
                          payload.owner || openedJourney.owner,
                        ),
                        followUpUpdatedAt: updatedAt,
                        pendingFollowUp: false,
                        status:
                          nextJourney.phase === "finished"
                            ? "Finalizado"
                            : nextJourney.status || entry.status,
                        lastAnalysis: updatedAt.slice(0, 10),
                      }
                    : entry,
                ),
              },
              success,
            );
            if (result)
              setOpenedJourney((current) =>
                current
                  ? {
                      ...current,
                      ...(payload.owner
                        ? { owner: String(payload.owner) }
                        : {}),
                      ...(payload.description
                        ? { description: String(payload.description) }
                        : {}),
                      version: current.version + 1,
                      updated_at: new Date().toISOString(),
                    }
                  : current,
              );
            return result;
          }}
        />
      )}
    </>
  );
}

function EnterpriseInteractionsModal({
  item,
  network,
  unit,
  agendaModule,
  currentUser,
  busy,
  canEdit,
  operate,
  onClose,
  onSave,
}: {
  item: WorkItem;
  network: EnterpriseNetwork;
  unit?: EnterpriseUnit;
  agendaModule: AgendaModuleData | null;
  currentUser: AppData["user"];
  busy: boolean;
  canEdit: boolean;
  operate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<OperationResult>;
  onClose: () => void;
  onSave: (
    network: EnterpriseNetwork,
    message: string,
  ) => Promise<OperationResult>;
}) {
  const [type, setType] = useState("Comentário");
  const [date, setDate] = useState(new Date().toLocaleDateString("en-CA"));
  const [title, setTitle] = useState("");
  const [participants, setParticipants] = useState("");
  const [meetingLink, setMeetingLink] = useState("");
  const [details, setDetails] = useState("");
  const [scheduling, setScheduling] = useState(false);
  const { comments, history } = splitEnterpriseHistory(network.history);
  const register = async () => {
    if (!title.trim() || !details.trim()) return;
    const createdAt = new Date(`${date}T12:00:00`).toISOString();
    const entry: EnterpriseHistory = {
      id: networkId(),
      createdAt,
      user: currentUser.displayName,
      type,
      title: title.trim(),
      participants: participants.trim(),
      meetingLink: meetingLink.trim(),
      text: details,
      unitId: unit?.id,
    };
    const result = await onSave(
      { ...network, history: [...network.history, entry] },
      "Interação registrada na rede.",
    );
    if (result) {
      setTitle("");
      setParticipants("");
      setMeetingLink("");
      setDetails("");
      setDate(new Date().toLocaleDateString("en-CA"));
    }
  };
  const scheduled = async (
    commitmentId: string,
    startsAt: string,
    scheduledTitle: string,
    scheduledDescription: string,
  ) => {
    const entry: EnterpriseHistory = {
      id: networkId(),
      createdAt: new Date().toISOString(),
      user: currentUser.displayName,
      type: "Reunião",
      title: scheduledTitle,
      participants: participants.trim(),
      meetingLink: meetingLink.trim(),
      text: scheduledDescription,
      scheduledFor: startsAt,
      scheduledCommitmentId: commitmentId,
      unitId: unit?.id,
    };
    return onSave(
      { ...network, history: [...network.history, entry] },
      "Compromisso agendado e registrado nas interações da rede.",
    );
  };
  const renderInteraction = (entry: EnterpriseHistory) => (
    <article data-reminder-entity-id={entry.id} key={entry.id}>
      <i />
      <div>
        <strong>{entry.title || entry.type}</strong>
        <small>
          {entry.type} · {dateTime(entry.createdAt)} · {entry.user}
          {entry.unitId
            ? ` · ${network.units.find((networkUnit) => networkUnit.id === entry.unitId)?.name ?? "Unidade"}`
            : ""}
        </small>
        {entry.participants && <em>Participantes: {entry.participants}</em>}
        <p>
          <CommentContent text={entry.text} />
        </p>
        {entry.scheduledFor && (
          <span>
            <CalendarDays size={13} /> Agendado para{" "}
            {dateTime(entry.scheduledFor)}
          </span>
        )}
        {entry.meetingLink && (
          <a href={entry.meetingLink} target="_blank" rel="noreferrer">
            <ExternalLink size={13} /> Abrir link da reunião
          </a>
        )}
      </div>
    </article>
  );
  return (
    <div
      className="drawer-backdrop enterprise-interactions-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <aside
        className="enterprise-interactions-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={`Interações — ${item.title}`}
      >
        <header className="modal-head">
          <div>
            <span className="enterprise-interaction-title">
              <MessageSquareText size={18} />
              <h2>Interações — {item.title}</h2>
            </span>
            <p>Registre comentários, reuniões e alinhamentos gerais da rede.</p>
          </div>
          <button
            className="icon-button"
            type="button"
            onClick={onClose}
            aria-label="Fechar"
          >
            <X size={19} />
          </button>
        </header>
        <div className="enterprise-interaction-body">
          <section
            data-comment-composer="true"
            className="enterprise-interaction-form"
          >
            <div className="enterprise-interaction-fields">
              <label>
                Tipo
                <select
                  value={type}
                  disabled={!canEdit}
                  onChange={(event) => setType(event.target.value)}
                >
                  {enterpriseInteractionTypes.map((entry) => (
                    <option key={entry}>{entry}</option>
                  ))}
                </select>
              </label>
              <label>
                Data
                <input
                  type="date"
                  value={date}
                  disabled={!canEdit}
                  onChange={(event) => setDate(event.target.value)}
                />
              </label>
              <label className="wide">
                Título / Assunto *
                <input
                  value={title}
                  disabled={!canEdit}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Ex: Reunião trimestral, alinhamento de metas..."
                />
              </label>
              <label>
                Participantes
                <input
                  value={participants}
                  disabled={!canEdit}
                  onChange={(event) => setParticipants(event.target.value)}
                  placeholder="Ex: Elaine, Lucas, João..."
                />
              </label>
              <label>
                Link da reunião
                <input
                  type="url"
                  value={meetingLink}
                  disabled={!canEdit}
                  onChange={(event) => setMeetingLink(event.target.value)}
                  placeholder="https://..."
                />
              </label>
              <label className="wide">
                Observação / Detalhes *
                <CommentInput
                  data-comment-input="true"
                  rows={4}
                  value={details}
                  disabled={!canEdit}
                  onChange={(event) => setDetails(event.target.value)}
                  placeholder="Descreva os pontos discutidos, decisões e próximos passos..."
                />
              </label>
            </div>
            <div className="enterprise-interaction-actions">
              <button
                className="secondary-button"
                type="button"
                disabled={!canEdit || !agendaModule}
                onClick={() => setScheduling(true)}
              >
                <CalendarDays size={16} /> Agendar compromisso
              </button>
              <button
                className="primary-button"
                type="button"
                disabled={!canEdit || busy || !title.trim() || !details.trim()}
                onClick={() => void register()}
              >
                <Send size={16} /> Registrar interação
              </button>
            </div>
          </section>
          <details className="enterprise-interaction-history enterprise-interaction-system-history">
            <summary>
              <span>
                <Clock3 size={17} /> Histórico <b>{history.length}</b>
              </span>
              <ChevronDown size={16} aria-hidden="true" />
            </summary>
            <div className="enterprise-timeline">
              <CommentHistory label="registros">
                {history.length ? (
                  history.map(renderInteraction)
                ) : (
                  <p>Nenhuma alteração registrada.</p>
                )}
              </CommentHistory>
            </div>
          </details>
          <section className="enterprise-interaction-history enterprise-interaction-comments">
            <h3>
              <MessageSquareText size={17} /> Comentários{" "}
              <b>{comments.length}</b>
            </h3>
            <div className="enterprise-timeline">
              <CommentHistory>
                {comments.length ? (
                  comments.map(renderInteraction)
                ) : (
                  <p>Nenhum comentário registrado.</p>
                )}
              </CommentHistory>
            </div>
          </section>
        </div>
        {scheduling && agendaModule && (
          <EnterpriseAgendaInteractionModal
            item={item}
            network={network}
            unit={unit}
            agendaModule={agendaModule}
            initialTitle={title || `${type} · ${item.title}`}
            initialDescription={details}
            participants={participants}
            meetingLink={meetingLink}
            busy={busy}
            operate={operate}
            onClose={() => setScheduling(false)}
            onScheduled={scheduled}
          />
        )}
      </aside>
    </div>
  );
}

function EnterpriseAgendaInteractionModal({
  item,
  network,
  unit,
  agendaModule,
  initialTitle,
  initialDescription,
  participants,
  meetingLink,
  busy,
  operate,
  onClose,
  onScheduled,
}: {
  item: WorkItem;
  network: EnterpriseNetwork;
  unit?: EnterpriseUnit;
  agendaModule: AgendaModuleData;
  initialTitle: string;
  initialDescription: string;
  participants: string;
  meetingLink: string;
  busy: boolean;
  operate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<OperationResult>;
  onClose: () => void;
  onScheduled: (
    commitmentId: string,
    startsAt: string,
    title: string,
    description: string,
  ) => Promise<OperationResult>;
}) {
  const calendars = agendaModule.calendars.filter((entry) => entry.active);
  const types = selectableAgendaTypes(agendaModule.types);
  const statuses = agendaModule.statuses.filter((entry) => entry.active);
  const suggestedCalendar =
    calendars.find((entry) =>
      /estrat|sucesso|cs/i.test(`${entry.name} ${entry.departmentName}`),
    ) ?? calendars[0];
  const [calendarId, setCalendarId] = useState(suggestedCalendar?.id ?? "");
  const [typeId, setTypeId] = useState(
    types.find((entry) => /reuni|alinh/i.test(entry.name))?.id ??
      types[0]?.id ??
      "",
  );
  const [statusId, setStatusId] = useState(
    statuses.find((entry) => /reserv|agend|pendente/i.test(entry.name))?.id ??
      statuses[0]?.id ??
      "",
  );
  const availableCollaborators = agendaModule.collaborators.filter(
    (entry) => !calendarId || entry.agendaIds?.includes(calendarId),
  );
  const [responsibleId, setResponsibleId] = useState(
    agendaModule.collaborators.find((entry) => entry.name === item.owner)?.id ??
      availableCollaborators[0]?.id ??
      agendaModule.collaborators[0]?.id ??
      "",
  );
  const [date, setDate] = useState(new Date().toLocaleDateString("en-CA"));
  const [time, setTime] = useState("10:00");
  const [duration, setDuration] = useState("60");
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(
    initialDescription ||
      `Compromisso da rede ${item.title}${unit ? ` · unidade ${unit.name}` : ""}.`,
  );
  useEffect(() => {
    if (!availableCollaborators.some((entry) => entry.id === responsibleId))
      setResponsibleId(
        availableCollaborators[0]?.id ??
          agendaModule.collaborators[0]?.id ??
          "",
      );
  }, [calendarId]);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const startsAt = new Date(`${date}T${time}:00`).toISOString();
    const endsAt = new Date(
      new Date(startsAt).getTime() + Number(duration) * 60_000,
    ).toISOString();
    const fullDescription = [
      description.trim(),
      participants.trim() ? `Participantes: ${participants.trim()}` : "",
      meetingLink.trim() ? `Link: ${meetingLink.trim()}` : "",
      `Rede: ${network.contact || item.title}`,
    ]
      .filter(Boolean)
      .join("\n");
    const result = await operate(
      {
        action: "createAgendaCommitment",
        agendaId: calendarId,
        agendaTypeId: typeId,
        agendaStatusId: statusId,
        responsibleUserId: responsibleId,
        title: title.trim(),
        description: fullDescription,
        startsAt,
        endsAt,
        participantUserIds: [],
        recurrence: "none",
      },
      "Compromisso incluído na agenda.",
    );
    if (!result || !result.id) return;
    const saved = await onScheduled(
      result.id,
      startsAt,
      title.trim(),
      fullDescription,
    );
    if (saved) onClose();
  };
  return (
    <div
      className="modal-backdrop nested-modal enterprise-agenda-modal-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <section className="modal enterprise-agenda-modal">
        <header className="modal-head">
          <div>
            <span className="eyebrow">AGENDA · CONTAS ESTRATÉGICAS</span>
            <h2>Agendar compromisso</h2>
            <p>O compromisso ficará vinculado ao histórico da rede.</p>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Fechar">
            <X size={19} />
          </button>
        </header>
        <form className="form-grid" onSubmit={submit}>
          <label className="wide">
            Título *
            <input
              required
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
          <label>
            Agenda *
            <select
              required
              value={calendarId}
              onChange={(event) => setCalendarId(event.target.value)}
            >
              <option value="">Selecionar agenda</option>
              {calendars.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name} · {entry.departmentName}
                </option>
              ))}
            </select>
          </label>
          <label>
            Responsável *
            <SearchablePeopleSelect
              searchLabel="Responsável *"
              required
              value={responsibleId}
              onChange={(event) => setResponsibleId(event.target.value)}
            >
              <option value="">Selecionar responsável</option>
              {availableCollaborators.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </SearchablePeopleSelect>
          </label>
          <label>
            Tipo *
            <select
              required
              value={typeId}
              onChange={(event) => setTypeId(event.target.value)}
            >
              {types.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Status *
            <select
              required
              value={statusId}
              onChange={(event) => setStatusId(event.target.value)}
            >
              {statuses.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Data *
            <input
              type="date"
              required
              min={new Date().toLocaleDateString("en-CA")}
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>
          <label>
            Horário *
            <input
              type="time"
              required
              value={time}
              onChange={(event) => setTime(event.target.value)}
            />
          </label>
          <label>
            Duração
            <select
              value={duration}
              onChange={(event) => setDuration(event.target.value)}
            >
              <option value="30">30 minutos</option>
              <option value="60">1 hora</option>
              <option value="90">1h30</option>
              <option value="120">2 horas</option>
            </select>
          </label>
          <label className="wide">
            Descrição
            <textarea
              rows={4}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </label>
          <div className="form-actions wide">
            <button type="button" onClick={onClose}>
              Cancelar
            </button>
            <button
              className="primary-button"
              disabled={
                busy || !calendarId || !typeId || !statusId || !responsibleId
              }
            >
              <CalendarDays size={16} /> Salvar na agenda
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function EnterpriseUnitModal({
  unit,
  unitStatuses,
  usageStatuses,
  busy,
  onClose,
  onSave,
}: {
  unit?: EnterpriseUnit;
  unitStatuses: string[];
  usageStatuses: string[];
  busy: boolean;
  onClose: () => void;
  onSave: (unit: EnterpriseUnit) => Promise<void>;
}) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void onSave({
      ...unit,
      id: unit?.id ?? networkId(),
      customerId: unit?.customerId,
      name: String(form.get("name") ?? ""),
      externalId: String(form.get("externalId") ?? ""),
      city: String(form.get("city") ?? ""),
      state: String(form.get("state") ?? ""),
      contact: String(form.get("contact") ?? ""),
      phone: String(form.get("phone") ?? ""),
      email: String(form.get("email") ?? ""),
      usageStatus: String(form.get("usageStatus") ?? "Não iniciada"),
      usagePercent: unit?.usagePercent ?? 0,
      lastAnalysis: unit?.lastAnalysis ?? "",
      implementationAt: String(form.get("implementationAt") ?? ""),
      notes: String(form.get("notes") ?? ""),
      status: String(form.get("status") ?? "Não iniciada"),
      active: form.get("active") === "on",
      features: unit?.features ?? [],
    });
  };
  return (
    <ModalShell
      title={unit ? "Editar unidade" : "Nova unidade"}
      subtitle="Dados cadastrais da unidade e implantação."
      onClose={onClose}
    >
      <form className="form-grid" onSubmit={submit}>
        <label>
          Nome da unidade *
          <input name="name" required defaultValue={unit?.name} />
        </label>
        <label>
          ID da unidade
          <input name="externalId" defaultValue={unit?.externalId} />
        </label>
        <label>
          Cidade
          <input name="city" defaultValue={unit?.city} />
        </label>
        <label>
          Estado
          <input name="state" defaultValue={unit?.state} />
        </label>
        <label>
          Responsável local
          <input name="contact" defaultValue={unit?.contact} />
        </label>
        <label>
          Telefone
          <PhoneInput name="phone" defaultValue={unit?.phone} />
        </label>
        <label>
          E-mail
          <input name="email" type="email" defaultValue={unit?.email} />
        </label>
        <label>
          Data da implantação
          <input
            name="implementationAt"
            type="date"
            defaultValue={
              (unit as EnterpriseUnit & { implementationAt?: string })
                ?.implementationAt
            }
          />
        </label>
        <label>
          Status da unidade
          <select name="status" defaultValue={unit?.status ?? "Não iniciada"}>
            {unitStatuses.map((entry) => (
              <option key={entry}>{entry}</option>
            ))}
          </select>
        </label>
        <label>
          Status de utilização
          <select
            name="usageStatus"
            defaultValue={unit?.usageStatus ?? "Não iniciada"}
          >
            {usageStatuses.map((entry) => (
              <option key={entry}>{entry}</option>
            ))}
          </select>
        </label>
        <label className="checkbox-label">
          <input
            name="active"
            type="checkbox"
            defaultChecked={unit?.active ?? true}
          />{" "}
          Unidade ativa
        </label>
        <label className="wide">
          Resumo e observações
          <textarea name="notes" rows={3} defaultValue={unit?.notes} />
        </label>
        <div className="form-actions wide">
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="primary-button" disabled={busy}>
            Salvar unidade
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function CustomerSuccessModule({
  flow,
  catalogs,
  items,
  customers,
  agendaModule,
  taskModule,
  employees,
  currentUser,
  busy,
  canEdit,
  canDelete,
  canCreateTask,
  operate,
  onOpenSettings,
}: {
  flow: CsFlow;
  catalogs: CustomerCatalogOption[];
  items: WorkItem[];
  customers: Customer[];
  agendaModule: AgendaModuleData | null;
  taskModule: TaskModuleData | null;
  employees: AssignmentEmployee[];
  currentUser: AppData["user"];
  busy: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canCreateTask: boolean;
  operate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<OperationResult>;
  onOpenSettings?: () => void;
}) {
  const [tab, setTab] = useState<"validation" | "activation">("validation");
  const [selected, setSelected] = useState<WorkItem | null>(null);
  const [query, setQuery] = useState("");
  const [ownerFilter, setOwnerFilter] = useState("all");
  const [usageFilter, setUsageFilter] = useState("all");
  const [conferenceOnly, setConferenceOnly] = useState(false);
  const activeCatalogs = catalogs.filter((entry) => entry.active);
  const onboardingItems = items.filter(
    (item) => item.module === "cs" && parseCsJourney(item.description),
  );
  const isCoordinator =
    currentUser.isCoordinator ||
    /admin|gestor|coordenador/i.test(currentUser.role);
  if (flow === "enterprise")
    return (
      <EnterpriseNetworksModule
        items={items}
        customers={customers}
        catalogs={activeCatalogs}
        employees={employees.filter((entry) => entry.active)}
        agendaModule={agendaModule}
        taskModule={taskModule}
        currentUser={currentUser}
        busy={busy}
        canEdit={canEdit}
        canDelete={canDelete}
        canCreateTask={canCreateTask}
        operate={operate}
        onOpenSettings={onOpenSettings}
      />
    );
  const visible =
    flow === "onboarding"
      ? onboardingItems.filter((item) => {
          const journey = parseCsJourney(item.description);
          return tab === "validation"
            ? journey?.phase === "validation" ||
                journey?.phase === "validationFinal"
            : journey?.phase === "activation" &&
                (isCoordinator || item.owner === currentUser.displayName);
        })
      : flow === "evolution"
        ? onboardingItems.filter(
            (item) =>
              parseCsJourney(item.description)?.phase === "evolution" &&
              (isCoordinator || item.owner === currentUser.displayName),
          )
        : onboardingItems.filter(
            (item) => parseCsJourney(item.description)?.phase !== "closed",
          );
  const filtered = visible.filter((item) => {
    const needle = query.trim().toLocaleLowerCase("pt-BR");
    const matchesQuery =
      !needle ||
      `${item.id} ${item.title} ${item.customer_name} ${item.owner}`
        .toLocaleLowerCase("pt-BR")
        .includes(needle);
    const journey = parseCsJourney(item.description);
    return (
      matchesQuery &&
      (ownerFilter === "all" || item.owner === ownerFilter) &&
      (usageFilter === "all" || journey?.usage === usageFilter) &&
      (!conferenceOnly || journey?.status === "Conferência")
    );
  });
  const requestConference = async (item: WorkItem) => {
    const journey = parseCsJourney(item.description);
    if (!journey || journey.status === "Conferência") return;
    await operate(
      {
        action: "updateWorkItem",
        id: item.id,
        title: item.title,
        owner: item.owner,
        amountCents: item.amount_cents,
        version: item.version,
        description: JSON.stringify({
          ...journey,
          status: "Conferência",
          conferenceRequestedAt: new Date().toISOString(),
          follows: [
            ...journey.follows,
            {
              text: "Cliente encaminhado para conferência da coordenação.",
              createdAt: new Date().toISOString(),
            },
          ],
        }),
      },
      "Cliente enviado para conferência.",
    );
  };
  const title =
    flow === "onboarding"
      ? "Onboarding"
      : flow === "evolution"
        ? "Evolução"
        : "Contas estratégicas";
  const description =
    flow === "onboarding"
      ? "Valide novas vendas e acompanhe a ativação de cada cliente."
      : flow === "evolution"
        ? "Acompanhe a jornada, utilização e follow-ups dos clientes ativos."
        : "Acompanhe contas prioritárias e suas interações.";
  return (
    <section className="commercial-leads-module cs-module">
      <PageHeader
        eyebrow="OPERAÇÃO · CS"
        title={title}
        description={description}
      />
      {flow === "onboarding" && (
        <div className="segmented cs-tabs">
          <button
            className={tab === "validation" ? "active" : ""}
            onClick={() => setTab("validation")}
          >
            Validação coordenação
          </button>
          <button
            className={tab === "activation" ? "active" : ""}
            onClick={() => setTab("activation")}
          >
            Ativação
          </button>
        </div>
      )}
      <section className="cs-journey-filters panel">
        <label className="commercial-search">
          <Search size={17} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Pesquisar por ID, cliente ou responsável"
          />
        </label>
        <label>
          Colaborador
          <SearchablePeopleSelect
            searchLabel="Colaborador"
            value={ownerFilter}
            onChange={(event) => setOwnerFilter(event.target.value)}
          >
            <option value="all">Todos os colaboradores</option>
            {[
              ...new Set(
                onboardingItems.map((item) => item.owner).filter(Boolean),
              ),
            ].map((owner) => (
              <option key={owner}>{owner}</option>
            ))}
          </SearchablePeopleSelect>
        </label>
        <label>
          Utilização
          <select
            value={usageFilter}
            onChange={(event) => setUsageFilter(event.target.value)}
          >
            <option value="all">Todas</option>
            {activeCatalogs
              .filter((entry) => entry.catalog === "csUsage")
              .map((entry) => (
                <option key={entry.id}>{entry.name}</option>
              ))}
          </select>
        </label>
        <button
          type="button"
          className={`secondary-button cs-conference-filter ${conferenceOnly ? "active" : ""}`}
          onClick={() => setConferenceOnly((current) => !current)}
        >
          Para conferir
        </button>
        <span>{filtered.length} cliente(s) encontrado(s)</span>
      </section>
      <section className="cs-journey-grid">
        {filtered.length === 0 ? (
          <div className="commercial-empty panel">
            <ClipboardCheck size={23} />
            <h2>Nenhum cliente nesta etapa</h2>
            <p>
              Os clientes enviados pelo CRM Comercial aparecerão aqui
              automaticamente.
            </p>
          </div>
        ) : (
          <PaginatedItems mode="kanban" label="registros">
            {filtered.map((item) => {
              const journey = parseCsJourney(item.description);
              return (
                <CsJourneyCard
                  key={item.id}
                  item={item}
                  commercialSource={items.find(
                    (entry) => entry.id === journey?.sourceLeadId,
                  )}
                  canEdit={canEdit}
                  canDelete={canDelete}
                  onOpen={() => setSelected(item)}
                  onRequestConference={
                    flow === "evolution" && canEdit
                      ? () => {
                          void requestConference(item);
                        }
                      : undefined
                  }
                  onDelete={() => {
                    void operate(
                      { action: "deleteWorkItem", id: item.id },
                      "Cliente excluído com sucesso.",
                    );
                  }}
                />
              );
            })}
          </PaginatedItems>
        )}
      </section>
      {selected && (
        <CsJourneyDrawer
          item={selected}
          commercialSource={items.find(
            (entry) =>
              entry.id === parseCsJourney(selected.description)?.sourceLeadId,
          )}
          catalogs={activeCatalogs}
          agendaModule={agendaModule}
          employees={employees.filter((entry) => entry.active)}
          currentUser={currentUser}
          busy={busy}
          canEdit={canEdit}
          isCoordinator={isCoordinator}
          onClose={() => setSelected(null)}
          onAgendaOperation={operate}
          onSave={async (payload) => {
            const result = await operate(
              {
                action: "updateWorkItem",
                id: selected.id,
                title: selected.title,
                owner: selected.owner,
                amountCents: selected.amount_cents,
                version: selected.version,
                ...payload,
              },
              "Onboarding atualizado com sucesso.",
            );
            if (result)
              setSelected((current) =>
                current
                  ? {
                      ...current,
                      ...("owner" in payload
                        ? { owner: String(payload.owner) }
                        : {}),
                      ...("description" in payload
                        ? { description: String(payload.description) }
                        : {}),
                      version: current.version + 1,
                      updated_at: new Date().toISOString(),
                    }
                  : current,
              );
            return result;
          }}
        />
      )}
    </section>
  );
}

function CsJourneyCard({
  item,
  commercialSource,
  canEdit,
  canDelete,
  onOpen,
  onRequestConference,
  onDelete,
}: {
  item: WorkItem;
  commercialSource?: WorkItem;
  canEdit: boolean;
  canDelete: boolean;
  onOpen: () => void;
  onRequestConference?: () => void;
  onDelete: () => void;
}) {
  const journey = parseCsJourney(item.description);
  const commercial = commercialSource
    ? parseCommercialLead(commercialSource.description)
    : null;
  const days = Math.max(
    0,
    Math.floor((Date.now() - new Date(item.updated_at).getTime()) / 86_400_000),
  );
  const base = journey?.featuresBase ?? [];
  const active = journey?.featuresActive ?? [];
  const healthScore = base.length
    ? Math.max(
        0,
        Math.min(
          1,
          active.filter((feature) => base.includes(feature)).length /
            base.length,
        ),
      )
    : null;
  const usagePercent =
    healthScore === null ? null : Math.round(healthScore * 100);
  return (
    <article className="commercial-lead-card cs-journey-card">
      <button className="cs-card-open" onClick={onOpen}>
        <span className="commercial-card-top">
          <b>
            {item.title
              .split(" ")
              .slice(0, 2)
              .map((part) => part[0])
              .join("")
              .toUpperCase()}
          </b>
          <i>
            {journey?.phase === "evolution"
              ? "Evolução"
              : journey?.phase === "activation"
                ? "Ativação"
                : "Validação"}
          </i>
        </span>
        <strong>{item.title}</strong>
        <small>{item.customer_name || "Cliente não informado"}</small>
        <p>
          {journey?.status ||
            (journey?.firstMeetingAt
              ? "1ª reunião realizada"
              : "Aguardando validação")}
        </p>
        {commercial && (
          <small className="cs-commercial-context">
            Comercial · {commercial.source || "Origem não informada"} ·{" "}
            {commercial.products.length} produto(s)
          </small>
        )}
        {journey?.labels && journey.labels.length > 0 && (
          <div className="cs-card-labels">
            {journey.labels.map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>
        )}
        <div className="cs-card-usage">
          <span>
            <small>Utilização</small>
            <strong>{journey?.usage || "Não definida"}</strong>
          </span>
          <span>
            <small>Aderência</small>
            <strong>{usagePercent === null ? "—" : `${usagePercent}%`}</strong>
          </span>
        </div>
        <footer>
          <span>{days} dia(s) em acompanhamento</span>
          <b>
            {usagePercent === null
              ? "Features pendentes"
              : `${active.length}/${base.length} ativas`}
          </b>
        </footer>
      </button>
      <div className="cs-card-actions">
        {canEdit && (
          <button type="button" onClick={onOpen}>
            <Pencil size={14} /> Editar
          </button>
        )}
        {canDelete && (
          <button type="button" className="delete" onClick={onDelete}>
            <Trash2 size={14} /> Excluir
          </button>
        )}
      </div>
      {onRequestConference && journey?.status !== "Conferência" && (
        <button
          type="button"
          className="cs-conference-button"
          onClick={onRequestConference}
        >
          Enviar para conferência
        </button>
      )}
    </article>
  );
}

function CsMultiChoiceList({
  label,
  help,
  options,
  selected,
  disabled,
  onChange,
}: {
  label: string;
  help: string;
  options: CustomerCatalogOption[];
  selected: string[];
  disabled: boolean;
  onChange: (values: string[]) => void;
}) {
  const toggle = (value: string, checked: boolean) =>
    onChange(
      checked
        ? [...new Set([...selected, value])]
        : selected.filter((entry) => entry !== value),
    );
  return (
    <fieldset className="cs-multi-choice">
      <legend>
        {label}
        <small>{selected.length} selecionada(s)</small>
      </legend>
      <div>
        {options.length === 0 ? (
          <span className="cs-empty-choice">Nenhuma opção cadastrada.</span>
        ) : (
          options.map((option) => (
            <label key={option.id}>
              <input
                type="checkbox"
                checked={selected.includes(option.name)}
                disabled={disabled}
                onChange={(event) => toggle(option.name, event.target.checked)}
              />
              <span>{option.name}</span>
            </label>
          ))
        )}
      </div>
      <small>{help}</small>
    </fieldset>
  );
}

function CsJourneyDrawer({
  item,
  commercialSource,
  catalogs,
  agendaModule,
  employees,
  currentUser,
  busy,
  canEdit,
  isCoordinator,
  onClose,
  onAgendaOperation,
  onSave,
}: {
  item: WorkItem;
  commercialSource?: WorkItem;
  catalogs: CustomerCatalogOption[];
  agendaModule: AgendaModuleData | null;
  employees: AssignmentEmployee[];
  currentUser: AppData["user"];
  busy: boolean;
  canEdit: boolean;
  isCoordinator: boolean;
  onClose: () => void;
  onAgendaOperation: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<OperationResult>;
  onSave: (payload: Record<string, unknown>) => Promise<OperationResult>;
}) {
  const journey = parseCsJourney(item.description) ?? {
    kind: "csJourney",
    phase: "validation",
    follows: [] as CsJourney["follows"],
  };
  const commercial = commercialSource
    ? parseCommercialLead(commercialSource.description)
    : null;
  const [responsible, setResponsible] = useState(
    item.owner === "Coordenação de CS" ? "" : item.owner,
  );
  const [firstMeeting, setFirstMeeting] = useState(
    journey.firstMeetingAt?.slice(0, 10) ?? "",
  );
  const [firstMeetingTime, setFirstMeetingTime] = useState(
    journey.firstMeetingTime ?? "",
  );
  const [training, setTraining] = useState(
    journey.trainingAt?.slice(0, 10) ?? "",
  );
  const [trainingTime, setTrainingTime] = useState(journey.trainingTime ?? "");
  const [rescheduled, setRescheduled] = useState(
    journey.rescheduledAt?.slice(0, 10) ?? "",
  );
  const [rescheduledTime, setRescheduledTime] = useState(
    journey.rescheduledTime ?? "",
  );
  const [meetingLink, setMeetingLink] = useState(journey.meetingLink ?? "");
  const [reason, setReason] = useState(journey.finalReason ?? "");
  const [approvalReason, setApprovalReason] = useState(
    journey.approvalReason ?? "",
  );
  const [follow, setFollow] = useState("");
  const [comment, setComment] = useState("");
  const catalogEntries = (catalog: string) =>
    catalogs.filter((entry) => entry.active && entry.catalog === catalog);
  const statuses = catalogEntries("csFinalStatus");
  const usages = catalogEntries("csUsage");
  const callStatuses = catalogEntries("csCallStatus");
  const reasons = catalogEntries("csRejectionReason");
  const approvalReasons = catalogEntries("csApprovalReason");
  const featureBaseOptions = catalogEntries("csFeatureBase");
  const featureActiveOptions = catalogEntries("csFeatureActive");
  const featurePlusOptions = catalogEntries("csFeaturePlus");
  const labelOptions = catalogEntries("csLabel");
  const [status, setStatus] = useState(journey.status ?? "");
  const [usage, setUsage] = useState(journey.usage ?? "");
  const [callStatus, setCallStatus] = useState(journey.callStatus ?? "");
  const [featuresBase, setFeaturesBase] = useState(journey.featuresBase ?? []);
  const [featuresActive, setFeaturesActive] = useState(
    journey.featuresActive ?? [],
  );
  const [featuresPlus, setFeaturesPlus] = useState(journey.featuresPlus ?? []);
  const [labels, setLabels] = useState(journey.labels ?? []);
  const save = (
    next: CsJourney,
    owner = item.owner,
    message = "Atualização registrada no Onboarding.",
  ) =>
    onSave({
      owner,
      description: JSON.stringify({
        ...next,
        follows: [
          ...next.follows,
          {
            type: "Atualização",
            text: message,
            createdAt: new Date().toISOString(),
          },
        ],
      }),
    });
  const activationCalendar =
    agendaModule?.calendars.find((calendar) => {
      const value = `${calendar.name} ${calendar.departmentName}`
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
      return value.includes("sucesso do cliente") && value.includes("ativacao");
    }) ??
    agendaModule?.calendars.find((calendar) =>
      `${calendar.name} ${calendar.departmentName}`
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .includes("sucesso do cliente"),
    );
  const agendaTypes = selectableAgendaTypes(agendaModule?.types ?? []);
  const [agendaTypeId, setAgendaTypeId] = useState("");
  const scheduleInAgenda = async (
    kind: "1ª reunião de onboarding" | "Treinamento",
    date: string,
    time: string,
    commitmentKey: "firstMeetingCommitmentId" | "trainingCommitmentId",
  ) => {
    if (!agendaModule || !activationCalendar || !date) return false;
    if (journey[commitmentKey]) return false;
    const type = agendaTypes.find((type) => type.id === agendaTypeId);
    const status = agendaModule.statuses.find((entry) => entry.active);
    const responsible =
      agendaModule.collaborators.find((entry) => entry.name === item.owner) ??
      agendaModule.collaborators.find((entry) =>
        entry.agendaIds?.includes(activationCalendar.id),
      );
    if (!type || !status || !responsible) return false;
    const startsAt = new Date(`${date}T${time || "09:30"}:00`).toISOString();
    const endsAt = new Date(
      new Date(startsAt).getTime() + 60 * 60 * 1000,
    ).toISOString();
    return onAgendaOperation(
      {
        action: "createAgendaCommitment",
        agendaId: activationCalendar.id,
        agendaTypeId: type.id,
        agendaStatusId: status.id,
        responsibleUserId: responsible.id,
        title: `${kind} · ${item.title}`,
        description: `Onboarding do cliente ${journey.clientId || item.customer_name || item.title}. ${meetingLink ? `Link: ${meetingLink}` : ""}`,
        startsAt,
        endsAt,
        participantUserIds: [],
        recurrence: "none",
      },
      `${kind} agendado na Agenda com sucesso.`,
    );
  };
  const trackedDays = Math.max(
    0,
    Math.floor((Date.now() - new Date(item.updated_at).getTime()) / 86_400_000),
  );
  const healthScore = featuresBase.length
    ? Math.max(
        0,
        Math.min(
          1,
          featuresActive.filter((feature) => featuresBase.includes(feature))
            .length / featuresBase.length,
        ),
      )
    : null;
  return (
    <div
      className="drawer-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <aside
        className="drawer commercial-lead-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={item.title}
      >
        <header className="drawer-head simple">
          <div>
            <span className="eyebrow">
              CS ·{" "}
              {journey.phase === "validation"
                ? "VALIDAÇÃO"
                : journey.phase === "activation"
                  ? "ATIVAÇÃO"
                  : "EVOLUÇÃO"}
            </span>
            <h2>{item.title}</h2>
            <p>{item.customer_name || "Cliente não informado"}</p>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Fechar">
            <X size={20} />
          </button>
        </header>
        <div className="commercial-lead-drawer-content">
          <section className="lead-summary-grid">
            <div>
              <span>Responsável</span>
              <strong>{item.owner}</strong>
              <small>{journey.status || "Sem status"}</small>
            </div>
            <div>
              <span>Valor comercial</span>
              <strong>{formatMoney(item.amount_cents)}</strong>
              <small>{journey.usage || "Utilização não definida"}</small>
            </div>
            <div>
              <span>Interações</span>
              <strong>{journey.follows.length}</strong>
              <small>follow-ups registrados</small>
            </div>
            <div>
              <span>Acompanhamento</span>
              <strong>{trackedDays} dias</strong>
              <small>
                {healthScore === null
                  ? "Health Score não definido"
                  : `Health Score ${Math.round(healthScore * 100)}%`}
              </small>
            </div>
          </section>
          {commercial && (
            <section className="lead-drawer-section cs-commercial-context-panel">
              <div className="panel-header">
                <div>
                  <span className="eyebrow">ORIGEM COMERCIAL</span>
                  <h3>Informações preservadas da oportunidade</h3>
                </div>
              </div>
              <div className="lead-control-grid">
                <label>
                  Telefone
                  <PhoneInput
                    readOnly
                    value={commercial.phone || "Não informado"}
                  />
                </label>
                <label>
                  Origem
                  <input
                    readOnly
                    value={commercial.source || "Não informada"}
                  />
                </label>
                <label>
                  Vendedor
                  <input
                    readOnly
                    value={
                      commercial.seller ||
                      commercialSource?.owner ||
                      "Não informado"
                    }
                  />
                </label>
                <label>
                  Temperatura
                  <input
                    readOnly
                    value={commercial.temperature || "Não definida"}
                  />
                </label>
              </div>
              {commercial.products.length > 0 && (
                <div className="lead-products-drawer">
                  {commercial.products.map((product, index) => (
                    <div key={`${product.product}-${index}`}>
                      <span>
                        <strong>{product.product}</strong>
                        <small>
                          {product.plan || "Plano não definido"} ·{" "}
                          {product.quantity} unidade(s)
                        </small>
                      </span>
                      <b>
                        {formatMoney(
                          Math.round(product.value * product.quantity * 100),
                        )}
                      </b>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
          {journey.phase === "validation" && (
            <section className="lead-drawer-section">
              <div className="panel-header">
                <div>
                  <span className="eyebrow">COORDENAÇÃO</span>
                  <h3>Validar e encaminhar ativação</h3>
                </div>
              </div>
              <label>
                Responsável pela ativação
                <SearchablePeopleSelect
                  searchLabel="Responsável pela ativação"
                  value={responsible}
                  disabled={!canEdit}
                  onChange={(event) => setResponsible(event.target.value)}
                >
                  <option value="">Selecione um colaborador</option>
                  {employees.map((employee) => (
                    <option key={employee.id}>{employee.displayName}</option>
                  ))}
                </SearchablePeopleSelect>
              </label>
              <div className="drawer-actions">
                <button
                  className="primary-button"
                  disabled={!canEdit || busy || !responsible}
                  onClick={() =>
                    void save({ ...journey, phase: "activation" }, responsible)
                  }
                >
                  Aprovar e encaminhar
                </button>
              </div>
            </section>
          )}
          {journey.phase === "activation" && (
            <section className="lead-drawer-section cs-activation-section">
              <div className="panel-header">
                <div>
                  <span className="eyebrow">ATIVAÇÃO</span>
                  <h3>Reuniões, link e treinamento</h3>
                  <p>
                    Agende os compromissos diretamente na Agenda para manter o
                    Diário de Bordo atualizado.
                  </p>
                </div>
              </div>
              <label>
                Tipo *
                <select
                  required
                  value={agendaTypeId}
                  disabled={!canEdit || busy}
                  onChange={(event) => setAgendaTypeId(event.target.value)}
                >
                  <option value="">Selecionar...</option>
                  {agendaTypes.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="cs-meeting-grid">
                <label>
                  1ª reunião de onboarding
                  <input
                    type="date"
                    value={firstMeeting}
                    disabled={!canEdit}
                    onChange={(event) => setFirstMeeting(event.target.value)}
                  />
                </label>
                <label>
                  Horário
                  <input
                    type="time"
                    value={firstMeetingTime}
                    disabled={!canEdit}
                    onChange={(event) =>
                      setFirstMeetingTime(event.target.value)
                    }
                  />
                </label>
                <label className="wide">
                  Link da reunião (Google Meet)
                  <input
                    type="url"
                    value={meetingLink}
                    disabled={!canEdit}
                    onChange={(event) => setMeetingLink(event.target.value)}
                    placeholder="https://meet.google.com/..."
                  />
                </label>
              </div>
              <div className="drawer-actions">
                <button
                  className="secondary-button"
                  disabled={
                    !canEdit ||
                    busy ||
                    !firstMeeting ||
                    !agendaTypeId ||
                    Boolean(journey.firstMeetingCommitmentId)
                  }
                  onClick={() =>
                    void (async () => {
                      const scheduled = await scheduleInAgenda(
                        "1ª reunião de onboarding",
                        firstMeeting,
                        firstMeetingTime,
                        "firstMeetingCommitmentId",
                      );
                      if (scheduled)
                        await save({
                          ...journey,
                          firstMeetingAt: `${firstMeeting}T${firstMeetingTime || "09:30"}:00`,
                          firstMeetingTime,
                          meetingLink,
                          firstMeetingCommitmentId: scheduled.id,
                        });
                    })()
                  }
                >
                  {journey.firstMeetingCommitmentId
                    ? "1ª reunião agendada"
                    : "Agendar 1ª reunião"}
                </button>
              </div>
              <div className="cs-meeting-grid">
                <label>
                  Treinamento
                  <input
                    type="date"
                    value={training}
                    disabled={!canEdit}
                    onChange={(event) => setTraining(event.target.value)}
                  />
                </label>
                <label>
                  Horário
                  <input
                    type="time"
                    value={trainingTime}
                    disabled={!canEdit}
                    onChange={(event) => setTrainingTime(event.target.value)}
                  />
                </label>
              </div>
              <div className="drawer-actions">
                <button
                  className="primary-button"
                  disabled={
                    !canEdit ||
                    busy ||
                    !training ||
                    !agendaTypeId ||
                    Boolean(journey.trainingCommitmentId)
                  }
                  onClick={() =>
                    void (async () => {
                      const scheduled = await scheduleInAgenda(
                        "Treinamento",
                        training,
                        trainingTime,
                        "trainingCommitmentId",
                      );
                      if (scheduled)
                        await save({
                          ...journey,
                          trainingAt: `${training}T${trainingTime || "09:30"}:00`,
                          trainingTime,
                          meetingLink,
                          trainingCommitmentId: scheduled.id,
                          phase: "evolution",
                        });
                    })()
                  }
                >
                  {journey.trainingCommitmentId
                    ? "Treinamento agendado"
                    : "Agendar treinamento · enviar para Evolução"}
                </button>
              </div>
              <div className="cs-meeting-grid">
                <label>
                  Treinamento remarcado
                  <input
                    type="date"
                    value={rescheduled}
                    disabled={!canEdit}
                    onChange={(event) => setRescheduled(event.target.value)}
                  />
                </label>
                <label>
                  Horário
                  <input
                    type="time"
                    value={rescheduledTime}
                    disabled={!canEdit}
                    onChange={(event) => setRescheduledTime(event.target.value)}
                  />
                </label>
              </div>
              <div className="drawer-actions">
                <button
                  className="secondary-button"
                  disabled={!canEdit || busy || !rescheduled}
                  onClick={() =>
                    void save({
                      ...journey,
                      rescheduledAt: `${rescheduled}T${rescheduledTime || "12:00"}:00`,
                      rescheduledTime,
                      meetingLink,
                    })
                  }
                >
                  Salvar remarcação
                </button>
                <button
                  className="secondary-button danger-action"
                  disabled={!canEdit || busy}
                  onClick={() =>
                    void save(
                      { ...journey, phase: "validationFinal" },
                      "Coordenação de CS",
                      "Cliente devolvido para validação por falta de retorno.",
                    )
                  }
                >
                  Finalizar por falta de retorno
                </button>
              </div>
            </section>
          )}
          {journey.phase === "validationFinal" && (
            <section className="lead-drawer-section">
              <div className="panel-header">
                <div>
                  <span className="eyebrow">VERIFICAÇÃO FINAL</span>
                  <h3>Finalizar por falta de retorno</h3>
                </div>
              </div>
              <label>
                Motivo
                <select
                  value={reason}
                  disabled={!canEdit}
                  onChange={(event) => setReason(event.target.value)}
                >
                  <option value="">Selecione um motivo</option>
                  {reasons.map((entry) => (
                    <option key={entry.id}>{entry.name}</option>
                  ))}
                </select>
              </label>
              <div className="drawer-actions">
                <button
                  className="primary-button"
                  disabled={!canEdit || busy || !reason}
                  onClick={() =>
                    void save({
                      ...journey,
                      phase: "closed",
                      finalReason: reason,
                    })
                  }
                >
                  Confirmar finalização
                </button>
              </div>
            </section>
          )}
          {journey.phase === "evolution" && (
            <section
              data-comment-composer="true"
              className="lead-drawer-section cs-evolution-section"
            >
              <div className="panel-header">
                <div>
                  <span className="eyebrow">EVOLUÇÃO</span>
                  <h3>Saúde, features e follow-up</h3>
                  <p>
                    Atualize o acompanhamento e confira o Health Score do
                    cliente.
                  </p>
                </div>
              </div>
              <div className="lead-control-grid">
                <label>
                  Status final
                  <select
                    value={status}
                    disabled={!canEdit}
                    onChange={(event) => setStatus(event.target.value)}
                  >
                    <option value="">Selecionar</option>
                    {statuses.map((entry) => (
                      <option key={entry.id}>{entry.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Status de uso
                  <select
                    value={usage}
                    disabled={!canEdit}
                    onChange={(event) => setUsage(event.target.value)}
                  >
                    <option value="">Selecionar</option>
                    {usages.map((entry) => (
                      <option key={entry.id}>{entry.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Status de ligação
                  <select
                    value={callStatus}
                    disabled={!canEdit}
                    onChange={(event) => setCallStatus(event.target.value)}
                  >
                    <option value="">Selecionar</option>
                    {callStatuses.map((entry) => (
                      <option key={entry.id}>{entry.name}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="cs-feature-grid">
                <CsMultiChoiceList
                  label="Features Base"
                  help="Funcionalidades previstas para este cliente."
                  options={featureBaseOptions}
                  selected={featuresBase}
                  disabled={!canEdit}
                  onChange={setFeaturesBase}
                />
                <CsMultiChoiceList
                  label="Features Ativas"
                  help="Usadas no cálculo de aderência."
                  options={featureActiveOptions}
                  selected={featuresActive}
                  disabled={!canEdit}
                  onChange={setFeaturesActive}
                />
                <CsMultiChoiceList
                  label="Features Plus"
                  help="Funcionalidades adicionais contratadas."
                  options={featurePlusOptions}
                  selected={featuresPlus}
                  disabled={!canEdit}
                  onChange={setFeaturesPlus}
                />
              </div>
              <CsMultiChoiceList
                label="Etiquetas"
                help="Marcadores visíveis no card do cliente."
                options={labelOptions}
                selected={labels}
                disabled={!canEdit}
                onChange={setLabels}
              />
              <label>
                Registro do follow-up
                <CommentInput
                  data-comment-input="true"
                  data-comment-kind="follow"
                  value={follow}
                  disabled={!canEdit}
                  onChange={(event) => setFollow(event.target.value)}
                  placeholder="Registre a interação com o cliente."
                  rows={4}
                />
              </label>
              <div className="drawer-actions">
                <button
                  className="secondary-button"
                  disabled={!canEdit || busy}
                  onClick={() =>
                    void save(
                      {
                        ...journey,
                        status,
                        usage,
                        callStatus,
                        featuresBase,
                        featuresActive,
                        featuresPlus,
                        labels,
                      },
                      item.owner,
                      "Acompanhamento atualizado.",
                    )
                  }
                >
                  Salvar acompanhamento
                </button>
                <button
                  className="primary-button"
                  disabled={!canEdit || busy || !follow.trim()}
                  onClick={() =>
                    void save(
                      {
                        ...journey,
                        status,
                        usage,
                        callStatus,
                        featuresBase,
                        featuresActive,
                        featuresPlus,
                        labels,
                        follows: [
                          ...journey.follows,
                          {
                            type: "Follow-up",
                            author: currentUser.displayName,
                            text: follow.trim(),
                            createdAt: new Date().toISOString(),
                          },
                        ],
                      },
                      item.owner,
                      "Follow-up registrado.",
                    )
                  }
                >
                  Registrar follow-up
                </button>
              </div>
            </section>
          )}
          {journey.status === "Conferência" && isCoordinator && (
            <section className="lead-drawer-section cs-conference-section">
              <div className="panel-header">
                <div>
                  <span className="eyebrow">CONFERÊNCIA DA COORDENAÇÃO</span>
                  <h3>Validar acompanhamento</h3>
                  <p>Registre sua análise antes de finalizar este cliente.</p>
                </div>
              </div>
              <label>
                Motivo de aprovação
                <select
                  value={approvalReason}
                  disabled={!canEdit}
                  onChange={(event) => setApprovalReason(event.target.value)}
                >
                  <option value="">Selecione um motivo</option>
                  {approvalReasons.map((entry) => (
                    <option key={entry.id}>{entry.name}</option>
                  ))}
                </select>
              </label>
              <label>
                Comentário da conferência
                <CommentInput
                  data-comment-input="true"
                  value={comment}
                  disabled={!canEdit}
                  onChange={(event) => setComment(event.target.value)}
                  placeholder="Descreva a conferência, decisão ou próximo passo..."
                  rows={4}
                />
              </label>
              <div className="drawer-actions">
                <button
                  className="secondary-button"
                  disabled={!canEdit || busy}
                  onClick={() =>
                    void save(
                      {
                        ...journey,
                        approvalReason,
                        conferenceConfirmedAt: new Date().toISOString(),
                      },
                      item.owner,
                      "Conferência visualizada pela coordenação.",
                    )
                  }
                >
                  Confirmar visualização
                </button>
                <button
                  className="primary-button"
                  disabled={
                    !canEdit ||
                    busy ||
                    !comment.trim() ||
                    (approvalReasons.length > 0 && !approvalReason)
                  }
                  onClick={() =>
                    void save(
                      {
                        ...journey,
                        phase: "closed",
                        status: "Finalizado",
                        approvalReason,
                        conferenceConfirmedAt: new Date().toISOString(),
                        follows: [
                          ...journey.follows,
                          {
                            type: "Comentário",
                            author: currentUser.displayName,
                            text: comment,
                            createdAt: new Date().toISOString(),
                          },
                        ],
                      },
                      item.owner,
                      "Cliente finalizado pela coordenação.",
                    )
                  }
                >
                  Finalizar cliente
                </button>
              </div>
            </section>
          )}
          <section
            data-comment-composer="true"
            className="lead-drawer-section cs-comments-section"
          >
            <div className="panel-header">
              <div>
                <span className="eyebrow">INTERAÇÕES</span>
                <h3>Comentários e follow-ups</h3>
                <p>
                  Todos os times registram aqui uma linha única de histórico.
                </p>
              </div>
            </div>
            <label>
              Adicionar comentário
              <CommentInput
                data-comment-input="true"
                value={comment}
                disabled={!canEdit}
                onChange={(event) => setComment(event.target.value)}
                placeholder="Registre uma observação, decisão ou próximo passo..."
                rows={3}
              />
            </label>
            <div className="drawer-actions">
              <button
                className="secondary-button"
                disabled={!canEdit || busy || !comment.trim()}
                onClick={() =>
                  void save(
                    {
                      ...journey,
                      follows: [
                        ...journey.follows,
                        {
                          type: "Comentário",
                          author: currentUser.displayName,
                          text: comment,
                          createdAt: new Date().toISOString(),
                        },
                      ],
                    },
                    item.owner,
                    "Comentário adicionado.",
                  ).then((result) => {
                    if (result) setComment("");
                  })
                }
              >
                Adicionar comentário
              </button>
            </div>
          </section>
          {journey.follows.length > 0 && (
            <section className="lead-drawer-section">
              <div className="panel-header">
                <div>
                  <span className="eyebrow">HISTÓRICO</span>
                  <h3>Interações</h3>
                </div>
              </div>
              <div className="lead-follow-history">
                <CommentHistory>
                  {journey.follows
                    .slice()
                    .reverse()
                    .map((entry, index) => (
                      <article key={`${entry.createdAt}-${index}`}>
                        <strong>Follow-up</strong>
                        <time>{dateTime(entry.createdAt)}</time>
                        <p>
                          <CommentContent text={entry.text} />
                        </p>
                      </article>
                    ))}
                </CommentHistory>
              </div>
            </section>
          )}
        </div>
      </aside>
    </div>
  );
}

function AuditLogView({
  events,
  departments = [],
}: {
  events: AuditEvent[];
  departments?: { name: string; active: boolean }[];
}) {
  const [query, setQuery] = useState("");
  const [action, setAction] = useState("all");
  const [module, setModule] = useState("all");
  const [department, setDepartment] = useState("all");
  const [ipAddress, setIpAddress] = useState("all");
  const actions = [...new Set(events.map((entry) => entry.action))].sort();
  const modules = [
    ...new Set(events.map((entry) => entry.module).filter(Boolean)),
  ].sort();
  const eventIp = (entry: AuditEvent) => {
    try {
      const detail = JSON.parse(entry.details) as Record<string, unknown>;
      return String(detail.IpAddress ?? detail.ipAddress ?? "");
    } catch {
      return "";
    }
  };
  const surveyIps = [...new Set(events.map(eventIp).filter(Boolean))].sort();
  const actionLabel = (value: string) =>
    ({
      Create: "Criação",
      Update: "Alteração",
      Delete: "Exclusão",
      Login: "Login",
      Logout: "Logout",
      Transition: "Movimentação",
      Upload: "Envio de arquivo",
      Download: "Download",
      Read: "Leitura",
      Save: "Salvamento",
      SurveyResponse: "Resposta de pesquisa",
    })[value.split(/[·._ -]/)[0] ?? value] ??
    value.replace(/([a-z])([A-Z])/g, "$1 $2");
  const moduleLabel = (value: string) =>
    ({
      admin: "Administração",
      commercial: "Comercial",
      cs: "CS",
      ti: "Desenvolvimento",
      tasks: "Tarefas",
      work: "Agenda",
      suggestions: "Sugestões",
      notices: "Avisos",
      diary: "Diário de Bordo",
      notes: "Anotações",
      access: "Acesso",
      surveys: "Pesquisa de satisfação",
    })[value] ?? value;
  const resourceLabel = (value: string) =>
    ({
      work_Item: "Registro",
      WorkItem: "Registro",
      CustomerCatalog: "Cadastro",
      Process: "Processo seletivo",
      Candidate: "Candidato",
    })[value] ?? value.replace(/_/g, " ");
  const visible = events.filter((entry) => {
    const matchesSearch =
      `${entry.action} ${entry.resource} ${entry.actor_email} ${entry.module} ${entry.details}`
        .toLocaleLowerCase("pt-BR")
        .includes(query.toLocaleLowerCase("pt-BR"));
    const matchesDepartment =
      department === "all" ||
      `${entry.details} ${entry.module}`
        .toLocaleLowerCase("pt-BR")
        .includes(department.toLocaleLowerCase("pt-BR"));
    return (
      matchesSearch &&
      matchesDepartment &&
      (action === "all" || entry.action === action) &&
      (module === "all" || entry.module === module) &&
      (ipAddress === "all" || eventIp(entry) === ipAddress)
    );
  });
  const formatDetails = (details: string) => {
    try {
      const value = JSON.parse(details) as Record<string, unknown>;
      const fields: Record<string, string> = {
        RecordType: "Tipo",
        Title: "Título",
        Status: "Status",
        Agenda: "Agenda",
        Type: "Tipo",
        Team: "Setor",
        Department: "Setor",
        Owner: "Responsável",
        Name: "Nome",
        Email: "E-mail",
        IpAddress: "IP",
        Employee: "Colaborador",
        Survey: "Pesquisa",
        Token: "Link individual",
      };
      return Object.entries(value)
        .map(([key, content]) => `${fields[key] ?? key}: ${String(content)}`)
        .join(" · ");
    } catch {
      return details || "Alteração registrada";
    }
  };
  return (
    <>
      <PageHeader
        eyebrow="ADMINISTRAÇÃO"
        title="Auditoria"
        description="Histórico central de inclusões, alterações, exclusões, logins e movimentações."
      />
      <div className="toolbar audit-toolbar audit-filters">
        <div className="field-search">
          <Search size={17} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Pesquisar ação, usuário ou módulo"
          />
        </div>
        <label>
          Ação
          <select
            value={action}
            onChange={(event) => setAction(event.target.value)}
          >
            <option value="all">Todas</option>
            {actions.map((entry) => (
              <option key={entry} value={entry}>
                {actionLabel(entry)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Setor
          <select
            value={department}
            onChange={(event) => setDepartment(event.target.value)}
          >
            <option value="all">Todos</option>
            {departments
              .filter((entry) => entry.active)
              .map((entry) => (
                <option key={entry.name}>{entry.name}</option>
              ))}
          </select>
        </label>
        <label>
          Módulo
          <select
            value={module}
            onChange={(event) => setModule(event.target.value)}
          >
            <option value="all">Todos</option>
            {modules.map((entry) => (
              <option key={entry} value={entry}>
                {moduleLabel(entry)}
              </option>
            ))}
          </select>
        </label>
        <label>
          IP da pesquisa
          <select
            value={ipAddress}
            onChange={(event) => setIpAddress(event.target.value)}
          >
            <option value="all">Todos os IPs</option>
            {surveyIps.map((entry) => (
              <option key={entry}>{entry}</option>
            ))}
          </select>
        </label>
        <span>{visible.length} evento(s)</span>
      </div>
      <section className="audit-list audit-full-list">
        {visible.length === 0 ? (
          <EmptyState text="Nenhum evento encontrado." />
        ) : (
          <PaginatedItems label="registros de auditoria">
            {visible.map((entry) => (
              <article data-reminder-entity-id={entry.id} key={entry.id}>
                <span className="audit-icon">
                  <Activity size={15} />
                </span>
                <span>
                  <strong>
                    {actionLabel(entry.action)} ·{" "}
                    {resourceLabel(entry.resource)}
                  </strong>
                  <small>{formatDetails(entry.details)}</small>
                  <small>
                    {entry.actor_email} · {moduleLabel(entry.module)}
                  </small>
                </span>
                <time>{dateTime(entry.created_at)}</time>
                <b className={`status-pill ${statusTone(entry.result)}`}>
                  {entry.result === "Success"
                    ? "Sucesso"
                    : entry.result === "Failure"
                      ? "Falha"
                      : entry.result}
                </b>
              </article>
            ))}
          </PaginatedItems>
        )}
      </section>
    </>
  );
}

function RecruitmentView({
  data,
  busy,
  onOperate,
}: {
  data: AppData;
  busy: boolean;
  onOperate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<OperationResult>;
}) {
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<WorkItem | null>(null);
  const catalogs =
    data.customerModule?.catalogs.filter((entry) => entry.active) ?? [];
  const vacancies = catalogs.filter(
    (entry) => entry.catalog === "employeeRole",
  );
  const sectors = (
    data.assignmentDirectory?.departments ??
    data.access?.departments ??
    []
  ).filter((entry) => entry.active);
  const stages = catalogs.filter(
    (entry) => entry.catalog === "recruitmentStage",
  );
  const candidates = data.items
    .filter(
      (item) => item.module === "admin" && item.record_type === "Candidato",
    )
    .filter((item) =>
      `${item.title} ${item.customer_name} ${item.owner}`
        .toLocaleLowerCase("pt-BR")
        .includes(query.toLocaleLowerCase("pt-BR")),
    );
  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await onOperate(
      {
        action: "createWorkItem",
        module: "admin",
        recordType: "Candidato",
        title: form.get("name"),
        customerName: form.get("email"),
        owner: form.get("phone"),
        team: form.get("sector"),
        status: form.get("stage") || stages[0]?.name || "Currículo",
        priority: "P3",
        amountCents: 0,
        description: JSON.stringify({
          vacancy: form.get("vacancy"),
          notes: form.get("notes"),
          comments: [],
        }),
      },
      "Candidato adicionado ao processo seletivo.",
    );
    if (result) setCreating(false);
  };
  return (
    <>
      <PageHeader
        eyebrow="ADMINISTRAÇÃO"
        title="Processo seletivo"
        description="Organize vagas, candidaturas, comentários e evolução em etapas."
        action={
          <span className="catalog-head-actions">
            <button
              className="secondary-button"
              onClick={() =>
                void navigator.clipboard?.writeText(
                  `${window.location.origin}/candidatura`,
                )
              }
            >
              <FileCheck2 size={16} /> Copiar link de inscrição
            </button>
            <button
              className="primary-button"
              onClick={() => setCreating(true)}
            >
              <UserPlus size={16} /> Adicionar candidato
            </button>
          </span>
        }
      />
      <div className="toolbar">
        <div className="field-search">
          <Search size={17} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Pesquisar candidato, e-mail ou telefone"
          />
        </div>
        <span>{candidates.length} candidato(s)</span>
      </div>
      <section className="recruitment-board">
        {stages.map((stage) => (
          <article className="recruitment-column" key={stage.id}>
            <header>
              <strong>{stage.name}</strong>
              <b>
                {
                  candidates.filter(
                    (candidate) => candidate.status === stage.name,
                  ).length
                }
              </b>
            </header>
            <PaginatedItems mode="kanban" label="cards">
              {candidates
                .filter((candidate) => candidate.status === stage.name)
                .map((candidate) => (
                  <RecruitmentCandidateCard
                    candidate={candidate}
                    busy={busy}
                    key={candidate.id}
                    onSelect={() => setSelected(candidate)}
                  />
                ))}
            </PaginatedItems>
          </article>
        ))}
      </section>
      {creating && (
        <ModalShell
          title="Adicionar candidato"
          subtitle="O candidato será incluído na primeira etapa selecionada."
          onClose={() => setCreating(false)}
        >
          <form className="form-grid" onSubmit={create}>
            <label className="wide">
              Nome *<input name="name" required autoFocus />
            </label>
            <label>
              E-mail *<input name="email" type="email" required />
            </label>
            <label>
              Telefone
              <PhoneInput name="phone" />
            </label>
            <label>
              Vaga
              <select name="vacancy">
                {vacancies.map((item) => (
                  <option key={item.id}>{item.name}</option>
                ))}
              </select>
            </label>
            <label>
              Setor
              <select name="sector">
                {sectors.map((item) => (
                  <option key={item.id}>{item.name}</option>
                ))}
              </select>
            </label>
            <label>
              Etapa inicial
              <select name="stage">
                {stages.map((item) => (
                  <option key={item.id}>{item.name}</option>
                ))}
              </select>
            </label>
            <label className="wide">
              Observações
              <textarea name="notes" rows={4} />
            </label>
            <div className="form-actions wide">
              <button type="button" onClick={() => setCreating(false)}>
                Cancelar
              </button>
              <button className="primary-button" disabled={busy} type="submit">
                Adicionar
              </button>
            </div>
          </form>
        </ModalShell>
      )}
      {selected && (
        <CandidateDrawer
          key={selected.id}
          candidate={
            data.items.find((item) => item.id === selected.id) ?? selected
          }
          stages={stages.map((item) => item.name)}
          busy={busy}
          currentUserName={data.user.displayName}
          onClose={() => setSelected(null)}
          onOperate={onOperate}
        />
      )}
    </>
  );
}

function RecruitmentWorkflowView({
  data,
  busy,
  onOperate,
}: {
  data: AppData;
  busy: boolean;
  onOperate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<OperationResult>;
}) {
  const reminderFilter = useReminderFilter("admin");
  const [newProcess, setNewProcess] = useState(false);
  const [newCandidate, setNewCandidate] = useState(false);
  const [process, setProcess] = useState<WorkItem | null>(null);
  const [query, setQuery] = useState("");
  const [vacancyFilter, setVacancyFilter] = useState("");
  const [sectorFilter, setSectorFilter] = useState("");
  const [selected, setSelected] = useState<WorkItem | null>(null);
  const catalogs =
    data.customerModule?.catalogs.filter((entry) => entry.active) ?? [];
  const vacancies = catalogs.filter(
    (entry) => entry.catalog === "employeeRole",
  );
  const sectors = (
    data.assignmentDirectory?.departments ??
    data.access?.departments ??
    []
  ).filter((entry) => entry.active);
  const configuredStages = catalogs
    .filter((entry) => entry.catalog === "recruitmentStage")
    .map((entry) => entry.name.trim())
    .filter(Boolean);
  const stageTemplates = catalogs
    .filter((entry) => entry.catalog === "recruitmentStageTemplate")
    .filter((entry) => recruitmentTemplateStages(entry).length > 0);
  const defaultStages = recruitmentStages(
    stageTemplates[0]
      ? recruitmentTemplateStages(stageTemplates[0])
      : configuredStages,
  );
  const info = (item: WorkItem) => recruitmentProcessDetails(item.description);
  const allCandidates = data.items.filter(
    (item) => item.module === "admin" && item.record_type === "Candidato",
  );
  const matchingCandidates = allCandidates.filter((item) =>
    reminderFilter.matches({ entityId: item.id, title: item.title }),
  );
  const matchesCandidateSearch = (item: WorkItem) =>
    `${item.title} ${item.customer_name} ${item.owner}`
      .toLocaleLowerCase("pt-BR")
      .includes(query.trim().toLocaleLowerCase("pt-BR"));
  const processes = data.items
    .filter(
      (item) =>
        item.module === "admin" && item.record_type === "Processo seletivo",
    )
    .filter((item) => {
      const value = info(item);
      const text =
        `${item.title} ${value.vacancy ?? ""} ${value.sector ?? ""}`.toLocaleLowerCase(
          "pt-BR",
        );
      return (
        (!vacancyFilter || value.vacancy === vacancyFilter) &&
        (!sectorFilter || value.sector === sectorFilter) &&
        (reminderFilter.mode === "all" ||
          matchingCandidates.some(
            (candidate) => info(candidate).processId === item.id,
          ) ||
          (reminderFilter.mode === "none" &&
            !allCandidates.some(
              (candidate) => info(candidate).processId === item.id,
            ))) &&
        (!query ||
          text.includes(query.toLocaleLowerCase("pt-BR")) ||
          matchingCandidates.some(
            (candidate) =>
              info(candidate).processId === item.id &&
              matchesCandidateSearch(candidate),
          ))
      );
    });
  const candidates = matchingCandidates
    .filter((item) => !process || info(item).processId === process.id)
    .filter(matchesCandidateSearch);
  const processStages = recruitmentStages(
    process ? info(process).stages : defaultStages,
    defaultStages,
    allCandidates
      .filter((item) => !process || info(item).processId === process.id)
      .map((item) => item.status),
  );
  const saveProcess = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const stageTemplateId = String(form.get("stageTemplate") ?? "");
    const template = stageTemplates.find((item) => item.id === stageTemplateId);
    const stages = template
      ? recruitmentTemplateStages(template)
      : defaultStages;
    const result = await onOperate(
      {
        action: "createWorkItem",
        module: "admin",
        recordType: "Processo seletivo",
        title: form.get("title"),
        customerName: form.get("vacancy"),
        owner: "",
        team: form.get("sector"),
        status: "Ativo",
        priority: "P3",
        amountCents: Number(form.get("salary") || 0) * 100,
        description: JSON.stringify({
          vacancy: form.get("vacancy"),
          sector: form.get("sector"),
          description: form.get("description"),
          requirements: form.get("requirements"),
          responsibilities: form.get("responsibilities"),
          benefits: form.get("benefits"),
          stageTemplateId: template?.id ?? "default",
          stageTemplateName: template?.name ?? "Padrão do sistema",
          stages,
        }),
      },
      "Processo seletivo criado com sucesso.",
    );
    if (result) setNewProcess(false);
  };
  const saveCandidate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const curriculum = form.get("curriculum");
    const curriculumFile =
      curriculum instanceof File && curriculum.size > 0 ? curriculum : null;
    const curriculumData = curriculumFile
      ? await fileAsDataUrl(curriculumFile, process?.id)
      : "";
    const result = await onOperate(
      {
        action: "createWorkItem",
        module: "admin",
        recordType: "Candidato",
        title: form.get("name"),
        customerName: form.get("email"),
        owner: form.get("phone"),
        team: process?.team ?? "",
        status:
          form.get("stage") ||
          processStages[0] ||
          DEFAULT_RECRUITMENT_STAGES[0],
        priority: "P3",
        amountCents: 0,
        description: JSON.stringify({
          processId: process?.id,
          vacancy: process ? info(process).vacancy : "",
          sector: process?.team ?? "",
          notes: form.get("notes"),
          curriculumName: curriculumFile?.name ?? "",
          curriculumData,
          comments: [],
        }),
      },
      "Candidato adicionado ao processo seletivo.",
    );
    if (result) setNewCandidate(false);
  };
  const copyLink = (item: WorkItem) =>
    void navigator.clipboard?.writeText(
      `${window.location.origin}/candidatura/${item.id}`,
    );
  const setProcessStatus = (item: WorkItem, status: "Ativo" | "Finalizado") => {
    if (item.status === status) return;
    void onOperate(
      {
        action: "transitionWorkItem",
        id: item.id,
        nextStatus: status,
        version: item.version,
        confirmed: true,
      },
      status === "Ativo"
        ? "Processo reaberto para inscrições."
        : "Processo finalizado e inscrições encerradas.",
    );
  };
  const moveCandidate = (candidateId: string, nextStatus: string) => {
    const candidate = candidates.find((item) => item.id === candidateId);
    if (!candidate || candidate.status === nextStatus || busy) return;
    void onOperate(
      {
        action: "transitionWorkItem",
        id: candidate.id,
        nextStatus,
        version: candidate.version,
        confirmed: true,
        boardMove: true,
      },
      `Candidato movido para ${nextStatus}.`,
    );
  };
  return (
    <>
      <PageHeader
        eyebrow="ADMINISTRAÇÃO"
        title="Processo seletivo"
        description="Crie o processo, divulgue o link de candidatura e acompanhe cada etapa."
        action={
          <button
            className="primary-button"
            onClick={() => setNewProcess(true)}
          >
            <Plus size={17} /> Novo processo seletivo
          </button>
        }
      />
      <div className="toolbar recruitment-filters reminder-filter-toolbar">
        <div className="field-search">
          <Search size={17} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Pesquisar candidato, e-mail ou telefone"
          />
        </div>
        {reminderFilter.control}
        <label>
          Vaga
          <select
            value={vacancyFilter}
            onChange={(event) => setVacancyFilter(event.target.value)}
          >
            <option value="">Todas</option>
            {vacancies.map((item) => (
              <option key={item.id}>{item.name}</option>
            ))}
          </select>
        </label>
        <label>
          Setor
          <select
            value={sectorFilter}
            onChange={(event) => setSectorFilter(event.target.value)}
          >
            <option value="">Todos</option>
            {sectors.map((item) => (
              <option key={item.id}>{item.name}</option>
            ))}
          </select>
        </label>
      </div>
      {!process ? (
        <section className="recruitment-process-list">
          {processes.length === 0 ? (
            <EmptyState text="Crie o primeiro processo seletivo para iniciar as candidaturas." />
          ) : (
            <>
              <PaginatedItems label="registros">
                {processes.map((item) => {
                  const detail = info(item);
                  const count = data.items.filter(
                    (candidate) =>
                      candidate.record_type === "Candidato" &&
                      info(candidate).processId === item.id,
                  ).length;
                  const isOpen = item.status === "Ativo";
                  return (
                    <article data-reminder-entity-id={item.id} key={item.id}>
                      <div>
                        <span className="eyebrow">PROCESSO SELETIVO</span>
                        <h2>{item.title}</h2>
                        <p>
                          {detail.vacancy || item.customer_name} ·{" "}
                          {detail.sector || item.team}
                        </p>
                        <div className="recruitment-process-meta">
                          <small>{count} candidato(s)</small>
                          <label
                            className={`recruitment-status-control ${isOpen ? "open" : "closed"}`}
                          >
                            Inscrições
                            <select
                              value={isOpen ? "Ativo" : "Finalizado"}
                              disabled={busy}
                              onChange={(event) =>
                                setProcessStatus(
                                  item,
                                  event.target.value as "Ativo" | "Finalizado",
                                )
                              }
                            >
                              <option>Ativo</option>
                              <option>Finalizado</option>
                            </select>
                          </label>
                        </div>
                      </div>
                      <div className="recruitment-process-actions">
                        <button
                          className="secondary-button"
                          onClick={() => copyLink(item)}
                        >
                          <FileCheck2 size={14} /> Copiar link
                        </button>
                        <button
                          className="primary-button"
                          onClick={() => setProcess(item)}
                        >
                          Gerenciar <ChevronRight size={15} />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </PaginatedItems>
            </>
          )}
        </section>
      ) : (
        <>
          <div className="recruitment-manage-head">
            <button
              className="secondary-button"
              onClick={() => setProcess(null)}
            >
              ← Processos
            </button>
            <span>
              <strong>{process.title}</strong>
              <small>
                {info(process).vacancy || process.customer_name} ·{" "}
                {process.team}
              </small>
            </span>
            <button
              type="button"
              className="secondary-button"
              onClick={() =>
                openAgendaComposer({
                  module: "admin",
                  entityId: process.id,
                  title: `Entrevista · ${process.title}`,
                  summary: info(process).vacancy || process.team,
                })
              }
            >
              <CalendarDays size={16} /> Agendar entrevista
            </button>
            <button
              className="primary-button"
              onClick={() => setNewCandidate(true)}
            >
              <UserPlus size={16} /> Adicionar candidato
            </button>
          </div>
          <section className="recruitment-board">
            {processStages.map((stage) => (
              <article
                className="recruitment-column"
                key={stage}
                onDragOver={(event) => {
                  if (!busy) {
                    event.preventDefault();
                    event.currentTarget.classList.add("drag-over");
                  }
                }}
                onDragLeave={(event) =>
                  event.currentTarget.classList.remove("drag-over")
                }
                onDrop={(event) => {
                  event.preventDefault();
                  event.currentTarget.classList.remove("drag-over");
                  moveCandidate(
                    readKanbanDrop(event, "application/x-dontus-candidate"),
                    stage,
                  );
                }}
              >
                <header>
                  <strong>{stage}</strong>
                  <b>
                    {
                      candidates.filter(
                        (candidate) => candidate.status.trim() === stage,
                      ).length
                    }
                  </b>
                </header>
                <PaginatedItems mode="kanban" label="cards">
                  {candidates
                    .filter((candidate) => candidate.status.trim() === stage)
                    .map((candidate) => (
                      <RecruitmentCandidateCard
                        candidate={candidate}
                        busy={busy}
                        key={candidate.id}
                        onSelect={() => setSelected(candidate)}
                      />
                    ))}
                </PaginatedItems>
              </article>
            ))}
          </section>
        </>
      )}
      {newProcess && (
        <ModalShell
          title="Novo processo seletivo"
          subtitle="Defina a vaga e o padrão de colunas do CRM de candidaturas."
          onClose={() => setNewProcess(false)}
        >
          <form
            className="form-grid recruitment-process-modal"
            onSubmit={saveProcess}
          >
            <label className="wide">
              Título do processo *
              <input
                name="title"
                required
                autoFocus
                placeholder="Ex.: PROCESSO_01_CS"
              />
            </label>
            <label>
              Vaga *
              <select name="vacancy" required defaultValue="">
                <option value="" disabled>
                  Selecione
                </option>
                {vacancies.map((item) => (
                  <option key={item.id}>{item.name}</option>
                ))}
              </select>
            </label>
            <label>
              Setor *
              <select name="sector" required defaultValue="">
                <option value="" disabled>
                  Selecione
                </option>
                {sectors.map((item) => (
                  <option key={item.id}>{item.name}</option>
                ))}
              </select>
            </label>
            <label>
              Salário (R$)
              <input name="salary" type="number" min="0" step="0.01" />
            </label>
            <label>
              Padrão de colunas *
              <select
                name="stageTemplate"
                required
                defaultValue={stageTemplates[0]?.id ?? "default"}
              >
                {stageTemplates.length === 0 && (
                  <option value="default">Padrão do sistema</option>
                )}
                {stageTemplates.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
              <small>{defaultStages.join(" → ")}</small>
            </label>
            <label className="wide">
              Descrição da vaga
              <textarea
                name="description"
                required
                rows={4}
                placeholder="Apresente a vaga e a oportunidade."
              />
              <small>
                Separe os parágrafos e use **texto** para destacar informações
                em negrito.
              </small>
            </label>
            <label className="wide">
              Responsabilidades
              <textarea
                name="responsibilities"
                rows={3}
                placeholder="Liste as principais atividades, uma por linha."
              />
            </label>
            <label className="wide">
              Requisitos
              <textarea
                name="requirements"
                required
                rows={3}
                placeholder="Experiências e conhecimentos necessários."
              />
            </label>
            <label className="wide">
              Benefícios
              <textarea
                name="benefits"
                rows={3}
                placeholder="Informe os benefícios oferecidos."
              />
            </label>
            <div className="form-actions wide">
              <button type="button" onClick={() => setNewProcess(false)}>
                Cancelar
              </button>
              <button
                className="primary-button compact-save"
                disabled={busy}
                type="submit"
              >
                Criar processo
              </button>
            </div>
          </form>
        </ModalShell>
      )}
      {newCandidate && (
        <ModalShell
          title="Adicionar candidato"
          subtitle="O candidato entra na primeira etapa do processo."
          onClose={() => setNewCandidate(false)}
        >
          <form
            className="form-grid recruitment-candidate-modal compact-form"
            onSubmit={saveCandidate}
          >
            <label className="wide">
              Nome completo *<input name="name" required autoFocus />
            </label>
            <label>
              Celular (WhatsApp) *<PhoneInput name="phone" required />
            </label>
            <label>
              E-mail *<input name="email" required type="email" />
            </label>
            <label className="wide upload-document-field">
              Currículo / carta de apresentação
              <input name="curriculum" type="file" />
              <small>PDF, DOC ou DOCX · sem limite de tamanho no sistema</small>
            </label>
            <label className="wide">
              Etapa inicial
              <select name="stage">
                {processStages.map((stage) => (
                  <option key={stage}>{stage}</option>
                ))}
              </select>
            </label>
            <label className="wide">
              Observações
              <textarea name="notes" rows={3} />
            </label>
            <div className="form-actions wide compact-form-actions">
              <button type="button" onClick={() => setNewCandidate(false)}>
                Cancelar
              </button>
              <button
                className="primary-button compact-save"
                disabled={busy}
                type="submit"
              >
                Adicionar
              </button>
            </div>
          </form>
        </ModalShell>
      )}
      {selected && (
        <CandidateDrawer
          key={selected.id}
          candidate={
            data.items.find((item) => item.id === selected.id) ?? selected
          }
          stages={processStages}
          busy={busy}
          currentUserName={data.user.displayName}
          onClose={() => setSelected(null)}
          onOperate={onOperate}
        />
      )}
    </>
  );
}

function AdminView({
  data,
  section,
  onSection,
  busy,
  onOperate,
  backgroundImage,
  onBackgroundChange,
}: {
  data: AppData;
  section: AdminSection;
  onSection: (section: AdminSection) => void;
  busy: boolean;
  onOperate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<{ id?: string } | false>;
  backgroundImage: string;
  onBackgroundChange: (image: string) => void;
}) {
  if (section === "liaCatalogs") {
    if (!userCan(data.user, "lia", "manage"))
      return (
        <EmptyState text="Seu grupo não permite acessar as configurações da LIA." />
      );
    return data.customerModule ? (
      <CommercialCatalogsView
        catalogs={data.customerModule.catalogs}
        busy={busy}
        onOperate={onOperate}
        scope="lia"
      />
    ) : (
      <EmptyState text="Não foi possível carregar os cadastros da LIA." />
    );
  }
  if (section.startsWith("whatsapp"))
    return userCanNavigate(data.user, "admin", section) ? (
      <WhatsAppAdmin section={section} operate={onOperate} busy={busy} />
    ) : (
      <EmptyState text="Seu perfil não permite configurar o WhatsApp." />
    );
  if (!data.access)
    return <EmptyState text="Seu perfil não possui acesso à administração." />;
  const configurationScreen: Partial<Record<AdminSection, string>> = {
    agenda: "work",
    customers: "customers",
    suggestions: "suggestions",
    commercialCatalogs: "commercial",
    csCatalogs: "cs",
    liaCatalogs: "lia",
    serviceCatalogs: "support",
    waitingQueueCatalogs: "waitingQueue",
    enterpriseCatalogs: "cs",
    cancellationCatalogs: "cancellations",
    hrCatalogs: "hr",
    referralCatalogs: "referrals",
    recruitmentCatalogs: "admin",
  };
  const requiredConfiguration = configurationScreen[section];
  if (
    requiredConfiguration &&
    !userCan(data.user, requiredConfiguration, "manage")
  )
    return (
      <EmptyState text="Seu grupo permite consultar esta funcionalidade, mas não acessar ou alterar suas configurações." />
    );
  if (section === "collaborators")
    return (
      <EmployeesAdmin
        access={data.access}
        roles={
          data.customerModule?.catalogs
            .filter((entry) => entry.active && entry.catalog === "employeeRole")
            .map((entry) => entry.name) ?? []
        }
        busy={busy}
        onOperate={onOperate}
        onSection={onSection}
      />
    );
  if (section === "employeeIndicators")
    return <EmployeeIndicatorsAdmin data={data} onSection={onSection} />;
  if (section === "departments")
    return (
      <EmployeeCatalog
        data={data}
        title="Setores"
        description="Cadastre os setores que serão exibidos no cadastro de colaboradores."
        items={data.access.departments}
        employees={data.access.employees}
        action="saveEmployeeDepartment"
        buttonLabel="Novo setor"
        busy={busy}
        onOperate={onOperate}
        section={section}
        onSection={onSection}
      />
    );
  if (section === "levels")
    return (
      <EmployeeCatalog
        title="Níveis"
        description="Cadastre os níveis que serão exibidos no cadastro de colaboradores."
        items={data.access.levels}
        action="saveEmployeeLevel"
        buttonLabel="Novo nível"
        busy={busy}
        onOperate={onOperate}
        section={section}
        onSection={onSection}
      />
    );
  if (section === "roles")
    return (
      <JobRolesAdmin
        items={
          data.customerModule?.catalogs.filter(
            (entry) => entry.catalog === "employeeRole",
          ) ?? []
        }
        busy={busy}
        onOperate={onOperate}
        onSection={onSection}
      />
    );
  if (section === "agenda")
    return data.agendaModule ? (
      <AgendaCatalogsModule
        currentEmail={data.user.email}
        module={data.agendaModule}
        busy={busy}
        operate={onOperate}
      />
    ) : (
      <EmptyState text="Não foi possível carregar os cadastros da agenda." />
    );
  if (section === "customers")
    return data.customerModule ? (
      <CommercialCatalogsView
        catalogs={data.customerModule.catalogs}
        busy={busy}
        onOperate={onOperate}
        scope="customers"
      />
    ) : (
      <EmptyState text="Não foi possível carregar as configurações de Clientes." />
    );
  if (section === "commercialCatalogs")
    return data.customerModule ? (
      <CommercialCatalogsView
        catalogs={data.customerModule.catalogs}
        busy={busy}
        onOperate={onOperate}
      />
    ) : (
      <EmptyState text="Não foi possível carregar os cadastros comerciais." />
    );
  if (section === "csCatalogs")
    return data.customerModule ? (
      <CommercialCatalogsView
        catalogs={data.customerModule.catalogs}
        busy={busy}
        onOperate={onOperate}
        scope="cs"
      />
    ) : (
      <EmptyState text="Não foi possível carregar os cadastros de CS." />
    );
  if (section === "serviceCatalogs")
    return data.customerModule ? (
      <CommercialCatalogsView
        catalogs={data.customerModule.catalogs}
        busy={busy}
        onOperate={onOperate}
        scope="service"
      />
    ) : (
      <EmptyState text="Não foi possível carregar os cadastros de atendimentos." />
    );
  if (section === "waitingQueueCatalogs")
    return data.customerModule ? (
      <CommercialCatalogsView
        catalogs={data.customerModule.catalogs}
        busy={busy}
        onOperate={onOperate}
        scope="waitingQueue"
      />
    ) : (
      <EmptyState text="Não foi possível carregar os cadastros da fila de espera." />
    );
  if (section === "enterpriseCatalogs")
    return data.customerModule ? (
      <CommercialCatalogsView
        catalogs={data.customerModule.catalogs}
        busy={busy}
        onOperate={onOperate}
        scope="enterprise"
      />
    ) : (
      <EmptyState text="Não foi possível carregar as configurações de Redes e Franquias." />
    );
  if (section === "cancellationCatalogs")
    return data.customerModule ? (
      <CommercialCatalogsView
        catalogs={data.customerModule.catalogs}
        busy={busy}
        onOperate={onOperate}
        scope="cancellation"
      />
    ) : (
      <EmptyState text="Não foi possível carregar as configurações de Cancelamentos." />
    );
  if (section === "hrCatalogs")
    return data.customerModule ? (
      <CommercialCatalogsView
        catalogs={data.customerModule.catalogs}
        busy={busy}
        onOperate={onOperate}
        scope="hr"
      />
    ) : (
      <EmptyState text="Não foi possível carregar as configurações da Gestão RH." />
    );
  if (section === "referralCatalogs")
    return data.customerModule ? (
      <ReferralSettingsPage
        catalogs={data.customerModule.catalogs}
        employees={data.access.employees}
        busy={busy}
        operate={onOperate}
      />
    ) : (
      <EmptyState text="Não foi possível carregar os cadastros de Indicações." />
    );
  if (section === "suggestions")
    return data.suggestionModule ? (
      <SuggestionCatalogsModule
        module={data.suggestionModule}
        busy={busy}
        operate={onOperate}
      />
    ) : (
      <EmptyState text="Não foi possível carregar os cadastros de sugestões." />
    );
  if (section === "notices")
    return data.noticesModule ? (
      <NoticesAdmin
        module={data.noticesModule}
        employees={data.access?.employees ?? []}
        busy={busy}
        operate={onOperate}
      />
    ) : (
      <EmptyState text="Não foi possível carregar os avisos." />
    );
  if (section === "links")
    return data.customerModule ? (
      <PortalLinksAdmin
        catalogs={data.customerModule.catalogs}
        busy={busy}
        operate={onOperate}
      />
    ) : (
      <EmptyState text="Não foi possível carregar os links do portal." />
    );
  if (section === "recruitmentCatalogs")
    return data.customerModule ? (
      <CommercialCatalogsView
        catalogs={data.customerModule.catalogs}
        busy={busy}
        onOperate={onOperate}
        scope="recruitment"
      />
    ) : (
      <EmptyState text="Cadastros do processo seletivo indisponíveis." />
    );
  if (section === "recruitment")
    return (
      <RecruitmentWorkflowView data={data} busy={busy} onOperate={onOperate} />
    );
  if (section === "audit")
    return (
      <AuditLogView events={data.audit} departments={data.access.departments} />
    );
  if (section === "background")
    return (
      <BackgroundImageSettings
        image={backgroundImage}
        onChange={onBackgroundChange}
      />
    );
  return <AccessAdmin access={data.access} busy={busy} onOperate={onOperate} />;
}

function BackgroundImageSettings({
  image,
  onChange,
}: {
  image: string;
  onChange: (image: string) => void;
}) {
  const [error, setError] = useState("");
  const chooseImage = async (file?: File) => {
    setError("");
    if (!file) return;
    if (!file.type.startsWith("image/"))
      return setError("Selecione um arquivo de imagem.");
    try {
      onChange(await workspaceFileUrl(file, { module: "profile" }));
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Não foi possível enviar a imagem.",
      );
    }
  };
  const previewStyle = image
    ? { backgroundImage: 'url("' + image + '")' }
    : undefined;
  return (
    <>
      <PageHeader
        eyebrow="ADMINISTRAÇÃO · CADASTROS"
        title="Imagem de fundo"
        description="Defina uma imagem de apoio para a área de trabalho do sistema."
      />
      <section className="background-settings panel">
        <div
          className={["background-preview", image ? "configured" : ""].join(
            " ",
          )}
          style={previewStyle}
        >
          <div>
            <ImageIcon size={29} />
            <strong>
              {image
                ? "Imagem de fundo configurada"
                : "Nenhuma imagem selecionada"}
            </strong>
            <p>
              A imagem recebe uma camada de contraste automática nos temas claro
              e escuro.
            </p>
          </div>
        </div>
        <div className="background-settings-actions">
          <MediaUploadField
            label="Imagem de fundo"
            accept="image/png,image/jpeg,image/webp,image/gif"
            selectedText={
              image ? "Imagem configurada — clique para trocar" : undefined
            }
            previewUrl={image}
            previewLabel="Abrir imagem de fundo"
            hint="PNG, JPG, WEBP ou GIF, sem limite de tamanho no sistema."
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.currentTarget.value = "";
              chooseImage(file);
            }}
          />
          {image && (
            <button
              className="secondary-button background-remove"
              onClick={() => onChange("")}
            >
              <Trash2 size={16} /> Remover imagem
            </button>
          )}
          {error && <p className="form-error">{error}</p>}
        </div>
      </section>
    </>
  );
}

function PeopleAdminTabs({
  section,
  onSection,
}: {
  section:
    "collaborators" | "employeeIndicators" | "departments" | "levels" | "roles";
  onSection: (section: AdminSection) => void;
}) {
  return (
    <nav className="people-admin-tabs" aria-label="Cadastros de colaboradores">
      <button
        className={section === "collaborators" ? "active" : ""}
        onClick={() => onSection("collaborators")}
      >
        Colaboradores
      </button>
      <button
        className={section === "roles" ? "active" : ""}
        onClick={() => onSection("roles")}
      >
        Funções
      </button>
      <button
        className={section === "departments" ? "active" : ""}
        onClick={() => onSection("departments")}
      >
        Setores
      </button>
      <button
        className={section === "levels" ? "active" : ""}
        onClick={() => onSection("levels")}
      >
        Níveis
      </button>
    </nav>
  );
}

function JobRolesAdmin({
  items,
  busy,
  onOperate,
  onSection,
}: {
  items: CustomerCatalogOption[];
  busy: boolean;
  onOperate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<{ id?: string } | false>;
  onSection: (section: AdminSection) => void;
}) {
  const [editing, setEditing] = useState<
    CustomerCatalogOption | null | undefined
  >(undefined);
  return (
    <>
      <PageHeader
        eyebrow="COLABORADORES · CADASTROS"
        title="Funções"
        description="Cadastre as funções disponíveis e vincule-as diretamente no cadastro do colaborador."
        action={
          <button className="primary-button" onClick={() => setEditing(null)}>
            <Plus size={17} /> Nova função
          </button>
        }
      />
      <PeopleAdminTabs section="roles" onSection={onSection} />
      <section className="catalog-list">
        {items.length ? (
          <PaginatedItems label="registros">
            {items.map((item) => (
              <article data-reminder-entity-id={item.id} key={item.id}>
                <span className="group-icon">
                  <BriefcaseBusiness size={18} />
                </span>
                <span className="catalog-record-data">
                  <strong>{item.name}</strong>
                  <small>
                    {item.description ||
                      "Função disponível para os colaboradores"}
                  </small>
                </span>
                <b
                  className={`status-pill ${item.active ? "positive" : "negative"}`}
                >
                  {item.active ? "Ativa" : "Inativa"}
                </b>
                <button
                  className="catalog-icon-button"
                  onClick={() => setEditing(item)}
                >
                  <Pencil size={15} />
                </button>
                <button
                  className="catalog-icon-button delete"
                  onClick={() =>
                    void onOperate(
                      { action: "deleteCustomerCatalog", id: item.id },
                      "Função excluída.",
                    )
                  }
                >
                  <Trash2 size={15} />
                </button>
              </article>
            ))}
          </PaginatedItems>
        ) : (
          <EmptyState text="Nenhuma função cadastrada." />
        )}
      </section>
      {editing !== undefined && (
        <ModalShell
          title={editing ? "Editar função" : "Nova função"}
          subtitle="Esta opção aparecerá no cadastro de colaboradores."
          onClose={() => setEditing(undefined)}
        >
          <form
            className="form-grid"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const result = await onOperate(
                {
                  action: "saveCustomerCatalog",
                  id: editing?.id,
                  catalog: "employeeRole",
                  name: form.get("name"),
                  catalogDescription: form.get("description"),
                  active: true,
                },
                editing ? "Função atualizada." : "Função cadastrada.",
              );
              if (result) setEditing(undefined);
            }}
          >
            <label className="wide">
              Nome da função *
              <input
                name="name"
                required
                autoFocus
                defaultValue={editing?.name}
              />
            </label>
            <label className="wide">
              Descrição
              <textarea
                name="description"
                rows={4}
                defaultValue={editing?.description}
              />
            </label>
            <div className="form-actions wide">
              <button type="button" onClick={() => setEditing(undefined)}>
                Cancelar
              </button>
              <button className="primary-button" disabled={busy}>
                <Save size={16} /> Salvar função
              </button>
            </div>
          </form>
        </ModalShell>
      )}
    </>
  );
}

function EnterpriseNetworkList({
  items,
  featureOptions,
  canEdit,
  canDelete,
  onOpen,
  onEdit,
  onDelete,
}: {
  items: WorkItem[];
  featureOptions: string[];
  canEdit: boolean;
  canDelete: boolean;
  onOpen: (item: WorkItem) => void;
  onEdit: (item: WorkItem) => void;
  onDelete: (item: WorkItem) => void;
}) {
  return (
    <section className="enterprise-list">
      <header>
        <span>REDE</span>
        <span>RESPONSÁVEL</span>
        <span>UNIDADES</span>
        <span>ATIVAS</span>
        <span>HEALTH</span>
        <span>STATUS</span>
        <span>AÇÕES</span>
      </header>
      {items.length === 0 ? (
        <EmptyState text="Nenhuma rede cadastrada." />
      ) : (
        <>
          <PaginatedItems label="registros">
            {items.map((item) => {
              const network = enterpriseNetworkFor(item);
              const active = network.units.filter((unit) => unit.active).length;
              const health = enterpriseHealthScore(
                network.units,
                featureOptions,
              );
              return (
                <article
                  data-reminder-entity-id={item.id}
                  key={item.id}
                  onClick={() => onOpen(item)}
                >
                  <span>
                    <strong>{item.title}</strong>
                    <small>{network.contact || "Sem contato principal"}</small>
                  </span>
                  <span>{item.owner || "Não atribuído"}</span>
                  <span>{network.units.length}</span>
                  <span className="good">{active}</span>
                  <span
                    className={
                      health >= 70 ? "good" : health >= 40 ? "warn" : "bad"
                    }
                  >
                    {health}%
                  </span>
                  <span>
                    <b
                      className={`status-pill ${enterpriseTone(health, active > 0)}`}
                    >
                      {network.status}
                    </b>
                  </span>
                  <span className="enterprise-list-actions">
                    {canEdit && (
                      <button
                        onClick={(event) => {
                          event.stopPropagation();
                          onEdit(item);
                        }}
                      >
                        <Pencil size={14} />
                      </button>
                    )}
                    {canDelete && (
                      <button
                        className="delete"
                        onClick={(event) => {
                          event.stopPropagation();
                          onDelete(item);
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                    <ChevronRight size={15} />
                  </span>
                </article>
              );
            })}
          </PaginatedItems>
        </>
      )}
    </section>
  );
}

function EmployeesAdmin({
  access,
  roles,
  busy,
  onOperate,
  onSection,
}: {
  access: AccessManagement;
  roles: string[];
  busy: boolean;
  onOperate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<{ id?: string } | false>;
  onSection: (section: AdminSection) => void;
}) {
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const toggleAccess = (employee: Employee) =>
    onOperate(
      {
        action: "updateEmployee",
        id: employee.id,
        displayName: employee.displayName,
        email: employee.email,
        birthDate: employee.birthDate,
        startedAt: employee.startedAt,
        departmentIds: employee.departmentIds,
        agendaCalendarIds: employee.agendaCalendarIds,
        employeeLevelId: employee.levelId,
        photoDataUrl: employee.photoDataUrl,
        jobTitle: employee.jobTitle,
        isCoordinator: employee.isCoordinator,
        subordinateUserIds: employee.subordinateUserIds,
        groupIds: employee.groupIds,
        active: !employee.active,
      },
      employee.active
        ? "Colaborador bloqueado com sucesso."
        : "Acesso do colaborador reativado com sucesso.",
    );
  return (
    <>
      <PageHeader
        eyebrow="ADMINISTRAÇÃO"
        title="Colaboradores"
        description="Cadastre a equipe e defina os dados usados no acesso local de teste."
        action={
          <span className="employee-head-actions">
            <button
              className="secondary-button"
              onClick={() => onSection("employeeIndicators")}
            >
              <ChartNoAxesCombined size={17} /> Indicadores
            </button>
            <button
              className="primary-button"
              onClick={() => setCreating(true)}
            >
              <UserPlus size={17} /> Novo colaborador
            </button>
          </span>
        }
      />
      <PeopleAdminTabs section="collaborators" onSection={onSection} />
      <section className="employee-list">
        {access.employees.length === 0 ? (
          <EmptyState text="Nenhum colaborador cadastrado." />
        ) : (
          <PaginatedItems label="colaboradores">
            {access.employees.map((employee) => (
              <article
                data-reminder-entity-id={employee.id}
                className="employee-card"
                key={employee.id}
              >
                <span className="employee-photo-wrap">
                  <ProfileAvatar
                    name={employee.displayName}
                    photo={employee.photoDataUrl}
                    coordinator={employee.isCoordinator}
                    large
                  />
                </span>
                <div>
                  <strong>{employee.displayName}</strong>
                  <small>{employee.email}</small>
                  <p>
                    {employee.jobTitle ||
                      `${employee.departmentName || "Sem setor"} · ${employee.levelName || "Sem nível"}`}
                  </p>
                  {employee.jobTitle && (
                    <small>
                      {employee.departmentName || "Sem setor"} ·{" "}
                      {employee.levelName || "Sem nível"}
                    </small>
                  )}
                  {employee.blockedAt && (
                    <small>
                      Bloqueado em{" "}
                      {new Intl.DateTimeFormat("pt-BR").format(
                        new Date(employee.blockedAt),
                      )}
                    </small>
                  )}
                </div>
                <b
                  className={`status-pill ${employee.active ? "positive" : "negative"}`}
                >
                  {employee.active ? "Ativo" : "Inativo"}
                </b>
                <span className="employee-actions">
                  <button
                    className={`catalog-icon-button ${employee.active ? "lock" : "unlock"}`}
                    onClick={() => {
                      void toggleAccess(employee);
                    }}
                    aria-label={
                      employee.active
                        ? `Bloquear ${employee.displayName}`
                        : `Reativar ${employee.displayName}`
                    }
                    title={
                      employee.active ? "Bloquear acesso" : "Reativar acesso"
                    }
                  >
                    {employee.active ? (
                      <LockKeyhole size={15} />
                    ) : (
                      <BadgeCheck size={15} />
                    )}
                  </button>
                  <button
                    className="catalog-icon-button"
                    onClick={() => setEditing(employee)}
                    aria-label={`Editar ${employee.displayName}`}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    className="catalog-icon-button delete"
                    onClick={() => {
                      void onOperate(
                        { action: "deleteEmployee", id: employee.id },
                        "Colaborador excluído com sucesso.",
                      );
                    }}
                    aria-label={`Excluir ${employee.displayName}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </span>
              </article>
            ))}
          </PaginatedItems>
        )}
      </section>
      {creating && (
        <EmployeeModal
          employees={access.employees}
          departments={access.departments}
          calendars={access.agendaCalendars ?? []}
          levels={access.levels}
          roles={roles}
          groups={access.groups}
          busy={busy}
          onClose={() => setCreating(false)}
          onSave={async (payload) => {
            const result = await onOperate(
              { action: "createEmployee", ...payload },
              "Colaborador cadastrado. Dados de acesso enviados ao e-mail cadastrado.",
            );
            if (result) setCreating(false);
          }}
        />
      )}
      {editing && (
        <EmployeeModal
          onResetPassword={async () => {
            await onOperate(
              { action: "resetEmployeePassword", id: editing.id },
              "Novos dados de acesso enviados ao e-mail cadastrado.",
            );
          }}
          employee={editing}
          employees={access.employees}
          departments={access.departments}
          calendars={access.agendaCalendars ?? []}
          levels={access.levels}
          roles={roles}
          groups={access.groups}
          busy={busy}
          onClose={() => setEditing(null)}
          onSave={async (payload) => {
            const result = await onOperate(
              {
                action: "updateEmployee",
                requireConfirmation: true,
                id: editing.id,
                ...payload,
              },
              "Colaborador atualizado com sucesso.",
            );
            if (result) setEditing(null);
          }}
        />
      )}
    </>
  );
}

function EmployeeIndicatorsAdmin({
  data,
  onSection,
}: {
  data: AppData;
  onSection: (section: AdminSection) => void;
}) {
  const employees = data.access?.employees ?? [];
  const [selectedId, setSelectedId] = useState(
    employees.find((employee) => employee.active)?.id ?? employees[0]?.id ?? "",
  );
  const [indicatorTab, setIndicatorTab] = useState<
    "overview" | "hr" | "activity"
  >("overview");
  const employee =
    employees.find((entry) => entry.id === selectedId) ?? employees[0];
  if (!employee)
    return (
      <>
        <button
          className="secondary-button"
          onClick={() => onSection("collaborators")}
        >
          ← Voltar aos colaboradores
        </button>
        <EmptyState text="Nenhum colaborador cadastrado." />
      </>
    );
  const normalizedName = employee.displayName.trim().toLocaleLowerCase("pt-BR");
  const employeeItems = data.items.filter((item) =>
    [item.owner, item.team, item.description].some((value) =>
      String(value ?? "")
        .toLocaleLowerCase("pt-BR")
        .includes(normalizedName),
    ),
  );
  const tasks =
    data.taskModule?.tasks.filter(
      (task) =>
        task.assigneeUserId === employee.id ||
        task.creatorUserId === employee.id ||
        task.assigneeName === employee.displayName ||
        task.creatorName === employee.displayName,
    ) ?? [];
  const commitments =
    data.agendaModule?.commitments.filter(
      (entry) =>
        entry.responsibleUserId === employee.id ||
        entry.responsibleName === employee.displayName ||
        entry.participantUserIds.includes(employee.id),
    ) ?? [];
  type HrIndicatorProfile = {
    kind?: string;
    employeeId?: string;
    email?: string;
    startedAt?: string;
    birthDate?: string;
    comments?: Array<{
      id?: string;
      type?: string;
      text?: string;
      at?: string;
      author?: string;
    }>;
    vacations?: Array<{
      id?: string;
      entitlementYear?: number;
      startDate?: string;
      endDate?: string;
      days?: number;
      status?: string;
    }>;
    documents?: Array<{
      id?: string;
      type?: string;
      name?: string;
      uploadedAt?: string;
      uploadedBy?: string;
    }>;
    termination?: {
      type?: string;
      reason?: string;
      date?: string;
      by?: string;
    } | null;
    readmissions?: Array<{ date?: string; by?: string; at?: string }>;
  };
  let hrItem: WorkItem | undefined;
  let hrProfile: HrIndicatorProfile | null = null;
  for (const item of data.items.filter((entry) => entry.module === "hr")) {
    try {
      const profile = JSON.parse(item.description) as HrIndicatorProfile;
      if (
        profile.kind === "hrEmployee" &&
        (profile.employeeId === employee.id ||
          profile.email?.toLocaleLowerCase("pt-BR") ===
            employee.email.toLocaleLowerCase("pt-BR"))
      ) {
        hrItem = item;
        hrProfile = profile;
        break;
      }
    } catch {
      /* registro legado sem perfil estruturado */
    }
  }
  const hrComments = hrProfile?.comments ?? [];
  const vacations = hrProfile?.vacations ?? [];
  const hrDocuments = hrProfile?.documents ?? [];
  const warnings = hrComments.filter((entry) =>
    /advert|orienta|ocorr/i.test(`${entry.type} ${entry.text}`),
  );
  const interactions = [
    ...employeeItems.filter(
      (item) =>
        item.module !== "hr" &&
        /comment|intera|atendimento|aviso|advert/i.test(
          `${item.record_type} ${item.description}`,
        ),
    ),
    ...hrComments,
  ];
  const years = employee.startedAt
    ? Math.max(
        0,
        (Date.now() - new Date(employee.startedAt).getTime()) /
          (365.25 * 24 * 60 * 60 * 1000),
      )
    : 0;
  const nextBirthday = employee.birthDate
    ? new Date(
        `${new Date().getFullYear()}-${employee.birthDate.slice(5)}T12:00:00`,
      )
    : null;
  if (nextBirthday && nextBirthday.getTime() < Date.now())
    nextBirthday.setFullYear(nextBirthday.getFullYear() + 1);
  return (
    <section className="employee-indicators-page">
      <PageHeader
        eyebrow="COLABORADORES · INDICADORES"
        title="Indicadores da equipe"
        description="Visão consolidada do cadastro, Gestão RH, atividades, interações, tarefas e compromissos."
      />
      <button
        className="secondary-button"
        onClick={() => onSection("collaborators")}
      >
        ← Voltar aos colaboradores
      </button>
      <nav className="employee-indicator-tabs">
        {employees.map((entry) => (
          <button
            className={entry.id === employee.id ? "active" : ""}
            onClick={() => setSelectedId(entry.id)}
            key={entry.id}
          >
            <ProfileAvatar
              name={entry.displayName}
              photo={entry.photoDataUrl}
            />
            <span>
              <strong>{entry.displayName}</strong>
              <small>{entry.jobTitle || entry.departmentName}</small>
            </span>
          </button>
        ))}
      </nav>
      <header className="employee-indicator-profile">
        <ProfileAvatar
          name={employee.displayName}
          photo={employee.photoDataUrl}
          large
          coordinator={employee.isCoordinator}
        />
        <div>
          <span className="eyebrow">PAINEL INDIVIDUAL</span>
          <h2>{employee.displayName}</h2>
          <p>
            {employee.jobTitle || "Função não informada"} ·{" "}
            {employee.departmentNames.join(" · ") || "Sem setor"}
          </p>
        </div>
        <span className="employee-profile-states">
          <b
            className={`status-pill ${employee.active ? "positive" : "negative"}`}
          >
            {employee.active ? "Acesso ativo" : "Acesso inativo"}
          </b>
          <b
            className={`status-pill ${hrItem?.status === "Ativos" ? "positive" : hrItem?.status === "Desligados" ? "negative" : "warning"}`}
          >
            RH: {hrItem?.status || "Sem registro"}
          </b>
        </span>
      </header>
      <IndicatorTabs
        id="employee"
        value={indicatorTab}
        onChange={setIndicatorTab}
        tabs={[
          { id: "overview", label: "Visão geral" },
          { id: "hr", label: "Histórico profissional" },
          { id: "activity", label: "Tarefas e agenda" },
        ]}
      />
      <section
        role="tabpanel"
        id={`employee-panel-${indicatorTab}`}
        aria-labelledby={`employee-tab-${indicatorTab}`}
        className="indicator-panel"
      >
        {indicatorTab === "overview" && (
          <EmployeePerformanceCharts
            tasks={tasks.filter(
              (task) =>
                task.assigneeUserId === employee.id ||
                task.assigneeName === employee.displayName,
            )}
            commitments={commitments}
          />
        )}
        {indicatorTab === "overview" && (
          <div className="employee-indicator-kpis">
            <article>
              <Clock3 />
              <span>
                <small>Tempo de empresa</small>
                <strong>
                  {years < 1
                    ? `${Math.floor(years * 12)} mês(es)`
                    : `${years.toFixed(1)} ano(s)`}
                </strong>
                <em>
                  Admissão:{" "}
                  {employee.startedAt
                    ? new Date(
                        `${employee.startedAt}T12:00:00`,
                      ).toLocaleDateString("pt-BR")
                    : "não informada"}
                </em>
              </span>
            </article>
            <article>
              <CalendarDays />
              <span>
                <small>Próximo aniversário</small>
                <strong>
                  {nextBirthday
                    ? nextBirthday.toLocaleDateString("pt-BR", {
                        day: "2-digit",
                        month: "short",
                      })
                    : "Não informado"}
                </strong>
                <em>
                  Nascimento:{" "}
                  {employee.birthDate
                    ? new Date(
                        `${employee.birthDate}T12:00:00`,
                      ).toLocaleDateString("pt-BR")
                    : "—"}
                </em>
              </span>
            </article>
            <article>
              <ListTodo />
              <span>
                <small>Tarefas</small>
                <strong>{tasks.length}</strong>
                <em>
                  {
                    tasks.filter((task) => !task.completedAt && !task.cancelled)
                      .length
                  }{" "}
                  ativa(s)
                </em>
              </span>
            </article>
            <article>
              <CalendarDays />
              <span>
                <small>Compromissos</small>
                <strong>{commitments.length}</strong>
                <em>
                  {
                    commitments.filter(
                      (entry) => new Date(entry.startsAt) >= new Date(),
                    ).length
                  }{" "}
                  futuro(s)
                </em>
              </span>
            </article>
            <article>
              <MessageSquareText />
              <span>
                <small>Interações</small>
                <strong>{interactions.length}</strong>
                <em>{hrComments.length} registrada(s) no RH</em>
              </span>
            </article>
            <article>
              <AlertTriangle />
              <span>
                <small>Ocorrências / advertências</small>
                <strong>{warnings.length}</strong>
                <em>alimentadas pela Gestão RH</em>
              </span>
            </article>
            <article>
              <CalendarDays />
              <span>
                <small>Férias</small>
                <strong>{vacations.length}</strong>
                <em>
                  {vacations
                    .filter((entry) => entry.status === "Concluída")
                    .reduce(
                      (sum, entry) => sum + Number(entry.days || 0),
                      0,
                    )}{" "}
                  dia(s) concluído(s)
                </em>
              </span>
            </article>
            <article>
              <FileCheck2 />
              <span>
                <small>Documentos RH</small>
                <strong>{hrDocuments.length}</strong>
                <em>{hrProfile?.readmissions?.length ?? 0} readmissão(ões)</em>
              </span>
            </article>
          </div>
        )}
        {indicatorTab === "hr" && hrProfile && (
          <section className="employee-rh-summary">
            <header>
              <div>
                <span className="eyebrow">DADOS DA GESTÃO RH</span>
                <h3>Histórico profissional</h3>
              </div>
              <b>{hrItem?.status}</b>
            </header>
            <div>
              <span>
                <small>Interações</small>
                <strong>{hrComments.length}</strong>
              </span>
              <span>
                <small>Férias planejadas</small>
                <strong>
                  {
                    vacations.filter((entry) => entry.status === "Planejada")
                      .length
                  }
                </strong>
              </span>
              <span>
                <small>Férias concluídas</small>
                <strong>
                  {
                    vacations.filter((entry) => entry.status === "Concluída")
                      .length
                  }
                </strong>
              </span>
              <span>
                <small>Documentos</small>
                <strong>{hrDocuments.length}</strong>
              </span>
              <span>
                <small>Desligamento</small>
                <strong>{hrProfile.termination?.type || "Não"}</strong>
              </span>
              <span>
                <small>Readmissões</small>
                <strong>{hrProfile.readmissions?.length ?? 0}</strong>
              </span>
            </div>
            {hrComments.length > 0 && (
              <div className="employee-rh-timeline">
                {hrComments
                  .slice()
                  .reverse()
                  .slice(0, 6)
                  .map((entry, index) => (
                    <article key={entry.id || index}>
                      <i />
                      <span>
                        <strong>{entry.type || "Interação"}</strong>
                        <p>
                          <CommentContent text={entry.text} />
                        </p>
                        <small>
                          {entry.author || "RH"} · {dateTime(entry.at || "")}
                        </small>
                      </span>
                    </article>
                  ))}
              </div>
            )}
          </section>
        )}
        {indicatorTab === "hr" && !hrProfile && (
          <EmptyState text="Nenhum registro de RH vinculado a este colaborador." />
        )}
        {indicatorTab === "activity" && (
          <div className="employee-indicator-detail-grid">
            <ClientRecordsPanel
              title="Tarefas recentes"
              empty="Nenhuma tarefa vinculada."
            >
              {tasks.slice(0, 8).map((task) => (
                <button data-reminder-entity-id={task.id} key={task.id}>
                  <span>
                    <strong>{task.title}</strong>
                    <small>
                      {task.protocol} · {task.departmentName}
                    </small>
                  </span>
                  <b
                    className={`status-pill ${task.completedAt ? "success" : "warning"}`}
                  >
                    {task.statusName}
                  </b>
                  <time>{dateTime(task.updatedAt)}</time>
                </button>
              ))}
            </ClientRecordsPanel>
            <ClientRecordsPanel
              title="Próximos compromissos"
              empty="Nenhum compromisso vinculado."
            >
              {commitments
                .filter((entry) => new Date(entry.endsAt) >= new Date())
                .slice(0, 8)
                .map((entry) => (
                  <button data-reminder-entity-id={entry.id} key={entry.id}>
                    <span>
                      <strong>{entry.title}</strong>
                      <small>
                        {entry.typeName} · {entry.statusName}
                      </small>
                    </span>
                    <time>{dateTime(entry.startsAt)}</time>
                  </button>
                ))}
            </ClientRecordsPanel>
          </div>
        )}
      </section>
    </section>
  );
}

function EmployeeCatalog({
  data,
  title,
  description,
  items,
  employees = [],
  action,
  buttonLabel,
  busy,
  onOperate,
  section,
  onSection,
}: {
  data?: AppData;
  title: string;
  description: string;
  items: Array<EmployeeDepartment | EmployeeLevel>;
  employees?: Employee[];
  action: "saveEmployeeDepartment" | "saveEmployeeLevel";
  buttonLabel: string;
  busy: boolean;
  onOperate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<{ id?: string } | false>;
  section: "departments" | "levels";
  onSection: (section: AdminSection) => void;
}) {
  const [editing, setEditing] = useState<
    EmployeeDepartment | EmployeeLevel | null | undefined
  >(undefined);
  const [showInactive, setShowInactive] = useState(false);
  const [indicators, setIndicators] = useState(false);
  const deleteAction =
    action === "saveEmployeeDepartment"
      ? "deleteEmployeeDepartment"
      : "deleteEmployeeLevel";
  const singular = title.slice(0, -1);
  const visibleItems = items.filter((item) => showInactive || item.active);
  const toggleItem = (item: EmployeeDepartment | EmployeeLevel) =>
    onOperate(
      {
        action,
        id: item.id,
        name: item.name,
        description: item.description,
        active: !item.active,
      },
      item.active
        ? `${singular} inativado temporariamente.`
        : `${singular} reativado com sucesso.`,
    );
  if (indicators && data)
    return (
      <SectorIndicatorsBoard
        sectors={data.access?.departments ?? []}
        employees={employees}
        tasks={data.taskModule?.tasks ?? []}
        agenda={data.agendaModule}
        items={data.items}
        onClose={() => setIndicators(false)}
      />
    );
  return (
    <>
      <PageHeader
        eyebrow="ADMINISTRAÇÃO"
        title={title}
        description={description}
        action={
          <span className="catalog-head-actions">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={showInactive}
                onChange={(event) => setShowInactive(event.target.checked)}
              />{" "}
              Exibir inativos
            </label>
            {section === "departments" && data && (
              <button
                type="button"
                className="secondary-button"
                onClick={() => setIndicators(true)}
              >
                <ChartNoAxesCombined size={17} />
                Indicadores
              </button>
            )}
            <button className="primary-button" onClick={() => setEditing(null)}>
              <Plus size={17} /> {buttonLabel}
            </button>
          </span>
        }
      />
      <PeopleAdminTabs section={section} onSection={onSection} />
      <section className="catalog-list">
        {visibleItems.length === 0 ? (
          <EmptyState text={`Nenhum ${singular.toLowerCase()} cadastrado.`} />
        ) : (
          <PaginatedItems label="registros">
            {visibleItems.map((item) => (
              <article data-reminder-entity-id={item.id} key={item.id}>
                <span className="group-icon">
                  <Database size={18} />
                </span>
                <span className="catalog-record-data">
                  <strong>{item.name}</strong>
                  <small>
                    {cleanDepartmentDescription(item.description) ||
                      "Sem descrição cadastrada"}
                  </small>
                  {action === "saveEmployeeDepartment" && (
                    <em className="queue-mode-chip">
                      Fila{" "}
                      {departmentQueueMode(item.description) === "linked"
                        ? "vinculada"
                        : "convencional"}
                    </em>
                  )}
                </span>
                <b
                  className={`status-pill ${item.active ? "positive" : "negative"}`}
                >
                  {item.active ? "Ativo" : "Inativo"}
                </b>
                <button
                  className={`catalog-icon-button ${item.active ? "lock" : "unlock"}`}
                  onClick={() => {
                    void toggleItem(item);
                  }}
                  aria-label={
                    item.active
                      ? `Inativar ${item.name}`
                      : `Reativar ${item.name}`
                  }
                  title={
                    item.active
                      ? "Inativar temporariamente"
                      : "Reativar cadastro"
                  }
                >
                  {item.active ? (
                    <LockKeyhole size={15} />
                  ) : (
                    <BadgeCheck size={15} />
                  )}
                </button>
                <button
                  className="catalog-icon-button"
                  onClick={() => setEditing(item)}
                  aria-label={`Editar ${item.name}`}
                >
                  <Pencil size={15} />
                </button>
                <button
                  className="catalog-icon-button delete"
                  onClick={() => {
                    void onOperate(
                      { action: deleteAction, id: item.id },
                      `${singular} excluído com sucesso.`,
                    );
                  }}
                  aria-label={`Excluir ${item.name}`}
                >
                  <Trash2 size={15} />
                </button>
              </article>
            ))}
          </PaginatedItems>
        )}
      </section>
      {editing !== undefined && (
        <CatalogModal
          title={editing ? `Editar ${singular.toLowerCase()}` : buttonLabel}
          item={editing}
          employees={employees}
          department={action === "saveEmployeeDepartment"}
          busy={busy}
          onClose={() => setEditing(undefined)}
          onSave={async (payload) => {
            const result = await onOperate(
              { action, id: editing?.id, ...payload },
              editing
                ? `${singular} atualizado com sucesso.`
                : `${singular} cadastrado com sucesso.`,
            );
            if (result) setEditing(undefined);
          }}
        />
      )}
    </>
  );
}

function EmployeeModal({
  onResetPassword,
  employee,
  employees,
  departments,
  calendars,
  levels,
  roles,
  groups,
  busy,
  onClose,
  onSave,
}: {
  onResetPassword?: () => Promise<void>;
  employee?: Employee;
  employees: Employee[];
  departments: EmployeeDepartment[];
  calendars: AgendaModuleData["calendars"];
  levels: EmployeeLevel[];
  roles: string[];
  groups: AccessGroup[];
  busy: boolean;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>) => void;
}) {
  const [photoDataUrl, setPhotoDataUrl] = useState(
    employee?.photoDataUrl ?? "",
  );
  const [photoError, setPhotoError] = useState("");
  const [isCoordinator, setIsCoordinator] = useState(
    employee?.isCoordinator ?? false,
  );
  const [active, setActive] = useState(employee?.active ?? true);
  const [fullAccess, setFullAccess] = useState(
    employee?.groupIds.some((id) =>
      groups.some(
        (group) =>
          group.id === id && group.isSystem && group.name === "Administradores",
      ),
    ) ?? false,
  );
  const [subordinateUserIds, setSubordinateUserIds] = useState<string[]>(
    employee?.subordinateUserIds ?? [],
  );
  const [departmentIds, setDepartmentIds] = useState<string[]>(
    employee?.departmentIds ??
      (employee?.departmentId ? [employee.departmentId] : []),
  );
  const [agendaCalendarIds, setAgendaCalendarIds] = useState<string[]>(
    employee?.agendaCalendarIds ?? [],
  );
  const [accessSchedule, setAccessSchedule] = useState<EmployeeAccessSchedule>(
    employee?.accessSchedule ?? { enabled: false, windows: [] },
  );
  const [scheduleError, setScheduleError] = useState("");
  const [departmentError, setDepartmentError] = useState("");
  const [groupError, setGroupError] = useState("");
  const choosePhoto = async (file?: File) => {
    setPhotoError("");
    if (!file) return setPhotoDataUrl("");
    if (!file.type.startsWith("image/"))
      return setPhotoError("Envie uma imagem em formato de imagem.");
    try {
      setPhotoDataUrl(await workspaceFileUrl(file, { module: "profile" }));
    } catch (error) {
      setPhotoError(
        error instanceof Error
          ? error.message
          : "Não foi possível enviar a imagem.",
      );
    }
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const groupIds = fullAccess ? [] : form.getAll("groupIds");
    if (!fullAccess && groupIds.length === 0) {
      setGroupError(
        "Selecione ao menos um grupo de permissões ou marque Acesso total.",
      );
      return;
    }
    setGroupError("");
    if (departmentIds.length === 0) {
      setDepartmentError("Selecione ao menos um setor para o colaborador.");
      return;
    }
    setDepartmentError("");
    const scheduleValidation = accessScheduleError(accessSchedule);
    setScheduleError(scheduleValidation);
    if (scheduleValidation) return;
    onSave({
      displayName: form.get("displayName"),
      email: form.get("email"),
      birthDate: form.get("birthDate") || null,
      startedAt: form.get("startedAt") || null,
      departmentIds,
      agendaCalendarIds,
      accessSchedule,
      employeeLevelId: form.get("employeeLevelId"),
      photoDataUrl,
      jobTitle: form.get("jobTitle"),
      isCoordinator,
      subordinateUserIds: isCoordinator ? subordinateUserIds : [],
      groupIds,
      fullAccess,
      active,
    });
  };
  return (
    <ModalShell
      className="employee-modal"
      title={employee ? "Editar colaborador" : "Novo colaborador"}
      subtitle={
        employee
          ? "Atualize os dados cadastrais e o vínculo do colaborador."
          : "A senha temporária será gerada para o teste do login local."
      }
      onClose={onClose}
    >
      <form className="form-grid employee-form" onSubmit={submit}>
        <MediaUploadField
          className="wide"
          label="Foto do usuário"
          accept="image/*"
          selectedText={photoDataUrl ? "Foto selecionada" : undefined}
          previewUrl={photoDataUrl}
          previewLabel="Abrir foto do colaborador"
          hint="Selecione uma imagem para o perfil do colaborador, sem limite de tamanho no sistema."
          onChange={(event) => choosePhoto(event.target.files?.[0])}
        />
        {photoError && <p className="form-error wide">{photoError}</p>}
        <label>
          Nome completo
          <input
            name="displayName"
            required
            defaultValue={employee?.displayName}
          />
        </label>
        <label>
          E-mail
          <input
            name="email"
            type="email"
            required
            defaultValue={employee?.email}
          />
        </label>
        <label className="wide">
          Função na empresa
          <select
            name="jobTitle"
            required
            defaultValue={employee?.jobTitle ?? ""}
          >
            <option value="">Selecione a função cadastrada</option>
            {[...new Set(roles)].map((role) => (
              <option key={role}>{role}</option>
            ))}
          </select>
          <small>
            A função permanece vinculada diretamente ao cadastro do colaborador.
          </small>
        </label>
        <label>
          Data de nascimento
          <input
            name="birthDate"
            type="date"
            required
            defaultValue={employee?.birthDate ?? ""}
          />
        </label>
        <label>
          Início na empresa
          <input
            name="startedAt"
            type="date"
            required
            defaultValue={employee?.startedAt ?? ""}
          />
        </label>
        <label>
          Nível
          <select
            name="employeeLevelId"
            required
            defaultValue={
              levels.some(
                (level) => level.active && level.id === employee?.levelId,
              )
                ? (employee?.levelId ?? "")
                : ""
            }
          >
            <option value="">Selecione</option>
            {levels
              .filter((level) => level.active)
              .map((level) => (
                <option value={level.id} key={level.id}>
                  {level.name}
                </option>
              ))}
          </select>
        </label>
        <EmployeeAccessScheduleEditor
          value={accessSchedule}
          onChange={(value) => {
            setAccessSchedule(value);
            setScheduleError("");
          }}
          disabled={busy}
        />
        {scheduleError && (
          <p className="form-error wide" role="alert">
            {scheduleError}
          </p>
        )}
        <fieldset className="wide group-selector employee-departments">
          <legend>Setores do colaborador</legend>
          <p>
            Selecione os vínculos funcionais. O primeiro marcado será o setor
            principal. O acesso às agendas é definido abaixo.
          </p>
          {departments
            .filter((department) => department.active)
            .map((department) => (
              <label key={department.id}>
                <input
                  name="departmentIds"
                  type="checkbox"
                  value={department.id}
                  checked={departmentIds.includes(department.id)}
                  onChange={(event) =>
                    setDepartmentIds((current) =>
                      event.target.checked
                        ? [...current, department.id]
                        : current.filter((id) => id !== department.id),
                    )
                  }
                />
                <span>
                  <strong>{department.name}</strong>
                  <small>{department.description || "Setor operacional"}</small>
                </span>
              </label>
            ))}
        </fieldset>
        {departmentError && (
          <p className="form-error wide">{departmentError}</p>
        )}
        <fieldset className="wide group-selector employee-agenda-calendars">
          <legend>Acesso às agendas</legend>
          <p>
            Selecione as agendas que o colaborador poderá consultar e utilizar.
            O setor do cadastro não libera acesso automaticamente.
            Administradores e gestores de agenda mantêm acesso a todas as
            agendas.
          </p>
          {calendars
            .filter(
              (calendar) =>
                calendar.active || agendaCalendarIds.includes(calendar.id),
            )
            .map((calendar) => (
              <label key={calendar.id}>
                <input
                  type="checkbox"
                  disabled={fullAccess}
                  checked={
                    fullAccess || agendaCalendarIds.includes(calendar.id)
                  }
                  onChange={(event) =>
                    setAgendaCalendarIds((current) =>
                      event.target.checked
                        ? [...new Set([...current, calendar.id])]
                        : current.filter((id) => id !== calendar.id),
                    )
                  }
                />
                <span>
                  <strong>{calendar.name}</strong>
                  <small>
                    {calendar.departmentName}
                    {!calendar.active ? " · Inativa" : ""}
                  </small>
                </span>
              </label>
            ))}
          {!calendars.length && <small>Nenhuma agenda cadastrada.</small>}
        </fieldset>
        <fieldset
          className={`wide group-selector employee-access-groups ${fullAccess ? "disabled-by-full-access" : ""}`}
          disabled={fullAccess}
        >
          <legend>
            Grupo de permissões {fullAccess ? "(dispensado)" : "*"}
          </legend>
          <p>
            {fullAccess
              ? "O acesso total libera automaticamente todas as funcionalidades atuais e futuras."
              : "O colaborador verá e poderá editar somente as funcionalidades habilitadas nos grupos selecionados."}
          </p>
          {groups
            .filter(
              (group) =>
                group.active || (employee?.groupIds ?? []).includes(group.id),
            )
            .map((group) => (
              <label key={group.id}>
                <input
                  name="groupIds"
                  type="checkbox"
                  value={group.id}
                  defaultChecked={(employee?.groupIds ?? []).includes(group.id)}
                />
                <span>
                  <strong>{group.name}</strong>
                  <small>
                    {
                      group.permissions.filter(
                        (permission) => permission.canView,
                      ).length
                    }{" "}
                    funcionalidade(s) liberada(s)
                  </small>
                </span>
              </label>
            ))}
        </fieldset>
        {groupError && <p className="form-error wide">{groupError}</p>}
        <label
          className={`check-row wide employee-full-access ${fullAccess ? "enabled" : ""}`}
        >
          <input
            type="checkbox"
            checked={fullAccess}
            onChange={(event) => {
              setFullAccess(event.target.checked);
              if (event.target.checked) setGroupError("");
            }}
          />
          <span>
            <strong>Acesso total ao sistema</strong>
            <small>
              Libera todas as telas, ações, aprovações e configurações sem
              exigir seleção de grupo de permissões.
            </small>
          </span>
        </label>
        <label className="check-row wide">
          <input
            type="checkbox"
            checked={isCoordinator}
            onChange={(event) => {
              setIsCoordinator(event.target.checked);
              if (!event.target.checked) setSubordinateUserIds([]);
            }}
          />
          <span>
            <strong>Este colaborador é coordenador</strong>
            <small>
              Exibe o selo de coordenação e permite vincular subordinados.
            </small>
          </span>
        </label>
        {isCoordinator && (
          <fieldset className="wide group-selector employee-subordinates">
            <legend>Colaboradores coordenados</legend>
            {employees
              .filter((entry) => entry.id !== employee?.id && entry.active)
              .map((entry) => (
                <label key={entry.id}>
                  <input
                    type="checkbox"
                    checked={subordinateUserIds.includes(entry.id)}
                    onChange={(event) =>
                      setSubordinateUserIds((current) =>
                        event.target.checked
                          ? [...new Set([...current, entry.id])]
                          : current.filter((id) => id !== entry.id),
                      )
                    }
                  />
                  <ProfileAvatar
                    name={entry.displayName}
                    photo={entry.photoDataUrl}
                    coordinator={entry.isCoordinator}
                  />
                  <span>
                    <strong>{entry.displayName}</strong>
                    <small>{entry.jobTitle || entry.departmentName}</small>
                  </span>
                </label>
              ))}
          </fieldset>
        )}
        {employee && onResetPassword && (
          <div className="wide">
            <button
              className="secondary-button"
              type="button"
              disabled={busy || !employee.active}
              onClick={() => {
                if (
                  window.confirm(
                    `Gerar uma nova senha e enviar os dados de acesso para ${employee.email}? A senha atual será substituída e as sessões serão encerradas.`,
                  )
                )
                  void onResetPassword();
              }}
            >
              <Mail size={16} />{" "}
              {busy ? "Enviando..." : "Gerar nova senha e enviar por e-mail"}
            </button>
            <p>
              Os dados serão enviados ao e-mail salvo no cadastro:{" "}
              {employee.email}.
            </p>
          </div>
        )}
        {employee && (
          <label
            className={`check-row wide access-state ${active ? "active" : "blocked"}`}
          >
            <input
              type="checkbox"
              checked={active}
              onChange={(event) => setActive(event.target.checked)}
            />
            <span>
              <strong>{active ? "Acesso ativo" : "Acesso bloqueado"}</strong>
              <small>
                {active
                  ? "O colaborador pode entrar normalmente no sistema."
                  : "Ao salvar, a data atual será registrada e todas as sessões serão encerradas."}
              </small>
            </span>
          </label>
        )}
        <div className="form-actions wide">
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button
            className="primary-button"
            disabled={busy || Boolean(photoError)}
            type="submit"
          >
            <Save size={16} />{" "}
            {busy
              ? "Salvando..."
              : employee
                ? "Salvar alterações"
                : "Cadastrar colaborador"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function CatalogModal({
  title,
  item,
  employees = [],
  department = false,
  busy,
  onClose,
  onSave,
}: {
  title: string;
  item?: EmployeeDepartment | EmployeeLevel | null;
  employees?: Employee[];
  department?: boolean;
  busy: boolean;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>) => void;
}) {
  const [queueMode, setQueueMode] = useState<DepartmentQueueMode>(
    departmentQueueMode(item?.description),
  );
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const description = String(form.get("description") ?? "");
    onSave({
      name: String(form.get("name") ?? ""),
      description: department
        ? serializeDepartmentDescription(description, queueMode)
        : description,
      active: form.get("active") === "on",
      ...(department
        ? {
            coordinatorUserIds: form.getAll("coordinatorUserIds"),
            approverUserId: form.get("approverUserId") || null,
          }
        : {}),
    });
  };
  return (
    <ModalShell
      title={title}
      subtitle="Este cadastro ficará disponível nos formulários do sistema."
      onClose={onClose}
    >
      <form className="form-grid" onSubmit={submit}>
        <label className="wide">
          Nome
          <input name="name" required autoFocus defaultValue={item?.name} />
        </label>
        <label className="wide">
          Descrição
          <textarea
            name="description"
            maxLength={540}
            rows={3}
            required
            defaultValue={cleanDepartmentDescription(item?.description)}
            placeholder="Explique brevemente quando este cadastro deve ser utilizado."
          />
        </label>
        {department && (
          <DepartmentApproverFields
            people={employees
              .filter((employee) => employee.active && !employee.blockedAt)
              .map((employee) => ({
                id: employee.id,
                label: employee.displayName,
              }))}
            coordinatorUserIds={
              (item as EmployeeDepartment | undefined)?.coordinatorUserIds ?? []
            }
            approverUserId={
              (item as EmployeeDepartment | undefined)?.approverUserId
            }
            disabled={busy}
          />
        )}
        {department && (
          <label className="wide">
            Tipo de fila
            <select
              value={queueMode}
              onChange={(event) =>
                setQueueMode(event.target.value as DepartmentQueueMode)
              }
            >
              <option value="conventional">
                Convencional · apenas registrar contato
              </option>
              <option value="linked">
                Vinculada · direcionar para uma funcionalidade
              </option>
            </select>
            <small>
              Na fila vinculada, o responsável deverá escolher o próximo fluxo
              ao concluir o contato.
            </small>
          </label>
        )}
        <label className="checkbox-label wide">
          <input
            name="active"
            type="checkbox"
            defaultChecked={item?.active ?? true}
          />{" "}
          Cadastro ativo
        </label>
        <div className="form-actions wide">
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="primary-button" disabled={busy} type="submit">
            <Save size={16} /> {busy ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function LegacyAdminView({
  data,
  busy,
  onSeed,
  onOperate,
}: {
  data: AppData;
  busy: boolean;
  onSeed: () => void;
  onOperate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<{ id?: string } | false>;
}) {
  return (
    <>
      <PageHeader
        eyebrow="CONTROLES DO SISTEMA"
        title="Administração e governança"
        description="Usuários, grupos, permissões por tela e trilha completa de auditoria."
      />
      {data.access && (
        <AccessAdmin access={data.access} busy={busy} onOperate={onOperate} />
      )}
      <section className="admin-grid">
        <div className="panel access-card">
          <div className="panel-header">
            <div>
              <span className="eyebrow">IDENTIDADE E ACESSO</span>
              <h2>Sessão atual</h2>
            </div>
            <ShieldCheck size={20} />
          </div>
          <div className="user-summary">
            <ProfileAvatar
              name={data.user.displayName}
              photo={data.user.photoDataUrl}
              coordinator={data.user.isCoordinator}
              large
            />
            <div>
              <strong>{data.user.displayName}</strong>
              <p>{data.user.email}</p>
              <span>
                {data.user.jobTitle ||
                  `${data.user.role} · ${data.user.department}`}
              </span>
            </div>
          </div>
          <div className="security-note">
            <ShieldCheck size={17} />
            <p>
              A identidade vem do login autenticado. Os grupos cadastrados aqui
              determinam o que pode ser visto ou alterado.
            </p>
          </div>
        </div>
        <div className="panel demo-card">
          <div className="panel-header">
            <div>
              <span className="eyebrow">AMBIENTE</span>
              <h2>Dados demonstrativos</h2>
            </div>
            <Sparkles size={20} />
          </div>
          <p>
            Carregue uma base operacional de exemplo somente quando o ambiente
            estiver vazio. A ação é explícita e auditada.
          </p>
          <button
            className="primary-button"
            onClick={onSeed}
            disabled={busy || data.customers.length > 0}
          >
            {data.customers.length > 0
              ? "Ambiente já possui dados"
              : "Carregar demonstração"}
          </button>
        </div>
      </section>
      <section className="admin-section">
        <div className="section-title">
          <div>
            <span className="eyebrow">DECISION LOG</span>
            <h2>Validações obrigatórias</h2>
          </div>
          <p>Regras críticas permanecem bloqueadas até decisão formal.</p>
        </div>
        <div className="decision-grid">
          {
            <PaginatedItems mode="cards" label="registros">
              {data.decisions.map((decision) => (
                <article key={decision.code}>
                  <div>
                    <b>{decision.code}</b>
                    <span className={`risk ${decision.risk.toLowerCase()}`}>
                      {decision.risk}
                    </span>
                  </div>
                  <h3>{decision.title}</h3>
                  <p>{decision.default_behavior}</p>
                  <footer>
                    <span
                      className={`status-pill ${statusTone(decision.status)}`}
                    >
                      {decision.status}
                    </span>
                    <small>{decision.owner}</small>
                  </footer>
                </article>
              ))}
            </PaginatedItems>
          }
        </div>
      </section>
      <section className="admin-section">
        <div className="section-title">
          <div>
            <span className="eyebrow">AUDITORIA IMUTÁVEL</span>
            <h2>Eventos recentes</h2>
          </div>
        </div>
        <div className="audit-list">
          {data.audit.length === 0 ? (
            <div className="panel">
              <EmptyState text="A trilha será preenchida a partir da primeira ação." />
            </div>
          ) : (
            <PaginatedItems label="registros de auditoria">
              {data.audit.map((entry) => (
                <div data-reminder-entity-id={entry.id} key={entry.id}>
                  <span className="audit-icon">
                    <Activity size={15} />
                  </span>
                  <span>
                    <strong>
                      {entry.action} · {entry.resource}
                    </strong>
                    <small>
                      {entry.actor_email} · {entry.module}
                    </small>
                  </span>
                  <time>{dateTime(entry.created_at)}</time>
                  <b className={`status-pill ${statusTone(entry.result)}`}>
                    {entry.result}
                  </b>
                </div>
              ))}
            </PaginatedItems>
          )}
        </div>
      </section>
    </>
  );
}

function AccessAdmin({
  access,
  busy,
  onOperate,
}: {
  access: AccessManagement;
  busy: boolean;
  onOperate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<{ id?: string } | false>;
}) {
  const [editingGroup, setEditingGroup] = useState<AccessGroup | "new" | null>(
    null,
  );
  return (
    <section className="admin-section access-management">
      <div className="section-title">
        <div>
          <span className="eyebrow">CONTROLE DE ACESSO</span>
          <h2>Permissões e grupos</h2>
        </div>
        <div className="access-actions">
          <button
            className="primary-button"
            onClick={() => setEditingGroup("new")}
          >
            <Users size={16} /> Novo grupo
          </button>
        </div>
      </div>
      <div className="access-summary">
        <div>
          <ShieldCheck size={20} />
          <span>
            <strong>{access.groups.length}</strong>
            <small>grupos de acesso</small>
          </span>
        </div>
        <div>
          <BadgeCheck size={20} />
          <span>
            <strong>
              {access.groups.filter((group) => group.active).length}
            </strong>
            <small>grupos ativos</small>
          </span>
        </div>
      </div>
      <div className="panel access-groups">
        <div className="panel-header">
          <div>
            <span className="eyebrow">GRUPOS</span>
            <h3>Permissões consolidadas</h3>
          </div>
        </div>
        <div className="access-group-list">
          {
            <PaginatedItems label="registros">
              {access.groups.map((group) => (
                <button
                  data-reminder-entity-id={group.id}
                  key={group.id}
                  onClick={() => setEditingGroup(group)}
                >
                  <span className="group-icon">
                    <ShieldCheck size={18} />
                  </span>
                  <span>
                    <strong>
                      {group.name}
                      {group.isSystem && <em>Sistema</em>}
                    </strong>
                    <small>{group.description || "Sem descrição"}</small>
                    <i>
                      {group.userCount} colaborador(es) ·{" "}
                      {
                        group.permissions.filter(
                          (permission) => permission.canView,
                        ).length
                      }{" "}
                      tela(s)
                    </i>
                  </span>
                  <b
                    className={`status-pill ${group.active ? "positive" : "negative"}`}
                  >
                    {group.active ? "Ativo" : "Inativo"}
                  </b>
                  <ChevronRight size={16} />
                </button>
              ))}
            </PaginatedItems>
          }
        </div>
      </div>
      {editingGroup && (
        <AccessGroupModal
          group={editingGroup === "new" ? null : editingGroup}
          access={access}
          busy={busy}
          onClose={() => setEditingGroup(null)}
          onSave={async (payload) => {
            const ok = await onOperate(
              payload,
              editingGroup === "new"
                ? "Grupo cadastrado."
                : "Permissões atualizadas.",
            );
            if (ok) setEditingGroup(null);
          }}
          onDelete={async () => {
            if (editingGroup !== "new" && !editingGroup.isSystem) {
              const ok = await onOperate(
                { action: "deleteAccessGroup", id: editingGroup.id },
                "Grupo excluído com sucesso.",
              );
              if (ok) setEditingGroup(null);
            }
          }}
        />
      )}
    </section>
  );
}

function LegacyAccessAdmin({
  access,
  busy,
  onOperate,
}: {
  access: AccessManagement;
  busy: boolean;
  onOperate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<{ id?: string } | false>;
}) {
  const [editingUser, setEditingUser] = useState<AccessUser | "new" | null>(
    null,
  );
  const [editingGroup, setEditingGroup] = useState<AccessGroup | "new" | null>(
    null,
  );
  return (
    <section className="admin-section access-management">
      <div className="section-title">
        <div>
          <span className="eyebrow">CONTROLE DE ACESSO</span>
          <h2>Usuários e grupos</h2>
        </div>
        <div className="access-actions">
          <button
            className="secondary-button"
            onClick={() => setEditingGroup("new")}
          >
            <Users size={16} /> Novo grupo
          </button>
          <button
            className="primary-button"
            onClick={() => setEditingUser("new")}
          >
            <UserPlus size={16} /> Novo usuário
          </button>
        </div>
      </div>
      <div className="access-summary">
        <div>
          <UsersRound size={20} />
          <span>
            <strong>{access.users.length}</strong>
            <small>usuários cadastrados</small>
          </span>
        </div>
        <div>
          <ShieldCheck size={20} />
          <span>
            <strong>{access.groups.length}</strong>
            <small>grupos de acesso</small>
          </span>
        </div>
        <div>
          <BadgeCheck size={20} />
          <span>
            <strong>{access.users.filter((user) => user.active).length}</strong>
            <small>usuários ativos</small>
          </span>
        </div>
      </div>
      <div className="access-layout">
        <div className="panel access-users">
          <div className="panel-header">
            <div>
              <span className="eyebrow">USUÁRIOS</span>
              <h3>Contas autorizadas</h3>
            </div>
          </div>
          <div className="access-user-list">
            {
              <PaginatedItems label="colaboradores">
                {access.users.map((user) => (
                  <button
                    data-reminder-entity-id={user.id}
                    key={user.id}
                    onClick={() => setEditingUser(user)}
                  >
                    <ProfileAvatar
                      name={user.displayName}
                      photo={user.photoDataUrl}
                      coordinator={user.isCoordinator}
                    />
                    <span>
                      <strong>{user.displayName}</strong>
                      <small>{user.jobTitle || user.email}</small>
                      <em>{user.groupNames.join(" · ") || "Sem grupo"}</em>
                    </span>
                    <b
                      className={`status-pill ${user.active ? "positive" : "negative"}`}
                    >
                      {user.active ? "Ativo" : "Inativo"}
                    </b>
                    <Pencil size={15} />
                  </button>
                ))}
              </PaginatedItems>
            }
          </div>
        </div>
        <div className="panel access-groups">
          <div className="panel-header">
            <div>
              <span className="eyebrow">GRUPOS</span>
              <h3>Permissões consolidadas</h3>
            </div>
          </div>
          <div className="access-group-list">
            {
              <PaginatedItems label="registros">
                {access.groups.map((group) => (
                  <button
                    data-reminder-entity-id={group.id}
                    key={group.id}
                    onClick={() => setEditingGroup(group)}
                  >
                    <span className="group-icon">
                      <ShieldCheck size={18} />
                    </span>
                    <span>
                      <strong>
                        {group.name}
                        {group.isSystem && <em>Sistema</em>}
                      </strong>
                      <small>{group.description || "Sem descrição"}</small>
                      <i>
                        {group.userCount} usuário(s) ·{" "}
                        {
                          group.permissions.filter(
                            (permission) => permission.canView,
                          ).length
                        }{" "}
                        tela(s)
                      </i>
                    </span>
                    <b
                      className={`status-pill ${group.active ? "positive" : "negative"}`}
                    >
                      {group.active ? "Ativo" : "Inativo"}
                    </b>
                    <ChevronRight size={16} />
                  </button>
                ))}
              </PaginatedItems>
            }
          </div>
        </div>
      </div>
      {editingUser && (
        <AccessUserModal
          user={editingUser === "new" ? null : editingUser}
          groups={access.groups}
          busy={busy}
          onClose={() => setEditingUser(null)}
          onSave={async (payload) => {
            const ok = await onOperate(
              payload,
              editingUser === "new"
                ? "Usuário cadastrado. Dados de acesso enviados ao e-mail cadastrado."
                : "Usuário atualizado.",
            );
            if (ok) setEditingUser(null);
          }}
        />
      )}
      {editingGroup && (
        <AccessGroupModal
          group={editingGroup === "new" ? null : editingGroup}
          access={access}
          busy={busy}
          onClose={() => setEditingGroup(null)}
          onSave={async (payload) => {
            const ok = await onOperate(
              payload,
              editingGroup === "new"
                ? "Grupo cadastrado."
                : "Permissões atualizadas.",
            );
            if (ok) setEditingGroup(null);
          }}
        />
      )}
    </section>
  );
}

function AccessUserModal({
  user,
  groups,
  busy,
  onClose,
  onSave,
}: {
  user: AccessUser | null;
  groups: AccessGroup[];
  busy: boolean;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>) => void;
}) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onSave({
      action: user ? "updateAccessUser" : "createAccessUser",
      id: user?.id,
      email: form.get("email"),
      displayName: form.get("displayName"),
      department: form.get("department"),
      active: form.get("active") === "on",
      groupIds: form.getAll("groupIds"),
    });
  };
  return (
    <ModalShell
      title={user ? "Editar usuário" : "Novo usuário"}
      subtitle="O e-mail deve ser o mesmo utilizado no login autenticado."
      onClose={onClose}
    >
      <form className="form-grid" onSubmit={submit}>
        <label className="wide">
          Nome completo
          <input name="displayName" required defaultValue={user?.displayName} />
        </label>
        <label>
          E-mail de acesso
          <input
            name="email"
            type="email"
            required
            defaultValue={user?.email}
          />
        </label>
        <label>
          Setor
          <input
            name="department"
            required
            defaultValue={user?.department ?? "Gestão"}
          />
        </label>
        <fieldset className="wide group-selector">
          <legend>Grupos do usuário</legend>
          {groups
            .filter(
              (group) => group.active || user?.groupIds.includes(group.id),
            )
            .map((group) => (
              <label key={group.id}>
                <input
                  name="groupIds"
                  type="checkbox"
                  value={group.id}
                  defaultChecked={user?.groupIds.includes(group.id)}
                />
                <span>
                  <strong>{group.name}</strong>
                  <small>{group.description}</small>
                </span>
              </label>
            ))}
        </fieldset>
        <label className="checkbox-label">
          <input
            name="active"
            type="checkbox"
            defaultChecked={user?.active ?? true}
          />{" "}
          Usuário ativo
        </label>
        <div className="form-actions wide">
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="primary-button" disabled={busy} type="submit">
            <Save size={16} /> {busy ? "Salvando..." : "Salvar usuário"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function AccessGroupModal({
  group,
  access,
  busy,
  onClose,
  onSave,
  onDelete,
}: {
  group: AccessGroup | null;
  access: AccessManagement;
  busy: boolean;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>) => void;
  onDelete?: () => void;
}) {
  const initial = access.screens.map(
    (screen) =>
      group?.permissions.find(
        (permission) => permission.screen === screen.code,
      ) ?? {
        screen: screen.code,
        canView: false,
        canCreate: false,
        canEdit: false,
        canApprove: false,
        canManage: false,
        capabilities: [],
      },
  );
  const [permissions, setPermissions] = useState<GroupPermission[]>(initial);
  const modalRef = useRef<HTMLDivElement>(null);
  const changePermission = (
    screen: string,
    action: "view" | "edit" | "manage" | "indicators",
    checked: boolean,
  ) => {
    const scrollTop = modalRef.current?.scrollTop ?? 0;
    setPermissions((current) =>
      current.map((permission) => {
        if (permission.screen !== screen) return permission;
        if (action === "view")
          return checked
            ? { ...permission, canView: true }
            : {
                ...permission,
                canView: false,
                canCreate: false,
                canEdit: false,
                canApprove: false,
                canManage: false,
                capabilities: [],
              };
        if (action === "indicators") {
          const capabilities = new Set(permission.capabilities ?? []);
          if (checked) capabilities.add(VIEW_INDICATORS_CAPABILITY);
          else capabilities.delete(VIEW_INDICATORS_CAPABILITY);
          return {
            ...permission,
            canView: checked || permission.canView,
            capabilities: [...capabilities],
          };
        }
        if (screen === FOLLOWUP_VALIDATION_SCREEN)
          return {
            ...permission,
            canView: checked || permission.canView,
            canEdit: checked,
            canCreate: false,
            canApprove: false,
            canManage: false,
            capabilities: [],
          };
        if (action === "manage")
          return {
            ...permission,
            canView: checked || permission.canView,
            canManage: checked,
          };
        return {
          ...permission,
          canView: checked || permission.canView,
          canCreate: checked,
          canEdit: checked,
          canApprove: checked,
        };
      }),
    );
    requestAnimationFrame(() => {
      if (modalRef.current) modalRef.current.scrollTop = scrollTop;
    });
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onSave({
      action: group ? "updateAccessGroup" : "createAccessGroup",
      id: group?.id,
      name: form.get("name"),
      groupDescription: form.get("description"),
      active: form.get("active") === "on",
      permissions,
    });
  };
  const actions = [
    { key: "view" as const, label: "Ver" },
    { key: "edit" as const, label: "Editar" },
    { key: "manage" as const, label: "Configuração" },
    { key: "indicators" as const, label: "Indicadores" },
  ];
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <div
        ref={modalRef}
        className="modal access-modal"
        role="dialog"
        aria-modal="true"
        aria-label={group ? "Editar grupo" : "Novo grupo"}
      >
        <div className="modal-head">
          <div>
            <span className="eyebrow">GRUPO DE ACESSO</span>
            <h2>{group ? "Permissões do grupo" : "Novo grupo"}</h2>
            <p>
              As permissões são aplicadas no menu e validadas novamente pela
              API.
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Fechar"
          >
            <X size={20} />
          </button>
        </div>
        <form className="access-group-form" onSubmit={submit}>
          <div className="form-grid">
            <label>
              Nome do grupo
              <input name="name" required defaultValue={group?.name} />
            </label>
            <label className="checkbox-label">
              <input
                name="active"
                type="checkbox"
                disabled={group?.isSystem}
                defaultChecked={group?.active ?? true}
              />{" "}
              Grupo ativo
            </label>
            <label className="wide">
              Descrição
              <input name="description" defaultValue={group?.description} />
            </label>
          </div>
          <div className="permission-matrix">
            <div className="permission-row permission-head">
              <strong>Tela</strong>
              {actions.map((action) => (
                <span key={action.key}>{action.label}</span>
              ))}
            </div>
            {access.screens.map((screen) => {
              const permission = permissions.find(
                (entry) => entry.screen === screen.code,
              )!;
              return (
                <div className="permission-row" key={screen.code}>
                  <span>
                    <strong>{screen.label}</strong>
                    <small>
                      {screen.code === FOLLOWUP_VALIDATION_SCREEN
                        ? "Ativação, Retenção e LIA · conferir e encaminhar"
                        : screen.area}
                    </small>
                  </span>
                  {actions.map((action) => {
                    if (
                      screen.code === FOLLOWUP_VALIDATION_SCREEN &&
                      !["view", "edit"].includes(action.key)
                    )
                      return (
                        <span
                          className="permission-unavailable"
                          key={action.key}
                        >
                          —
                        </span>
                      );
                    if (action.key === "indicators")
                      return screen.supportsIndicators ? (
                        <label
                          key={action.key}
                          title={`Indicadores: ${screen.label}`}
                        >
                          <input
                            type="checkbox"
                            checked={
                              permission.capabilities?.includes(
                                VIEW_INDICATORS_CAPABILITY,
                              ) === true
                            }
                            onChange={(event) =>
                              changePermission(
                                screen.code,
                                action.key,
                                event.target.checked,
                              )
                            }
                          />
                          <i />
                        </label>
                      ) : (
                        <span
                          className="permission-unavailable"
                          key={action.key}
                          title="Esta ferramenta não possui painel de indicadores"
                        >
                          —
                        </span>
                      );
                    const key =
                      `can${action.key[0].toUpperCase()}${action.key.slice(1)}` as keyof GroupPermission;
                    return (
                      <label
                        key={action.key}
                        title={`${action.label}: ${screen.label}`}
                      >
                        <input
                          type="checkbox"
                          checked={permission[key] === true}
                          onChange={(event) =>
                            changePermission(
                              screen.code,
                              action.key,
                              event.target.checked,
                            )
                          }
                        />
                        <i />
                      </label>
                    );
                  })}
                </div>
              );
            })}
          </div>
          <div className="form-actions">
            <button type="button" onClick={onClose}>
              Cancelar
            </button>
            {group && !group.isSystem && onDelete && (
              <button
                className="secondary-button danger-action"
                disabled={busy}
                type="button"
                onClick={onDelete}
              >
                <Trash2 size={15} /> Excluir
              </button>
            )}
            <button className="primary-button" disabled={busy} type="submit">
              <Save size={16} />{" "}
              {busy
                ? "Salvando..."
                : group
                  ? "Salvar permissões"
                  : "Criar grupo"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ItemDrawer({
  item,
  busy,
  canEdit,
  onClose,
  onTransition,
}: {
  item: WorkItem;
  busy: boolean;
  canEdit: boolean;
  onClose: () => void;
  onTransition: (status: string, confirmed: boolean) => void;
}) {
  const next = allowedNextStatuses(item.module, item.status);
  const sensitive = (status: string) =>
    (item.module === "cs" &&
      ["Finalizado", "TransferidoSuporte"].includes(status)) ||
    (item.module === "lia" &&
      ["GoLiveAgendado", "Concluida"].includes(status)) ||
    (item.module === "finance" &&
      ["Aprovada", "Paga", "Estornada"].includes(status));
  return (
    <div
      className="drawer-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <aside
        className="drawer item-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={item.title}
      >
        <div className="drawer-head simple">
          <div>
            <span className="eyebrow">
              {MODULES[item.module as ModuleKey]?.label} · {item.record_type}
            </span>
            <h2>{item.title}</h2>
            <p>{item.customer_name || "Sem cliente vinculado"}</p>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Fechar">
            <X size={20} />
          </button>
        </div>
        <div className="drawer-body">
          <div className="record-banner">
            <span className={`priority-badge ${item.priority.toLowerCase()}`}>
              {item.priority}
            </span>
            <span className={`status-pill ${statusTone(item.status)}`}>
              {statusLabel(item.status)}
            </span>
            <small>Atualizado {dateTime(item.updated_at)}</small>
          </div>
          <div className="detail-section">
            <h3>Contexto</h3>
            <RecordDescription description={item.description} />
            <dl>
              <div>
                <dt>Responsável</dt>
                <dd>{item.owner}</dd>
              </div>
              <div>
                <dt>Equipe</dt>
                <dd>{item.team || "—"}</dd>
              </div>
              <div>
                <dt>Prazo</dt>
                <dd>{dateTime(item.due_at)}</dd>
              </div>
              <div>
                <dt>SLA</dt>
                <dd>{dateTime(item.sla_due_at)}</dd>
              </div>
              {item.amount_cents > 0 && (
                <div>
                  <dt>Valor</dt>
                  <dd>{formatMoney(item.amount_cents)}</dd>
                </div>
              )}
            </dl>
          </div>
          <div className="detail-section">
            <h3>Próximas ações permitidas</h3>
            {!canEdit ? (
              <div className="terminal-note">
                <ShieldCheck size={18} /> Acesso somente para consulta.
              </div>
            ) : next.length === 0 ? (
              <div className="terminal-note">
                <CheckCircle2 size={18} /> Este registro está em estado
                terminal.
              </div>
            ) : (
              <div className="transition-list">
                {next.map((status) => (
                  <button
                    disabled={busy}
                    key={status}
                    onClick={() => onTransition(status, sensitive(status))}
                  >
                    <span>
                      <strong>{statusLabel(status)}</strong>
                      <small>
                        {sensitive(status)
                          ? "Ação sensível com confirmação e auditoria"
                          : "Transição prevista na máquina de estados"}
                      </small>
                    </span>
                    <ChevronRight size={17} />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}

function WorkItemModal({
  module,
  customers,
  busy,
  onClose,
  onSubmit,
}: {
  module: string;
  customers: Customer[];
  busy: boolean;
  onClose: () => void;
  onSubmit: (payload: Record<string, unknown>) => void;
}) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const customer = customers.find(
      (entry) => entry.id === form.get("customerId"),
    );
    onSubmit({
      recordType: form.get("recordType"),
      title: form.get("title"),
      customerId: customer?.id ?? "",
      customerName: customer?.trade_name ?? "",
      owner: form.get("owner"),
      team: MODULES[module as ModuleKey]?.short ?? module,
      priority: form.get("priority"),
      dueAt: form.get("dueAt")
        ? new Date(String(form.get("dueAt"))).toISOString()
        : "",
      slaDueAt: form.get("slaDueAt")
        ? new Date(String(form.get("slaDueAt"))).toISOString()
        : "",
      amountCents: Math.round(Number(form.get("amount") || 0) * 100),
      description: form.get("description"),
    });
  };
  return (
    <ModalShell
      title={`Novo registro · ${MODULES[module as ModuleKey]?.label ?? module}`}
      subtitle="O histórico começa no momento da criação."
      onClose={onClose}
    >
      <form className="form-grid" onSubmit={submit}>
        <label>
          Tipo
          <select name="recordType" required>
            {(RECORD_TYPES[module] ?? ["Registro"]).map((type) => (
              <option key={type}>{type}</option>
            ))}
          </select>
        </label>
        <label>
          Prioridade
          <select name="priority">
            {PRIORITIES.map((priority) => (
              <option key={priority}>{priority}</option>
            ))}
          </select>
        </label>
        <label className="wide">
          Título
          <input
            name="title"
            required
            placeholder="Descreva o objetivo em uma frase"
          />
        </label>
        <label className="wide">
          Cliente
          <CustomerSelect
            name="customerId"
            customers={customers}
            emptyLabel="Sem cliente vinculado"
            label="tradeName"
          />
        </label>
        <label>
          Responsável
          <SearchablePeopleSelect searchLabel="Responsável" name="owner" />
        </label>
        <label>
          Valor (R$)
          <input
            name="amount"
            type="number"
            min="0"
            step="0.01"
            placeholder="0,00"
          />
        </label>
        <label>
          Prazo
          <input name="dueAt" type="datetime-local" />
        </label>
        <label>
          SLA
          <input name="slaDueAt" type="datetime-local" />
        </label>
        <label className="wide">
          Descrição
          <textarea
            name="description"
            rows={4}
            placeholder="Contexto, evidências e próximo passo esperado"
          />
        </label>
        <div className="form-actions wide">
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="primary-button" disabled={busy} type="submit">
            {busy ? "Salvando..." : "Criar e auditar"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function CustomerModal({
  customer,
  catalogs,
  networks,
  busy,
  onClose,
  onSubmit,
}: {
  customer?: Customer;
  catalogs: CustomerCatalogOption[];
  networks: WorkItem[];
  busy: boolean;
  onClose: () => void;
  onSubmit: (payload: Record<string, unknown>) => unknown | Promise<unknown>;
}) {
  const [strategic, setStrategic] = useState(Boolean(customer?.strategic));
  const options = (catalog: string) =>
    catalogs.filter((item) => item.catalog === catalog && item.active);
  const customerValue = (name: keyof Customer) =>
    customer?.[name] == null ? "" : String(customer[name]);
  const select = (
    name: string,
    label: string,
    catalog: string,
    customerKey: keyof Customer,
  ) => (
    <label>
      {label}
      <select
        name={name}
        defaultValue={
          options(catalog).some(
            (item) => item.name === customerValue(customerKey),
          )
            ? customerValue(customerKey)
            : ""
        }
      >
        <option value="">Selecionar...</option>
        {[...new Set(options(catalog).map((item) => item.name))].map(
          (value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ),
        )}
      </select>
      {customerValue(customerKey) &&
        !options(catalog).some(
          (item) => item.name === customerValue(customerKey),
        ) && (
          <small>
            Valor registrado: {customerValue(customerKey)}. Selecione uma opção
            ativa para substituir.
          </small>
        )}
    </label>
  );
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const catalogValue = (name: string, catalog: string, key: keyof Customer) =>
      catalogFormValue(
        catalogs,
        catalog,
        customerValue(key),
        String(form.get(name) || ""),
      );
    onSubmit({
      legalName: form.get("legalName"),
      tradeName: form.get("tradeName"),
      documentMasked: form.get("documentMasked"),
      segment: form.get("segment"),
      owner: form.get("owner"),
      csOwner: form.get("csOwner"),
      clinicsCount: Number(form.get("clinicsCount") || 1),
      monthlyRevenueCents: Math.round(
        Number(form.get("monthlyRevenue") || 0) * 100,
      ),
      strategic,
      strategicNetworkId: strategic ? form.get("strategicNetworkId") : null,
      status: catalogValue("status", "status", "status"),
      project: catalogValue("project", "project", "project"),
      productVersion: catalogValue(
        "productVersion",
        "version",
        "product_version",
      ),
      dueDay: catalogValue("dueDay", "dueDay", "due_day"),
      server: catalogValue("server", "server", "server"),
      paymentMethod: catalogValue(
        "paymentMethod",
        "paymentMethod",
        "payment_method",
      ),
      invoiceCompany: catalogValue(
        "invoiceCompany",
        "invoiceCompany",
        "invoice_company",
      ),
      graceDays: catalogValue("graceDays", "graceDays", "grace_days"),
      dueDays: catalogValue("dueDays", "dueDays", "due_days"),
      subscription: catalogValue(
        "subscription",
        "subscription",
        "subscription",
      ),
      email: form.get("email"),
      phone: form.get("phone"),
      website: form.get("website"),
      notes: form.get("notes"),
      address: form.get("address"),
      city: form.get("city"),
      state: form.get("state"),
    });
  };
  return (
    <ModalShell
      title={customer ? "Editar lead / cliente" : "Cadastrar cliente"}
      subtitle="Informações, etapa do relacionamento e assinatura em um cadastro único."
      onClose={onClose}
    >
      <form className="form-grid customer-form" onSubmit={submit}>
        {customer?.strategic_network_id && (
          <div className="customer-strategic-banner wide">
            <UsersRound size={20} />
            <span>
              Cliente estratégico vinculado à rede{" "}
              <strong>
                {networks.find(
                  (network) => network.id === customer.strategic_network_id,
                )?.title || "cadastrada"}
              </strong>
            </span>
          </div>
        )}
        <div className="form-section wide">
          <span>01</span>
          <div>
            <strong>Informações do cliente</strong>
            <small>Dados cadastrais e contato principal.</small>
          </div>
        </div>
        <label className="wide">
          Razão social *
          <input
            name="legalName"
            required
            defaultValue={customer?.legal_name ?? ""}
          />
        </label>
        <label>
          Nome fantasia
          <input name="tradeName" defaultValue={customer?.trade_name ?? ""} />
        </label>
        <label>
          ID / CNPJ / CPF
          <input
            name="documentMasked"
            defaultValue={customer?.document_masked ?? ""}
            placeholder="ID ou documento"
          />
        </label>
        <label>
          Segmento
          <input
            name="segment"
            defaultValue={customer?.segment ?? ""}
            placeholder="Ex.: Clínica odontológica"
          />
        </label>
        <label>
          Telefone
          <PhoneInput
            name="phone"
            defaultValue={customer?.phone ?? ""}
            placeholder="(00) 00000-0000"
          />
        </label>
        <label>
          E-mail
          <input
            name="email"
            type="email"
            defaultValue={customer?.email ?? ""}
          />
        </label>
        <label>
          Site
          <input
            name="website"
            defaultValue={customer?.website ?? ""}
            placeholder="https://"
          />
        </label>
        <label>
          Responsável comercial
          <SearchablePeopleSelect
            searchLabel="Responsável comercial"
            name="owner"
            defaultValue={customer?.owner ?? ""}
          />
        </label>
        <label>
          Responsável de CS
          <SearchablePeopleSelect
            searchLabel="Responsável de CS"
            name="csOwner"
            defaultValue={customer?.cs_owner ?? ""}
          />
        </label>
        <div className="form-section wide">
          <span>02</span>
          <div>
            <strong>Assinatura e cobrança</strong>
            <small>As opções são preenchidas nos Cadastros › Clientes.</small>
          </div>
        </div>
        {select("status", "Status do relacionamento", "status", "status")}
        {select("project", "Projeto", "project", "project")}
        {select("productVersion", "Versão", "version", "product_version")}
        {select(
          "subscription",
          "Assinatura (produto)",
          "subscription",
          "subscription",
        )}
        {select("server", "Servidor", "server", "server")}
        {select(
          "paymentMethod",
          "Forma de pagamento",
          "paymentMethod",
          "payment_method",
        )}
        {select("dueDay", "Dia do vencimento", "dueDay", "due_day")}
        {select("graceDays", "Dias de tolerância", "graceDays", "grace_days")}
        {select("dueDays", "Dias de vencimento", "dueDays", "due_days")}
        {select(
          "invoiceCompany",
          "Empresa nota fiscal",
          "invoiceCompany",
          "invoice_company",
        )}
        <label>
          Clínicas
          <input
            name="clinicsCount"
            type="number"
            min="1"
            defaultValue={customer?.clinics_count ?? 1}
          />
        </label>
        <label>
          Receita mensal (R$)
          <input
            name="monthlyRevenue"
            type="number"
            min="0"
            step="0.01"
            defaultValue={(customer?.monthly_revenue_cents ?? 0) / 100}
          />
        </label>
        <label className="checkbox-label">
          <input
            name="strategic"
            type="checkbox"
            checked={strategic}
            onChange={(event) => setStrategic(event.target.checked)}
          />{" "}
          Cliente estratégico
        </label>
        {strategic && (
          <label className="wide customer-network-select">
            Rede estratégica *
            <select
              name="strategicNetworkId"
              required
              defaultValue={customer?.strategic_network_id ?? ""}
            >
              <option value="">Selecionar rede...</option>
              {networks.map((network) => (
                <option key={network.id} value={network.id}>
                  {network.title}
                </option>
              ))}
            </select>
            <small>
              As opções são cadastradas em CS › Contas estratégicas.
            </small>
          </label>
        )}
        <div className="form-section wide">
          <span>03</span>
          <div>
            <strong>Endereço e observações</strong>
            <small>Registre referências úteis para a equipe.</small>
          </div>
        </div>
        <label className="wide">
          Endereço
          <input name="address" defaultValue={customer?.address ?? ""} />
        </label>
        <label>
          Cidade
          <input name="city" defaultValue={customer?.city ?? ""} />
        </label>
        <label>
          Estado
          <input name="state" defaultValue={customer?.state ?? ""} />
        </label>
        <label className="wide">
          Observações
          <textarea
            name="notes"
            rows={3}
            defaultValue={customer?.notes ?? ""}
            placeholder="Informações relevantes sobre o cliente..."
          />
        </label>
        <div className="form-actions wide">
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="primary-button" disabled={busy} type="submit">
            {busy
              ? "Salvando..."
              : customer
                ? "Salvar alterações"
                : "Cadastrar cliente"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function AppointmentModal({
  customers,
  busy,
  onClose,
  onSubmit,
}: {
  customers: Customer[];
  busy: boolean;
  onClose: () => void;
  onSubmit: (payload: Record<string, unknown>) => void;
}) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const customer = customers.find(
      (entry) => entry.id === form.get("customerId"),
    );
    onSubmit({
      title: form.get("title"),
      kind: form.get("kind"),
      customerId: customer?.id ?? "",
      customerName: customer?.trade_name ?? "",
      owner: form.get("owner"),
      team: form.get("team"),
      startsAt: new Date(String(form.get("startsAt"))).toISOString(),
      endsAt: new Date(String(form.get("endsAt"))).toISOString(),
      meetingUrl: form.get("meetingUrl"),
    });
  };
  return (
    <ModalShell
      title="Reservar horário"
      subtitle="Conflitos de agenda são validados no servidor."
      onClose={onClose}
    >
      <form className="form-grid" onSubmit={submit}>
        <label className="wide">
          Título
          <input name="title" required />
        </label>
        <label>
          Tipo
          <select name="kind">
            <option>Treinamento</option>
            <option>Reunião</option>
            <option>Kick-off LIA</option>
            <option>Follow-up</option>
            <option>Compromisso</option>
          </select>
        </label>
        <label>
          Cliente
          <CustomerSelect
            name="customerId"
            customers={customers}
            emptyLabel="Interno"
            label="tradeName"
          />
        </label>
        <label>
          Responsável
          <SearchablePeopleSelect
            searchLabel="Responsável"
            name="owner"
            required
          />
        </label>
        <label>
          Equipe
          <select name="team">
            <option>CS</option>
            <option>Comercial</option>
            <option>LIA</option>
            <option>Suporte</option>
            <option>TI</option>
            <option>Financeiro</option>
          </select>
        </label>
        <label>
          Início
          <input name="startsAt" type="datetime-local" required />
        </label>
        <label>
          Término
          <input name="endsAt" type="datetime-local" required />
        </label>
        <label className="wide">
          Link da reunião
          <input name="meetingUrl" type="url" placeholder="https://..." />
        </label>
        <div className="form-actions wide">
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="primary-button" disabled={busy} type="submit">
            {busy ? "Reservando..." : "Reservar sem conflito"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function ModalShell({
  title,
  subtitle,
  eyebrow = "NOVO REGISTRO",
  className = "",
  onClose,
  children,
}: {
  title: string;
  subtitle: string;
  eyebrow?: string;
  className?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDivElement>(null);
  useDialogFocus(dialog, onClose);
  return (
    <div
      className="modal-backdrop standard-modal-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <div
        ref={dialog}
        tabIndex={-1}
        className={`modal standard-modal ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="modal-head">
          <div>
            <span className="eyebrow">{eyebrow}</span>
            <h2>{title}</h2>
            <p>{subtitle}</p>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Fechar">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function BackgroundImageModal({
  image,
  agendaVisual,
  onAgendaVisual,
  onClose,
  onUpload,
  onRemove,
}: {
  image: string;
  agendaVisual: SystemVisual;
  onAgendaVisual: (visual: SystemVisual) => void;
  onClose: () => void;
  onUpload: (file: File) => void;
  onRemove: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div
      className="modal-backdrop background-image-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <section
        className="modal background-image-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="background-image-title"
      >
        <div className="modal-head">
          <div>
            <span className="eyebrow">PERSONALIZAÇÃO</span>
            <h2 id="background-image-title">Imagem de fundo</h2>
            <p>
              Escolha a imagem usada na área de trabalho. O contraste é ajustado
              automaticamente nos temas claro e escuro.
            </p>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Fechar">
            <X size={20} />
          </button>
        </div>
        <div
          className={`background-modal-preview ${image ? "has-image" : ""}`}
          style={
            image
              ? {
                  backgroundImage: `linear-gradient(rgba(8,18,31,.35), rgba(8,18,31,.62)), url("${image}")`,
                }
              : undefined
          }
        >
          {!image && (
            <>
              <ImageIcon size={34} />
              <strong>Nenhuma imagem configurada</strong>
              <span>PNG, JPG, WEBP ou GIF em formato de imagem.</span>
            </>
          )}
        </div>
        <section className="agenda-visual-picker">
          <header>
            <strong>Cor do sistema</strong>
            <small>
              A paleta escolhida será aplicada à marca Dontus, agenda, botões,
              seleções, gráficos e modais.
            </small>
          </header>
          <div>
            {(
              [
                ["azure", "Azul Dontus"],
                ["navy", "Azul-marinho"],
                ["cyan", "Ciano"],
                ["teal", "Turquesa"],
                ["emerald", "Verde produtividade"],
                ["lime", "Verde-lima"],
                ["violet", "Roxo executivo"],
                ["fuchsia", "Magenta"],
                ["rose", "Rosa"],
                ["orange", "Laranja"],
                ["amber", "Âmbar"],
                ["graphite", "Grafite"],
              ] as const
            ).map(([value, label]) => (
              <button
                type="button"
                className={`${value} ${agendaVisual === value ? "active" : ""}`}
                onClick={() => onAgendaVisual(value)}
                key={value}
              >
                <i />
                <span>{label}</span>
                {agendaVisual === value && <Check size={14} />}
              </button>
            ))}
          </div>
        </section>
        <input
          ref={input}
          className="quick-background-input"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.currentTarget.value = "";
            if (file) onUpload(file);
          }}
        />
        <div className="background-modal-actions">
          {image && (
            <button
              type="button"
              className="background-remove-button"
              onClick={onRemove}
            >
              <Trash2 size={16} /> Remover imagem
            </button>
          )}
          <span />
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            className="primary-button"
            onClick={() => input.current?.click()}
          >
            <Upload size={16} /> {image ? "Trocar imagem" : "Selecionar imagem"}
          </button>
        </div>
      </section>
    </div>
  );
}

function ConfirmationModal({
  action,
  message,
  successMessage,
  busy,
  onCancel,
  onConfirm,
}: {
  action?: string;
  /** Texto próprio da confirmação, quando a ação precisa explicar o que acontece. */
  message?: string;
  successMessage: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const actionLabels: Record<string, string> = {
    createCustomer: "criar este cliente",
    updateCustomer: "salvar os dados deste cliente",
    createWorkItem: "criar este registro",
    createAppointment: "reservar este compromisso",
    updateWorkItem: "salvar as alterações deste registro",
    deleteWorkItem: "excluir este registro",
    createAgendaCommitment: "agendar este compromisso",
    deleteAgendaCommitment: "excluir apenas este compromisso",
    deleteAgendaCommitmentSeries:
      "excluir todos os compromissos desta série, inclusive em outras datas",
    updateAgendaCommitment: "salvar as alterações deste compromisso",
    saveNote: "salvar esta anotação",
    deleteNote: "excluir esta anotação",
    duplicateNote: "duplicar esta anotação",
    reorderNotes: "salvar a nova organização das anotações",
    changeAgendaCommitmentStatus: "alterar o status deste compromisso",
    saveAgendaCalendar: "salvar esta agenda",
    saveAgendaType: "salvar este tipo de agendamento",
    saveAgendaStatus: "salvar este status",
    deleteAgendaCalendar: "excluir esta agenda",
    deleteAgendaType: "excluir este tipo de agendamento",
    deleteAgendaStatus: "excluir este status",
    createEmployee: "cadastrar este colaborador",
    updateEmployee: "salvar as alterações deste colaborador",
    deleteEmployee: "excluir este colaborador",
    saveEmployeeDepartment: "salvar este setor",
    saveEmployeeLevel: "salvar este nível",
    deleteEmployeeDepartment: "excluir este setor",
    deleteEmployeeLevel: "excluir este nível",
    createAccessGroup: "criar este grupo",
    updateAccessGroup: "salvar as permissões deste grupo",
    deleteAccessGroup: "excluir este grupo",
    deleteTaskCatalog: "excluir este cadastro",
    updateTask: "salvar as alterações desta tarefa",
    deleteTask: "excluir esta tarefa",
    deleteInternalChatMessage:
      "excluir esta mensagem para todos os participantes",
    assignTask: "transferir o responsável desta tarefa",
    changeTaskStatus: "alterar o status desta tarefa",
    requestTaskApproval: "enviar esta tarefa para aprovação",
    saveNotice: "publicar ou atualizar este aviso",
    deleteNotice: "excluir este aviso",
    markNoticeRead: "confirmar a leitura deste aviso",
    completeDevelopmentVersion: "concluir esta versão",
  };
  const isDelete = (action ?? "").toLowerCase().startsWith("delete");
  const heading = isDelete ? "Confirmar exclusão?" : "Confirmar ação?";
  const helper = isDelete
    ? "O registro deixará de aparecer nos cadastros e nas opções disponíveis do sistema."
    : "A alteração será aplicada imediatamente nas informações relacionadas.";
  const description = actionLabels[action ?? ""] ?? "concluir esta ação";
  return (
    <div
      className="modal-backdrop confirmation-backdrop"
      onMouseDown={(event) =>
        event.currentTarget === event.target && onCancel()
      }
    >
      <section
        className={`modal confirm-modal ${isDelete ? "delete-confirmation" : ""}`}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirmation-title"
      >
        <div className="confirm-icon">
          {isDelete ? <Trash2 size={22} /> : <CheckCircle2 size={22} />}
        </div>
        <span className="eyebrow">
          {isDelete ? "EXCLUSÃO DE REGISTRO" : "CONFIRMAÇÃO NECESSÁRIA"}
        </span>
        <h2 id="confirmation-title">{heading}</h2>
        <p>{message ?? `Deseja ${description}?`}</p>
        <small>{helper}</small>
        <div className="form-actions confirm-actions">
          <button type="button" onClick={onCancel} disabled={busy}>
            Não, voltar
          </button>
          <button
            className="primary-button"
            type="button"
            onClick={onConfirm}
            disabled={busy}
          >
            {busy
              ? "Confirmando..."
              : isDelete
                ? "Sim, excluir"
                : "Sim, confirmar"}
          </button>
        </div>
      </section>
    </div>
  );
}

function EmptyState({
  text,
  compact = false,
}: {
  text: string;
  compact?: boolean;
}) {
  return (
    <div className={`empty-state ${compact ? "compact" : ""}`}>
      <MessageSquareText size={compact ? 18 : 24} />
      <p>{text}</p>
    </div>
  );
}
