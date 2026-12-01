# Multi-stage build for RenTEX on Fly.io free tier
# Use Debian-based image for better-sqlite3 compatibility (glibc vs musl)
FROM node:20-slim AS builder
WORKDIR /app
# Install Python + build tools for better-sqlite3 native compilation
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-slim
WORKDIR /app
# Install Python + build tools for better-sqlite3 at runtime (if needed)
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./
ENV PORT=8080
EXPOSE 8080
CMD ["node", "dist/server/server/index.js"]