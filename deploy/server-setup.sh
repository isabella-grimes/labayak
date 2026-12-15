#!/usr/bin/env bash
# Labayak — install (or update) everything on one Ubuntu server, with HTTPS.
#
#   bash deploy/server-setup.sh labayak.com
#
# Result:
#   https://DOMAIN                  customer site (B2C)
#   https://agents.DOMAIN           agents site (B2B)
#   https://api.DOMAIN              backend API
#   https://api.DOMAIN/dashboard    admin panel (light by default)
#   https://team.DOMAIN             Team panel (light by default; departments and their teams)
#
# Before running: point DNS A records for DOMAIN, www, agents, api and team at this
# server. Needs root, Ubuntu 22.04+, 4 GB memory or more.
# Safe to run again: it updates the code, rebuilds and restarts.
#
# Optional keys go in /root/labayak-keys.env (a template is created on first run).
set -euo pipefail

DOMAIN="${1:-}"
[ -n "$DOMAIN" ] || { echo "Usage: bash deploy/server-setup.sh yourdomain.com"; exit 1; }
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
API="$REPO/packages/api"
SF="$REPO/apps/storefront"
SECRETS=/root/.labayak-server.env
KEYS=/root/labayak-keys.env
CREDS=/root/labayak-credentials.txt
STORE_URL="https://$DOMAIN"; AGENTS_URL="https://agents.$DOMAIN"; API_URL="https://api.$DOMAIN"; TEAM_URL="https://team.$DOMAIN"
HOSTS=("$DOMAIN" "www.$DOMAIN" "agents.$DOMAIN" "api.$DOMAIN" "team.$DOMAIN")

say() { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
die() { printf '\n\033[1;31mStopped: %s\033[0m\n' "$*" >&2; exit 1; }
setenv() { # setenv FILE KEY VALUE
  local file="$1" key="$2" value="$3" tmp
  touch "$file"
  if grep -q "^${key}=" "$file"; then
    tmp="$(mktemp)"
    awk -v k="$key" -v v="$value" 'index($0, k"=")==1 {print k"="v; next} {print}' "$file" > "$tmp" && cat "$tmp" > "$file" && rm -f "$tmp"
  else
    printf '%s=%s\n' "$key" "$value" >> "$file"
  fi
}

[ "$(id -u)" = 0 ] || die "Run this as root."
MEM_MB="$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)"
[ "$MEM_MB" -ge 3500 ] || die "This server has ${MEM_MB} MB of memory. Labayak needs at least 4 GB. Resize the server, then run this again."

say "Checking DNS for ${HOSTS[*]}"
MY_IP="$(curl -4 -s --max-time 10 ifconfig.me || true)"
for h in "${HOSTS[@]}"; do
  ip="$(getent ahostsv4 "$h" | awk 'NR==1 {print $1}')"
  [ -n "$ip" ] || die "$h has no DNS record yet. Add an A record pointing to $MY_IP, wait a few minutes, then run this again."
  [ "$ip" = "$MY_IP" ] || die "$h points to $ip, but this server is $MY_IP. Fix the A record (and turn off any proxy/CDN for now), then run this again."
done

say "Installing system packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y curl git unzip ca-certificates openssl ufw caddy docker.io docker-compose-v2
systemctl enable --now docker
NODE_MAJOR="$(node -v 2>/dev/null | sed 's/^v\([0-9]*\).*/\1/' || true)"
if [ -z "$NODE_MAJOR" ] || [ "$NODE_MAJOR" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
export BUN_INSTALL=/root/.bun
export PATH="$BUN_INSTALL/bin:$PATH"
command -v bun >/dev/null || curl -fsSL https://bun.sh/install | bash
command -v bun >/dev/null || die "Bun did not install."

if ! swapon --show | grep -q .; then
  say "Adding 4 GB of swap (helps the builds on small servers)"
  fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

say "Preparing secrets"
if [ ! -f "$SECRETS" ]; then
  umask 077
  {
    echo "POSTGRES_PASSWORD=$(openssl rand -hex 16)"
    echo "JWT_SECRET=$(openssl rand -hex 32)"
    echo "COOKIE_SECRET=$(openssl rand -hex 32)"
    echo "REVALIDATE_SECRET=$(openssl rand -hex 16)"
    echo "ADMIN_PASSWORD=$(openssl rand -hex 8)"
    echo "SEED_SELLER_PASSWORD=$(openssl rand -hex 8)"
  } > "$SECRETS"
fi
# Encrypts plugin keys saved in Admin → Plugins. Added once, never changed
# (changing it would make saved plugin keys unreadable).
if ! grep -q '^PLUGIN_SECRETS_KEY=' "$SECRETS"; then
  echo "PLUGIN_SECRETS_KEY=$(openssl rand -base64 32)" >> "$SECRETS"
fi
if [ ! -f "$KEYS" ]; then
  umask 077
  cat > "$KEYS" <<'KEYS_EOF'
# Labayak keys for this server. Fill in what you have, then run server-setup.sh again.
# Hotels (LiteAPI). Empty = hotel search is off.
LITEAPI_KEY=
# Card payments (Stripe). Empty = cards are off.
STRIPE_API_KEY=
NEXT_PUBLIC_STRIPE_KEY=
STRIPE_WEBHOOK_SECRET=
# Tabby and Tamara. Empty = off.
TABBY_SECRET_KEY=
TABBY_MERCHANT_CODE=
TAMARA_API_TOKEN=
TAMARA_API_URL=
# Your bank account, shown to buyers who pay by transfer or top up a wallet.
LABAYAK_BANK_NAME=
LABAYAK_BANK_ACCOUNT_NAME=
LABAYAK_BANK_IBAN=
LABAYAK_BANK_ACCOUNT_NUMBER=
KEYS_EOF
fi
# Email (added later): give older keys files the lines too.
if ! grep -q '^SMTP_HOST=' "$KEYS"; then
  cat >> "$KEYS" <<'KEYS_EOF'
# Email (SMTP), e.g. from your email provider, Zoho, Google Workspace or Amazon SES.
# Empty = emails are only written to the server log.
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
# The address emails come from, e.g. no-reply@labayak.com
EMAIL_FROM=
KEYS_EOF
fi
set -a; . "$SECRETS"; . "$KEYS"; set +a
ADMIN_EMAIL="admin@$DOMAIN"

say "Starting Postgres and Redis (reachable from this server only)"
cd "$REPO"
# A Postgres or Redis installed directly on the server would take the ports
# Labayak's own containers need (and answer with the wrong password).
for svc in postgresql redis-server; do
  if systemctl is-active --quiet "$svc" 2>/dev/null; then
    echo "  Stopping the server's own $svc service (Labayak runs its own in Docker)."
    systemctl disable --now "$svc" >/dev/null 2>&1 || true
  fi
done
DC="docker compose -p labayak -f deploy/docker-compose.server.yml"
$DC up -d
for _ in $(seq 1 40); do
  $DC exec -T postgres pg_isready -U postgres >/dev/null 2>&1 && break
  sleep 1
done
# Port 5432 must be Labayak's container, not something else on the server.
if ss -ltnp 'sport = :5432' 2>/dev/null | grep -q . && ! ss -ltnp 'sport = :5432' 2>/dev/null | grep -q docker-proxy; then
  die "Something other than Labayak's database is using port 5432 ($(ss -ltnp 'sport = :5432' | awk 'NR>1{print $NF}' | head -1)). Stop it, then run this script again."
fi
# The database keeps the password it was first created with. If the saved
# password no longer matches (the secrets file was replaced), say how to fix it.
# (Connect to the container's own network address: inside the container,
# 127.0.0.1 is trusted without a password, so it would prove nothing.)
if ! $DC exec -T -e PGPASSWORD="$POSTGRES_PASSWORD" postgres sh -c 'psql -h "$(hostname -i | cut -d" " -f1)" -U postgres -d labayak -tAc "select 1"' >/dev/null 2>&1; then
  die "Labayak's database was created earlier with a different password than the one saved in $SECRETS.
  On a new server with no data to keep, reset it and run this script again:
    POSTGRES_PASSWORD=unused $DC down -v
  (This deletes the Labayak database on this server.)"
fi

say "Installing packages"
bun install

say "Writing backend settings"
[ -f "$API/.env" ] || cp "$API/.env.template" "$API/.env"
chmod 600 "$API/.env"
setenv "$API/.env" DATABASE_URL "postgres://postgres:${POSTGRES_PASSWORD}@127.0.0.1:5432/labayak"
setenv "$API/.env" REDIS_URL "redis://127.0.0.1:6379"
setenv "$API/.env" JWT_SECRET "$JWT_SECRET"
setenv "$API/.env" COOKIE_SECRET "$COOKIE_SECRET"
setenv "$API/.env" PLUGIN_SECRETS_KEY "$PLUGIN_SECRETS_KEY"
setenv "$API/.env" STORE_CORS "$STORE_URL,https://www.$DOMAIN,$AGENTS_URL"
setenv "$API/.env" ADMIN_CORS "$API_URL"
setenv "$API/.env" VENDOR_CORS "$TEAM_URL,$API_URL"
setenv "$API/.env" AUTH_CORS "$STORE_URL,https://www.$DOMAIN,$AGENTS_URL,$API_URL,$TEAM_URL"
setenv "$API/.env" MERCUR_BACKEND_URL "$API_URL"
setenv "$API/.env" MERCUR_VENDOR_URL "$TEAM_URL"
setenv "$API/.env" FILE_BACKEND_URL "$API_URL/static"
# Uploads live outside the build folder, which every build empties.
# Provider documents go to the private folder, which is never served publicly.
DATA=/var/lib/labayak
mkdir -p "$DATA/static" "$DATA/private"
chmod 700 "$DATA/private"
setenv "$API/.env" FILE_UPLOAD_DIR "$DATA/static"
setenv "$API/.env" FILE_PRIVATE_DIR "$DATA/private"
setenv "$API/.env" STOREFRONT_REVALIDATE_URL "http://127.0.0.1:3000"
setenv "$API/.env" STOREFRONT_REVALIDATE_SECRET "$REVALIDATE_SECRET"
# Addresses used in email links.
setenv "$API/.env" LABAYAK_STORE_URL "$STORE_URL"
setenv "$API/.env" LABAYAK_AGENTS_URL "$AGENTS_URL"
setenv "$API/.env" LABAYAK_ADMIN_URL "$API_URL/dashboard"
for k in LITEAPI_KEY STRIPE_API_KEY STRIPE_WEBHOOK_SECRET TABBY_SECRET_KEY TABBY_MERCHANT_CODE TAMARA_API_TOKEN TAMARA_API_URL LABAYAK_BANK_NAME LABAYAK_BANK_ACCOUNT_NAME LABAYAK_BANK_IBAN LABAYAK_BANK_ACCOUNT_NUMBER SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASS SMTP_SECURE EMAIL_FROM; do
  [ -n "${!k:-}" ] && setenv "$API/.env" "$k" "${!k}"
done

say "Building the admin panel, provider panel and backend (this is the slow part)"
export NODE_ENV=production MERCUR_BACKEND_URL="$API_URL" NODE_OPTIONS="--max-old-space-size=3072"
systemctl stop labayak-store labayak-agents 2>/dev/null || true   # free memory for the builds
(cd "$REPO/apps/admin" && LABAYAK_TEAM_URL="$TEAM_URL" bun run build)
# The Team panel has its own domain, so it's built for the root (/) and Caddy serves it.
(cd "$REPO/apps/vendor" && TEAM_PANEL_BASE=/ bun run build)
systemctl stop labayak-api 2>/dev/null || true
# Earlier installs kept uploads inside the build folder: save them first.
if [ -d "$API/.medusa/server/static" ] && [ ! -L "$API/.medusa/server/static" ]; then
  cp -an "$API/.medusa/server/static/." "$DATA/static/" 2>/dev/null || true
fi
(cd "$API" && bun run build)
# Caddy serves the Team panel's files itself. It runs as its own user and can't
# read inside /root, so publish a copy where it can.
TEAM_WWW=/var/www/labayak-team
rm -rf "$TEAM_WWW.new" && mkdir -p "$TEAM_WWW.new"
cp -a "$REPO/apps/vendor/dist/." "$TEAM_WWW.new/"
chmod -R a+rX "$TEAM_WWW.new"
rm -rf "$TEAM_WWW.old"; [ -d "$TEAM_WWW" ] && mv "$TEAM_WWW" "$TEAM_WWW.old"
mv "$TEAM_WWW.new" "$TEAM_WWW" && rm -rf "$TEAM_WWW.old"
# The backend serves /static from its working folder: point it at the kept uploads.
rm -rf "$API/.medusa/server/static"
ln -s "$DATA/static" "$API/.medusa/server/static"

say "Preparing the database"
cd "$API"
# Database tasks run the TypeScript sources, so run them outside production mode.
med() { env -u NODE_ENV "$@"; }
med bunx medusa db:migrate
if [ ! -f /root/.labayak-seeded ]; then
  say "Loading starter data"
  med bun run seed
  med bunx medusa user -e "$ADMIN_EMAIL" -p "$ADMIN_PASSWORD"
  touch /root/.labayak-seeded
fi
# Labayak sells services and packages, not shop products: clear Mercur's demo
# catalogue (shoes etc.) once. Provider services and packages are not products
# and are not touched. The marker stops it running again on later updates.
if [ ! -f /root/.labayak-demo-removed ]; then
  say "Removing the demo shop products"
  med bunx medusa exec ./src/scripts/remove-demo-catalog.ts 2>&1 | grep -E "Removed|removed" || true
  touch /root/.labayak-demo-removed
fi
CH_LOG="$(med bunx medusa exec ./src/scripts/setup-channels.ts 2>&1)"
B2C_KEY="$(printf '%s\n' "$CH_LOG" | grep 'B2C channel' | grep -o 'pk_[a-f0-9]*' | tail -1)"
B2B_KEY="$(printf '%s\n' "$CH_LOG" | grep 'B2B channel' | grep -o 'pk_[a-f0-9]*' | tail -1)"
[ -n "$B2C_KEY" ] && [ -n "$B2B_KEY" ] || { printf '%s\n' "$CH_LOG" | tail -20; die "Could not read the site keys (see above)."; }
med bunx medusa exec ./src/scripts/enable-payment-providers.ts >/dev/null 2>&1 || true
# Provider documents uploaded before they became private: move them out of /static.
med bunx medusa exec ./src/scripts/make-documents-private.ts 2>&1 | grep -E "made private|no longer exists" || true
cp "$API/.env" "$API/.medusa/server/.env"

say "Starting the backend"
cat > /etc/systemd/system/labayak-api.service <<UNIT
[Unit]
Description=Labayak backend (API, admin panel, provider panel)
After=network-online.target docker.service
Wants=network-online.target

[Service]
WorkingDirectory=$API/.medusa/server
Environment=NODE_ENV=production
Environment=PATH=$BUN_INSTALL/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
ExecStart=$BUN_INSTALL/bin/bunx medusa start
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable labayak-api >/dev/null 2>&1
systemctl restart labayak-api
for _ in $(seq 1 90); do
  curl -fs http://127.0.0.1:9000/health >/dev/null 2>&1 && break
  sleep 2
done
curl -fs http://127.0.0.1:9000/health >/dev/null || die "The backend did not start. See: journalctl -u labayak-api -n 80"

say "Building the customer site and the agents site"
[ -f "$SF/.env" ] || cp "$SF/.env.template" "$SF/.env"
[ -f "$SF/.env.agents" ] || cp "$SF/.env.agents.template" "$SF/.env.agents"
setenv "$SF/.env" MEDUSA_BACKEND_URL "http://127.0.0.1:9000"
setenv "$SF/.env" NEXT_PUBLIC_LABAYAK_MODE "b2c"
setenv "$SF/.env" NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY "$B2C_KEY"
setenv "$SF/.env" NEXT_PUBLIC_BASE_URL "$STORE_URL"
setenv "$SF/.env" NEXT_PUBLIC_OTHER_SITE_URL "$AGENTS_URL"
setenv "$SF/.env" REVALIDATE_SECRET "$REVALIDATE_SECRET"
[ -n "${NEXT_PUBLIC_STRIPE_KEY:-}" ] && setenv "$SF/.env" NEXT_PUBLIC_STRIPE_KEY "$NEXT_PUBLIC_STRIPE_KEY"
setenv "$SF/.env.agents" NEXT_PUBLIC_LABAYAK_MODE "b2b"
setenv "$SF/.env.agents" NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY "$B2B_KEY"
setenv "$SF/.env.agents" NEXT_PUBLIC_BASE_URL "$AGENTS_URL"
setenv "$SF/.env.agents" NEXT_PUBLIC_OTHER_SITE_URL "$STORE_URL"
(cd "$SF" && bun run build && bun run build:agents)

for site in store agents; do
  [ "$site" = store ] && cmd="start" || cmd="start:agents"
  cat > "/etc/systemd/system/labayak-$site.service" <<UNIT
[Unit]
Description=Labayak $site site
After=labayak-api.service

[Service]
WorkingDirectory=$SF
Environment=NODE_ENV=production
Environment=PATH=$BUN_INSTALL/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
ExecStart=$BUN_INSTALL/bin/bun run $cmd
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
UNIT
done
systemctl daemon-reload
systemctl enable labayak-store labayak-agents >/dev/null 2>&1
systemctl restart labayak-store labayak-agents

say "Setting up HTTPS"
cat > /etc/caddy/Caddyfile <<CADDY
# Security headers on every site: HTTPS only, no MIME sniffing, no framing
# by other sites (clickjacking), no full URLs leaked in Referer, and no
# server/framework banners.
(security) {
	header {
		Strict-Transport-Security "max-age=31536000; includeSubDomains"
		X-Content-Type-Options "nosniff"
		X-Frame-Options "SAMEORIGIN"
		Referrer-Policy "strict-origin-when-cross-origin"
		Permissions-Policy "camera=(), microphone=(), geolocation=(), interest-cohort=()"
		-Server
		-X-Powered-By
	}
}
$DOMAIN {
	import security
	encode zstd gzip
	reverse_proxy 127.0.0.1:3000
}
www.$DOMAIN {
	redir https://$DOMAIN{uri} permanent
}
agents.$DOMAIN {
	import security
	encode zstd gzip
	reverse_proxy 127.0.0.1:3001
}
api.$DOMAIN {
	import security
	# Compress responses: the panels' main script goes from ~3.5 MB to under 1 MB.
	encode zstd gzip
	# The Team panel lives on team.$DOMAIN now (before: /team, and before that
	# /seller): keep old links and bookmarks working.
	# (route keeps this order: Caddy would otherwise redirect before stripping.)
	@old_team_panel path /team /team/* /seller /seller/*
	route @old_team_panel {
		uri strip_prefix /team
		uri strip_prefix /seller
		redir * https://team.$DOMAIN{uri} 308
	}
	# Panel files have a content hash in their name, so browsers can keep them
	# until the next deploy changes the name: repeat visits load from cache.
	# ">" replaces the backend's own "max-age=0" instead of sending both.
	@panel_assets path /dashboard/assets/*
	header @panel_assets >Cache-Control "public, max-age=31536000, immutable"
	reverse_proxy 127.0.0.1:9000
}
team.$DOMAIN {
	import security
	encode zstd gzip
	# The Team panel: a built single-page app that talks to api.$DOMAIN.
	root * /var/www/labayak-team
	@hashed path /assets/*
	header @hashed Cache-Control "public, max-age=31536000, immutable"
	@page not path /assets/*
	header @page Cache-Control "no-cache"
	try_files {path} /index.html
	file_server
}
CADDY
systemctl enable caddy >/dev/null 2>&1
systemctl reload caddy || systemctl restart caddy

say "Firewall: allow only SSH and web traffic"
ufw allow OpenSSH >/dev/null
ufw allow 80/tcp >/dev/null
ufw allow 443/tcp >/dev/null
ufw --force enable >/dev/null

umask 077
cat > "$CREDS" <<TXT
Labayak on $DOMAIN

Customer site    $STORE_URL
Agents site      $AGENTS_URL
Admin panel      $API_URL/dashboard
                 $ADMIN_EMAIL / $ADMIN_PASSWORD
Team panel       $TEAM_URL
                 demo provider: seller@mercur.dev / $SEED_SELLER_PASSWORD

Keys file        $KEYS  (edit, then run server-setup.sh again)
Logs             journalctl -u labayak-api -f   (also labayak-store, labayak-agents)
TXT
echo
cat "$CREDS"
echo
echo "Saved to $CREDS. HTTPS certificates can take a minute to appear on the first run."
