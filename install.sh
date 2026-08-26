#!/usr/bin/env bash
set -euo pipefail

# ── Colours ───────────────────────────────────────────────────────────────────
RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
CYAN='\033[0;36m'; BOLD='\033[1m'; RESET='\033[0m'

info()    { echo -e "${CYAN}▸${RESET} $*"; }
success() { echo -e "${GREEN}✓${RESET} $*"; }
warn()    { echo -e "${YELLOW}⚠${RESET} $*"; }
error()   { echo -e "${RED}✗${RESET} $*" >&2; exit 1; }
header()  { echo -e "\n${BOLD}$*${RESET}"; }

# ── Banner ────────────────────────────────────────────────────────────────────
echo -e "${BOLD}"
echo "  Dante Controller — installer"
echo -e "${RESET}"

# ── Must run from repo root ───────────────────────────────────────────────────
[[ -f backend/main.py ]] || error "Run this script from the dante-controller repo root."

INSTALL_DIR="$(pwd)"
CURRENT_USER="$(whoami)"

# ── Confirm install dir and user ─────────────────────────────────────────────
header "Configuration"
echo    "  Directory : $INSTALL_DIR"
echo    "  User      : $CURRENT_USER"
echo
read -rp "  Continue? [Y/n] " confirm
[[ "${confirm:-Y}" =~ ^[Yy]$ ]] || { echo "Aborted."; exit 0; }

# ── Check dependencies ────────────────────────────────────────────────────────
header "Checking dependencies"

if ! command -v git &>/dev/null; then
    if command -v apt-get &>/dev/null; then
        info "git not found — installing..."
        sudo apt-get install -y git
    else
        error "git is required. Install it and re-run."
    fi
fi
success "git $(git --version | awk '{print $3}')"

if ! command -v python3 &>/dev/null; then
    error "Python 3 is required but not found. Install it and re-run."
fi

if ! python3 -m pip --version &>/dev/null; then
    if command -v apt-get &>/dev/null; then
        info "pip not found — installing python3-pip..."
        sudo apt-get install -y python3-pip
    else
        error "pip is required but not installed. Run: sudo apt-get install python3-pip"
    fi
fi

PY_VERSION=$(python3 -c 'import sys; print(f"{sys.version_info.major}.{sys.version_info.minor}")')
PY_MAJOR=$(echo "$PY_VERSION" | cut -d. -f1)
PY_MINOR=$(echo "$PY_VERSION" | cut -d. -f2)

if [[ "$PY_MAJOR" -lt 3 || ("$PY_MAJOR" -eq 3 && "$PY_MINOR" -lt 11) ]]; then
    error "Python 3.11+ is required (found $PY_VERSION)."
fi
success "Python $PY_VERSION"

# ── Check / install Node ──────────────────────────────────────────────────────
if ! command -v node &>/dev/null; then
    warn "Node.js not found — attempting to install via NodeSource..."
    if command -v apt-get &>/dev/null; then
        curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
        sudo apt-get install -y nodejs
    else
        error "Node.js is required but not installed. Install Node 18+ and re-run."
    fi
fi

NODE_VERSION=$(node --version)
success "Node $NODE_VERSION"

# ── Python deps ───────────────────────────────────────────────────────────────
header "Installing Python dependencies"

# Detect if we're in a venv or on a system Python that needs --break-system-packages
if python3 -c "import sys; sys.exit(0 if sys.prefix != sys.base_prefix else 1)" 2>/dev/null; then
    info "Virtual environment detected"
    pip install -q -r backend/requirements.txt
else
    # Check if --break-system-packages is needed (Pi OS / Debian externally-managed)
    if python3 -m pip install --dry-run -q -r backend/requirements.txt 2>&1 \
        | grep -q "externally-managed"; then
        info "System Python detected — using --break-system-packages"
        python3 -m pip install -q -r backend/requirements.txt --break-system-packages
    else
        python3 -m pip install -q -r backend/requirements.txt
    fi
fi
success "Python dependencies installed"

# ── Frontend ──────────────────────────────────────────────────────────────────
header "Building frontend"

info "Installing npm packages..."
npm install --prefix client --silent

info "Building..."
npm run build --prefix client --silent
success "Frontend built"

# ── systemd service ───────────────────────────────────────────────────────────
header "Setting up systemd service"

SERVICE_FILE=/etc/systemd/system/dante-controller.service

if [[ ! -d /etc/systemd/system ]]; then
    warn "systemd not found — skipping service setup."
    warn "Start manually with: python3 -m uvicorn backend.main:app --host 0.0.0.0 --port 3000"
else
    sudo tee "$SERVICE_FILE" > /dev/null << EOF
[Unit]
Description=Dante Controller
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=$CURRENT_USER
WorkingDirectory=$INSTALL_DIR
ExecStart=python3 -m uvicorn backend.main:app --host 0.0.0.0 --port 3000
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

    sudo systemctl daemon-reload
    sudo systemctl enable dante-controller
    if sudo systemctl restart dante-controller; then
        success "Service installed and started"
    else
        warn "Service installed but failed to start. Check logs with: journalctl -u dante-controller -n 50"
    fi
fi

# ── Done ──────────────────────────────────────────────────────────────────────
echo
echo -e "${GREEN}${BOLD}All done!${RESET}"
echo

IP=$(hostname -I 2>/dev/null | awk '{print $1}')
HOST="${IP:-$(hostname).local}"
echo -e "  Open ${CYAN}http://${HOST}:3000${RESET} in your browser."
echo
