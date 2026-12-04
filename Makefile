.PHONY: setup dev dev-admin deploy deploy-admin test lint fmt

setup: ## 依存パッケージと pre-commit フック（gitleaks・Biome）を入れる
	npm install
	@command -v pre-commit >/dev/null && pre-commit install || echo "pre-commit が未インストールです（brew install pre-commit gitleaks）"

dev: ## アプリを http://localhost:5173 で起動（Worker と D1 もローカルで動く）。先にローカルの D1 へマイグレーションを当てる
	npm run db:migrate
	npm run dev

dev-admin: ## 管理画面を http://localhost:5174 で起動（ローカルの D1 は本体と共有。Access の確認はしない）
	npm run db:migrate
	npm run dev:admin

deploy: ## ビルドして Cloudflare にデプロイし、本番の D1 にマイグレーションを当てる（初回は npx wrangler login が要る）
	npm run deploy

deploy-admin: ## 管理画面をビルドして Cloudflare にデプロイする（DB のスキーマを変えたときは先に make deploy）
	npm run deploy:admin

test: ## テスト（Vitest。Workers の実行環境で動く）
	npm test

lint: ## Biome は npx で実行（Mac / Linux それぞれのキャッシュに入るので共存できる）。型チェックも行う
	npm run lint
	npx tsc -b

fmt:
	npm run fmt
