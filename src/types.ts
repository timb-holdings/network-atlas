// Mirrors internal/core and internal/store. Keep in step with the Go structs.

export interface Prov { module: string; rev: number }

export interface Entity {
  id: string;
  kind: string;
  module: string;
  name: string;
  owner?: string;
  unit?: string;
  status?: string;
  notes?: string;
  fields?: Record<string, unknown>;
  prov?: Record<string, Prov>;
}

export interface Ext { entityId: string; module: string; body: unknown }
export interface Link { id: string; from: string; to: string; rel: string; module: string; attrs?: Record<string, unknown> }
export interface Alias { module: string; sourceId: string; entityId: string }
export interface Acceptance { ref: string; module: string; entityId?: string; owner: string; reason: string; expires: string; title?: string; sev?: string; date?: string }
export interface ListValue { value: string; as?: string }

export interface Client {
  format: string;
  name: string;
  entities: Entity[];
  ext: Ext[];
  links: Link[];
  aliases: Alias[];
  acceptances: Acceptance[];
  lists: Record<string, ListValue[]>;
  settings: Record<string, unknown>;
  counters: Record<string, number>;
}

export interface SpineKind { kind: string; name: string; plural: string; prefix: string; canonical: string[] }
export interface Relation { rel: string; name: string; from: string[] | null; to: string[] | null }
export interface Manifest { id: string; name: string; version: number; findingRef: string; kinds: string[] | null; extends: string[] | null; relations: string[] | null; registerExt: string }

export interface Location { id: string; kind: 'folder' | 'postgres'; name: string; path?: string; host?: string; region?: string; synced?: boolean }
export interface ClientRef { location: string; key: string; name: string; where: string; conflictOf?: string }
export interface DiskProtection { known: boolean; encrypted: boolean; note: string }
export interface Head { rev: number; updated: string; seal: string; records: number; drift?: boolean }
export interface Revision { rev: number; date: string; by?: string; note?: string; changes: string[]; total: number; seal: string; prev?: string; kept: boolean; signer?: string; sig?: string; signedBy?: string }
export interface TrustedKey { name: string; pub: string }

export interface Info { modules: Manifest[]; spine: SpineKind[]; relations: Relation[]; last: ClientRef | null; user: string }
export interface Opened { ref: ClientRef; head: Head; client: string }
export interface ImportResult { summary: string[]; client: string; matches?: string[] }
export interface VerifyResult { ok: boolean; broken: number; message: string }

/** one client as a module sees it, for a view across clients */
export interface PortfolioEntry { ref: ClientRef; register?: string; rev: number; updated: string; error?: string }
