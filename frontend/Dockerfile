# ---------- base: install dependencies ----------
FROM node:24-slim AS base
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ---------- dev: Vite development server with hot reload (used by docker-compose) ----------
FROM base AS dev
COPY . .
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5173"]

# ---------- build: produce static files in /app/dist ----------
FROM base AS build
COPY . .
RUN npm run build

# ---------- prod: serve the built app with nginx (optional; the live site uses Vercel) ----------
FROM nginx:alpine AS prod
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
