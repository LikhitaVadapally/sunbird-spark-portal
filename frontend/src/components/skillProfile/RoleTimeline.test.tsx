import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { RoleTimeline } from './RoleTimeline';
import type { RoleChangeActor, RoleTimeline as Timeline } from '@/services/skill/roleHistory';

vi.mock('@/hooks/useAppI18n', () => ({
  useAppI18n: () => ({
    t: (k: string, p?: Record<string, unknown>) => (p ? `${k} ${JSON.stringify(p)}` : k),
    currentCode: 'en',
  }),
}));

const DAY = 86_400_000;
const T0 = Date.parse('2026-01-01T00:00:00Z');
const names: Record<string, string> = { qa: 'QA Engineer', lead: 'QA Lead', dev: 'Developer' };
const roleName = (r: string) => names[r] ?? r;
const actorLabel = (by: RoleChangeActor) => (by.kind === 'admin' ? `admin:${by.userId}` : by.kind === 'learner' ? 'you' : '');

const timeline: Timeline = {
  frameworkIds: ['fw'],
  tenures: [
    { frameworkId: 'fw', role: 'lead', from: T0 + 457 * DAY, heldBeforeHistory: false, by: { kind: 'admin', userId: 'a1' } },
    { frameworkId: 'fw', role: 'qa', from: T0, to: T0 + 457 * DAY, heldBeforeHistory: false, by: { kind: 'hrSystem' } },
  ],
};

const renderIt = (t: Timeline = timeline) =>
  render(<RoleTimeline timeline={t} roleName={roleName} actorLabel={actorLabel} />);

describe('RoleTimeline', () => {
  it('lists roles newest first by name, marking only the open one as current', () => {
    renderIt();
    const rows = screen.getAllByTestId('role-timeline-tenure');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('QA Lead');
    expect(rows[0]).toHaveTextContent('skillProfile.roleHistory.current');
    expect(rows[0]).toHaveTextContent('skillProfile.roleHistory.present');
    expect(rows[1]).toHaveTextContent('QA Engineer');
    expect(rows[1]).not.toHaveTextContent('skillProfile.roleHistory.current');
  });

  it('shows how long a past role was held, in years and months', () => {
    renderIt();
    const past = screen.getAllByTestId('role-timeline-tenure')[1];
    expect(past).toHaveTextContent('skillProfile.roleHistory.years {"count":1}');
    expect(past).toHaveTextContent('skillProfile.roleHistory.months {"count":3}');
  });

  it('says who assigned each role, and omits the line when unknown', () => {
    renderIt({
      ...timeline,
      tenures: [{ frameworkId: 'fw', role: 'qa', from: T0, heldBeforeHistory: true, by: { kind: 'unknown' } }],
    });
    const row = screen.getByTestId('role-timeline-tenure');
    expect(row).toHaveTextContent('skillProfile.roleHistory.heldBefore');
    expect(row).not.toHaveTextContent('assignedBy');
    // the start is not known, so no duration is claimed
    expect(row).not.toHaveTextContent('skillProfile.roleHistory.days');
  });

  it('names the admin on a role they assigned', () => {
    renderIt();
    expect(screen.getAllByTestId('role-timeline-tenure')[0]).toHaveTextContent('admin:a1');
  });

  it('shows no target-role (goal) changes', () => {
    renderIt();
    expect(screen.queryByTestId('role-timeline-goals-toggle')).not.toBeInTheDocument();
  });

  it('says so when no role was ever assigned', () => {
    renderIt({ tenures: [], frameworkIds: [] });
    expect(screen.getByTestId('role-timeline-no-role')).toBeInTheDocument();
  });
});
