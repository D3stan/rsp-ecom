# Static preview of the cylinder-heads page, deployed as a plain Dokploy application per PR branch
# (compose stacks get no preview deployments). Build context: repository root.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY vite.cylinder-heads-preview.config.ts tsconfig.json ./
COPY lang lang
COPY resources/js resources/js
RUN npx vite build -c vite.cylinder-heads-preview.config.ts

FROM nginx:1.27-alpine
COPY docker/cylinder-heads-preview/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/cylinder-heads-preview /usr/share/nginx/html
COPY public/models /usr/share/nginx/html/models
