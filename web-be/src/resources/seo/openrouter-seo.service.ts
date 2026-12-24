import { BadGatewayException, BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type SeoSuggestion = { seoTitle: string; seoDescription: string };

@Injectable()
export class OpenRouterSeoService {
  constructor(private readonly config: ConfigService) {}

  async generate(titleInput: string, contentInput: string): Promise<SeoSuggestion> {
    const title = String(titleInput || '').trim();
    const content = this.extractText(String(contentInput || '')).trim();
    if (!title) throw new BadRequestException('Title is required to generate SEO metadata.');
    if (!content) throw new BadRequestException('Content is required to generate SEO metadata.');
    if (title.length > 200) throw new BadRequestException('Title must be at most 200 characters.');
    if (content.length > 100000) throw new BadRequestException('Content must be at most 100000 characters.');

    const apiKey = String(this.config.get<string>('OPENROUTER_API_KEY') || '').trim();
    const configuredBaseUrl = String(this.config.get<string>('OPENROUTER_API_URL') || 'https://openrouter.ai/api/v1').trim().replace(/\/+$/, '');
    // Correct the former api.openrouter.ai/v1 value in already provisioned env files.
    const baseUrl = configuredBaseUrl.replace(/^https:\/\/api\.openrouter\.ai\/v1$/i, 'https://openrouter.ai/api/v1');
    const configuredModel = String(this.config.get<string>('OPENROUTER_API_MODEL') || '').trim();
    // Keep the short value already used in local env files working while OpenRouter's
    // canonical model identifier remains explicit in the request.
    const model = configuredModel === 'gpt-4o-mini' ? 'openai/gpt-4o-mini' : configuredModel;
    if (!apiKey || !model) throw new ServiceUnavailableException('SEO generation is not configured.');

    let response: Response;
    try {
      response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          temperature: 0.4,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content: 'You write accurate SEO metadata for a CMS page or article. Use the same language as the source. Do not invent facts or keywords. Return only a JSON object with string properties seoTitle and seoDescription. Keep seoTitle at or below 60 characters where practical and never above 200 characters. Keep seoDescription around 140–160 characters where practical and never above 300 characters. Make both clear, specific, and useful in search results.',
            },
            { role: 'user', content: JSON.stringify({ title, content }) },
          ],
        }),
        signal: AbortSignal.timeout(30000),
      });
    } catch {
      throw new BadGatewayException('Could not reach the SEO provider. Please try again.');
    }
    if (!response.ok) {
      // Avoid returning provider response bodies, which may contain sensitive request details.
      throw new BadGatewayException(`SEO provider request failed (${response.status}). Please try again.`);
    }

    let payload: any;
    try {
      payload = await response.json();
    } catch {
      throw new BadGatewayException('SEO provider returned an invalid response.');
    }
    const raw = payload?.choices?.[0]?.message?.content;
    let result: any;
    try {
      result = typeof raw === 'string' ? JSON.parse(raw) : raw;
    } catch {
      throw new BadGatewayException('SEO provider returned invalid SEO metadata.');
    }
    const seoTitle = typeof result?.seoTitle === 'string' ? result.seoTitle.trim() : '';
    const seoDescription = typeof result?.seoDescription === 'string' ? result.seoDescription.trim() : '';
    if (!seoTitle || !seoDescription || seoTitle.length > 200 || seoDescription.length > 300) {
      throw new BadGatewayException('SEO provider returned metadata outside the allowed format. Please try again.');
    }
    return { seoTitle, seoDescription };
  }

  private extractText(content: string): string {
    try {
      const parsed = JSON.parse(content);
      const collect = (node: unknown): string => {
        if (!node || typeof node !== 'object') return '';
        const value = node as { type?: unknown; text?: unknown; content?: unknown };
        if (value.type === 'text') return typeof value.text === 'string' ? value.text : '';
        if (!Array.isArray(value.content)) return '';
        return value.content.map(collect).filter(Boolean).join(' ');
      };
      const text = collect(parsed);
      if (text) return text;
    } catch {
      // Older CMS content may be HTML; strip markup before sending it to the provider.
    }
    return content.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/\s+/g, ' ');
  }
}
