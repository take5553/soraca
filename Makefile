.PHONY: setup dev deploy run test lint fmt

setup: ## 依存パッケージと pre-commit フック（gitleaks・Biome）を入れる
	npm install
	@command -v pre-commit >/dev/null && pre-commit install || echo "pre-commit が未インストールです（brew install pre-commit gitleaks）"

dev: ## 新アプリを http://localhost:5173 で起動（Worker と D1 もローカルで動く）。先にローカルの D1 へマイグレーションを当てる
	npm run db:migrate
	npm run dev

deploy: ## ビルドして Cloudflare にデプロイ（初回は npx wrangler login が要る）
	npm run deploy

run: ## 旧アプリを http://localhost:8000 で起動（作り直しが終わるまで使う）
	npm run legacy

test: ## 新アプリ（Vitest）と旧アプリのテスト
	npm test
	npm run test:legacy

lint: ## Biome は npx で実行（Mac / Linux それぞれのキャッシュに入るので共存できる）。型チェックも行う
	npm run lint
	npx tsc -b

fmt:
	npm run fmt
