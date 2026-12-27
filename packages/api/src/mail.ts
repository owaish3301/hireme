export type SyncStatus = "ACTIVE" | "SYNCING" | "ERROR" | "DISCONNECTED";

export interface ConnectedEmail {
  id: string;
  address: string;
  syncStatus: SyncStatus;
  lastSyncedOn: string | null;
  createdAt: string;
}

export interface ConnectedEmailsResponse {
  emails: ConnectedEmail[];
}
