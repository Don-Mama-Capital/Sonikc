# App Sonikc (Next.js), image de production (phase 6, lot 6.1). Construite depuis la racine du dépôt :
#   docker build -t sonikc-app .
# Aucune variable secrète n'entre dans l'image : elles sont données au démarrage par l'hébergeur.
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
# Le build vérifie la configuration : valeurs factices, jamais utilisées à l'exécution.
RUN NEXT_OUTPUT=standalone NEXT_TELEMETRY_DISABLED=1 \
    APP_SECRET=build-only-secret-not-used-at-runtime-000 DATABASE_URL=postgres://unused@127.0.0.1:1/unused \
    ALLOW_LOCAL_DRIVERS=1 npm run build

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
USER node
EXPOSE 3000
CMD ["node", "server.js"]
