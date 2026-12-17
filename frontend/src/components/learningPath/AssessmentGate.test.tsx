import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AssessmentGate } from './AssessmentGate';
import type { LPCourseNode } from '@/types/learningPathTypes';

vi.mock('@/hooks/useAppI18n', () => ({
  useAppI18n: () => ({ t: (key: string) => key }),
}));

const assessment: LPCourseNode = {
  identifier: 'course_assess',
  name: 'LP-Assess-Course',
  leafNodesCount: 1,
  leafIds: ['qs_1'],
  skills: ['Python Programming'], skillCodes: [],
  isAssessmentCourse: true,
};

describe('AssessmentGate', () => {
  describe('variant="prior"', () => {
    it('shows the prior sub-label and policy note', () => {
      render(
        <AssessmentGate
          variant="prior"
          assessment={assessment}
          policy="Fixed"
          allSkills={['Python Programming']}
          onStart={vi.fn()}
          onBack={vi.fn()}
        />,
      );
      expect(screen.getByText('learningPath.priorAssessmentSub')).toBeInTheDocument();
      expect(screen.getByText('learningPath.beforeThePathOpens')).toBeInTheDocument();
      expect(screen.getByText('learningPath.policyNoteStrict')).toBeInTheDocument();
    });

    // The first course stays locked until the prior assessment is done, so there is nothing to skip to.
    it('offers only Start and Back, under every policy', () => {
      for (const policy of ['Fixed', 'Diagnostic', 'PriorLearning'] as const) {
        const { unmount } = render(
          <AssessmentGate
            variant="prior"
            assessment={assessment}
            policy={policy}
            allSkills={[]}
            onStart={vi.fn()}
            onBack={vi.fn()}
          />,
        );
        expect(screen.getAllByRole('button')).toHaveLength(2);
        unmount();
      }
    });
  });

  describe('variant="outcome"', () => {
    it('shows the outcome sub-label and note', () => {
      render(
        <AssessmentGate
          variant="outcome"
          assessment={assessment}
          allSkills={['Python Programming']}
          onStart={vi.fn()}
          onBack={vi.fn()}
        />,
      );
      expect(screen.getByText('learningPath.outcomeAssessmentSub')).toBeInTheDocument();
      expect(screen.getByText('learningPath.beforeTheFinalAssessment')).toBeInTheDocument();
      expect(screen.getByText('learningPath.outcomeAssessmentNote')).toBeInTheDocument();
    });
  });

  it('renders score and attempts when known', () => {
    render(
      <AssessmentGate
        variant="prior"
        assessment={assessment}
        policy="Fixed"
        allSkills={[]}
        bestScore={{ score: 8, maxScore: 10, attemptCount: 2 }}
        onStart={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    expect(screen.getByText('8/10')).toBeInTheDocument();
    expect(screen.getByTestId('assessment-gate-attempts')).toHaveTextContent('2');
  });

  it('shows — for score and attempts when bestScore is absent', () => {
    render(
      <AssessmentGate
        variant="prior"
        assessment={assessment}
        policy="Fixed"
        allSkills={[]}
        onStart={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    expect(screen.getByTestId('assessment-gate-attempts')).toHaveTextContent('—');
  });

  it('shows — for attempts when the score is known but the attempt count is not', () => {
    render(
      <AssessmentGate
        variant="prior"
        assessment={assessment}
        policy="Fixed"
        allSkills={[]}
        bestScore={{ score: 8, maxScore: 10 }}
        onStart={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    expect(screen.getByText('8/10')).toBeInTheDocument();
    expect(screen.getByTestId('assessment-gate-attempts')).toHaveTextContent('—');
  });

  it('has a back-to-path link that fires onBack', () => {
    const onBack = vi.fn();
    render(
      <AssessmentGate
        variant="prior"
        assessment={assessment}
        policy="Fixed"
        allSkills={[]}
        onStart={vi.fn()}
        onBack={onBack}
      />,
    );
    fireEvent.click(screen.getByText(/learningPath\.backToPath/));
    expect(onBack).toHaveBeenCalled();
  });

  it('lists all scoped skills and the question count', () => {
    render(
      <AssessmentGate
        variant="prior"
        assessment={assessment}
        questionCount={5}
        policy="Fixed"
        allSkills={['Python Programming', 'JavaScript']}
        onStart={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    expect(screen.getByText('Python Programming')).toBeInTheDocument();
    expect(screen.getByText('JavaScript')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
  });
});
