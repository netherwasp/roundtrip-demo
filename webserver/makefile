APP      ?= webserver
REL_NAME ?= webserver
REL_VSN  ?= 1.0.0
REL_DIR   = _build/prod/rel/$(REL_NAME)
DEV_DIR   = _build/dev/rel/$(REL_NAME)

.PHONY: compile clean release dev console start stop restart attach upgrade status tar lint test auth-key-es256 auth-key-rs256

compile:
	rebar3 compile

clean:
	rebar3 clean

## Dev release — fast iteration, symlinked, no ERTS bundle
dev:
	rebar3 as dev release

## Prod release — self-contained, ships ERTS
release:
	rebar3 as prod release

## Dev shell — uses dev.sys.config
console: dev
	$(DEV_DIR)/bin/$(REL_NAME) console

## Prod foreground (for Docker/systemd)
foreground: release
	$(REL_DIR)/bin/$(REL_NAME) foreground

## Start background daemon
start: release stop
	$(REL_DIR)/bin/$(REL_NAME) daemon
	tail -f $(REL_DIR)/log/app.log

stop:
	-$(REL_DIR)/bin/$(REL_NAME) stop 2>/dev/null || true

restart:
	$(REL_DIR)/bin/$(REL_NAME) restart

attach:
	$(REL_DIR)/bin/$(REL_NAME) remote_console

status:
	$(REL_DIR)/bin/$(REL_NAME) status

## Hot upgrade
upgrade: release
	$(REL_DIR)/bin/$(REL_NAME) upgrade "$(REL_VSN)"

## Shippable tarball → scp to server and extract
tar:
	rebar3 as prod tar

## Run tests
test:
	rebar3 eunit
	rebar3 ct

## Lint / dialyzer
lint:
	rebar3 dialyzer

## Docker-friendly one-liner (foreground + stdout logs)
docker: release
	$(REL_DIR)/bin/$(REL_NAME) foreground

logs:
	tail -f $(REL_DIR)/log/app.log

logs-error:
	tail -f $(REL_DIR)/log/error.log

logs-all:
	tail -f $(REL_DIR)/log/*.log

auth-key-rs256:
	mkdir -p priv/jwks
	openssl genpkey -algorithm RSA \
		-pkeyopt rsa_keygen_bits:2048 \
		-out priv/jwks/rs256_private_key.pem
	openssl pkey -in priv/jwks/rs256_private_key.pem \
		-pubout -out priv/jwks/rs256_public_key.pem

auth-key-es256:
	mkdir -p priv/jwks
	openssl genpkey -algorithm EC \
		-pkeyopt ec_paramgen_curve:prime256v1 \
		-out priv/jwks/es256_private_key.pem
	openssl pkey \
		-in priv/jwks/es256_private_key.pem \
		-pubout \
		-out priv/jwks/es256_public_key.pem