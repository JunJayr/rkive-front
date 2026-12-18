# RKIVE authentication and registration

## What applicants do

Use **Register as Student** or **Register as Panel Member** on the home or sign-in page. The first step collects names and credentials. The second collects academic details. Students choose their department and Adviser and list proponents. Advisers are grouped by department, with the student's department first. Panel members choose their department and draw or upload a signature. Previous and Continue retain form values in the current tab. Reloading the form clears unsaved entries.

After submitting, use **Sign in** with the registered email and password. This also works for existing applications with a stored Django password hash. If the password is lost, use **Forgot password?** The link only changes the password. It cannot grant academic approval.

| Registration state | What happens |
| --- | --- |
| Submitted | The applicant can check the status at `/auth/register/status`. The selected Adviser reviews students. Department Heads review panel members within their scope. |
| Revision required or declined | The applicant sees the reason and can correct and resubmit the same application. The student's Adviser stays assigned. An existing panel signature can be retained or replaced. Credential changes require the current password. |
| Approved during a status session | Check status shows approval. Sign in again to enter the dashboard. |
| Already approved | Normal sign-in opens the appropriate dashboard. |

Public submission creates a `PendingRegistration`. The authorized review transaction creates one `UserAccount` and its academic records on approval. No provisional login account, administrator approval, or legacy student exemption is created. Admin-provisioned accounts retain their separate activation process. The activation page requires the recipient to select **Activate account** so that visiting the link alone does not consume it.

## API and compatibility

All paths below are relative to `/api/`. Deploy the frontend and backend together.

| Request | Contract |
| --- | --- |
| `POST registration/public/student/` or `panel/` | Valid submissions and duplicate email addresses both return `202 {"received":true}`. Duplicate requests leave existing data unchanged. No credentials, record IDs or registration details are returned. Field validation errors return 400. |
| `POST jwt/create/` | JSON email and password. A verified application returns `202 {"registration":true}` and an opaque Secure, HttpOnly cookie with a 15-minute lifetime. No access or refresh JWT is issued. An active account gets 200 and the existing JWT cookies. Browser requests with `X-Requested-With: XMLHttpRequest` receive `{"authenticated":true}`; other JWT clients retain the token-pair response. Incorrect credentials return 401; valid credentials for an inactive account return 403. |
| `GET registration/public/status/` | Returns the current application's summary only after credential verification. `?edit=1` adds form fields only when corrections are permitted. The server selects the record from the restricted session. Invalid or expired sessions return 403. Responses with personal data use `private, no-store`. |
| `POST registration/public/resubmit/` | JSON or multipart. Send `X-Requested-With: XMLHttpRequest`, the original email in `original_email`, corrections, and `current_password` if changing credentials. A successful correction ends the restricted session. |
| `DELETE registration/public/status/` | Ends the restricted session, including when status reads are throttled. |
| `POST logout/` | Clears the application's session and JWT cookies, even when the access token has expired. |
| `POST users/reset_password/` and `users/reset_password_confirm/` | Existing paths now handle both approved accounts and pre-account applications. Pending links are separately signed and invalidated by a password change or approval. |

The applicant session uses the existing Django session table and a dedicated cookie. Normal JWT authentication ignores it. The sign-in lookup prioritizes an existing account, then a submitted application or one awaiting revision, then the most recent declined application for that address. Older records remain in the academic history. A declined application keeps its email reserved so an anonymous submission cannot replace it. A timestamp shared between browser tabs clears stale status and edit screens when the session changes. It grants no access.

The old public `lookup/` and `student/<id>/resubmit/` and `panel/<id>/resubmit/` endpoints have been retired. Existing `edit_token_hash` values are preserved and ignored. New records leave that field blank. Old `/auth/register/continue` bookmarks redirect to sign-in. The client removes the old pending-registration storage entry on startup. Authenticated reviewer queues, signature views and approval routes retain their existing paths.

## Local setup and deployment

For the existing checkout, run `.\venv\Scripts\python.exe manage.py runserver` in `rkive_api` and `npm run dev` in `rkive_front` in separate terminals. Visit `http://localhost:3000/auth/login`. No new dependencies are required.

- No schema migration or data conversion is required for an up-to-date installation. The existing `sessions.0001_initial` and `users.0016_pending_registration_preaccount` migrations must be applied. Existing JWTs without a password binding require a fresh sign-in after deployment. Schedule Django's `clearsessions` command to clean up expired session rows.
- Local defaults are `http://localhost:3000` and `http://localhost:8000`. Use consistent hostnames. Set `NEXT_PUBLIC_HOST` to the API origin before building Next.js. Use HTTPS in production, preferably with both services on the same site so browser cookie restrictions do not block sign-in.
- Set `DJANGO_DEBUG=0`, a unique `DJANGO_SECRET_KEY`, a rotated `EMAIL_HOST_PASSWORD`, and `RKIVE_FRONTEND_DOMAIN` (frontend hostname, without protocol or path) in the backend environment. Development defaults in the original settings include secrets; treat them as compromised and rotate them before deployment. Confirm `ALLOWED_HOSTS`, the sender account and SMTP delivery. Production CORS allows the configured HTTPS frontend origin.
- Do not expose the media directory through a public static-file mapping. Signatures and academic documents must use permission-checked endpoints. The previous Django debug mapping was removed.
- DRF throttles authentication requests at 30 per minute per source IP, sign-in and reset requests at eight per minute per normalized email, and status reads at 60 per minute per source IP. Use a shared Django cache for multiple workers. Configure the trusted reverse proxy to set `REMOTE_ADDR` correctly and review limits for campus networks sharing an address. Keep request bodies, reset URLs and cookies out of logs.

