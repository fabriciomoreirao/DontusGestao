import ModalLayoutMarkers from "./ModalLayoutMarkers";
import type { Metadata } from "next";
import { Inter, Manrope } from "next/font/google";
import { headers } from "next/headers";
import { DesktopAppProvider } from "./DesktopAppSupport";
import "./globals.css";
import "./chat-experience.css";
import "./settings-refinement.css";
import "./analytics-experience.css";
import "./client-distribution.css";
import "./workflow-refinements.css";
import "./quality-foundation.css";
import "./dontus-integration.css";
import "./responsive-workspace.css";
import "./operations-adjustments.css";
import "./access-controls.css";
import "./compact-operational-filters.css";
import "./cancellation-responsibility.css";
import "./sales-celebration.css";
import "./field-indicators.css";
import "./requested-refinements.css";
import "./ui-ux-system.css";
import "./goals-tasks-refinement.css";
import "./task-reference.css";
import "./crm-workspace-refinement.css";
import "./workspace-spacing.css";
import "./suggestions-refinement.css";
import "./public-goal-charts.css";
import "./november-adjustments.css";
import "./followup-analytics-refinement.css";
import "./enterprise-network-reference.css";
import "./whatsapp-admin.css";
import "./nov23-workflows.css";
import "./followup-header.css";
import "./nov24-adjustments.css";
import "./upload-filter-refinements.css";
import "./sale-observation.css";
import "./nov24-chat-recruitment.css";
import "./list-pagination-refinements.css";
import "./chat-layout.css";
import "./workspace-tables.css";
import "./referrals-goals-layout.css";
import "./base-access-indicators-kanban.css";
import "./december-operational-modals.css";
import "./reference-record-layouts.css";
import "./task-marketing-action-menus.css";
import "./record-header.css";
import "./unified-modal-layout.css";
import "./modal-theme-polish.css";
import "./workspace-review.css";
import "./crm-network-lia-refinements.css";
import "./homolog-workspace-refinements.css";
import "./followup-compact-comments.css";
import "./chat-document-modal-refinements.css";
import "./indicator-filters.css";
import "./referral-editor.css";
import "./followup-conversation.css";
import "./commercial-lead-detail.css";
import "./lia-detail.css";
import "./cancellation-detail.css";
import "./retention-interactions.css";
import "./record-detail-modals.css";
import "./chat-message-groups.css";
import "./notice-feed.css";
import "./network-detail.css";
import "./retention-bulk.css";
import "./commercial-slot-picker.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"] });

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const host =
    requestHeaders.get("x-forwarded-host") ??
    requestHeaders.get("host") ??
    "localhost:3000";
  const protocol =
    requestHeaders.get("x-forwarded-proto") ??
    (host.startsWith("localhost") ? "http" : "https");
  const origin = `${protocol}://${host}`;
  const title = "Dontus | Central de Operações";
  const description =
    "Sistema integrado de operações da Dontus Gestão Odontológica.";
  return {
    title,
    description,
    manifest: "/manifest.webmanifest",
    applicationName: "Dontus",
    appleWebApp: { capable: true, title: "Dontus", statusBarStyle: "default" },
    icons: { icon: "/dontus-mark.png", shortcut: "/dontus-mark.png" },
    openGraph: {
      title,
      description,
      type: "website",
      images: [
        {
          url: `${origin}/og.png`,
          width: 1536,
          height: 1024,
          alt: "Dontus Central de Operações",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`${origin}/og.png`],
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body className={`${inter.variable} ${manrope.variable}`}>
        <ModalLayoutMarkers />
        <DesktopAppProvider>{children}</DesktopAppProvider>
      </body>
    </html>
  );
}
