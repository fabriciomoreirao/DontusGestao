import { getTaskFileAccess } from "@/lib/task-files-proxy";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return getTaskFileAccess(request, (await context.params).id);
}
