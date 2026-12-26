/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
// @vitest-environment jsdom
import {describe, expect, it, vi} from 'vitest';
import {renderHook} from '@testing-library/react';
import {
  normalizeIndex,
  normalizeIndices,
  useNormalizeIndices,
} from '../client/useNormalizeIndices';
import type {DocSearchProps} from '../client/types';
import type {FacetFilters} from 'algoliasearch/lite';

type Index = DocSearchProps['indices'][number];

const contextualFacetFilters: FacetFilters = [
  'language:en',
  ['docusaurus_tag:default', 'docusaurus_tag:docs-default-current'],
];

vi.mock('../client/useAlgoliaContextualFacetFilters', () => ({
  useAlgoliaContextualFacetFilters: () => contextualFacetFilters,
}));

describe('useNormalizeIndices', () => {
  function renderUseNormalizeIndices(props: Partial<DocSearchProps>) {
    return renderHook(() =>
      useNormalizeIndices({
        appId: 'APP_ID',
        apiKey: 'API_KEY',
        searchPagePath: false,
        indices: [],
        ...props,
      }),
    ).result.current;
  }

  it('normalizes the indices with the contextual facetFilters', () => {
    expect(
      renderUseNormalizeIndices({
        contextualSearch: true,
        indices: [
          'index-1',
          {name: 'index-2', searchParameters: {facetFilters: ['type:content']}},
        ],
      }),
    ).toEqual([
      {
        name: 'index-1',
        searchParameters: {facetFilters: contextualFacetFilters},
      },
      {
        name: 'index-2',
        searchParameters: {
          facetFilters: [...contextualFacetFilters, 'type:content'],
        },
      },
    ]);
  });

  it('normalizes the indices without the contextual facetFilters', () => {
    expect(
      renderUseNormalizeIndices({
        indices: [
          'index-1',
          {name: 'index-2', searchParameters: {facetFilters: ['type:content']}},
        ],
      }),
    ).toEqual([
      {name: 'index-1', searchParameters: {facetFilters: []}},
      {name: 'index-2', searchParameters: {facetFilters: ['type:content']}},
    ]);
  });
});

describe('normalizeIndex', () => {
  describe('without contextual search', () => {
    const normalize = (index: Index) =>
      normalizeIndex(index, {contextualFacetFilters});

    it('normalizes an index name string', () => {
      expect(normalize('my-index')).toEqual({
        name: 'my-index',
        searchParameters: {facetFilters: []},
      });
    });

    it('normalizes an index object without search parameters', () => {
      expect(normalize({name: 'my-index'})).toEqual({
        name: 'my-index',
        searchParameters: {facetFilters: []},
      });
    });

    it('keeps the config facetFilters', () => {
      expect(
        normalize({
          name: 'my-index',
          searchParameters: {facetFilters: ['type:content']},
        }),
      ).toEqual({
        name: 'my-index',
        searchParameters: {facetFilters: ['type:content']},
      });
    });

    it('keeps the other config search parameters', () => {
      expect(
        normalize({
          name: 'my-index',
          searchParameters: {hitsPerPage: 5, filters: 'type:content'},
        }),
      ).toEqual({
        name: 'my-index',
        searchParameters: {
          hitsPerPage: 5,
          filters: 'type:content',
          facetFilters: [],
        },
      });
    });
  });

  describe('with contextual search', () => {
    const normalize = (index: Index) =>
      normalizeIndex(index, {contextualFacetFilters, contextualSearch: true});

    it('uses the contextual facetFilters for an index name string', () => {
      expect(normalize('my-index')).toEqual({
        name: 'my-index',
        searchParameters: {facetFilters: contextualFacetFilters},
      });
    });

    it('merges the contextual and config facetFilters', () => {
      expect(
        normalize({
          name: 'my-index',
          searchParameters: {facetFilters: ['type:content']},
        }),
      ).toEqual({
        name: 'my-index',
        searchParameters: {
          facetFilters: [...contextualFacetFilters, 'type:content'],
        },
      });
    });

    it('merges negated config facetFilters on the same facet with an AND', () => {
      expect(
        normalize({
          name: 'my-index',
          searchParameters: {facetFilters: ['language:-fr']},
        }),
      ).toEqual({
        name: 'my-index',
        searchParameters: {
          facetFilters: [...contextualFacetFilters, 'language:-fr'],
        },
      });
    });

    it('returns empty facetFilters when contextual and config ones are empty', () => {
      expect(
        normalizeIndex('my-index', {
          contextualFacetFilters: [],
          contextualSearch: true,
        }),
      ).toEqual({
        name: 'my-index',
        searchParameters: {facetFilters: []},
      });
    });

    it('merges the contextual and config string facetFilters', () => {
      expect(
        normalize({
          name: 'my-index',
          searchParameters: {facetFilters: 'type:content'},
        }),
      ).toEqual({
        name: 'my-index',
        searchParameters: {
          facetFilters: [...contextualFacetFilters, 'type:content'],
        },
      });
    });

    it('keeps the other config search parameters', () => {
      expect(
        normalize({
          name: 'my-index',
          searchParameters: {hitsPerPage: 5},
        }),
      ).toEqual({
        name: 'my-index',
        searchParameters: {
          hitsPerPage: 5,
          facetFilters: contextualFacetFilters,
        },
      });
    });
  });

  it('ignores contextual facetFilters when contextual search is false', () => {
    expect(
      normalizeIndex('my-index', {
        contextualFacetFilters,
        contextualSearch: false,
      }),
    ).toEqual({
      name: 'my-index',
      searchParameters: {facetFilters: []},
    });
  });
});

describe('per-index contextualSearch', () => {
  it('lets an index opt out of the global contextual search', () => {
    expect(
      normalizeIndex(
        {
          name: 'api-reference',
          contextualSearch: false,
          searchParameters: {facetFilters: ['type:content']},
        },
        {contextualFacetFilters, contextualSearch: true},
      ),
    ).toEqual({
      name: 'api-reference',
      searchParameters: {facetFilters: ['type:content']},
    });
  });

  it('lets an index opt in when the global contextual search is off', () => {
    expect(
      normalizeIndex(
        {name: 'docs', contextualSearch: true},
        {contextualFacetFilters, contextualSearch: false},
      ),
    ).toEqual({
      name: 'docs',
      searchParameters: {facetFilters: contextualFacetFilters},
    });
  });

  it('strips the Docusaurus-only option before DocSearch', () => {
    const normalized = normalizeIndex(
      {name: 'api-reference', contextualSearch: false},
      {contextualFacetFilters, contextualSearch: true},
    );
    expect(normalized).not.toHaveProperty('contextualSearch');
  });
});

describe('normalizeIndices', () => {
  it('normalizes multiple indices', () => {
    expect(
      normalizeIndices(['index-1', {name: 'index-2'}], {
        contextualFacetFilters,
        contextualSearch: true,
      }),
    ).toEqual([
      {
        name: 'index-1',
        searchParameters: {facetFilters: contextualFacetFilters},
      },
      {
        name: 'index-2',
        searchParameters: {facetFilters: contextualFacetFilters},
      },
    ]);
  });

  it('applies the per-index option to each index', () => {
    expect(
      normalizeIndices(
        ['docs', {name: 'api-reference', contextualSearch: false}],
        {contextualFacetFilters, contextualSearch: true},
      ),
    ).toEqual([
      {name: 'docs', searchParameters: {facetFilters: contextualFacetFilters}},
      {name: 'api-reference', searchParameters: {facetFilters: []}},
    ]);
  });
});
