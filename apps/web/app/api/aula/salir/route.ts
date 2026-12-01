import { NextResponse } from "next/server";
import { STUDENT_SESSION_COOKIE } from "@naty/shared";
import { endStudentSession } from "@naty/api/services/student-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<NextResponse> {
  const token = req.headers
    .get("cookie")
    ?.split(";")
    .map(part => part.trim())
    .find(part => part.startsWith(`${STUDENT_SESSION_COOKIE}=`))
    ?.slice(STUDENT_SESSION_COOKIE.length + 1);
  await endStudentSession(token);

  const response = NextResponse.redirect(`${new URL(req.url).origin}/aula`, 303);
  response.cookies.set(STUDENT_SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  return response;
}
