import type { ConfigResponse } from '@/wire';
import type { Config } from '@/models';

export function wireToConfig(wire: ConfigResponse): Config {
  return {
    slackTokenSet: wire.slack_token_set,
    anthropicKeySet: wire.anthropic_key_set,
    updatedAt: wire.updated_at,
  };
}
