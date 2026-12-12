# XPONENT Website

## Hosting and GoDaddy Domain

This is a static website. It does not need GoDaddy AI, a GoDaddy hosting plan, a database, or server-side code. The repository already has a GitHub Actions workflow that publishes the site from `main` to GitHub Pages. On GitHub Free, the repository must be public to use Pages.

The GoDaddy domain and Domain Protection are separate from website hosting. Keep the domain registered at GoDaddy and use its DNS records to point it at the free GitHub Pages site.

### Publish the site

1. In GitHub, open this repository's **Settings > Pages** and set the build and deployment source to **GitHub Actions**.
2. Confirm the repository is public if using GitHub Free.
3. Push changes to `main`. The **Deploy static content to Pages** workflow publishes the site. Check its run under **Actions**.
4. The default Pages address is `https://abuabulorHBK.github.io/xponent-website/`.

### Connect a GoDaddy domain

Use the exact domain you purchased in place of `yourdomain.com` below. GitHub recommends verifying the domain in your GitHub account's **Settings > Pages** first; add the TXT record GitHub gives you in GoDaddy DNS before connecting the domain to this repository.

1. In this repository, open **Settings > Pages**, enter the chosen custom domain (for example, `yourdomain.com`) under **Custom domain**, and save it. For this Actions-based workflow, a `CNAME` file in the repository is not required.
2. In GoDaddy, open the domain's **DNS** management and add these records:

   | Type | Name | Value |
   | --- | --- | --- |
   | A | `@` | `185.199.108.153` |
   | A | `@` | `185.199.109.153` |
   | A | `@` | `185.199.110.153` |
   | A | `@` | `185.199.111.153` |
   | CNAME | `www` | `abuabulorHBK.github.io` |

3. Remove only conflicting web records for `@` or `www` if they point somewhere else. Do not delete MX or TXT records used for email or domain verification, and do not change nameservers.
4. DNS changes may take up to 24 hours. Once GitHub Pages verifies the domain and its **Enforce HTTPS** option becomes available, enable it.

For a `www.yourdomain.com` primary address instead, enter that full address as the custom domain in GitHub Pages; keep the same DNS targets above.

### Deployment checks

- Site files and media use relative paths, and all referenced local assets were checked in this repository.
- The site and its media currently total about 0.24 GB. This is within GitHub Pages' published 1 GB site limit, and the largest individual asset is about 45 MB (below the 100 MB per-file limit). Large audio and video downloads can still be slow for visitors, so consider compressing media if load time becomes an issue.
- The site loads Google Fonts from Google's servers; the rest of the website is served as static files from GitHub Pages.

### PostHog analytics

The site includes PostHog analytics for the US Cloud. It does not load PostHog or send analytics until a visitor accepts the consent banner. Visitors can change their choice later using **Privacy settings** in the footer. Autocapture and session recording are disabled; the site manually records page views, audio and video interactions, downloads, platform selections, outbound links, and photo views.

To change the PostHog project:

1. In `index.html`, update `POSTHOG_CONFIG.projectKey` with the public project API key from PostHog project settings. Never use a personal API key or secret.
2. Set `POSTHOG_CONFIG.apiHost` to `https://us.i.posthog.com` for US Cloud or `https://eu.i.posthog.com` for EU Cloud.
3. Publish the change and test the consent flow and events in PostHog's live events view.

The PostHog project ID is not used by the browser integration. Add or update your privacy notice to explain PostHog data collection and retention in line with the requirements that apply to your visitors.

Official setup references: [GitHub Pages custom domains](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site) and [GoDaddy DNS records](https://www.godaddy.com/help/manage-dns-records-680).
