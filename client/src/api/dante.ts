import type { NetDevice } from '../types/dante';

async function apiRequest<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  const json = await res.json() as T & { detail?: string };
  if (!res.ok) throw new Error((json as { detail?: string }).detail ?? `Request failed: ${res.status}`);
  return json;
}

export async function fetchDevices(): Promise<NetDevice[]> {
  const data = await apiRequest<{ devices: NetDevice[] }>('/api/devices');
  return data.devices;
}

export async function refreshDevices(): Promise<NetDevice[]> {
  const data = await apiRequest<{ count: number; devices: NetDevice[] }>('/api/refresh', { method: 'POST' });
  return data.devices;
}

export async function subscribe(
  deviceName: string,
  rxChannelNumber: number,
  txDeviceName: string,
  txChannelName: string,
): Promise<void> {
  await apiRequest('/api/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      device_name: deviceName,
      rx_channel_number: rxChannelNumber,
      tx_device_name: txDeviceName,
      tx_channel_name: txChannelName,
    }),
  });
}

export async function unsubscribe(
  deviceName: string,
  rxChannelNumber: number,
): Promise<void> {
  await apiRequest('/api/unsubscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      device_name: deviceName,
      rx_channel_number: rxChannelNumber,
    }),
  });
}
