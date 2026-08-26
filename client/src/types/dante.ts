export interface NetChannel {
  number: number;
  name: string;
  friendly_name?: string;
  status_text?: string;
}

export interface NetSubscriptionStatus {
  code: number;
  state: string;   // "connected" | "none" | "unresolved" | "no_connection" | ...
  label: string;
  detail?: string | null;
}

export interface NetSubscription {
  rx_channel: string;
  rx_device: string;
  tx_channel: string | null;
  tx_device: string | null;
  status: NetSubscriptionStatus | null;
}

export interface NetDevice {
  name: string;
  ipv4: string | null;
  server_name: string;
  mac_address?: string;
  sample_rate?: number;
  latency?: number;
  model_id?: string;
  model?: string;
  manufacturer?: string;
  software_version?: string;
  firmware_version?: string;
  clock_role?: string;
  preferred_leader?: boolean;
  encoding?: number;
  bit_depth?: number;
  error?: string;
  channels: {
    receivers: Record<string, NetChannel>;
    transmitters: Record<string, NetChannel>;
  };
  subscriptions: NetSubscription[];
}
