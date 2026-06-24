import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "../../../../lib/auth";
import { buildBackupCodesPdf } from "../../../../lib/pdf";
import { sendBackupCodesEmail } from "../../../../lib/mail";
import {
  ApiError,
  generateBackupCodes,
  getUser,
  listBackupCodes,
  requireAccessToken
} from "../../../../lib/google";

export const runtime = "nodejs";

function isLikelyEmail(value: string): boolean {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value);
}

export async function POST(request: Request) {
  try {
    const accessToken = await requireAccessToken();
    const session = await getServerSession(authOptions);
    const body = (await request.json()) as { userEmail?: string };
    const userEmail = body.userEmail?.trim().toLowerCase() ?? "";

    if (!isLikelyEmail(userEmail)) {
      throw new ApiError("Enter a valid employee email address.", 400);
    }

    const employee = await getUser(accessToken, userEmail);
    await generateBackupCodes(accessToken, employee.primaryEmail);
    const verificationCodes = await listBackupCodes(accessToken, employee.primaryEmail);
    const codes = verificationCodes.map((item) => item.verificationCode).filter(Boolean);

    if (codes.length === 0) {
      throw new ApiError("Google generated the codes, but the follow-up list call returned no valid codes.", 502);
    }

    const pdf = await buildBackupCodesPdf({
      employeeEmail: employee.primaryEmail,
      employeeName: employee.name?.fullName,
      codes,
      generatedAt: new Date(),
      generatedBy: session?.user?.email
    });

    const gmailMessageId = await sendBackupCodesEmail({
      accessToken,
      to: employee.primaryEmail,
      employeeEmail: employee.primaryEmail,
      pdf
    });

    return NextResponse.json({
      user: {
        primaryEmail: employee.primaryEmail,
        fullName: employee.name?.fullName,
        suspended: employee.suspended,
        isEnrolledIn2Sv: employee.isEnrolledIn2Sv,
        isEnforcedIn2Sv: employee.isEnforcedIn2Sv
      },
      codes,
      emailedTo: employee.primaryEmail,
      gmailMessageId
    });
  } catch (error) {
    const status = error instanceof ApiError ? error.status : 500;
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status });
  }
}
