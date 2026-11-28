.PHONY: setup run test lint fmt

setup: ## 依存を入れる（pre-commit があればフックも入れる）
	npm install
	@command -v pre-commit >/dev/null && pre-commit install || echo "pre-commit 未インストール: secret 検出は CI で実行されます"

run: ## http://localhost:8000 で起動
	npm start

test:
	npm test

lint:
	npm run lint

fmt:
	npm run fmt
