# Codonpath frontend

Next.js website. Start the backend first (see `../backend/README.md`), then:

```bash
cp .env.example .env.local
npm install
npm run dev
```

Open http://localhost:3000.

## Check it

```bash
npm run format:check && npm run lint && npm run typecheck && npm test && npm run build
```

After any change to the backend API, run `npm run api:types`. It rewrites `src/lib/api/schema.d.ts`,
so a mismatch with the backend shows up as a type error.

## Where things go

| Folder                | Contents                                                 |
| --------------------- | -------------------------------------------------------- |
| `src/app`             | One folder per page. Pages only arrange features         |
| `src/features/<name>` | Everything one feature needs: components, helpers, tests |
| `src/components`      | Pieces shared by several features                        |
| `src/lib`             | API client, generated API types, site settings           |
| `src/styles`          | `tokens.css` holds every colour and font                 |
