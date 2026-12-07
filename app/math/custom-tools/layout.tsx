import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { requireTopicPage } from "@/lib/subject-access";

export const runtime = "nodejs";

/**
 * 老師自訂工具 — its own topic, so 學校管理 can open or close it separately.
 *
 * No ToolboxProvider: the tool list here comes from the teacher, not from
 * 工具管理, and AppSidebar renders it through CustomToolsSidebar.
 */
export default async function MathCustomToolsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireTopicPage("math", "custom-tools");
  return (
    <SidebarProvider>
      <AppSidebar />
      <main className="flex flex-1 flex-col min-h-0 overflow-hidden">{children}</main>
    </SidebarProvider>
  );
}
