"use server";

import { markAttendanceSchema } from "@/modules/academy/validators/attendanceSchema";
import * as attendanceService from "@/modules/academy/services/attendanceService";
import { runAction, type ActionResult } from "@/shared/actions/actionResult";
import { requireRole } from "@/shared/auth/session";

// Admin marks a whole session's attendance (/admin/attendance).
export async function markAttendanceAction(input: unknown): Promise<ActionResult<{ sessionId: string }>> {
  const admin = await requireRole("admin");
  return runAction({
    schema: markAttendanceSchema,
    input,
    handler: async (data) => {
      await attendanceService.markSessionAttendance(data, admin.id);
      return { sessionId: data.sessionId };
    },
  });
}
