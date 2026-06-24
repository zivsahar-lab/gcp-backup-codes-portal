import { NextResponse } from "next/server";
import { ApiError, requireAccessToken, searchUsers } from "../../../lib/google";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const accessToken = await requireAccessToken();
    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q") ?? "";
    const users = await searchUsers(accessToken, query);

    return NextResponse.json({ users });
  } catch (error) {
    const status = error instanceof ApiError ? error.status : 500;
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status });
  }
}
