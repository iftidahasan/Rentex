# Multi-stage build for RenTEX on Fly.io free tier
FROM node:20-alpine AS builder
WORKDIR /app
# Install Python + build tools for better-sqlite3 native compilation
RUN apk add --no-cache python3 make g++
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine
WORKDIR /app
# Install Python + build tools for better-sqlite3 at runtime (if needed)
RUN apk add --no-cache python3 make g++
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./
ENV PORT=8080
EXPOSE 8080
CMD ["node", "dist/server/server/index.js"]