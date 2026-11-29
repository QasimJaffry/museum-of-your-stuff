import { NetworkError, QuotaError, RefusedError, ValidationError } from '../../src/core/errors';
import type { Prompt } from '../../src/core/voices';

import { DEFAULT_OBSERVE_MODEL, DEFAULT_WRITE_MODEL, type Env } from './env';

export interface ChatRequest {
  model: string;
  prompt: Prompt;
  /** A data URL (data:image/jpeg;base64,...) for vision calls. */
  imageDataUrl?: string;
  maxTokens: number;
}

/** One hosted model service. Returns the model's text reply. */
export interface ModelProvider {
  readonly name: string;
  readonly observeModel: string;
  readonly writeModel: string;
  chat(request: ChatRequest): Promise<string>;
}

function messages({ prompt, imageDataUrl }: ChatRequest): unknown[] {
  return [
    { role: 'system', content: prompt.system },
    {
      role: 'user',
      content: imageDataUrl
        ? [
            { type: 'text', text: prompt.user },
            { type: 'image_url', image_url: { url: imageDataUrl } },
          ]
        : prompt.user,
    },
  ];
}

const QUOTA = /quota|neuron|rate.?limit|capacity|too many requests|\b429\b|allocation/i;
const SAFETY = /safety|content.?(policy|filter)|moderation|blocked/i;

/** Reads the text out of the reply shapes in use: Workers AI, OpenAI-style, or a bare object. */
export function replyText(reply: unknown): string {
  // Reasoning models may think aloud first; braces in the thinking would derail the JSON reader.
  return readText(reply)
    .replace(/<think>[\s\S]*?<\/think>/g, '')
    .trim();
}

function readText(reply: unknown): string {
  if (typeof reply === 'string') return reply;
  if (typeof reply !== 'object' || reply === null) throw new ValidationError('Empty reply.');
  const record = reply as Record<string, unknown>;
  if (typeof record.response === 'string') return record.response;
  if (typeof record.response === 'object' && record.response !== null) {
    return JSON.stringify(record.response);
  }
  const choices = record.choices;
  if (Array.isArray(choices)) {
    const first = choices[0] as
      { message?: { content?: unknown }; finish_reason?: unknown } | undefined;
    if (first?.finish_reason === 'content_filter') throw new RefusedError('unsafe');
    const content = first?.message?.content;
    if (typeof content === 'string') return content;
  }
  throw new ValidationError('The reply had no text.');
}

function workersAi(env: Env): ModelProvider {
  const ai = env.AI;
  if (!ai) throw new Error('The AI binding is not configured.');
  return {
    name: 'workers-ai',
    observeModel: env.OBSERVE_MODEL ?? DEFAULT_OBSERVE_MODEL,
    writeModel: env.WRITE_MODEL ?? DEFAULT_WRITE_MODEL,
    async chat(request) {
      let reply: unknown;
      try {
        reply = await ai.run(request.model, {
          messages: messages(request),
          max_tokens: request.maxTokens,
          temperature: request.imageDataUrl ? 0.1 : 0.8,
          chat_template_kwargs: { enable_thinking: false },
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (QUOTA.test(message)) throw new QuotaError('provider');
        if (SAFETY.test(message)) throw new RefusedError('unsafe');
        throw new NetworkError(`workers-ai: ${message.slice(0, 120)}`);
      }
      return replyText(reply);
    },
  };
}

function openAiCompatible(env: Env, fetcher: typeof fetch): ModelProvider {
  const baseUrl = env.PROVIDER_BASE_URL?.replace(/\/+$/, '');
  const key = env.PROVIDER_API_KEY;
  if (!baseUrl || !key || !env.OBSERVE_MODEL || !env.WRITE_MODEL) {
    throw new Error(
      'openai-compatible needs PROVIDER_BASE_URL, PROVIDER_API_KEY, OBSERVE_MODEL and WRITE_MODEL.',
    );
  }
  return {
    name: 'openai-compatible',
    observeModel: env.OBSERVE_MODEL,
    writeModel: env.WRITE_MODEL,
    async chat(request) {
      let response: Response;
      try {
        response = await fetcher(`${baseUrl}/chat/completions`, {
          method: 'POST',
          headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
          body: JSON.stringify({
            model: request.model,
            messages: messages(request),
            max_tokens: request.maxTokens,
            temperature: request.imageDataUrl ? 0.1 : 0.8,
          }),
        });
      } catch {
        throw new NetworkError('openai-compatible: request failed');
      }
      if (response.status === 429 || response.status === 402) throw new QuotaError('provider');
      if (!response.ok) {
        const body = await response.text().catch(() => '');
        if (SAFETY.test(body)) throw new RefusedError('unsafe');
        throw new NetworkError(`openai-compatible: ${response.status}`);
      }
      return replyText(await response.json());
    },
  };
}

export function providerFor(env: Env, fetcher: typeof fetch = fetch): ModelProvider {
  return env.LABEL_PROVIDER === 'openai-compatible'
    ? openAiCompatible(env, fetcher)
    : workersAi(env);
}
