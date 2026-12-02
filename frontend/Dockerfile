# ---------- base: install dependencies ----------
FROM node:24-slim AS base
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ---------- dev: Vite dev server with hot reload (used by docker-compose locally) ----------
FROM base AS dev
COPY . .
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5173"]

# ---------- build: produce static files in /app/dist ----------
FROM base AS build
# Backend URL is baked into the bundle at build time
ARG VITE_API_URL=http://localhost:5000
ENV VITE_API_URL=$VITE_API_URL
COPY . .
RUN npm run build

# ---------- prod: serve the built app with nginx (for Azure / production) ----------
FROM nginx:alpine AS prod
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
