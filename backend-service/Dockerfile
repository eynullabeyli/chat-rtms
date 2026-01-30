# Backend Dockerfile
FROM node:20-alpine AS builder

WORKDIR /app

# Copy shared types first
COPY shared/ ../shared/

# Copy backend files
COPY backend-service/package*.json ./
RUN npm install

COPY backend-service/ ./
RUN npm run build

# Production stage
FROM node:20-alpine AS production

WORKDIR /app

COPY --from=builder /app/package*.json ./
RUN npm install --only=production

COPY --from=builder /app/dist ./dist
# The dist structure will be dist/backend-service/src/index.js because of shared folder
# and dist/shared/types.js

EXPOSE 8080

ENV NODE_ENV=production
ENV PORT=8080

# Update this path to match the tsc output structure
CMD ["node", "dist/backend-service/src/index.js"]
