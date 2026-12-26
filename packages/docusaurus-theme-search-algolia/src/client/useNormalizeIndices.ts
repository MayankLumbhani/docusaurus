/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {useMemo} from 'react';
import {mergeFacetFilters} from '@docsearch/react/utils';
import {useAlgoliaContextualFacetFilters} from './useAlgoliaContextualFacetFilters';
import type {DocSearchProps} from './types';
import type {DocSearchIndex} from '@docsearch/react';
import type {AlgoliaIndex} from '@docusaurus/theme-search-algolia';
import type {FacetFilters} from 'algoliasearch/lite';

type IndexInput = string | AlgoliaIndex;

type NormalizeOptions = {
  contextualFacetFilters: FacetFilters;
  contextualSearch?: boolean;
};

// The per-index option overrides the global `algolia.contextualSearch`
export function isIndexContextualSearchEnabled(
  index: IndexInput | undefined,
  contextualSearch: boolean | undefined,
): boolean {
  if (typeof index === 'object' && index.contextualSearch !== undefined) {
    return index.contextualSearch;
  }
  return contextualSearch ?? false;
}

export function normalizeIndex(
  index: IndexInput,
  {contextualFacetFilters, contextualSearch}: NormalizeOptions,
): DocSearchIndex {
  const normalizedIndex =
    typeof index === 'string' ? {name: index, searchParameters: {}} : index;
  const configFacetFilters: FacetFilters =
    normalizedIndex.searchParameters?.facetFilters ?? [];

  const facetFilters: FacetFilters = isIndexContextualSearchEnabled(
    index,
    contextualSearch,
  )
    ? (mergeFacetFilters(contextualFacetFilters, configFacetFilters) ?? [])
    : configFacetFilters;

  // Only forward DocSearch options: strip Docusaurus-only ones
  // such as the per-index `contextualSearch`
  return {
    name: normalizedIndex.name,
    searchParameters: {
      ...normalizedIndex.searchParameters,
      facetFilters,
    },
  };
}

export function normalizeIndices(
  indices: IndexInput[],
  options: NormalizeOptions,
): DocSearchIndex[] {
  return indices.map((index) => normalizeIndex(index, options));
}

export function useNormalizeIndices({
  indices,
  contextualSearch,
}: Pick<DocSearchProps, 'indices' | 'contextualSearch'>): DocSearchIndex[] {
  const contextualFacetFilters = useAlgoliaContextualFacetFilters();

  return useMemo(
    () => normalizeIndices(indices, {contextualFacetFilters, contextualSearch}),
    [indices, contextualFacetFilters, contextualSearch],
  );
}
