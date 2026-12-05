(function (root) {
  'use strict';

  function createDictionary(data) {
    if (!data || typeof data.common !== 'string' || typeof data.extra !== 'string') {
      throw new Error('INKSHIFT dictionary data is missing or malformed.');
    }

    const commonWords = data.common.split(' ').filter(Boolean);
    const extraWords = data.extra.split(' ').filter(Boolean);
    const commonSet = new Set(commonWords);
    const validSet = new Set(commonWords);
    for (let i = 0; i < extraWords.length; i++) {
      validSet.add(extraWords[i]);
    }

    const commonByLen = { 3: [], 4: [], 5: [] };
    const validByLen = { 3: [], 4: [], 5: [] };

    for (const w of commonSet) {
      if (commonByLen[w.length]) commonByLen[w.length].push(w);
    }
    for (const w of validSet) {
      if (validByLen[w.length]) validByLen[w.length].push(w);
    }

    function normalize(word) {
      return String(word || '').trim().toUpperCase();
    }

    function isValidWord(word) {
      return validSet.has(normalize(word));
    }

    function isCommonWord(word) {
      return commonSet.has(normalize(word));
    }

    return {
      source: data.source || '12Dicts',
      version: data.version || '1.0',
      commonSet,
      validSet,
      commonByLen,
      validByLen,
      normalize,
      isValidWord,
      isCommonWord,
      stats() {
        return {
          common: commonSet.size,
          valid: validSet.size,
        };
      },
    };
  }

  root.InkshiftDict = { createDictionary };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { createDictionary };
  }
})(typeof window !== 'undefined' ? window : globalThis);
