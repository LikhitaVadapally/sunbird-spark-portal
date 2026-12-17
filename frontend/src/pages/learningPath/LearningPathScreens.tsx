import { Navigate } from 'react-router-dom';
import { useAppI18n } from '@/hooks/useAppI18n';
import type { useLearningPath } from '@/hooks/useLearningPath';
import type { usePathSkills } from '@/hooks/usePathSkills';
import { useQuestionCount } from '@/hooks/useQuestionCount';
import { AssessmentGate } from '@/components/learningPath/AssessmentGate';
import { LevelDetailView } from '@/components/learningPath/LevelDetailView';
import { PathCompletionView } from '@/components/learningPath/PathCompletionView';
import type { ScoreRow } from '@/components/learningPath/ScoreRows';
import type { LPAssessmentInfo } from '@/services/learningPath';
import type { LPCourseNode } from '@/types/learningPathTypes';

type LearningPathState = ReturnType<typeof useLearningPath>;
type PathSkills = ReturnType<typeof usePathSkills>;
type OpenCourse = (courseId: string, contentId: string) => void;

const NO_IDS: string[] = [];

interface AssessmentScreenProps {
  variant: 'prior' | 'outcome';
  lp: LearningPathState;
  bestScore: LPAssessmentInfo | null;
  pathLink: string;
  onOpenCourse: OpenCourse;
  onBack: () => void;
}

/**
 * The prior or outcome assessment's own screen. The path's rows don't link here until the learner
 * can take it (joined, and for the outcome unlocked), but a hand-typed URL still could, so that
 * goes back to the path.
 */
export function AssessmentScreen({ variant, lp, bestScore, pathLink, onOpenCourse, onBack }: Readonly<AssessmentScreenProps>) {
  const { model, policy, enrollment, outcomeState } = lp;
  const isPrior = variant === 'prior';
  const assessment = isPrior ? model.priorAssessment : model.outcomeAssessment;
  const canTake = isPrior ? enrollment.isEnrolled : outcomeState.unlocked;
  const questionCount = useQuestionCount(assessment?.leafIds ?? NO_IDS);

  if (!assessment || !canTake) return <Navigate to={pathLink} replace />;
  return (
    <div className="flex-1 min-w-0 mx-auto max-w-[85rem] px-6 py-7">
      <AssessmentGate
        variant={variant}
        assessment={assessment}
        questionCount={questionCount}
        policy={isPrior ? policy : undefined}
        allSkills={model.allSkills}
        bestScore={bestScore}
        onStart={() => onOpenCourse(assessment.identifier, assessment.leafIds[0] ?? '')}
        onBack={onBack}
      />
    </div>
  );
}

function scoreRowOf(assessment: LPCourseNode, sub: string, result: LPAssessmentInfo | null): ScoreRow {
  if (!result) return { name: assessment.name, sub, score: '—', pct: 0 };
  const { score, maxScore } = result;
  return {
    name: assessment.name,
    sub,
    score: `${score}/${maxScore}`,
    pct: maxScore > 0 ? Math.round((score / maxScore) * 100) : 0,
  };
}

interface CompletionScreenProps {
  lp: LearningPathState;
  results: { prior: LPAssessmentInfo | null; outcome: LPAssessmentInfo | null };
  pathSkills: PathSkills;
}

/** The finished path's summary: assessment scores and the skills now held. */
export function CompletionScreen({ lp, results, pathSkills }: Readonly<CompletionScreenProps>) {
  const { t } = useAppI18n();
  const { model, pathSummary } = lp;
  const scores: ScoreRow[] = [];
  if (model.priorAssessment) {
    scores.push(scoreRowOf(model.priorAssessment, t('learningPath.priorAssessmentSub'), results.prior));
  }
  if (model.outcomeAssessment) {
    scores.push(scoreRowOf(model.outcomeAssessment, t('learningPath.outcomeAssessmentSub'), results.outcome));
  }
  return (
    <div className="flex-1 min-w-0 px-6 py-7">
      <PathCompletionView
        pathTitle={model.name}
        levelCount={model.levels.length}
        scores={scores}
        skills={(pathSkills.summary?.skills ?? []).filter((s) => s.state === 'held').map((s) => pathSkills.name(s.code))}
        hasCertificate={(pathSummary?.issuedCertificates?.length ?? 0) > 0}
      />
    </div>
  );
}

interface LevelScreenProps {
  lp: LearningPathState;
  level: LearningPathState['model']['levels'][number];
  pathSkills: PathSkills;
  onOpenCourse: OpenCourse;
  onBack: () => void;
}

/** One level's courses and skills. */
export function LevelScreen({ lp, level, pathSkills, onOpenCourse, onBack }: Readonly<LevelScreenProps>) {
  const index = lp.model.levels.indexOf(level);
  const { isEnrolled } = lp.enrollment;
  return (
    <div className="flex-1 min-w-0 mx-auto max-w-[85rem] px-6 py-7">
      <LevelDetailView
        level={level}
        levelNumber={index + 1}
        progress={lp.levelProgress[index] ?? { pct: 0, completed: 0, total: 0, doneCourses: 0 }}
        status={lp.levelStatuses[index] ?? 'locked'}
        summaryByCollectionId={lp.summaryByCollectionId}
        pathSummary={lp.pathSummary}
        isEnrolled={isEnrolled}
        stateOf={isEnrolled ? pathSkills.stateOf : undefined}
        skillName={pathSkills.name}
        onBack={onBack}
        onOpenCourse={onOpenCourse}
      />
    </div>
  );
}
