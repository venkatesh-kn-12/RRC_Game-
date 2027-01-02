FROM node:22-bookworm-slim AS base
WORKDIR /opt/apex
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json index.html adapter.html mock.html vite.config.ts ./
COPY extension/adapter.example.js extension/adapter.example.d.ts ./extension/
COPY sim sim
COPY shared shared
COPY server server
COPY src src
COPY public public
COPY assets assets
RUN npm run build
FROM base AS training
COPY training training
ENV APEX_CONTAINER=1 PYTHONDONTWRITEBYTECODE=1
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-venv && python3 -m venv /opt/gym
RUN /opt/gym/bin/pip install --no-cache-dir --no-deps --index-url https://download.pytorch.org/whl/cpu 'torch==2.10.0+cpu'
RUN /opt/gym/bin/pip install --no-cache-dir -r training/requirements.txt
USER node
EXPOSE 8787
CMD ["/opt/gym/bin/python","training/service.py"]
FROM base AS game
ENV NODE_ENV=production HOST=0.0.0.0
USER node
EXPOSE 4173
CMD ["node","--import","tsx","server/play.ts"]
