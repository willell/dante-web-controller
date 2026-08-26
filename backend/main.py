from __future__ import annotations

import asyncio
import time
import traceback
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from netaudio.dante.browser import DanteBrowser
from netaudio.dante.const import SERVICE_CMC
from netaudio.dante.device import DanteDevice
from netaudio.dante.device_operations import DanteDeviceOperations

# ── Device cache ──────────────────────────────────────────────────────────────

_devices: dict[str, DanteDevice] = {}
_last_discovery: float = 0.0
DISCOVERY_TTL = 30.0        # seconds before a forced re-scan
DISCOVERY_TIMEOUT = 5.0     # mDNS browse window (seconds)

_discovery_lock = asyncio.Lock()


def _extract_mdns_metadata(device: DanteDevice) -> None:
    """Pull fields that browser.py skips from the already-collected mDNS service TXT records."""
    for service in (device.services or {}).values():
        props = service.get("properties", {})
        if not device.manufacturer and "mf" in props:
            device.manufacturer = props["mf"]
        if not device.firmware_version and "router_vers" in props:
            device.firmware_version = props["router_vers"]
        if not device.software_version and "server_vers" in props and service.get("type") == SERVICE_CMC:
            device.software_version = props["server_vers"]


async def _populate_device(device: DanteDevice) -> None:
    _extract_mdns_metadata(device)
    try:
        # Fetches the real Dante device name via ARC (device.name may be empty from mDNS alone)
        await device.get_controls()
    except Exception:
        pass
    try:
        await device.get_rx_channels()
        await device.get_tx_channels()
    except Exception:
        pass
    try:
        await device.get_clocking_status()
    except Exception:
        pass


async def run_discovery(timeout: float = DISCOVERY_TIMEOUT) -> dict[str, DanteDevice]:
    global _devices, _last_discovery
    async with _discovery_lock:
        browser = DanteBrowser(mdns_timeout=timeout)
        devices = await browser.get_devices()
        await asyncio.gather(*[_populate_device(d) for d in devices.values()], return_exceptions=True)
        _devices = devices
        _last_discovery = time.monotonic()
    return _devices


async def get_devices(force: bool = False) -> dict[str, DanteDevice]:
    age = time.monotonic() - _last_discovery
    if force or not _devices or age > DISCOVERY_TTL:
        await run_discovery()
    return _devices


# ── Serialisation ─────────────────────────────────────────────────────────────

def _channel_to_dict(ch) -> dict:
    d: dict = {"number": ch.number, "name": ch.name}
    if ch.friendly_name:
        d["friendly_name"] = ch.friendly_name
    if ch.status_text:
        d["status_text"] = ch.status_text
    return d


def _device_name(device: DanteDevice) -> str:
    """Return device name, falling back to server_name without the .local. suffix."""
    if device.name:
        return device.name
    if device.server_name:
        return device.server_name.rstrip(".").rsplit(".", 1)[0]
    return str(device.ipv4) if device.ipv4 else "Unknown"


# Dante ARC subscription status codes (reverse-engineered from the protocol).
# These supplement netaudio's SUBSCRIPTION_STATUS_INFO which requires an
# external clean_labels.json file that is rarely present.
_DANTE_STATUS_FALLBACK: dict[int, tuple[str, str, str | None]] = {
    0x0000: ("none",          "No subscription",        None),
    0x0001: ("no_connection", "TX device not found",    "The transmitter is not reachable on this network"),
    0x0002: ("no_connection", "TX channel not found",   "The transmitter channel no longer exists"),
    0x0003: ("no_connection", "No connection",          None),
    0x0004: ("in_progress",   "Connecting",             None),
    0x0005: ("in_progress",   "Subscribing",            None),
    0x0006: ("connected",     "Connected",              None),
    0x0007: ("no_connection", "Connection failed",      None),
    0x0008: ("in_progress",   "Resolving",              None),
    0x0009: ("connected",     "Connected",              None),  # multicast / AVIO variant
}


def _subscription_to_dict(sub, device_name: str) -> dict:
    status = None
    if sub.status_code is not None:
        from netaudio.dante.const import SUBSCRIPTION_STATUS_INFO
        info = SUBSCRIPTION_STATUS_INFO.get(sub.status_code)
        if not info:
            info = _DANTE_STATUS_FALLBACK.get(sub.status_code)
        if info:
            state, label, detail = info
            status = {"code": sub.status_code, "state": state, "label": label, "detail": detail}
        else:
            status = {"code": sub.status_code, "state": "unknown", "label": f"Unknown (code {sub.status_code})", "detail": None}
    return {
        "rx_channel": sub.rx_channel_name,
        "rx_device": sub.rx_device_name or device_name,
        "tx_channel": sub.tx_channel_name,
        "tx_device": sub.tx_device_name,
        "status": status,
    }


