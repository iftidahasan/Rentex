# Multi-stage build for RenTEX on Fly.io free tier
# Use full Debian image for better-sqlite3 native compilation compatibility
FROM node:20 AS builder
WORKDIR /app
# Install Python + build tools for better-sqlite3 native compilation
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
RUN npm install
COPY . .
ARG VITE_DEMO_MODE=true
ENV VITE_DEMO_MODE=${VITE_DEMO_MODE}
RUN npm run build

FROM node:20
WORKDIR /app
# Rebuild native modules in runtime stage for glibc compatibility
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package*.json ./
RUN npm install --omit=dev
ENV PORT=8080
EXPOSE 8080
CMD ["node", "dist/server/server/index.js"]