import type { ChannelResponse } from '@/wire/in/channelResponse';
import type { ConfigResponse } from '@/wire/in/configResponse';
import type { EditionResponse, EditionsListResponse } from '@/wire/in/editionResponse';
import type { GenerationStatusResponse } from '@/wire/in/generationStatusResponse';
import type { LoginResponse } from '@/wire/in/loginResponse';

export interface ServerClient {
  // Public
  getChannels(signal?: AbortSignal): Promise<ChannelResponse[]>;
  getEditions(channelId: string, signal?: AbortSignal): Promise<EditionsListResponse>;
  getEdition(channelId: string, editionNumber: number, signal?: AbortSignal): Promise<EditionResponse>;

  // Admin auth
  adminLogin(password: string, signal?: AbortSignal): Promise<LoginResponse>;
  adminLogout(signal?: AbortSignal): Promise<void>;

  // Admin config
  getConfig(signal?: AbortSignal): Promise<ConfigResponse>;
  saveConfig(data: { slackToken?: string; anthropicKey?: string }, signal?: AbortSignal): Promise<ConfigResponse>;

  // Admin channels
  getAdminChannels(signal?: AbortSignal): Promise<ChannelResponse[]>;
  addChannel(data: { channelNameOrId: string; promptHints?: string }, signal?: AbortSignal): Promise<ChannelResponse>;
  updateChannel(channelId: string, data: { promptHints: string }, signal?: AbortSignal): Promise<ChannelResponse>;
  deleteChannel(channelId: string, signal?: AbortSignal): Promise<void>;

  // Admin generation
  triggerGeneration(channelId: string, signal?: AbortSignal): Promise<void>;
  getGenerationStatus(channelId: string, signal?: AbortSignal): Promise<GenerationStatusResponse>;

  // Admin database
  exportDatabase(signal?: AbortSignal): Promise<Blob>;
  importDatabase(data: unknown[], signal?: AbortSignal): Promise<{ imported: number }>;
}
