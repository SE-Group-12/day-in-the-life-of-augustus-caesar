# Day in the Life of Augustus Caesar
#### This project is dedicated to creating an interactive conversational experience with a historical figure.
#### For this project, Augustus Caesar has been selected as the historical figure.

#### The repository contains a complete collection of project documentation and code files.

## Primary Contributors:
| Name | GitHub Account |
| --- | --- |
| Hubert Ginda | Hubadad / HubertG07 |
| Joshua Shibu | Josh-913 |
| Jude Baily | jballz64 |
| Robert Fall | RobbieFaLL |

## Local Development Setup

### Prerequisites

- Node.js 20.19 or later in the 20.x line, or 22.12 or later.
- npm (included with Node.js).

The web project has a separate client and server. Each has its own `.env` file, copied from its own `.env.example` file. Do not commit local `.env` files; both app folders' `.gitignore` files exclude them. No database or external AI provider key is needed for local chat.

### Configure the environment

Open two terminals at the repository root and copy each example once, running one block in each terminal:

```sh
cd "3 Solution/web/server"
cp .env.example .env
```

In another terminal:

```sh
cd "3 Solution/web/client"
cp .env.example .env
```

If a `.env` file already exists, edit it rather than replacing it.

The server's `.env.example` lists the server settings:

| Variable | Local default / purpose |
| --- | --- |
| `PORT` | `3001`, the API port. |
| `HOST` | `127.0.0.1`, so the API listens on this computer only. |
| `FRONTEND_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173`; browser origins allowed to call the API. |
| `API_RATE_LIMIT` | `1000` API requests per IP address in 15 minutes. |
| `CHAT_RATE_LIMIT` | `60` chat messages per IP address per minute. |
| `ADMIN_PASSWORD` | Blank disables staff API access. Set a long, private password in the server `.env` to enable the staff page at `/#admin`. |
| `VISITOR_RETENTION_DAYS` | `30`, the number of inactive days before a visitor's saved story is removed. |
| `TLS_CERT_FILE` and `TLS_KEY_FILE` | Blank uses HTTP for local development. Set both certificate and private-key paths to enable HTTPS. |
| `TRUST_PROXY` | `0` for local development. Set to the number of trusted proxies only when deployed behind a proxy. |

The client's `.env.example` contains `VITE_API_BASE_URL`, the base address of the server API. Its local default is `http://127.0.0.1:3001`; change it if the server uses a different address or port. Only put public configuration in `VITE_` variables because Vite includes them in the client bundle. Never put passwords, keys or other secrets in the client `.env`.

For ordinary local development, the example values can be used as-is. If Vite chooses a port other than `5173`, add the exact client origin (including protocol and port) to the server's `FRONTEND_ORIGINS` and restart the server. If using HTTPS, configure both TLS paths and use matching `https://` values for `FRONTEND_ORIGINS` and `VITE_API_BASE_URL`.

### Install and run

In the server terminal:

```sh
npm ci
npm run dev
```

In the client terminal:

```sh
npm ci
npm run dev
```

Open the client URL printed by Vite, normally <http://localhost:5173>. The API health check is at <http://127.0.0.1:3001/api/health>. Keep both terminals running while using the app. The server stores local conversation and progress data under `3 Solution/web/server/data`; there is no separate database setup.

To use the staff page locally, set `ADMIN_PASSWORD` in the **server** `.env` to a strong private value, restart the server, and open <http://localhost:5173/#admin>. Leave it blank if staff access is not needed.

### Optional checks

From `3 Solution/web/client`, run `npm run lint` or `npm run build` to lint or build the frontend.
