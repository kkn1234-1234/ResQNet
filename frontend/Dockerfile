FROM node:22-alpine AS builder
WORKDIR /ui
COPY frontend/package*.json .
RUN npm ci --no-audit --no-fund
COPY frontend .
RUN npm run build
FROM nginx:stable-alpine
COPY infrastructure/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /ui/dist /usr/share/nginx/html
