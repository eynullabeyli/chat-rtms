# Frontend Dockerfile
FROM node:20-alpine AS builder

RUN npm install -g pnpm@10.26.1

WORKDIR /app

# Copy shared types first
COPY shared/ ../shared/

# Copy frontend files
COPY frontend-app/package.json frontend-app/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY frontend-app/ ./

# Accept build arguments
ARG VITE_WS_URL
ENV REACT_APP_WS_URL=$VITE_WS_URL

RUN pnpm run build

# Production stage
FROM nginx:stable-alpine

# Copy built files from builder
COPY --from=builder /app/build /usr/share/nginx/html

# Copy a basic nginx config if needed, but default is usually fine for simple apps
# EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
