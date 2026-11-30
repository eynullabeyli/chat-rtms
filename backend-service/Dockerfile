# Backend Dockerfile
FROM node:20-alpine AS builder

RUN npm install -g pnpm@10.26.1

WORKDIR /app

# Copy shared types first
COPY shared/ ../shared/

# Copy backend files
COPY backend-service/package.json backend-service/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY backend-service/ ./
RUN pnpm run build

# Production stage
FROM node:20-alpine AS production

RUN npm install -g pnpm@10.26.1

WORKDIR /app

COPY --from=builder /app/package.json /app/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --prod

COPY --from=builder /app/dist ./dist
# The dist structure will be dist/backend-service/src/index.js because of shared folder
# and dist/shared/types.js

EXPOSE 8080

ENV NODE_ENV=production
ENV PORT=8080

# Update this path to match the tsc output structure
CMD ["node", "dist/backend-service/src/index.js"]
