-include .env
# GITEA TUNNELLING
.PHONY: tunnel tunnel-pass kill

tunnel:
	@printf "Enter SSH Password: "; \
	stty -echo; read PASSWORD; stty echo; \
	echo ""; \
	sshpass -p "$$PASSWORD" ssh -f $(PORT_FORWARDING) -N $(SSH_USER)@$(SSH_HOST)
	@echo "SSH tunnel started in background."

tunnel-pass:
	@sshpass -p '$(PASS)' ssh -f $(PORT_FORWARDING) -N $(SSH_USER)@$(SSH_HOST)
	@echo "SSH tunnel started in background."

kill:
	@pkill -f "3400:127.0.0.1:3400" && echo "Tunnel stopped." || echo "No active tunnel found."


# FOR DEPLOYMENT
.PHONY: server wasm frontend build-start clean-start clean clean-wasm clean-frontend clean-server compress-dist deploy

server:
	cd webserver && make start

WASM_DIR := wasm

wasm:
	@echo ">> Building $(WASM_DIR) package..."
	cd $(WASM_DIR) && wasm-pack build --target web --out-dir ../frontend/src/assets/$(WASM_DIR) && cd ..
	@rm -f frontend/src/assets/$(WASM_DIR)/.gitignore
	@echo ">> Pre-compressing wasm/js assets..."
	@for f in $$(find frontend/src/assets/$(WASM_DIR) -type f \( -name '*.wasm' -o -name '*.js' \)); do \
		echo "   compressing $$f"; \
		gzip -9 -k -f "$$f"; \
		if command -v brotli >/dev/null 2>&1; then \
			brotli -q 11 -f "$$f" -o "$$f.br"; \
		fi; \
	done
	@echo ">> Done: frontend/src/assets/$(WASM_DIR)/"

frontend:
	cd frontend && ng build --configuration production --base-href / --deploy-url /fms/ --output-path ../webserver/priv/fms

# ---- DEPLOYING COMPRESSED BUILD ----
FRONTEND_DIST      := webserver/priv/frontend
COMPRESS_JOBS := $(shell sysctl -n hw.ncpu 2>/dev/null || nproc)

# Pre-compress whatever is already in the dist folder (no rebuild)
compress-dist:
	@echo ">> Pre-compressing $(FRONTEND_DIST)..."
	@find $(FRONTEND_DIST) -type f \( -name '*.js' -o -name '*.css' -o -name '*.wasm' -o -name '*.html' -o -name '*.svg' -o -name '*.json' \) -print0 \
	| xargs -0 -n1 -P $(COMPRESS_JOBS) sh -c '\
		gzip -9 -k -f "$$1"; \
		if command -v brotli >/dev/null 2>&1; then brotli -q 11 -f "$$1" -o "$$1.br"; fi' _
	@echo ">> Done."

# Build Angular, then pre-compress the output
deploy:
	@$(MAKE) wasm
	cd frontend && ng build --configuration production --base-href / --deploy-url /fms/ --output-path ../$(FRONTEND_DIST)
	@$(MAKE) compress-dist


# for building

build-start: wasm frontend server

clean-start: clean build-start

clean: clean-wasm clean-frontend clean-server

clean-wasm:
	@echo ">> Cleaning wasm build artifacts..."
	cd $(WASM_DIR) && cargo clean
	rm -rf frontend/src/assets/$(WASM_DIR)

clean-frontend:
	@echo ">> Cleaning frontend build output..."
	rm -rf webserver/src/priv

clean-server:
	@echo ">> Cleaning server build (_build)..."
	cd webserver && rm -rf _build
	cd authentication_center && rm -rf _build
	cd car_plan && rm -rf _build
	cd geb && rm -rf _build
