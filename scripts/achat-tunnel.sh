#!/usr/bin/env bash
# Achat de test et essai libre (docs/recette.md) : adresse https publique et temporaire vers le port local PORT (3200 par défaut).
# Services gratuits et sans compte, essayés dans l'ordre : tunnel Cloudflare (3 essais espacés), puis localhost.run,
# puis Pinggy (60 minutes, plus que la durée d'ouverture de la boutique). Écrit PUBLIC_URL dans $GITHUB_ENV.
set -u
LOG="${RUNNER_TEMP:-/tmp}/tunnel.log"
CLOUDFLARED="${CLOUDFLARED:-cloudflared}"
PORT="${PORT:-3200}"
service=cloudflare

wait_url() { # $1 = motif de l'adresse ; $2 = secondes
  for _ in $(seq 1 "$2"); do
    url=$(grep -oE "$1" "$LOG" | head -1)
    [ -n "$url" ] && return 0
    sleep 1
  done
  return 1
}

for n in 1 2 3; do
  : > "$LOG"
  nohup "$CLOUDFLARED" tunnel --no-autoupdate --url http://localhost:$PORT >> "$LOG" 2>&1 &
  pid=$!
  if wait_url 'https://[a-z0-9-]+\.trycloudflare\.com' 45; then break; fi
  echo "Tunnel Cloudflare, essai $n : refusé ($(grep -oE 'status [0-9]+' "$LOG" | head -1))."
  kill "$pid" 2>/dev/null; url=""
  sleep $((n * 20))
done

if [ -z "${url:-}" ]; then
  service=localhost.run
  : > "$LOG"
  nohup ssh -o StrictHostKeyChecking=no -o ServerAliveInterval=30 -o ExitOnForwardFailure=yes \
    -R 80:localhost:$PORT nokey@localhost.run >> "$LOG" 2>&1 &
  wait_url 'https://[a-z0-9]+\.lhr\.life' 45 || { echo "localhost.run : pas d'adresse."; url=""; }
fi

if [ -z "${url:-}" ]; then
  service=pinggy
  : > "$LOG"
  nohup ssh -p 443 -o StrictHostKeyChecking=no -o ServerAliveInterval=30 -R0:localhost:$PORT a.pinggy.io >> "$LOG" 2>&1 &
  wait_url 'https://[a-z0-9-]+\.a\.free\.pinggy\.link' 45 || { echo "Pinggy : pas d'adresse."; url=""; }
fi

if [ -z "${url:-}" ]; then
  tail -20 "$LOG"
  echo "::error::Aucune adresse publique temporaire disponible (3 services essayés). Relance plus tard."
  exit 1
fi
echo "PUBLIC_URL=$url" >> "$GITHUB_ENV"
echo "TUNNEL_SERVICE=$service" >> "$GITHUB_ENV"
echo "Adresse : $url"
