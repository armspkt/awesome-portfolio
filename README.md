# Arm's Website

Portfolio built with the Next.js App Router and Tailwind CSS.

## Local development

Use Node.js 26 and pnpm 12.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Run `pnpm typecheck` to check TypeScript and `pnpm test` to check offline caching. Use `pnpm build` and `pnpm start` to run a production build locally.

## Deployment

Deploy through the connected Vercel project with the Next.js preset and default build and output settings. `vercel.json` uses the pnpm version pinned in `package.json`.

The demo API uses an App Router Route Handler at `GET /api/hello`.
