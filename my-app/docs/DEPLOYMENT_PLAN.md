# Vercel + Azure PostgreSQL readiness

Assessment only, 2026-12-07. Supersedes App Service hosting; preserve Node 26, Next APIs,
Prisma, Argon2id, Azure PostgreSQL Flexible Server and existing Azure Communication Services.
No application/dependency/environment/database changes. No resources or deployment.

## Decision and exact proposed configuration

**Conditional fit, not deployment-ready.** App Service quota restrictions do not prove
Azure PostgreSQL capacity: confirm DB quota, region and existence independently.

| Setting | Recommendation |
| --- | --- |
| Vercel framework/root | Next.js / my-app |
| Runtime/install/build | Node 26.x, npm ci, npm run build; automatic output directory |
| Compute/region | Fluid compute ON; Node functions, not Edge; single iad1 with Azure East US if available |
| Packaging | Native Vercel Next adapter from source; NOT Azure standalone ZIP or node server.js; no PORT/HOSTNAME overrides |
| Environment | Stable HTTPS staging domain/branch, separate production DB and secrets; no automatic production release |
| Azure DB | PostgreSQL 16, scoped app role and separate migrator, verified TLS, backup/restore rehearsal |
| Network | Pro + Static IPs in iad1; public-access Azure DB allowlisted ONLY to displayed egress IPs; Azure-services bypass OFF |
| Initial low-load staging | B1ms, 32 GiB, direct TLS 5432, bounded pools/concurrency before use |
| Scale alternative | General Purpose with built-in PgBouncer 6432 after transaction/prepared-statement tests |

