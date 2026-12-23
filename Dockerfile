# syntax=docker/dockerfile:1
# L'immagine di Dyadrr per Wayfinderr (studio §14.2): Node 22, ffmpeg 6.1.2,
# mkvtoolnix 92.0 e tini dai pacchetti di Alpine 3.22, e dovi_tool 2.3.4 dal suo
# rilascio, amd64 e arm64. Per default lancia il runner dei file job (§14.1).

# Il TypeScript si compila una volta, sulla piattaforma della build.
FROM --platform=$BUILDPLATFORM node:22-alpine3.22 AS build
WORKDIR /src
COPY package.json package-lock.json tsconfig.json ./
RUN npm ci --ignore-scripts
COPY src ./src
RUN npm run build

# dovi_tool non è nei pacchetti di Alpine: il binario statico del rilascio, per
# la piattaforma dell'immagine, con la sua licenza (MIT).
FROM --platform=$BUILDPLATFORM alpine:3.22 AS dovi-tool
ARG TARGETARCH
COPY scripts/install-dovi-tool.sh /install.sh
RUN sh /install.sh /out/bin "$TARGETARCH" /out/licenses

FROM alpine:3.22 AS runtime
# Versioni fissate con "~": la revisione di Alpine può cambiare, la versione no.
RUN apk add --no-cache 'nodejs~22' 'ffmpeg~6.1.2' 'mkvtoolnix~92.0' 'tini~0.19'
COPY --from=dovi-tool /out/bin/dovi_tool /usr/local/bin/dovi_tool
COPY --from=dovi-tool /out/licenses/LICENSE /usr/share/licenses/dovi_tool/LICENSE
WORKDIR /app
COPY package.json ./
COPY --from=build /src/dist ./dist
RUN chmod +x dist/bin.js dist/runner-bin.js dist/pairs-bin.js \
 && ln -s /app/dist/bin.js /usr/local/bin/dyadrr \
 && ln -s /app/dist/runner-bin.js /usr/local/bin/dyadrr-runner \
 && ln -s /app/dist/pairs-bin.js /usr/local/bin/dyadrr-pairs
WORKDIR /data
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["dyadrr-runner"]

# La suite (npm test) sull'immagine: gli stessi Node, ffmpeg e mkvtoolnix, più
# npm, i sorgenti e i test. Non si pubblica.
FROM runtime AS test
RUN apk add --no-cache npm
WORKDIR /test
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
CMD ["npm", "test"]
