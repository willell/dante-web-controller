# Dante Controller

A web-based routing matrix for Dante audio networks. Discovers devices via mDNS and controls routing through the ARC protocol — no Dante Controller software required.

**Stack:** Python / FastAPI · React 18 / Vite / TypeScript · Runs on Raspberry Pi

## Screenshots

![Dashboard](docs/screenshots/dashboard.png)
![Routing Matrix](docs/screenshots/matrix.png)
![Devices](docs/screenshots/devices.png)

## Features

- **mDNS discovery** — automatically finds all Dante devices on the local network
- **Routing matrix** — visual TX × RX grid with one-click subscribe and unsubscribe
- **Device info** — model, manufacturer, sample rate, latency, clock role, and firmware versions
- **Live status** — subscription status per channel with human-readable error labels
- **Pi-native** — designed to run headlessly on a Raspberry Pi 4 as a systemd service
- **Dark mode** — follows system preference

## Architecture

```
React + Vite  ──  REST /api/*  ──  FastAPI + uvicorn (port 3000)
                                        │
                                   mDNS · ARC UDP
                                        │
                                  Dante devices
```

The backend serves the built React client as static files, so a single process on port `3000` handles everything. In development, Vite runs on its own port and proxies `/api` requests to the backend.

## Requirements

| Dependency | Version | Notes |
|---|---|---|
| Python | 3.11+ | 3.13 confirmed working on Pi OS Bookworm |
| Node.js | 18+ | Only needed to build the frontend |
| netaudio | 0.2.4+ | Dante mDNS discovery and ARC protocol |
| fastapi | 0.110+ | |
| uvicorn | 0.27+ | |

## Installation

**Quick install (Raspberry Pi / Linux)**

```bash
sudo apt-get install -y git
git clone https://github.com/willell/dante-web-controller.git
cd dante-web-controller
./install.sh
```

The script installs Python and Node dependencies, builds the frontend, creates a systemd service, and prints the URL when done.

---

**Manual installation**

**1. Clone the repository**

```bash
git clone https://github.com/willell/dante-web-controller.git
cd dante-web-controller
```

**2. Install Python dependencies**

```bash
# On Raspberry Pi OS (system Python)
python3 -m pip install -r backend/requirements.txt --break-system-packages

# On macOS / Linux with a venv
python3 -m venv .venv && source .venv/bin/activate
pip install -r backend/requirements.txt
```

**3. Install and build the frontend**

```bash
npm run install:client
npm run build
```

## Running

**Production** — serves the built React client and API from a single process:

```bash
npm start
# or directly:
python3 -m uvicorn backend.main:app --host 0.0.0.0 --port 3000
```

**Development** — FastAPI with hot-reload + Vite dev server, concurrently:

```bash
npm run dev
```

## Deploying to Raspberry Pi

Build the frontend on your dev machine, then sync to the Pi:

```bash
npm run build
rsync -av client/dist/ pi@dante-controller.local:~/dante-controller/client/dist/
rsync -av backend/    pi@dante-controller.local:~/dante-controller/backend/
```

### Run as a systemd service

```bash
sudo tee /etc/systemd/system/dante-controller.service > /dev/null << 'EOF'
[Unit]
Description=Dante Controller
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=YOUR_USER
WorkingDirectory=/home/YOUR_USER/dante-controller
ExecStart=python3 -m uvicorn backend.main:app --host 0.0.0.0 --port 3000
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now dante-controller
```

Replace `YOUR_USER` with your Pi username (e.g. `jrpadmin`).

## Troubleshooting

**No devices appear** — make sure your Dante devices are on the same Layer 2 network as the Pi. mDNS does not cross routed network boundaries. Dante firmware 4.0+ is required.

**Subscription shows "TX device not found"** — click the cell to unsubscribe, then click again to resubscribe. This can happen if a subscription was created before the device's Dante name was fully resolved.

**Device metadata shows dashes** — some fields require the device to respond to ARC queries. Hit Rescan to retry. Devices that don't implement the full ARC protocol may not expose this data.

## License

MIT. Built with [netaudio](https://pypi.org/project/netaudio/) for Dante device discovery and ARC protocol communication.
