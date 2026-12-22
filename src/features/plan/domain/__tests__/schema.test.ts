import { projectInputSchema, taskInputSchema } from '../schema';

const messages = (r: { success: boolean; error?: { issues: { message: string }[] } }) =>
  r.error?.issues.map((i) => i.message) ?? [];

describe('taskInputSchema', () => {
  it('needs only a title, filling sensible defaults', () => {
    expect(taskInputSchema.parse({ title: '  Buy milk ' })).toEqual({
      title: 'Buy milk',
      description: null,
      due_date: null,
      due_time: null,
      priority: 0,
      project_id: null,
      recurrence: null,
    });
  });

  it.each([
    [{ title: '   ' }, 'Give it a title.'],
    [{ title: 'x'.repeat(201) }, 'Keep the title under 200 characters.'],
    [{ title: 'a', due_date: '2026-02-30' }, 'Pick a valid date.'],
    [{ title: 'a', due_date: '2026-12-16', due_time: '25:00' }, 'Pick a valid time.'],
    [{ title: 'a', due_time: '09:00' }, 'Pick a date before a time.'],
    [
      { title: 'a', recurrence: { kind: 'daily', interval: 1 } },
      'A repeating task needs a due date.',
    ],
    [
      {
        title: 'a',
        due_date: '2026-12-16',
        recurrence: { kind: 'weekly', interval: 1, weekdays: [] },
      },
      'Pick at least one day.',
    ],
  ])('rejects %j', (input, message) => {
    expect(messages(taskInputSchema.safeParse(input))).toContain(message);
  });

  it('turns an empty description into null', () => {
    expect(taskInputSchema.parse({ title: 'a', description: '  ' }).description).toBeNull();
  });
});

describe('projectInputSchema', () => {
  it('rejects a target date before the start date', () => {
    const r = projectInputSchema.safeParse({
      name: 'Move',
      start_date: '2026-12-20',
      target_date: '2026-12-01',
    });
    expect(messages(r)).toContain('The target date must be on or after the start date.');
  });

  it('defaults to active', () => {
    expect(projectInputSchema.parse({ name: 'Move' }).status).toBe('active');
  });
});