Hobby has dynamic egress without a published fixed allowlist. Ordinary Vercel functions
cannot reach an Azure private VNet address. If private-only DB access is mandatory, stop
and price/design a verified cross-cloud route; Secure Compute/AWS PrivateLink is not an
automatic Azure VNet attachment. OIDC alone changes neither network reachability nor DB
firewall rules. Never solve access by allowing all IPs.
[Static IPs](https://vercel.com/docs/networking/static-ips),
[Azure firewall](https://learn.microsoft.com/en-us/azure/postgresql/flexible-server/concepts-firewall-rules).

## Fixie SOCKS for Vercel previews

1. Link the [Fixie SOCKS Vercel integration](https://usefixie.com/documentation/vercel)
   to the trusted Preview environment. Set its server-side `FIXIE_SOCKS_HOST`, keep
   the Azure `DATABASE_URL` hostname, and set `APP_ORIGIN` to the exact preview origin
   used for auth checks.
2. Add each outbound IP shown by Fixie as a separate single-address firewall rule on
   the Azure PostgreSQL server. Use each address for both the start and end of its rule.
3. Deploy a preview. Check that `/api/health` returns `{"status":"ok","db":"ok"}`,
   `/api/pricing?zip=11201&radius=1` returns `simulated-v1`, and a designated staging
   account can sign in from the same origin. Review proxy usage before promoting.

With `FIXIE_SOCKS_HOST` set, Prisma and the rate-limit client both use SOCKS5 and verify
PostgreSQL's TLS certificate. Leaving it unset keeps direct connections for local
development and CI. Migrations are run separately from the deployment.

## Compatibility and blockers

- Node 26 is supported; Vercel chooses its 26.x patch. Keep local 26.4.0 and engines
  >=26.4.0 <27. Next/ACS/pg/postgres.js fit Node functions; Prisma CLI rc.17/runtime rc.12
  remain a locked RC risk requiring real deployed transaction/concurrency validation.
- Argon2 0.45.2 has Linux x64 glibc/N-API binaries. Existing tracing includes prebuilds,
  but Vercel native hash/verify and function bundle size need proof (standard limit 250 MB).
  Current standalone/ZIP CI is portability evidence, not Vercel output validation.
  Validate Next adapter with current standalone config before deciding any later change;
  use platform static/font/image caches, no persistent local filesystem assumptions.
- ORM builds pg Pool with default max 10, limiter separately max 5: potentially ~15 per
  warm instance, multiplied by route instances/previews and scaling. Module caching is not
  a global cap. Recommend max 1-2 per client plus idle cleanup and measured concurrency.
  ORM accepts supplied pg Pool; current URL path forwards timeouts, not max. Requires
  scoped implementation before load. No Redis needed.
- Azure built-in PgBouncer is NOT supported on Burstable. A B1ms plan cannot assume port
  6432 pooling. General Purpose adds cost. Test both drivers' prepared statements and
  full transactions/User FOR UPDATE/reset/login races/rollback through a pooler; do not
  assume Prisma 7 URL flags work with this Prisma 8.
- PostgreSQL rate limiting is shared across functions. Vercel documents overwritten
  x-forwarded-for and matching x-real-ip. After spoof/alias/proxy tests on direct Vercel
  ingress, set TRUSTED_CLIENT_IP_HEADER=x-real-ip. Until then leave unset: production:shared
  is safe but globally restrictive. A proxy in front requires a new trust assessment.
- Cookies already Secure/HttpOnly/SameSite=Lax, host-only in production. APP_ORIGIN must
  exactly match one HTTPS origin without trailing slash/path. Redirect aliases there.
  Arbitrary preview URLs currently fail Origin checks/send canonical links elsewhere.
  Prefer stable staging domain with scoped credentials; per-preview auth needs exact
  validated origin injection and data isolation, never wildcard vercel.app/Host trust.
- Mail uses Next after, maxDuration=90, Azure abort=60 seconds. Fluid permits the budget
  (Hobby maximum 300 seconds); test DB work plus provider polling inside it. after has no
  retries/durability; generic response is not delivery proof. Resend recovery remains.
  Guaranteed delivery requires separately approved durable worker/outbox design.
- Production blockers remain: raw DB errors in health logs, live auth/reset/revocation/
  desktop/mobile shopping acceptance, Geoapify availability, HTTPS and restore rehearsal.

[Node support](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions),
[limits](https://vercel.com/docs/functions/limitations),
[headers](https://vercel.com/docs/headers/request-headers),
[after durability](https://nextjs.org/docs/app/api-reference/functions/after),
[Azure PgBouncer](https://learn.microsoft.com/en-us/azure/postgresql/connectivity/concepts-pgbouncer).

## Environment requirements

| Variable | Scope |
| --- | --- |
| DATABASE_URL | Runtime app role, Azure direct 5432 initially or validated pooler 6432; certificate/hostname verification in BOTH drivers |
| APP_ORIGIN | Exact production or stable staging HTTPS origin, separately scoped |
| RATE_LIMIT_SECRET | Strong environment-specific HMAC secret shared only within each environment |
| AZURE_COMMUNICATION_CONNECTION_STRING, AZURE_EMAIL_SENDER | Existing ACS secret/sender; server-only; live sends require approval |
| geoapify_api | Server-only key; pricing also needs the complete versioned dataset |
| TRUSTED_CLIENT_IP_HEADER | Unset until proven, then x-real-ip on Vercel only |
| NODE_ENV | Platform production runtime, including preview builds |
| DIRECT_DATABASE_URL | Proposed protected release-job secret; current Prisma config does NOT consume it automatically |
| NEXT_TELEMETRY_DISABLED | Optional 1 |

No App Service PORT/HOSTNAME/SCM variables; no other database provider variables.
Build needs dev dependencies/font downloads and non-production DATABASE_URL syntax for
eager limiter import, not live DB/email access. No secrets in NEXT_PUBLIC variables.
No production DB/email secrets in forks/untrusted previews or fixture CI.

## Migration, seed and release procedure (approval required)

Keep existing GitHub disposable PostgreSQL CI. Vercel automatic deployments are not
automatically gated on CI success; require protected-branch checks/explicit approved
release path. No migrations or seeds in install/build/start.

Use separate fixed-egress approved runner or VNet-connected operations host, exact source
including migrations/snapshots, locked CLI and least-privilege migrator. Explicitly map
DIRECT_DATABASE_URL to DATABASE_URL for that job; shell override wins local files.
Use direct port 5432 for migration/session operations. GitHub hosted egress is NOT Vercel's
static pair; no all-runner firewall opening. Reconfirm target/head/exact pending path,
backup/restore readiness and named approval, then locked Prisma 8 migration status /
db migrate --to <approved-head> --yes / status plus row preservation. No reset/replay.

Hosted pricing seed is a blocker: repository requires the versioned 20 profiles and
products/offers; both existing seed scripts intentionally reject hosted targets. Prepare
a separately approved transaction-safe hosted import using simulatedSeed, collision/
version checks and correct sequences. Do not weaken local guards, seed on deployment,
or copy development accounts/sessions/tokens. Verify cents/dataset version/Geoapify and
preserve simulated-price labels. No DB operations performed here.

Rollback to previous validated Vercel deployment; retain additive schema. Rehearse Azure
PITR to a new server and approved connection cutover. Code rollback cannot restore prior
passwords/revoked sessions. Define retention/RPO/RTO and restore costs.

## GitHub eligibility, costs and approval decision

Read-only metadata confirms public personal repository sab-chen2/grocery-deal-hunter.
No current private-organization-repo obstacle; public source alone does not establish
Hobby eligibility. Hobby is personal/non-commercial; review intended commercial/affiliate/
team use. Pro is recommended primarily for restricted DB egress.

| USD/month planning estimate | Cost |
| --- | ---: |
| Hobby | $0 within quotas, lacks recommended fixed egress |
| Pro, one deploying seat | $20 platform fee, limited usage credit |
| Static IPs | $100/project plus regional Private Data Transfer |
| Small Azure DB | Prior B1ms reference $12.41 compute plus storage/backup; re-quote selected region |
| Low-load Pro/static/small-DB budget | Approximately $135-150+; not a subscription quote |

Separate projects duplicate Static IP fees; environments in one project share static
IPs but must use distinct data/roles. General Purpose/PgBouncer, HA, Azure egress, ACS,
Geoapify, runner costs, tax and overages are extra. Hobby quotas/pauses, duration, CPU,
memory, native bundle size and connection limits still apply. No cost incurred.
[Pro prices](https://vercel.com/docs/plans/pro-plan),
[Hobby terms](https://vercel.com/legal/terms),
[Azure DB prices](https://azure.microsoft.com/en-us/pricing/details/postgresql/flexible-server/).

Next approval: confirm Azure DB capacity, restricted public TLS vs separately designed
private connectivity, and Pro/network budget. Then authorize bounded-pool/hosted-seed
preparation and Vercel-native runtime validation. No provisioning or deployment yet.
