# Google Workspace Backup-Code Portal

Small internal portal for Google Workspace admins to renew a user's 2-Step Verification backup verification codes, render them into a PDF, and email that PDF to the same employee.

## Google APIs and scopes

Enable these APIs in the Google Cloud project that owns the OAuth client:

- Admin SDK API
- Gmail API

Requested OAuth scopes:

- `openid`
- `email`
- `profile`
- `https://www.googleapis.com/auth/admin.directory.user.readonly`
- `https://www.googleapis.com/auth/admin.directory.user.security`
- `https://www.googleapis.com/auth/gmail.send`

The signed-in Google account must be a Google Workspace admin with permission to manage user security settings and send Gmail messages.

## OAuth setup

1. Create a Google Cloud OAuth 2.0 **Web application** client.
2. Add this authorized redirect URI:

   ```text
   http://localhost:3000/api/auth/callback/google
   ```

3. Copy `.env.example` to `.env` and fill in:

   ```text
   NEXTAUTH_SECRET=
   NEXTAUTH_URL=http://localhost:3000
   GOOGLE_CLIENT_ID=
   GOOGLE_CLIENT_SECRET=
   GOOGLE_WORKSPACE_DOMAIN=
   ```

4. Set `GOOGLE_WORKSPACE_DOMAIN` to restrict portal login to your Workspace domain.

## Run

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Notes

- Renewing backup verification codes invalidates the previous code set.
- The portal does not persist generated codes. They are returned once to the UI and attached to the outbound Gmail message as a PDF.
- Email is convenient but may not be appropriate for every recovery workflow. Treat generated PDFs as sensitive authentication material.
