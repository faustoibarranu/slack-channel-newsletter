import type { ServerClient } from '@/protocols';
import type { Channel } from '@/models/Channel';
import type { Config } from '@/models/Config';
import type { Edition, EditionsList } from '@/models/Edition';
import type { GenerationStatus } from '@/models/GenerationStatus';
import { wireToChannel } from '@/adapters/channel';
import { wireToConfig } from '@/adapters/config';
import { wireToEdition, wireToEditionsList } from '@/adapters/edition';
import { wireToGenerationStatus } from '@/adapters/generationStatus';

// --- Public ---

export async function listChannels(
  serverClient: ServerClient,
  signal?: AbortSignal,
): Promise<Channel[]> {
  const wire = await serverClient.getChannels(signal);
  return wire.map(wireToChannel);
}

export async function fetchEditions(
  channelId: string,
  serverClient: ServerClient,
  signal?: AbortSignal,
): Promise<EditionsList> {
  const wire = await serverClient.getEditions(channelId, signal);
  return wireToEditionsList(wire);
}

export async function fetchEdition(
  channelId: string,
  editionNumber: number,
  serverClient: ServerClient,
  signal?: AbortSignal,
): Promise<Edition> {
  const wire = await serverClient.getEdition(channelId, editionNumber, signal);
  return wireToEdition(wire);
}

// --- Admin auth ---

export async function adminLogin(
  password: string,
  serverClient: ServerClient,
  signal?: AbortSignal,
): Promise<string> {
  const wire = await serverClient.adminLogin(password, signal);
  return wire.token;
}

export async function adminLogout(
  serverClient: ServerClient,
  signal?: AbortSignal,
): Promise<void> {
  return serverClient.adminLogout(signal);
}

// --- Admin config ---

export async function fetchConfig(
  serverClient: ServerClient,
  signal?: AbortSignal,
): Promise<Config> {
  const wire = await serverClient.getConfig(signal);
  return wireToConfig(wire);
}

export async function saveConfig(
  data: { slackToken?: string; anthropicKey?: string },
  serverClient: ServerClient,
  signal?: AbortSignal,
): Promise<Config> {
  const wire = await serverClient.saveConfig(data, signal);
  return wireToConfig(wire);
}

// --- Admin channels ---

export async function listAdminChannels(
  serverClient: ServerClient,
  signal?: AbortSignal,
): Promise<Channel[]> {
  const wire = await serverClient.getAdminChannels(signal);
  return wire.map(wireToChannel);
}

export async function addChannel(
  data: { channelNameOrId: string; promptHints?: string },
  serverClient: ServerClient,
  signal?: AbortSignal,
): Promise<Channel> {
  const wire = await serverClient.addChannel(data, signal);
  return wireToChannel(wire);
}

export async function updateChannel(
  channelId: string,
  data: { promptHints: string },
  serverClient: ServerClient,
  signal?: AbortSignal,
): Promise<Channel> {
  const wire = await serverClient.updateChannel(channelId, data, signal);
  return wireToChannel(wire);
}

export async function deleteChannel(
  channelId: string,
  serverClient: ServerClient,
  signal?: AbortSignal,
): Promise<void> {
  return serverClient.deleteChannel(channelId, signal);
}

// --- Admin database ---

export async function exportDatabase(
  serverClient: ServerClient,
  signal?: AbortSignal,
): Promise<Blob> {
  return serverClient.exportDatabase(signal);
}

export async function importDatabase(
  data: unknown[],
  serverClient: ServerClient,
  signal?: AbortSignal,
): Promise<{ imported: number }> {
  return serverClient.importDatabase(data, signal);
}

// --- Admin generation ---

export async function triggerGeneration(
  channelId: string,
  serverClient: ServerClient,
  signal?: AbortSignal,
): Promise<void> {
  return serverClient.triggerGeneration(channelId, signal);
}

export async function fetchGenerationStatus(
  channelId: string,
  serverClient: ServerClient,
  signal?: AbortSignal,
): Promise<GenerationStatus> {
  const wire = await serverClient.getGenerationStatus(channelId, signal);
  return wireToGenerationStatus(wire);
}
