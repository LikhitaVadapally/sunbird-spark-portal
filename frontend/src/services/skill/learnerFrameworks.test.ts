import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as httpClient from '../../lib/http-client';
import { frameworkNameOf, searchLearnerFrameworks } from './learnerFrameworks';

vi.mock('../../lib/http-client');

const post = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(httpClient, 'getClient').mockReturnValue({ post } as unknown as ReturnType<typeof httpClient.getClient>);
});

describe('searchLearnerFrameworks', () => {
  it("searches the org's Live frameworks on the server, by name", async () => {
    post.mockResolvedValue({ data: { CompetencyFramework: [{ identifier: 'rx', name: 'Pharmacy &amp; Labs' }, { name: 'no id' }] } });
    await expect(searchLearnerFrameworks('org1', '  pha ')).resolves.toEqual([{ id: 'rx', name: 'Pharmacy & Labs' }]);
    const [url, body] = post.mock.calls[0]!;
    expect(url).toBe('/composite/v1/search');
    expect(body.request.filters).toEqual({ objectType: ['CompetencyFramework'], status: ['Live'], channel: ['org1'] });
    expect(body.request.query).toBe('pha');
  });

  it('reads the enveloped shape and names an unnamed framework by its id', async () => {
    post.mockResolvedValue({ data: { result: { CompetencyFramework: [{ identifier: 'fw' }] } } });
    await expect(searchLearnerFrameworks('org1', '')).resolves.toEqual([{ id: 'fw', name: 'fw' }]);
  });
});

describe('frameworkNameOf', () => {
  it('reads the name from either shape, decoded', () => {
    expect(frameworkNameOf({ framework: { name: 'A &amp; B' } })).toBe('A & B');
    expect(frameworkNameOf({ result: { framework: { name: 'C' } } })).toBe('C');
    expect(frameworkNameOf(undefined)).toBeUndefined();
  });
});
