import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from './route';

const { all, getDatabase } = vi.hoisted(() => ({ all: vi.fn(), getDatabase: vi.fn() }));
vi.mock('../../../src/prisma/db.ts', () => ({ getDatabase }));

describe('merged stores API contracts', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    const query = { select: vi.fn(), orderBy: vi.fn(), all };
    query.select.mockReturnValue(query); query.orderBy.mockReturnValue(query);
    getDatabase.mockReturnValue({ orm: { public: { Store: query } } });
  });
  it('preserves the parameterless database catalog', async () => {
    const stores = [{ storeId: 1, name: 'Catalog store', websiteUrl: null }];
    all.mockResolvedValue(stores);
    const response = await GET(new Request('http://localhost/api/stores'));
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toEqual({ stores });
  });
  it('returns a sanitized catalog database failure', async () => {
    getDatabase.mockImplementation(() => { throw new Error('private connection information'); });
    const response = await GET(new Request('http://localhost/api/stores'));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'Unable to retrieve stores' });
  });
  it('validates discovery parameters without reading the catalog', async () => {
    const response = await GET(new Request('http://localhost/api/stores?radius=1'));
    expect(response.status).toBe(400);
    expect(getDatabase).not.toHaveBeenCalled();
  });
});
