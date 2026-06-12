# Compatibility

BetterFeedback is adapter-first, but v0.1 has one generated-and-tested install path. Treat this
matrix as the source of truth for what an early tester can expect today.

## Generated And Tested

| Surface | Support | Notes |
|---|---:|---|
| Next.js App Router | Generated and tested | First route-handler proof path on Node runtime. |
| React | Generated and tested | Headless client, hook, and generated widget. |
| shadcn-style UI | Generated and tested | native-first UI profile imports local primitives when available; otherwise generated Godmode fallback primitives. |
| Prisma | Generated and tested | Schema artifacts, migration SQL, and repository adapter. |
| Postgres | Generated and tested | First database target through Prisma-generated artifacts. |
| Bun | Generated and tested | Repo package manager and documented setup command path. |

Use `docs/install/quickstart.md` and `docs/install/next-prisma-shadcn.md` for this path.

## Supported Package Boundaries

| Package | Support | Notes |
|---|---:|---|
| `@betterfeedback/core` | Runtime package | Framework-agnostic contracts, services, events, import/export, permissions, scope, storage, notifications, and test fakes. |
| `@betterfeedback/http` | Runtime package | Framework-neutral Fetch Request/Response handler for hosts that can mount standard web handlers. |
| `@betterfeedback/next` | Runtime package | Creates Next.js App Router handlers around the core service. |
| `@betterfeedback/react` | Runtime package | Headless client/hooks and starter widget surface. |
| `@betterfeedback/prisma` | Runtime package | Prisma/Postgres schema generation and repository adapter. |
| `@betterfeedback/resend` | Optional runtime package | Notification adapter. Email remains optional and non-blocking. |
| `@betterfeedback/cli` | Setup package | `init`, `doctor`, `status`, additive `upgrade`, dry-run `uninstall`, `export`, and `import`. |

## Future-Compatible Adapter Targets

These are intentionally preserved as adapter boundaries, not generated install paths yet.

| Surface | Current status | What exists now |
|---|---:|---|
| Drizzle | Future-compatible boundary | Placeholder package verifies the package boundary remains available. |
| tRPC | Future-compatible boundary | Placeholder package verifies API semantics can be adapted later. |
| TanStack Start | Planned target | No generated files or runtime adapter yet. |
| NestJS | Planned target | No generated files or runtime adapter yet. |
| Hono / Elysia-style HTTP | Future-compatible target | Reuse `@betterfeedback/http`; no generated files or framework-specific package yet. |
| Svelte, Vue, Solid, Remix, SvelteKit | Deferred | Out of the first generated-and-tested path. |

Do not describe these targets as generated-and-tested until they have package exports, tests,
documentation, and an example or fixture that proves the path end to end.

## Provider And Host-Owned Integrations

| Integration | Support | Ownership |
|---|---:|---|
| Auth/current user | Adapter contract and prompts | Host app |
| Permissions | Capability adapter contract and prompts | Host app |
| Scope/tenancy | Resolver contract and prompts | Host app |
| Rate limits | Adapter contract and prompts | Host app |
| Attachment storage | Adapter contract and prompts | Host app |
| Notifications | Adapter contract, preferences, and optional Resend package | Host app |
| Database migrations | Generated artifacts only | Host app |
| UI components | Generated app-owned files | Host app after generation |
| UI profile metadata | Manifest snapshot plus doctor checks | Host app after generation |

## Compatibility Rules

- Core must stay framework-agnostic.
- Generated files become app-owned after `init`.
- Native UI generation is preferred when `components.json`, aliases, package exports, and primitive files prove a compatible host surface.
- Generated fallback primitives are a deliberate safety net, not the happy path for apps with an existing component system.
- `upgrade` must stay additive and must not overwrite edited app-owned files.
- Scoped installs must fail closed when scope is missing.
- Missing, errored, timed-out, or malformed permission decisions must deny protected actions.
- Optional email and storage providers must not block feedback creation unless the action explicitly needs them.
- Future generated paths must reuse the same core contracts instead of adding stack-specific product behavior.
