import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { useAppI18n } from "@/hooks/useAppI18n";
import { useCollectionPageData } from "@/hooks/useCollectionPageData";
import { useContentSearch } from "@/hooks/useContent";
import { useContentWithEnrichments } from "@/hooks/useContentWithEnrichments";
import { useQumlContent } from "@/hooks/useQumlContent";
import { useCollectionDetailPlayer } from "@/hooks/useCollectionDetailPlayer";
import { mapSearchContentToRelatedContentItems } from "@/services/collection";
import { useCollectionDetailSelfAssess } from "@/hooks/useCollectionDetailSelfAssess";
import userAuthInfoService from "@/services/userAuthInfoService/userAuthInfoService";
import { usePermissions } from "@/hooks/usePermission";
import { useInitialCollectionContentNavigation } from "@/hooks/useInitialCollectionContentNavigation";
import useImpression from "@/hooks/useImpression";
import { useCollectionContentArea } from "@/hooks/useCollectionContentArea";
import { buildCollectionCdata, buildObjectRollup } from "@/utils/collectionTelemetryContext";
import { useCollectionBackNavigation, useAuthRefreshOnce } from "./useCollectionBackNavigation";
import CollectionDetailLayout from "./CollectionDetailLayout";
import { TelemetryTracker } from '@/components/telemetry/TelemetryTracker';
import "./collection.css";
import { useLearnerPlayerMetadata } from "@/hooks/useLearnerPlayerMetadata";

const CollectionDetailPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { collectionId, batchId: batchIdParam, contentId } = useParams<{ collectionId: string; batchId?: string; contentId?: string }>();
  const [searchParams] = useSearchParams();
  // Present when this course was opened from within a Learning Path (see AppRoutes /learning-path/*
  // and LearningPathPage.openCourse) - routes progress writes through the Viewer Service instead
  // of the legacy content/state/update, and shows the Learning Path rail in the side panel.
  const isLearningPathContext = !!searchParams.get('lp');
  useImpression({ type: 'view', pageid: 'collection-detail', env: 'course', object: { id: collectionId || '', type: 'Course' } });
  const backTo = useCollectionBackNavigation(collectionId);
  const { isAuthenticated } = usePermissions();
  const [certificatePreviewOpen, setCertificatePreviewOpen] = useState(false);
  const [certificatePreviewUrl, setCertificatePreviewUrl] = useState("");

  const {
    collectionDataFromApi, collectionData, userProfile, enrollment,
    displayCollectionData,
    isLoading, isFetching, isError, error, refetch
  } = useCollectionPageData(collectionId, batchIdParam);

  const {
    isEnrolledInCurrentBatch,
    contentStatusMap,
    contentStateFetched,
    contentAttemptInfoMap,
    courseProgressProps,
    batches,
    batchListLoading,
    batchListError,
    firstCertPreviewUrl,
    hasCertificate,
    joinLoading,
    joinError,
    handleJoinCourse,
    effectiveBatchId,
    isBatchEnded,
    isBatchExpiringSoon,
    batchEndDateFromRead,
    isBatchUpcoming,
    batchStartDateFromRead,
    isMentorOfAnyBatchInCourse,
  } = enrollment;
  const hasBatchInRoute = !!batchIdParam;
  const [selectedBatchId, setSelectedBatchId] = useState("");

  const currentUserId = userAuthInfoService.getUserId();
  const isCreatorViewingOwnCollection =
    !!isAuthenticated &&
    !!collectionData?.createdBy &&
    !!currentUserId &&
    collectionData.createdBy === currentUserId;
  const isMentorOfCourse = isMentorOfAnyBatchInCourse;
  // Privilege to preview without enrolling is granted only to the course's own creator
  // or a batch mentor — NOT to anyone merely holding the CONTENT_CREATOR role, so content
  // creators are treated as normal learners on courses created by others.
  const contentCreatorPrivilege = isCreatorViewingOwnCollection || isMentorOfCourse;

  useAuthRefreshOnce(isAuthenticated);

  useEffect(() => {
    if (!collectionId || hasBatchInRoute || contentCreatorPrivilege) return;
    const batchId = enrollment.enrollmentForCollection?.batchId;
    if (batchId) navigate(`/collection/${collectionId}/batch/${batchId}`, { replace: true, state: location.state });
  }, [collectionId, hasBatchInRoute, contentCreatorPrivilege, enrollment.enrollmentForCollection?.batchId, navigate, location.state]);

  const isTrackable = (collectionDataFromApi?.trackable?.enabled?.toLowerCase() ?? "") === "yes";

  const upcomingBatchBlocked = isTrackable && !contentCreatorPrivilege && hasBatchInRoute && isEnrolledInCurrentBatch && isBatchUpcoming;
  const contentBlocked = isTrackable && (!isAuthenticated || (!contentCreatorPrivilege && !(hasBatchInRoute && isEnrolledInCurrentBatch)) || upcomingBatchBlocked);

  const showLoading = isLoading || (isError && isFetching);
  const hierarchySuccess = !isError && !!collectionDataFromApi;

  const {
    data: searchData,
    isError: searchError,
    error: searchErrorObj,
    refetch: searchRefetch,
    isFetching: searchFetching,
  } = useContentSearch({
    request: { limit: 20, offset: 0 },
    enabled: hierarchySuccess,
  });
  // Fetch selected content (with its enrichment objects, e.g. transcripts) when contentId is in the URL.
  const { content: selectedContentData, isLoading: contentIsLoading, error: contentError } = useContentWithEnrichments(contentId ?? '');
  const isQumlContent = selectedContentData?.mimeType === 'application/vnd.sunbird.questionset' ||
    selectedContentData?.mimeType === 'application/vnd.sunbird.question';
  const { data: qumlData, isLoading: qumlIsLoading, error: qumlError } = useQumlContent(contentId ?? '', { enabled: isQumlContent });
  const { playerMetadata: rawPlayerMetadata, notReadyError } = useLearnerPlayerMetadata(selectedContentData, qumlData, isQumlContent);

  const { t } = useAppI18n();

  const hasSearchResults = (searchData?.data?.content?.length ?? 0) > 0;
  const relatedContentItems = useMemo(
    () => (hasSearchResults ? mapSearchContentToRelatedContentItems(searchData?.data?.content, collectionData?.id ?? undefined, 3) : []),
    [hasSearchResults, searchData?.data?.content, collectionData?.id]
  );

  const {
    maxAttemptsExceeded,
    playerMetadata,
    currentContentNode,
  } = useCollectionDetailSelfAssess({
    contentId,
    collectionData,
    hasBatchInRoute,
    isEnrolledInCurrentBatch,
    contentCreatorPrivilege,
    contentAttemptInfoMap: contentAttemptInfoMap ?? {},
    rawPlayerMetadata,
    playerIsLoading: contentId ? (isQumlContent ? qumlIsLoading : contentIsLoading) : false,
    t,
  });

  const playerIsLoading = contentId ? (isQumlContent ? qumlIsLoading : contentIsLoading) : false;
  const playerError = (isQumlContent ? qumlError : contentError) ?? notReadyError;

  const currentContentStatus = contentId ? contentStatusMap?.[contentId] : undefined;
  const { handlePlayerEvent, handleTelemetryEvent } = useCollectionDetailPlayer({
    collectionId,
    contentId: contentId ?? undefined,
    effectiveBatchId,
    isEnrolledInCurrentBatch,
    isBatchEnded,
    mimeType: (playerMetadata as { mimeType?: string } | undefined)?.mimeType,
    currentContentStatus,
    skipContentStateUpdate: contentCreatorPrivilege,
    contentType: currentContentNode?.contentType,
    maxAttemptsExceeded,
    isLearningPathContext,
  });

  const collectionCdata = useMemo(
    () => buildCollectionCdata(collectionId, effectiveBatchId),
    [collectionId, effectiveBatchId]
  );

  const collectionObjectRollup = useMemo(
    () => buildObjectRollup(collectionData?.hierarchyRoot, contentId),
    [collectionData?.hierarchyRoot, contentId]
  );

  const firstMainUnitId = collectionData?.children?.[0]?.identifier;
  const [expandedModules, setExpandedModules] = useState<string[]>([]);
  const prevCollectionId = useRef(collectionId);
  const toggleModule = useCallback((moduleId: string) => {
    setExpandedModules((prev: string[]) =>
      prev.includes(moduleId) ? prev.filter((id) => id !== moduleId) : [...prev, moduleId]
    );
  }, []);

  useInitialCollectionContentNavigation({
    collectionData,
    contentId,
    isTrackable,
    contentCreatorPrivilege,
    collectionId,
    hasBatchInRoute,
    batchIdParam,
    isEnrolledInCurrentBatch,
    contentStatusMap,
    contentStateFetched,
  });

  useEffect(() => {
    if (prevCollectionId.current !== collectionId) {
      prevCollectionId.current = collectionId;
      setExpandedModules(firstMainUnitId ? [firstMainUnitId] : []);
      return;
    }
    if (firstMainUnitId) {
      setExpandedModules((prev) => prev.length === 0 ? [firstMainUnitId] : prev);
    }
  }, [collectionId, firstMainUnitId]);

  const certificatePreviewDetails = useMemo(() => ({
    recipientName: userProfile ? [userProfile.firstName ?? "", userProfile.lastName ?? ""].filter(Boolean).join(" ").trim() || undefined : undefined,
  }), [userProfile?.firstName, userProfile?.lastName]);

  const batchStartDateForOverview =
    courseProgressProps?.batchStartDate ?? batchStartDateFromRead ?? undefined;

  const contentArea = useCollectionContentArea({
    displayCollectionData, contentId, isTrackable, isAuthenticated, hasBatchInRoute, isEnrolledInCurrentBatch,
    contentBlocked, upcomingBatchBlocked, isBatchEnded, batchStartDateForOverview, playerMetadata, playerIsLoading,
    playerError: playerError ?? null, handlePlayerEvent, handleTelemetryEvent, maxAttemptsExceeded,
    cdata: collectionCdata, objectRollup: collectionObjectRollup,
    courseProgressProps, contentStatusMap, contentAttemptInfoMap, batches, selectedBatchId, setSelectedBatchId,
    handleJoinCourse, batchListLoading, joinLoading, batchListError, joinError, hasCertificate, firstCertPreviewUrl,
    setCertificatePreviewUrl, setCertificatePreviewOpen,
    enrolledDate: enrollment.enrollmentForCollection?.enrolledDate,
    contentStateFetched,
    expandedModules, toggleModule, collectionId, batchIdParam,
    isCreatorViewingOwnCollection, isMentorViewingCourse: isMentorOfCourse, contentCreatorPrivilege,
    userProfile: userProfile ?? undefined,
    currentUserId: currentUserId ?? undefined,
    backTo,
  });

  return (
    <>
      <TelemetryTracker
        disabled={!collectionData}
        startEventInput={{ type: 'workflow', mode: contentCreatorPrivilege ? 'preview' : 'play', pageid: 'collection-detail-page' }}
        endEventInput={{ type: 'workflow', mode: contentCreatorPrivilege ? 'preview' : 'play', pageid: 'collection-detail-exit' }}
        startOptions={{ object: { id: collectionId, type: 'Course', ver: collectionData?.pkgVersion ?? '1' }, context: { env: 'course', cdata: batchIdParam ? [{ id: batchIdParam, type: 'CourseBatch' }] : [] } }}
        endOptions={{ object: { id: collectionId, type: 'Course', ver: collectionData?.pkgVersion ?? '1' }, context: { env: 'course', cdata: batchIdParam ? [{ id: batchIdParam, type: 'CourseBatch' }] : [] } }}
      />
      <CollectionDetailLayout
        navigation={{ onGoBack: () => navigate(backTo), t }}
        loading={{ showLoading, isError, error: error ?? null, onRetry: refetch }}
        collection={{
          collectionDataFromApi: collectionDataFromApi ?? null,
          hierarchySuccess,
          collectionData,
          displayCollectionData,
        }}
        contentArea={contentArea}
        certificateModal={{ certificatePreviewOpen, certificatePreviewUrl, certificatePreviewDetails, setCertificatePreviewUrl, setCertificatePreviewOpen }}
        relatedContent={{ searchError, searchErrorObj: searchErrorObj ?? null, searchFetching, relatedContentItems, searchRefetch }}
        courseCompletion={{ courseProgressProps, isEnrolledInCurrentBatch, collectionId, hasCertificate }}
        batchExpiry={{ isBatchEnded, isBatchExpiringSoon, batchEndDate: batchEndDateFromRead, isEnrolledInCurrentBatch, collectionId, contentCreatorPrivilege }}
      />
    </>
  );
};
export default CollectionDetailPage;
