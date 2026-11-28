# ── Stage 1: Build ─────────────────────────────────────────────────────────────
FROM node:22-alpine AS builder

WORKDIR /app

# Copy dependency manifests first for better layer caching
COPY package.json package-lock.json ./
RUN npm ci

# Copy source
COPY . .

RUN npm run build

# ── Stage 2: Serve ─────────────────────────────────────────────────────────────
FROM nginx:1.27-alpine AS runner

# Remove default nginx config
RUN rm /etc/nginx/conf.d/default.conf

# Add our SPA + API proxy config
COPY nginx.conf /etc/nginx/conf.d/app.conf

# Copy compiled assets from builder
COPY --from=builder /app/dist /usr/share/nginx/html

# Generate /config.js at container startup from environment variables.
# This lets the same image work in any environment without rebuilding.
RUN printf '#!/bin/sh\n\
cat > /usr/share/nginx/html/config.js <<EOF\n\
window.__LLK_ENV__ = {\n\
  VITE_API_BASE_URL: "${VITE_API_BASE_URL:-}",\n\
  VITE_FACEBOOK_APP_ID: "${VITE_FACEBOOK_APP_ID:-}",\n\
  VITE_GOOGLE_CLIENT_ID: "${VITE_GOOGLE_CLIENT_ID:-}",\n\
  VITE_WS_ENABLED: "${VITE_WS_ENABLED:-}",\n\
};\n\
EOF\n\
echo "[LLK] Runtime config.js generated"\n\
echo "[LLK] API base URL: ${VITE_API_BASE_URL:-(not set)}"\n\
FB="${VITE_FACEBOOK_APP_ID:-}"\n\
if [ -n "$FB" ]; then\n\
  echo "[LLK] Facebook App ID: $(echo $FB | cut -c1-4)****"\n\
else\n\
  echo "[LLK] Facebook App ID: (not set)"\n\
fi\n\
GC="${VITE_GOOGLE_CLIENT_ID:-}"\n\
if [ -n "$GC" ]; then\n\
  echo "[LLK] Google Client ID: $(echo $GC | cut -c1-8)****"\n\
else\n\
  echo "[LLK] Google Client ID: (not set)"\n\
fi\n' \
  > /docker-entrypoint.d/25-llk-config.sh \
  && chmod +x /docker-entrypoint.d/25-llk-config.sh

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