## Changed files

Paths are relative to the indicated repository. The campus photograph is an optimized local copy of the image previously loaded from `https://pbs.twimg.com/media/Egbd8bVWAAEtEzP?format=jpg&name=4096x4096`.

### `rkive_front`

**Added:**

- `AUTHENTICATION.md`: setup, compatibility, file inventory and verification notes.
- `app/auth/register/status/page.tsx`: restricted status, reviewer feedback, correction and session expiry.
- `components/common/auth/AuthLayout.tsx`, `components/common/auth/AuthFields.tsx`, `components/common/auth/auth.css`, `public/ustp-campus.webp`: shared responsive layout, form controls and local campus image.
- `components/common/auth/request.ts`: uncached requests and consistent error messages without storing credentials in Redux.

**Updated:**

- `app/page.tsx`, `app/auth/login/page.tsx`, `app/auth/register/student/page.tsx`, `app/auth/register/panel/page.tsx`: consistent entry points and registration choices.
- `app/password-reset/page.tsx`, `app/password-reset/PasswordResetForm.tsx`, `app/password-reset/[uid]/[token]/page.tsx`, `app/activation/[uid]/[token]/page.tsx`: reset and activation states with inline feedback.
- `components/common/auth/PublicRegistrationForms.tsx`, `components/common/workflow/SignaturePad.tsx`: two-step submission, correction, grouped Advisers, signature retention and accessible controls.
- `components/utils/AuthPersistence.tsx`, `components/utils/RequireAuth.tsx`, `components/utils/Setup.tsx`: restore server-verified roles, guard private routes and clear obsolete storage.
- `hooks/index.ts`, `hooks/use-login.ts`, `redux/features/authApiSlice.ts`, `redux/features/authSlice.ts`, `redux/services/apiSlice.ts`, `redux/store.ts`: distinguish applicant and account sign-in, handle JWT refresh and clear stale sessions across tabs.
- `next.config.ts`, `tailwind.config.ts`: redirect old bookmarks and use an ESLint-compatible plugin import.

**Removed:**

- `app/auth/register/continue/page.tsx`: token lookup replaced by credential-based status.
- `hooks/use-register.ts`: obsolete direct account creation via Djoser.
- `hooks/use-verify.ts`: obsolete local-storage token verification. Permissions are reloaded from the cookie-authenticated role endpoint.
- `hooks/use-reset-password.ts`, `hooks/use-reset-password-confirm.ts`: the shared password-reset form handles both modes and inline validation.

### `rkive_api`

**Added:** `users/applicant_access.py` for restricted sessions, origin checks and throttles; `users/account_access.py` for Djoser integration, email safeguards and pending password reset.

**Updated:**

- `rkive/settings.py`, `rkive/urls.py`: JWT password binding, production overrides, account routing and removal of direct media serving.
- `users/accounts_admin.py`, `users/admin.py`: prevent account provisioning from claiming applicant email addresses.
- `users/authentication.py`, `users/views.py`: trusted cookie requests, credential checks, JWT handling, logout and account management.
- `users/models.py`, `users/workflow_services.py`: resolve existing registrations, retain declined applications, enforce reviewer scope and notify eligible reviewers.
- `users/pending_registration_views.py`, `users/urls.py`: private status and correction endpoints, duplicate privacy and field validation.
- `users/test_pending_registration.py`: lifecycle, credential, authorization, rate limit and session regression tests.

No backend files, historical migrations, registration records or database fields were removed.

## Verification

- Django: `manage.py check` passed and `manage.py makemigrations --check --dry-run` reported no changes. `manage.py test users --noinput` passed all 187 tests. After the last changes to declined-email handling and input validation, `manage.py test users.test_pending_registration --noinput` passed all 22 tests.
- Next.js: `npm run build` generated 48 pages. `npx tsc --noEmit --incremental false`, `npm run lint`, and `npx eslint app components hooks redux next.config.ts tailwind.config.ts` passed.
- Chrome with isolated Django data: student and panel submission, status, reviewer decisions via the API, corrections, second-tab cleanup, approval, dashboard access and sign-out passed. All five roles passed routing, reload and sign-out. Locally captured password-reset email, JWT refresh, expired sessions and simulated connection, 429 and 503 errors were checked.
- Across 13 public screen states at widths 1920, 1440, 1280, 1024, 768, 390 and 320 px, no horizontal overflow was detected. Desktop login fit without vertical scrolling. Axe reported no violations in the tested WCAG rules at 1440 and 320 px. Browser checks used a temporary external harness and local email capture. Real SMTP delivery, other browser engines and manual assistive technology testing remain unverified.
