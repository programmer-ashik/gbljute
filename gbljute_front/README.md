# GBL Jute storefront

Next.js App Router storefront for the GBL Jute European eco-commerce API.

```bash
npm install
npm run dev
```

The app runs on [http://localhost:3000](http://localhost:3000) and proxies `/api/*` to the backend at `http://127.0.0.1:5003` by default.

SEO is handled by the App Router: `generateMetadata`, server-rendered catalog HTML, JSON-LD, `sitemap.xml`, and `robots.txt`.

## Production catalogue API

`/catalogue` is rendered by the Next.js server and requests the Express catalogue API directly. Set `BACKEND_URL` to the backend origin reachable **from the Next.js server** (for example, the internal service origin, without `/api/v1`) before building and starting the storefront. This also controls the `/api/*` rewrite. In production, `BACKEND_URL` takes priority over `API_BASE_URL`, which may still contain a local development address from `.env`. Keep `NEXT_PUBLIC_API_BASE_URL=/api/v1` for browser requests.

After deployment, check `/api/v1/catalogue` through the public site and `/catalogue`. If the page fails, the Next.js server log now records the catalogue API origin and HTTP status or network error without logging response bodies or credentials. A successful build does not verify connectivity to the deployed backend.
