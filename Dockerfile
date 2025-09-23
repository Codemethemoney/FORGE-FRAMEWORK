# Multi-stage Dockerfile for FORGE Framework
# Stage 1: Base dependencies
FROM node:20.18.0-alpine AS base

# Install system dependencies
RUN apk add --no-cache \
    python3 \
    make \
    g++ \
    git \
    openssh-client \
    curl \
    bash \
    libc6-compat

# Enable corepack for pnpm
RUN corepack enable && \
    corepack prepare pnpm@latest --activate

WORKDIR /app

# Copy package files
COPY package.json pnpm-lock.yaml* ./
COPY .npmrc* ./

# Stage 2: Dependencies
FROM base AS dependencies

# Install production dependencies
RUN --mount=type=cache,target=/root/.pnpm-store \
    pnpm install --frozen-lockfile --prod

# Stage 3: Build
FROM base AS builder

# Copy all dependencies
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .

# Install all dependencies (including dev)
RUN --mount=type=cache,target=/root/.pnpm-store \
    pnpm install --frozen-lockfile

# Build the application
RUN pnpm run build

# Prune dev dependencies
RUN pnpm prune --prod

# Stage 4: Production runner
FROM node:20.18.0-alpine AS runner

# Install runtime dependencies
RUN apk add --no-cache \
    bash \
    curl \
    tini

# Create non-root user
RUN addgroup -g 1001 -S forge && \
    adduser -S forge -u 1001

WORKDIR /app

# Copy production files
COPY --from=builder --chown=forge:forge /app/dist ./dist
COPY --from=builder --chown=forge:forge /app/node_modules ./node_modules
COPY --from=builder --chown=forge:forge /app/package.json ./
COPY --from=builder --chown=forge:forge /app/.env.example ./.env.example

# Set environment
ENV NODE_ENV=production \
    PORT=3000 \
    NODE_OPTIONS="--enable-source-maps --max-old-space-size=2048"

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:${PORT}/health || exit 1

# Switch to non-root user
USER forge

# Expose port
EXPOSE 3000

# Use tini to handle signals properly
ENTRYPOINT ["/sbin/tini", "--"]

# Start application
CMD ["node", "dist/apps/api/main.js"]

# Development stage (optional)
FROM base AS development

# Install all dependencies
RUN --mount=type=cache,target=/root/.pnpm-store \
    pnpm install --frozen-lockfile

# Copy source code
COPY . .

# Set development environment
ENV NODE_ENV=development

# Expose debug port
EXPOSE 3000 9229

# Start with hot reload
CMD ["pnpm", "run", "dev"]