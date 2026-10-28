export const EVENT_FORMATS = [
  { value: 'talk', description: 'Single speaker presentation', emoji: '🎤' },
  { value: 'workshop', description: 'Interactive learning session', emoji: '🛠️' },
  { value: 'panel', description: 'Facilitated discussion', emoji: '👥' },
  { value: 'conference', description: 'Large-scale conference', emoji: '🏛️' },
  { value: 'hangout', description: 'Casual social gathering', emoji: '☕' },
  { value: 'meeting', description: 'Formal meeting', emoji: '📎' },
  { value: 'external_speaker', description: 'Event with external speaker', emoji: '🌐' },
  { value: 'newsletter', description: 'Newsletter content creation', emoji: '📰' },
  { value: 'social_media_campaign', description: 'Social media campaign', emoji: '📣' },
  { value: 'coding_project', description: 'Open-source or internal coding project', emoji: '💻' },
  { value: 'others', description: 'Other event type', emoji: '📌' },
] as const;

export type EventFormat = (typeof EVENT_FORMATS)[number]['value'];

export const EVENT_FORMAT_VALUES: readonly EventFormat[] = EVENT_FORMATS.map(f => f.value);

export const FALLBACK_FORMAT_EMOJI = '📌';

export const formatEmoji: Record<string, string> = Object.fromEntries(
  EVENT_FORMATS.map(f => [f.value, f.emoji]),
);

export const formatEventFormatOptions = (): string =>
  EVENT_FORMATS.map(f => `• \`${f.value}\` - ${f.description}`).join('\n');
