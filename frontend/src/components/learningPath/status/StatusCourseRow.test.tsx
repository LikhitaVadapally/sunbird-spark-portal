import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StatusCourseRow } from './StatusCourseRow';
import type { LPCourseNode } from '../../../types/learningPathTypes';

vi.mock('@/hooks/useAppI18n', () => ({
  useAppI18n: () => ({ t: (key: string) => key }),
}));

const course: LPCourseNode = {
  identifier: 'course_1',
  name: 'Course 1',
  leafNodesCount: 1,
  leafIds: ['leaf_1'],
  skills: [],
  skillCodes: [],
  isAssessmentCourse: false,
};
const progress = { pct: 0, completed: 0, total: 1, status: 'notStarted' as const };

describe('StatusCourseRow', () => {
  it('labels a skipped course as optional', () => {
    render(<StatusCourseRow course={course} progress={{ ...progress, optional: true }} />);
    expect(screen.getByText('learningPath.optional')).toBeInTheDocument();
  });

  it('shows no label for a required course', () => {
    render(<StatusCourseRow course={course} progress={{ ...progress, optional: false }} />);
    expect(screen.queryByText('learningPath.optional')).not.toBeInTheDocument();
  });
});
