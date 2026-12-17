import { useParams, useNavigate, useLocation, Navigate } from 'react-router-dom';
import { useAppI18n } from '@/hooks/useAppI18n';
import { useLearningPath } from '@/hooks/useLearningPath';
import { usePermissions } from '@/hooks/usePermission';
import useImpression from '@/hooks/useImpression';
import PageLoader from '@/components/common/PageLoader';
import { usePathSkills } from '@/hooks/usePathSkills';
import { usePathAssessmentResults } from '@/hooks/usePathAssessmentResults';
import { LearningPathOverview } from './LearningPathOverview';
import { LearningPathPlayerView } from './LearningPathPlayerView';
import { AssessmentScreen, CompletionScreen, LevelScreen } from './LearningPathScreens';
import { LearningPathStatusView } from './LearningPathStatusView';
import { isCourseLocked } from '@/services/learningPath/learningPathProgress';

const LearningPathPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { pathId, contextId, levelId, courseId, contentId } = useParams<{
    pathId: string;
    contextId?: string;
    levelId?: string;
    courseId?: string;
    contentId?: string;
  }>();
  const { t } = useAppI18n();
  const { isAuthenticated } = usePermissions();

  useImpression({
    type: 'view',
    pageid: 'learning-path-detail',
    env: 'course',
    object: { id: pathId ?? '', type: 'Learning Path' },
  });

  const lp = useLearningPath(pathId, contextId);
  const { model, pathSummary, enrollment } = lp;

  // Computed once for the whole page so the overview card and every level card agree, and the
  // profile is fetched once rather than per level.
  const pathSkills = usePathSkills(model, lp.summaryByCollectionId, pathSummary);

  const results = usePathAssessmentResults(pathId, lp);

  const basePath = contextId ? `/learning-path/${pathId}/batch/${contextId}` : `/learning-path/${pathId}`;
  const goOverview = () => navigate(basePath);
  const goLevel = (id: string) => navigate(`${basePath}/level/${id}`);
  const goPrior = () => navigate(`${basePath}/prior`);
  const goOutcome = () => navigate(`${basePath}/outcome`);

  // Opens the Learning Path's own player screen (design's `bPlayer`) - no
  // Units/Lessons sidebar, no separate course-level enrolment gate.
  const openCourse = (openCourseId: string, openContentId: string) => {
    if (!openContentId) return;
    navigate(`${basePath}/course/${openCourseId}/content/${openContentId}`);
  };

  if (lp.isLoading) return <PageLoader />;
  if (lp.isError || !model.identifier) {
    return <PageLoader error={t('somethingWentWrong')} onRetry={() => window.location.reload()} />;
  }

  if (courseId && contentId) {
    // The rows don't link to a locked course, but a saved or hand-typed URL still could.
    if (enrollment.isEnrolled && isCourseLocked(model, courseId, lp.summaryByCollectionId, pathSummary)) {
      return <Navigate to={basePath} replace />;
    }
    return (
      <LearningPathPlayerView
        lp={lp}
        courseId={courseId}
        contentId={contentId}
        onBackToPath={goOverview}
        onOpenLevel={goLevel}
        onOpenPrior={goPrior}
        onOpenOutcome={goOutcome}
        onNavigateContent={openCourse}
        pathSkills={pathSkills}
      />
    );
  }

  // The prior/outcome/complete/status screens are the last part of the URL.
  const screen = location.pathname.split('/').pop();

  if (screen === 'prior' && model.priorAssessment) {
    return (
      <AssessmentScreen
        variant="prior"
        lp={lp}
        bestScore={results.prior}
        pathLink={basePath}
        onOpenCourse={openCourse}
        onBack={goOverview}
      />
    );
  }

  if (screen === 'outcome') {
    return (
      <AssessmentScreen
        variant="outcome"
        lp={lp}
        bestScore={results.outcome}
        pathLink={basePath}
        onOpenCourse={openCourse}
        onBack={goOverview}
      />
    );
  }

  if (screen === 'complete') return <CompletionScreen lp={lp} results={results} pathSkills={pathSkills} />;
  if (screen === 'status') return <LearningPathStatusView lp={lp} pathLink={basePath} pathSkills={pathSkills} />;

  const level = model.levels.find((l) => l.identifier === levelId);
  if (level) {
    return <LevelScreen lp={lp} level={level} pathSkills={pathSkills} onOpenCourse={openCourse} onBack={goOverview} />;
  }

  return (
    <LearningPathOverview
      lp={lp}
      isAuthenticated={isAuthenticated}
      onOpenLevel={goLevel}
      onOpenPrior={goPrior}
      onOpenOutcome={goOutcome}
      onOpenCourse={openCourse}
    />
  );
};

export default LearningPathPage;
