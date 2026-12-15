# Short names for the pnpm scripts and Docker commands. `make` lists them.

.DEFAULT_GOAL := help

COMPOSE := docker compose

.PHONY: help
help: ## List the targets
	@awk 'BEGIN { FS = ":.*## " } /^[a-z0-9-]+:.*## / { printf "  %-16s %s\n", $$1, $$2 }' $(MAKEFILE_LIST)

.PHONY: install
install: ## Install dependencies
	pnpm install

.PHONY: dev
dev: ## Start the dev servers
	pnpm dev

.PHONY: build
build: ## Build all workspaces
	pnpm build

.PHONY: fix
fix: ## Fix formatting and lint problems
	pnpm lint:fix
	pnpm format

.PHONY: lint
lint: ## Lint all workspaces
	pnpm lint

.PHONY: typecheck
typecheck: ## Type-check all workspaces
	pnpm typecheck

.PHONY: test
test: ## Run the unit tests
	pnpm test

.PHONY: e2e-install
e2e-install: ## Download the Playwright browsers (once)
	pnpm --filter @devkit/web e2e:install

.PHONY: e2e
e2e: ## Run the e2e tests
	pnpm e2e

.PHONY: check
check: ## Run what CI runs, except e2e
	pnpm format:check
	pnpm readme --check
	pnpm lint
	pnpm typecheck
	pnpm test
	pnpm build

.PHONY: docker-dev
docker-dev: ## Start the dev server in Docker, with hot reload
	$(COMPOSE) up --build --watch web

.PHONY: docker-preview
docker-preview: ## Build and serve the production image
	$(COMPOSE) up --build preview

.PHONY: docker-down
docker-down: ## Stop and remove the containers
	$(COMPOSE) --profile preview down
