import { prisma } from "@/lib/prisma";

export async function recordAuditLog(input: {
  actorId?: string | null;
  actorName: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  summary: string;
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        actorName: input.actorName,
        actorRole: input.actorRole,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId ?? null,
        summary: input.summary.slice(0, 500),
      },
    });
  } catch (err) {
    // Never break user transaction if background audit insert fails
    console.error("Audit log error:", err);
  }
}
