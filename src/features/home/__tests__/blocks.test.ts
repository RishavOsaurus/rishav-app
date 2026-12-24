import { BLOCKS, moveBlock, parseLayout, showBlock } from '../blocks';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemAsync: jest.fn(async () => {}) },
}));

const usual = BLOCKS.map((b) => b.id);

describe('Home layout', () => {
  it('starts with every block in the usual order, also when what was saved is broken', () => {
    for (const text of [null, '', 'not json', '{"order":3}']) {
      expect(parseLayout(text)).toEqual({ order: usual, hidden: [] });
    }
  });

  it('keeps a saved order, drops blocks that no longer exist and adds new ones at the end', () => {
    const layout = parseLayout(
      '{"order":["money","gone","today","money"],"hidden":["today","gone"]}',
    );
    expect(layout.order.slice(0, 2)).toEqual(['money', 'today']);
    expect([...layout.order].sort()).toEqual([...usual].sort());
    expect(layout.hidden).toEqual(['today']);
  });

  it('moves blocks, never past the ends, and hides and shows them', () => {
    const start = parseLayout(null);
    expect(moveBlock(start, usual[0], -1)).toBe(start);
    expect(moveBlock(start, usual[1], -1).order.slice(0, 2)).toEqual([usual[1], usual[0]]);
    const hidden = showBlock(start, 'money', false);
    expect(hidden.hidden).toEqual(['money']);
    expect(showBlock(hidden, 'money', true).hidden).toEqual([]);
  });
});
