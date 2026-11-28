# Reviews: setup (Vercel + MongoDB Atlas + GoDaddy)

Flow: visitor submits on /reviews.html -> saved as pending -> you approve in /manage-7c41/ -> shown on /reviews.html.

1. MongoDB Atlas: create a free (M0) cluster, a database user, and allow network access 0.0.0.0/0 (Vercel IPs change). Copy the connection string into MONGODB_URI.
2. Local: `npm install`, then `npm run hash-password -- "your password"` to get ADMIN_PASSWORD_HASH. Make COOKIE_SECRET (32+ random chars).
3. Vercel: Add New Project, import the GitHub repo (branch main after merge). Framework: Other. Add env vars from .env.example. Deploy.
4. Domain: Vercel project > Settings > Domains > add your domain. Vercel shows the exact A / CNAME values.
5. GoDaddy: DNS > add the A record (@) and CNAME (www) with the values Vercel shows. Wait for verification.
6. Dashboard: https://YOUR-DOMAIN/manage-7c41/ . Export backup: `npm run export`.
Local test: `npm run dev` (in-memory data, admin / admin12345).
