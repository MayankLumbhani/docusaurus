/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {useCallback, useMemo, useState} from 'react';
import {mergeFacetFilters} from '@docsearch/react/utils';
import {useAlgoliaContextualFacetFilters} from './useAlgoliaContextualFacetFilters';
import {isIndexContextualSearchEnabled} from './useNormalizeIndices';
import type {DocSearchProps} from './types';
import type {FacetFilters} from 'algoliasearch/lite';
import type {AskAiConfig} from '@docusaurus/theme-search-algolia';
import type {DocSearchModalProps} from '@docsearch/react';

type UseAskAiResult = {
  canHandleAskAi: boolean;
  isAskAiActive: boolean;
  onAskAiToggle: (active: boolean) => void;
  askAi?: AskAiConfig;
  extraAskAiProps: Partial<DocSearchModalProps> & {
    askAi?: AskAiConfig;
    isAskAiActive?: boolean;
    onAskAiToggle?: (active: boolean) => void;
  };
};

// Agent Studio only accepts search parameters keyed by index name:
// the contextual search filters are added to each index the config names
// See https://github.com/meta/docusaurus/issues/13334
export function buildAskAiSearchParameters(
  askAi: AskAiConfig | undefined,
  contextualSearchFilters: FacetFilters | undefined,
  // The search indices config: an Ask AI index matching one of them
  // follows its per-index contextualSearch option, falling back to
  // the global one. Without it, the filters apply to every index.
  contextualSearchOptions?: Pick<
    DocSearchProps,
    'indices' | 'contextualSearch'
  >,
): AskAiConfig | undefined {
  if (!askAi) {
    return undefined;
  }

  const indices = new Set([
    ...(askAi.indices ?? []),
    ...Object.keys(askAi.searchParameters ?? {}),
  ]);

  if (!indices.size) {
    return askAi;
  }

  const searchParameters = Object.fromEntries(
    [...indices].map((indexName) => {
      const params = askAi.searchParameters?.[indexName];
      const matchingIndex = contextualSearchOptions?.indices.find(
        (index) =>
          (typeof index === 'string' ? index : index.name) === indexName,
      );
      const contextualSearchEnabled = contextualSearchOptions
        ? isIndexContextualSearchEnabled(
            matchingIndex,
            contextualSearchOptions.contextualSearch,
          )
        : contextualSearchFilters !== undefined;
      return [
        indexName,
        {
          ...params,
          facetFilters: mergeFacetFilters(
            contextualSearchEnabled ? contextualSearchFilters : undefined,
            params?.facetFilters,
          ),
        },
      ];
    }),
  );

  return {...askAi, searchParameters};
}

export function useAlgoliaAskAi(
  props: Pick<DocSearchProps, 'askAi' | 'indices' | 'contextualSearch'>,
): UseAskAiResult {
  const [isAskAiActive, setIsAskAiActive] = useState(false);
  const contextualSearchFilters = useAlgoliaContextualFacetFilters();

  const askAi = useMemo(() => {
    return buildAskAiSearchParameters(props.askAi, contextualSearchFilters, {
      indices: props.indices,
      contextualSearch: props.contextualSearch,
    });
  }, [
    props.askAi,
    props.indices,
    props.contextualSearch,
    contextualSearchFilters,
  ]);

  const canHandleAskAi = Boolean(askAi);

  const onAskAiToggle = useCallback((askAiToggle: boolean) => {
    setIsAskAiActive(askAiToggle);
  }, []);

  const extraAskAiProps: UseAskAiResult['extraAskAiProps'] = {
    askAi,
    isAskAiActive,
    onAskAiToggle,
  };

  return {
    canHandleAskAi,
    isAskAiActive,
    onAskAiToggle,
    askAi,
    extraAskAiProps,
  };
}
