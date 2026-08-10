export type CitationEdge = { from: string; to: string };

export type CitationHierarchy = {
  edges: CitationEdge[];
  referenceLevels: Map<string, number>;
  citingLevels: Map<string, number>;
};

/**
 * Builds citation hierarchies on both sides of a selected paper.
 *
 * Reference levels are calculated only among papers directly cited by the
 * selection. Citing levels use the matching direct-citer set on the other side.
 * Each side uses its longest distance from the selected paper and keeps only
 * adjacent-level edges; indirect papers outside either direct set are excluded.
 * Papers that reciprocally cite the selection stay beside it at level zero and
 * are removed from both hierarchy calculations. Their only retained connection
 * is the reciprocal pair with the selected paper.
 */
export function buildSelectedCitationHierarchy(edges: CitationEdge[], selectedId: string): CitationHierarchy {
  const directedKeys = new Set(edges.map((edge) => `${edge.from}:${edge.to}`));
  const reciprocalPaperIds = new Set(
    edges
      .filter((edge) => edge.to === selectedId && directedKeys.has(`${selectedId}:${edge.from}`))
      .map((edge) => edge.from),
  );
  const hierarchyInputEdges = edges.filter((edge) =>
    !reciprocalPaperIds.has(edge.from) && !reciprocalPaperIds.has(edge.to),
  );
  const referenceHierarchy = buildDirectSetHierarchy(hierarchyInputEdges, selectedId);
  const reversedEdges = hierarchyInputEdges.map((edge) => ({ from: edge.to, to: edge.from }));
  const citingHierarchy = buildDirectSetHierarchy(reversedEdges, selectedId);
  const hierarchyEdges = new Map<string, CitationEdge>();

  for (const edge of referenceHierarchy.edges) {
    hierarchyEdges.set(`${edge.from}:${edge.to}`, edge);
  }
  for (const edge of citingHierarchy.edges) {
    const restoredEdge = { from: edge.to, to: edge.from };
    hierarchyEdges.set(`${restoredEdge.from}:${restoredEdge.to}`, restoredEdge);
  }
  for (const paperId of reciprocalPaperIds) {
    hierarchyEdges.set(`${paperId}:${selectedId}`, { from: paperId, to: selectedId });
    hierarchyEdges.set(`${selectedId}:${paperId}`, { from: selectedId, to: paperId });
  }

  const referenceLevels = withReciprocalLevelZero(referenceHierarchy.levels, reciprocalPaperIds, selectedId);
  const citingLevels = withReciprocalLevelZero(citingHierarchy.levels, reciprocalPaperIds, selectedId);

  return {
    edges: [...hierarchyEdges.values()],
    referenceLevels,
    citingLevels,
  };
}

function withReciprocalLevelZero(levels: Map<string, number>, reciprocalPaperIds: Set<string>, selectedId: string) {
  const result = new Map<string, number>([[selectedId, 0]]);
  for (const paperId of reciprocalPaperIds) result.set(paperId, 0);
  for (const [paperId, level] of levels) {
    if (!result.has(paperId)) result.set(paperId, level);
  }
  return result;
}

function buildDirectSetHierarchy(edges: CitationEdge[], selectedId: string) {
  const directPaperIds = new Set([
    selectedId,
    ...edges.filter((edge) => edge.to === selectedId).map((edge) => edge.from),
  ]);
  const directSetEdges = edges.filter((edge) => directPaperIds.has(edge.from) && directPaperIds.has(edge.to));
  return buildOneSidedHierarchy(directSetEdges, selectedId);
}

