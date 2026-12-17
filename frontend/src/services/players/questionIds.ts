export interface QuestionNode {
  identifier?: string;
  mimeType?: string;
  children?: QuestionNode[];
}

/** Ids of every question in a question set, through all its sections. */
export function collectQuestionIds(node: QuestionNode | undefined): string[] {
  if (!node) return [];
  const own = node.mimeType === 'application/vnd.sunbird.question' && node.identifier ? [node.identifier] : [];
  return [...own, ...(node.children ?? []).flatMap(collectQuestionIds)];
}
