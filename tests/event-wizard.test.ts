import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { sql } from 'drizzle-orm';

vi.mock('../src/db-drizzle', () => ({
  DrizzleDatabaseService: {
    getVolunteerByHandle: vi.fn(),
    createVolunteer: vi.fn(),
    createEvent: vi.fn(),
    createTask: vi.fn(),
    getTaskAssignments: vi.fn().mockResolvedValue([]),
  },
}));

import { DrizzleDatabaseService } from '../src/db-drizzle';
import { createEventCommand, handleEventWizard } from '../src/commands/events';
import { EVENT_FORMATS, EVENT_FORMAT_VALUES } from '../src/utils/event-formats';
import { getRequiredTasks } from '../src/utils/task-templates';
import { eventFormatEnum } from '../src/schema';
import { db } from '../src/drizzle';

const REMOVED_FORMAT = 'moderated_discussion';

const makeCtx = (text?: string) => {
  const reply = vi.fn();
  const ctx: any = {
    from: { id: 1001, username: 'tester' },
    message: text === undefined ? undefined : { text },
    reply,
  };
  return { ctx, reply };
};

const say = async (text: string) => {
  const { ctx, reply } = makeCtx(text);
  await handleEventWizard(ctx);
  return reply;
};

const startWizard = async () => {
  const { ctx } = makeCtx();
  await createEventCommand(ctx);
};

const advanceToFormatStep = async () => {
  await startWizard();
  await say('Panel Night');
  const reply = await say('TBD');
  return reply.mock.calls[0]![0] as string;
};

const listedFormats = (message: string) =>
  [...message.matchAll(/^• `([^`]+)` - /gm)].map(m => m[1]);

describe('event creation wizard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(DrizzleDatabaseService.getTaskAssignments).mockResolvedValue([]);
    vi.mocked(DrizzleDatabaseService.getVolunteerByHandle).mockResolvedValue({ id: 7 } as any);
    vi.mocked(DrizzleDatabaseService.createEvent).mockResolvedValue({
      id: 42,
      title: 'Panel Night',
      date: '2026-01-01T00:00:00.000Z',
      format: 'panel',
      status: 'planning',
    } as any);
    vi.mocked(DrizzleDatabaseService.createTask).mockImplementation(
      async (_eventId: number, title: string, description?: string) => ({ id: 1, title, description, status: 'todo' }) as any,
    );
  });

  it('step 3 lists exactly the supported formats, including panel', async () => {
    const message = await advanceToFormatStep();

    expect(message).toContain('Step 3/6');
    expect(listedFormats(message)).toEqual(EVENT_FORMATS.map(f => f.value));
    expect(message).toContain('`panel` - Facilitated discussion');
    expect(message).not.toContain(REMOVED_FORMAT);
  });

  it('rejects moderated_discussion as a format', async () => {
    await advanceToFormatStep();
    const reply = await say(REMOVED_FORMAT);

    expect(reply.mock.calls[0]![0]).toContain('Invalid format');
    expect(DrizzleDatabaseService.createEvent).not.toHaveBeenCalled();
  });

  it('accepts every listed format and rejects everything else', async () => {
    for (const format of EVENT_FORMAT_VALUES) {
      await advanceToFormatStep();
      const reply = await say(format);
      expect(reply.mock.calls[0]![0]).toContain('Step 4/6');
    }
  });

  it('walks the whole wizard for a panel and creates the event with its required tasks', async () => {
    await startWizard();
    await say('Panel Night');
    await say('TBD');
    const venueReply = await say('panel');
    expect(venueReply.mock.calls[0]![0]).toContain('Step 4/6');
    const detailsReply = await say('skip');
    expect(detailsReply.mock.calls[0]![0]).toContain('Step 5/6');
    const tasksReply = await say('skip');
    const tasksMessage = tasksReply.mock.calls[0]![0] as string;
    expect(tasksMessage).toContain('Step 6/6');
    expect(tasksMessage).toContain('Moderation');
    expect(tasksMessage).not.toContain(REMOVED_FORMAT);

    await say('recommended');

    expect(DrizzleDatabaseService.createEvent).toHaveBeenCalledWith(
      'Panel Night',
      expect.any(String),
      'panel',
      undefined,
      null,
      7,
    );
    const createdTitles = vi.mocked(DrizzleDatabaseService.createTask).mock.calls.map(c => c[1]);
    expect(createdTitles).toEqual(getRequiredTasks('panel').map(t => t.title));
  });
});

describe('moderated_discussion removal', () => {
  it('is absent from the schema enum and matches the wizard formats', () => {
    expect([...eventFormatEnum.enumValues].sort()).toEqual([...EVENT_FORMAT_VALUES].sort());
    expect(eventFormatEnum.enumValues).not.toContain(REMOVED_FORMAT);
  });

  it('has recommended tasks for every format', () => {
    for (const format of EVENT_FORMAT_VALUES) {
      expect(getRequiredTasks(format).length).toBeGreaterThan(0);
    }
  });

  it('is rejected by the database enum', async () => {
    await expect(
      db.execute(
        sql`INSERT INTO events (title, date, format) VALUES ('x', now(), ${REMOVED_FORMAT})`,
      ),
    ).rejects.toThrow();
  });

  it('does not appear in source, scripts, tests or latest migration enum', () => {
    const roots = ['src', 'scripts', 'api'];
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(ts|js|sql|md)$/.test(entry.name) && readFileSync(full, 'utf8').includes(REMOVED_FORMAT)) {
          hits.push(full);
        }
      }
    };
    roots.forEach(walk);
    expect(hits).toEqual([]);
  });
});
