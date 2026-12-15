import { getClient, type ApiResponse } from '../../lib/http-client';
import { FRAMEWORK_STATUS } from '../CompetencyFrameworkService';
import { decodeEntities } from '../../utils/htmlEntities';
import type { FrameworkReadResponse } from './skillTree';

export interface FrameworkOption {
  id: string;
  name: string;
}

interface FrameworkSearchWire {
  count?: number;
  CompetencyFramework?: Array<{ identifier?: string; name?: string }>;
  result?: { count?: number; CompetencyFramework?: Array<{ identifier?: string; name?: string }> };
}

/** One page of the picker: enough to scroll, small enough that a big org isn't loaded up front. */
export const FRAMEWORK_PAGE = 50;

/**
 * The org's Live competency frameworks a learner can take target roles from, matching `query`.
 * The same composite search the admin tab uses (`CompetencyFrameworkService.list`), Live only and
 * searched on the server, so an org with many frameworks never has to load them all.
 */
export async function searchLearnerFrameworks(channel: string, query: string): Promise<FrameworkOption[]> {
  const res: ApiResponse<FrameworkSearchWire> = await getClient().post('/composite/v1/search', {
    request: {
      filters: { objectType: ['CompetencyFramework'], status: [FRAMEWORK_STATUS.live], channel: [channel] },
      fields: ['identifier', 'name'],
      limit: FRAMEWORK_PAGE,
      offset: 0,
      query: query.trim(),
      sort_by: { name: 'asc' },
    },
  });
  const rows = res.data?.CompetencyFramework ?? res.data?.result?.CompetencyFramework ?? [];
  return rows
    .filter((f): f is { identifier: string; name?: string } => Boolean(f.identifier))
    .map((f) => ({ id: f.identifier, name: f.name ? decodeEntities(f.name) : f.identifier }));
}

/** A framework's display name from its `/competency-framework/v3/read`, enveloped or not. */
export function frameworkNameOf(body: FrameworkReadResponse | undefined): string | undefined {
  const name = body?.framework?.name ?? body?.result?.framework?.name;
  return name ? decodeEntities(name) : undefined;
}
