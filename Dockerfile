FROM node:22-bookworm-slim AS base
WORKDIR /opt/apex
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json index.html adapter.html mock.html vite.config.ts ./
COPY extension/adapter.example.js extension/adapter.example.d.ts ./extension/
COPY sim sim
COPY server server
COPY src src
COPY public public
COPY training training
RUN npm run build
FROM base AS training
ENV APEX_CONTAINER=1 PYTHONDONTWRITEBYTECODE=1
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-venv && python3 -m venv /opt/gym && /opt/gym/bin/pip install --no-cache-dir -r training/requirements.txt
USER node
EXPOSE 8787
CMD ["/opt/gym/bin/python","training/service.py"]
FROM base AS game
USER node
EXPOSE 4173
CMD ["node","--import","tsx","server/play.ts","--lan"]