def device_to_dict(device: DanteDevice) -> dict:
    try:
        name = _device_name(device)
        rx = {k: _channel_to_dict(v)
              for k, v in sorted(getattr(device, "rx_channels", {}).items(),
                                 key=lambda x: x[1].number)}
        tx = {k: _channel_to_dict(v)
              for k, v in sorted(getattr(device, "tx_channels", {}).items(),
                                 key=lambda x: x[1].number)}
        subs = [_subscription_to_dict(s, name) for s in getattr(device, "subscriptions", [])]

        d: dict = {
            "name": name,
            "ipv4": str(device.ipv4) if device.ipv4 else None,
            "server_name": device.server_name,
            "channels": {"receivers": rx, "transmitters": tx},
            "subscriptions": subs,
        }
        for field in ("mac_address", "sample_rate", "latency",
                      "manufacturer", "software_version", "firmware_version",
                      "clock_role", "preferred_leader", "encoding", "bit_depth"):
            val = getattr(device, field, None)
            if val is not None and val != "":
                d[field] = val
        # model: prefer human-readable name; fall back to model_id from mDNS
        model = getattr(device, "model", None) or getattr(device, "model_id", None)
        if model:
            d["model"] = model
        return d
    except Exception as exc:
        traceback.print_exc()
        return {
            "name": _device_name(device),
            "ipv4": str(device.ipv4) if device.ipv4 else None,
            "server_name": device.server_name,
            "channels": {"receivers": {}, "transmitters": {}},
            "subscriptions": [],
            "error": str(exc),
        }


# ── App lifecycle ─────────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    asyncio.create_task(run_discovery())
    yield


app = FastAPI(title="Dante Controller", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


# ── Routes ────────────────────────────────────────────────────────────────────

@app.get("/api/devices")
async def api_get_devices():
    devices = await get_devices()
    return {"devices": [device_to_dict(d) for d in devices.values()]}


@app.post("/api/refresh")
async def api_refresh():
    devices = await run_discovery()
    return {"count": len(devices), "devices": [device_to_dict(d) for d in devices.values()]}


class SubscribeRequest(BaseModel):
    device_name: str
    rx_channel_number: int
    tx_device_name: str
    tx_channel_name: str


@app.post("/api/subscribe")
async def api_subscribe(req: SubscribeRequest):
    devices = await get_devices()
    device = next((d for d in devices.values() if _device_name(d) == req.device_name), None)
    if not device:
        raise HTTPException(404, f"Device '{req.device_name}' not found. Try refreshing.")
    tx_device = next((d for d in devices.values() if _device_name(d) == req.tx_device_name), None)
    if not tx_device:
        raise HTTPException(404, f"TX device '{req.tx_device_name}' not found. Try refreshing.")
    try:
        if not device.rx_channels:
            await device.get_rx_channels()
        if not tx_device.tx_channels:
            await tx_device.get_tx_channels()
        rx_channel = next(
            (ch for ch in device.rx_channels.values() if ch.number == req.rx_channel_number), None
        )
        if not rx_channel:
            raise HTTPException(404, f"RX channel {req.rx_channel_number} not found on '{req.device_name}'")
        tx_channel = next(
            (ch for ch in tx_device.tx_channels.values() if ch.name == req.tx_channel_name), None
        )
        if not tx_channel:
            raise HTTPException(404, f"TX channel '{req.tx_channel_name}' not found on '{req.tx_device_name}'")
        # ARC protocol encodes the device name in the packet — ensure it's non-empty
        if not tx_device.name:
            tx_device.name = _device_name(tx_device)
        ops = DanteDeviceOperations(device)
        await ops.add_subscription(rx_channel, tx_channel, tx_device)
        # Refresh the RX device's channel data in-cache so the next GET /api/devices is current
        await device.get_rx_channels()
        return {"ok": True}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(500, str(exc))


class UnsubscribeRequest(BaseModel):
    device_name: str
    rx_channel_number: int


@app.post("/api/unsubscribe")
async def api_unsubscribe(req: UnsubscribeRequest):
    devices = await get_devices()
    device = next((d for d in devices.values() if _device_name(d) == req.device_name), None)
    if not device:
        raise HTTPException(404, f"Device '{req.device_name}' not found. Try refreshing.")
    try:
        if not device.rx_channels:
            await device.get_rx_channels()
        rx_channel = next(
            (ch for ch in device.rx_channels.values() if ch.number == req.rx_channel_number),
            None,
        )
        if not rx_channel:
            raise HTTPException(404, f"RX channel {req.rx_channel_number} not found on '{req.device_name}'")
        ops = DanteDeviceOperations(device)
        await ops.remove_subscription(rx_channel)
        await device.get_rx_channels()
        return {"ok": True}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(500, str(exc))


# Serve built React client in production
_client_dist = Path(__file__).parent.parent / "client" / "dist"
if _client_dist.exists():
    # Static assets (JS/CSS bundles produced by Vite)
    app.mount("/assets", StaticFiles(directory=str(_client_dist / "assets")), name="assets")

    # SPA fallback: any non-API path serves index.html so React Router handles it
    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str) -> FileResponse:
        return FileResponse(str(_client_dist / "index.html"))