function buildOneSidedHierarchy(edges: CitationEdge[], selectedId: string) {
  const referencesByCitingPaper = new Map<string, string[]>();

  for (const edge of edges) {
    // The selected paper is the fixed root; its outgoing edges belong to the
    // hierarchy on the other citation side.
    if (edge.from === selectedId) continue;
    referencesByCitingPaper.set(edge.to, [...(referencesByCitingPaper.get(edge.to) ?? []), edge.from]);
  }

  const reachable = new Set<string>();
  const pending = [selectedId];
  for (let index = 0; index < pending.length; index += 1) {
    const paperId = pending[index];
    if (reachable.has(paperId)) continue;
    reachable.add(paperId);
    for (const referenceId of referencesByCitingPaper.get(paperId) ?? []) {
      if (!reachable.has(referenceId)) pending.push(referenceId);
    }
  }

  const relevantEdges = edges.filter((edge) => reachable.has(edge.from) && reachable.has(edge.to));
  const componentByPaper = findStronglyConnectedComponents(reachable, referencesByCitingPaper);
  const componentIds = new Set(componentByPaper.values());
  const componentReferences = new Map<number, Set<number>>();
  const componentIndegree = new Map<number, number>();

  for (const componentId of componentIds) {
    componentReferences.set(componentId, new Set());
    componentIndegree.set(componentId, 0);
  }

  for (const edge of relevantEdges) {
    if (edge.from === selectedId) continue;
    const citingComponent = componentByPaper.get(edge.to)!;
    const citedComponent = componentByPaper.get(edge.from)!;
    if (citingComponent === citedComponent) continue;
    const references = componentReferences.get(citingComponent)!;
    if (references.has(citedComponent)) continue;
    references.add(citedComponent);
    componentIndegree.set(citedComponent, (componentIndegree.get(citedComponent) ?? 0) + 1);
  }

  const rootComponent = componentByPaper.get(selectedId);
  const componentLevels = new Map<number, number>();
  if (rootComponent !== undefined) componentLevels.set(rootComponent, 0);

  const componentQueue = [...componentIds].filter((componentId) => componentIndegree.get(componentId) === 0);
  for (let index = 0; index < componentQueue.length; index += 1) {
    const componentId = componentQueue[index];
    const currentLevel = componentLevels.get(componentId);
    for (const referenceComponent of componentReferences.get(componentId) ?? []) {
      if (currentLevel !== undefined) {
        componentLevels.set(
          referenceComponent,
          Math.max(componentLevels.get(referenceComponent) ?? 0, currentLevel + 1),
        );
      }
      const nextIndegree = (componentIndegree.get(referenceComponent) ?? 1) - 1;
      componentIndegree.set(referenceComponent, nextIndegree);
      if (nextIndegree === 0) componentQueue.push(referenceComponent);
    }
  }

  const levels = new Map<string, number>();
  for (const paperId of reachable) {
    const componentId = componentByPaper.get(paperId);
    if (componentId === undefined) continue;
    const level = componentLevels.get(componentId);
    if (level !== undefined) levels.set(paperId, level);
  }

  return {
    levels,
    edges: relevantEdges.filter((edge) => levels.get(edge.from) === (levels.get(edge.to) ?? -2) + 1),
  };
}

function findStronglyConnectedComponents(
  paperIds: Set<string>,
  referencesByCitingPaper: Map<string, string[]>,
) {
  let nextIndex = 0;
  let nextComponent = 0;
  const indices = new Map<string, number>();
  const lowLinks = new Map<string, number>();
  const stack: string[] = [];
  const onStack = new Set<string>();
  const componentByPaper = new Map<string, number>();

  function visit(paperId: string) {
    indices.set(paperId, nextIndex);
    lowLinks.set(paperId, nextIndex);
    nextIndex += 1;
    stack.push(paperId);
    onStack.add(paperId);

    for (const referenceId of referencesByCitingPaper.get(paperId) ?? []) {
      if (!paperIds.has(referenceId)) continue;
      if (!indices.has(referenceId)) {
        visit(referenceId);
        lowLinks.set(paperId, Math.min(lowLinks.get(paperId)!, lowLinks.get(referenceId)!));
      } else if (onStack.has(referenceId)) {
        lowLinks.set(paperId, Math.min(lowLinks.get(paperId)!, indices.get(referenceId)!));
      }
    }

    if (lowLinks.get(paperId) !== indices.get(paperId)) return;
    while (stack.length) {
      const memberId = stack.pop()!;
      onStack.delete(memberId);
      componentByPaper.set(memberId, nextComponent);
      if (memberId === paperId) break;
    }
    nextComponent += 1;
  }

  for (const paperId of paperIds) {
    if (!indices.has(paperId)) visit(paperId);
  }

  return componentByPaper;
}
