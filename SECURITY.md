# XPONENT site and account security plan

This plan covers the static GitHub Pages site at `xponentmusic.com`, its GitHub repository, and the accounts that control its domain and deployment. The site has no application server or user accounts, so protecting the GitHub account, DNS, and deployment path is the priority.

## Urgent: restore HTTPS

Public checks on 2026-12-15 found:

- `http://xponentmusic.com/` returned the site with `200 OK`, so page contents are currently served without transport encryption.
- `https://xponentmusic.com/` failed certificate hostname verification.
- The GitHub Pages origin redirected to `http://xponentmusic.com/`.
- The apex A records resolve to GitHub Pages addresses. `www.xponentmusic.com` did not resolve; that is fine if the apex domain is intentional.

Treat HTTPS as an open blocker. In the repository's **Settings → Pages**, confirm the custom domain is `xponentmusic.com`, wait for GitHub Pages to issue a valid certificate, then enable **Enforce HTTPS**. Do not work around the certificate warning or enter sensitive information on the HTTP site. Verify both the apex and the GitHub Pages origin redirect to HTTPS and that the browser reports a valid certificate before closing this item. If the certificate does not provision, use GitHub's Pages custom-domain troubleshooting steps and confirm the domain is not attached to another Pages site.

## Priority checklist

### GitHub account and recovery

- [ ] Enable a passkey or hardware security key; keep a second factor available as backup.
- [ ] Save GitHub recovery codes offline in a secure place. Do not store them in this repository or in email.
- [ ] Secure the email account used by GitHub with its own strong, unique password and MFA.
- [ ] Review active sessions, authorized OAuth apps, SSH keys, GPG keys, and personal access tokens; remove anything unrecognized or unused.
- [ ] Use fine-grained, short-lived tokens only when needed, with the smallest repository and permission scope.
- [ ] Review account security alerts and GitHub notification email settings.

### Repository and deployment

- [ ] Protect `main`: block force pushes and deletion, require changes through pull requests where practical, and restrict who can change repository settings and workflows.
- [ ] Restrict the `github-pages` deployment environment to the `main` branch. Require an approval if another trusted maintainer is available.
- [ ] Keep GitHub Actions permissions minimal. Review workflow changes before merging; do not run privileged workflows on untrusted pull-request code.
- [ ] Keep Actions dependencies current and pin third-party Actions to verified full commit SHAs when practical.
- [ ] Enable Dependabot security updates, dependency alerts, and secret scanning/push protection where available for the repository.
- [ ] Review recent commits and Pages deployments periodically, especially after account-security alerts.

### Domain and DNS control

- [ ] Enable MFA and registrar/domain-lock features at the registrar and DNS provider; use a unique password and a protected recovery email.
- [ ] Enable automatic renewal and keep registrant and recovery details current.
- [ ] Enable DNSSEC if supported by the DNS provider and registrar, following their signing instructions.
- [ ] Keep the GitHub Pages custom domain verified in GitHub and confirm its DNS records against GitHub's current documentation. Do not add records for `www` unless it is intentionally configured as an alias.
- [ ] Alert on unexpected DNS or nameserver changes. Avoid changing DNS proxy/CDN settings until HTTPS and Pages compatibility are verified.

### Site and platform limits

- GitHub Pages serves static files and does not provide application authentication, a configurable origin firewall, or arbitrary HTTP response headers for this repository.
- Once HTTPS is working, assess response headers such as HSTS, Content-Security-Policy, `X-Content-Type-Options`, and `Referrer-Policy`. To set these reliably, use a hosting/CDN layer that supports response headers and validate it with the existing external fonts, Three.js CDN, opt-in analytics, and video embeds. Do not add a restrictive CSP without testing those integrations.
- The site currently has no server-side form processor or private user data store. Keep it that way unless a separately secured backend is designed.

## Incident response

If GitHub, the registrar, DNS, or the site is suspected to be compromised:

1. From a trusted device, secure the affected account, revoke unknown sessions/tokens/keys, and use the provider's recovery process if locked out.
2. Contact the registrar immediately for unauthorized DNS or nameserver changes; restore the known-good domain configuration only after confirming account ownership.
3. Pause Pages deployment if possible. Review repository access, branch/workflow changes, Actions runs, and Pages deployments; preserve relevant timestamps and provider notices.
4. Remove unauthorized changes, rotate any exposed credentials, restore from a reviewed commit, and verify HTTPS, DNS, and the deployed content.
5. Notify affected people if any private information or credentials were exposed. Record the incident and follow-up actions.

## Verification record

Repository-level safeguards are tracked in the workflow and Dependabot configuration. Account, repository-setting, registrar, and DNS-provider checkboxes require an administrator to complete; this workspace cannot change those external settings.
