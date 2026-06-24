function base64Url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

function wrapBase64(value: string): string {
  return value.replace(/.{1,76}/g, "$&\r\n").trim();
}

function sanitizeHeader(value: string): string {
  return value.replace(/[\r\n]/g, " ").trim();
}

export async function sendBackupCodesEmail(args: {
  accessToken: string;
  to: string;
  employeeEmail: string;
  pdf: Buffer;
}): Promise<string> {
  const boundary = `backup-codes-${Date.now().toString(36)}`;
  const filename = `backup-codes-${args.employeeEmail.replace(/[^a-z0-9._-]/gi, "_")}.pdf`;
  const subject = "Your Google Workspace backup verification codes";
  const textBody = [
    "Attached is your new Google Workspace backup verification code PDF.",
    "",
    "Store it securely. Each backup code can be used once."
  ].join("\r\n");

  const message = [
    `To: ${sanitizeHeader(args.to)}`,
    `Subject: ${sanitizeHeader(subject)}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: 7bit",
    "",
    textBody,
    "",
    `--${boundary}`,
    `Content-Type: application/pdf; name="${filename}"`,
    "Content-Transfer-Encoding: base64",
    `Content-Disposition: attachment; filename="${filename}"`,
    "",
    wrapBase64(args.pdf.toString("base64")),
    "",
    `--${boundary}--`,
    ""
  ].join("\r\n");

  const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${args.accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ raw: base64Url(message) })
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error?.message ?? "Failed to send Gmail message.");
  }

  return data.id as string;
}
