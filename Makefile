.PHONY: setup run test lint fmt

setup: ## pre-commit フック（gitleaks・Biome）を入れる。アプリ自体は依存なし
	@command -v pre-commit >/dev/null && pre-commit install || echo "pre-commit が未インストールです（brew install pre-commit gitleaks）"

run: ## http://localhost:8000 で起動
	npm start

test:
	npm test

lint: ## Biome は npx で実行（Mac / Linux それぞれのキャッシュに入るので共存できる）
	npm run lint

fmt:
	npm run fmt
