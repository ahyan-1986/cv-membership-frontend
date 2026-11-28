.PHONY: run stop install build docker-build

run:
	npm run dev &
	@echo "Dev server started on http://localhost:3000"

stop:
	@lsof -ti tcp:3000 | xargs kill -9 2>/dev/null && echo "Dev server stopped" || echo "No server running on port 3000"

install:
	npm install

build:
	npm run build

# Build Docker image — env vars are injected at RUNTIME via container env vars,
# no build args needed. Set VITE_API_BASE_URL, VITE_FACEBOOK_APP_ID etc. when
# running the container (docker run -e / Kubernetes env / docker-compose env).
docker-build:
	docker build -t cv-membership-frontend:latest .
