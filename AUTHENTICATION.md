# Authentication and registration

RKIVE uses email and password accounts. Student and panel member applicants register through public forms before an account is created.

## Registration

- **Students** select **Register as Student** and provide their details, department, adviser, and research proponents. The selected adviser reviews the application.
- **Panel members** select **Register as Panel Member** and provide their details, department, and signature. The Department Head reviews the application within their scope.
- Applicants can check their status at `/auth/register/status`. If changes are requested, they can correct and resubmit the same application.
- Once approved, the account is created and the applicant can sign in to the workspace for their role.

## Sign-in and passwords

- Sign in at `/auth/login` with the registered email and password.
- Use **Forgot password?** on the sign-in page to reset a password. A password reset changes access credentials only; it does not grant academic approval.
- Accounts created by an administrator are activated through the link sent by email.

## Development notes

- Run the frontend and API on consistent hostnames; the local defaults are `http://localhost:3000` and `http://localhost:8000`.
- Use HTTPS in production, preferably with both services on the same site so browser cookie restrictions do not block sign-in.
