/**
 * CodeLens.ai — Content Script (extractor.js)
 * Responsible for extracting code from coding platform DOM structures.
 */

// Listen for messages from the popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'extractCode') {
    const result = performCodeExtraction();
    sendResponse(result);
  }
  return true; // Keep message channel open for asynchronous responses if needed
});

/**
 * Main code extraction orchestration.
 */
function performCodeExtraction() {
  const url = window.location.href;
  const hostname = window.location.hostname.replace('www.', '');

  let platform = 'unknown';
  let code = '';
  let language = '';
  let metadata = {
    title: document.title,
    url: url
  };

  // Determine platform and apply custom extraction strategy
  if (hostname.includes('leetcode.com')) {
    platform = 'leetcode';
    ({ code, language } = extractLeetCode());
  } else if (hostname.includes('hackerrank.com')) {
    platform = 'hackerrank';
    ({ code, language } = extractHackerRank());
  } else if (hostname.includes('codechef.com')) {
    platform = 'codechef';
    ({ code, language } = extractCodeChef());
  } else if (hostname.includes('codeforces.com')) {
    platform = 'codeforces';
    ({ code, language } = extractCodeforces());
  } else if (hostname.includes('geeksforgeeks.org')) {
    platform = 'geeksforgeeks';
    ({ code, language } = extractGeeksforGeeks());
  } else if (hostname.includes('atcoder.jp')) {
    platform = 'atcoder';
    ({ code, language } = extractAtCoder());
  } else {
    // Generic fallback for any other site
    ({ code, language } = extractGeneric());
  }

  // If platform-specific extraction returned empty or too short, try generic
  if (!code || code.length < 10) {
    const genericResult = extractGeneric();
    if (genericResult.code.length > (code ? code.length : 0)) {
      code = genericResult.code;
      language = language || genericResult.language;
    }
  }

  // If extraction still empty or too short, try fallback (selection/textarea)
  if (!code || code.length < 10) {
    const fallbackResult = extractGenericFallback();
    if (fallbackResult.code.length > (code ? code.length : 0)) {
      code = fallbackResult.code;
      language = language || fallbackResult.language;
    }
  }

  const extractionMode = code ? 'dom' : 'ocr'; // fallback indication

  return {
    code: code || '',
    language: language || '',
    platform: platform,
    extractionMode: extractionMode,
    metadata: metadata
  };
}

// ─── Platform-Specific Extraction Strategies ─────────────────────────────────

/**
 * Extract code from LeetCode (handles both old Monaco, new Monaco, and dynamic divs).
 */
function extractLeetCode() {
  let code = '';
  let language = '';

  // Strategy 1: Look for Monaco Editor line elements (standard on modern LC)
  const viewLines = document.querySelectorAll('.view-lines .view-line');
  if (viewLines.length > 0) {
    code = Array.from(viewLines).map(line => line.textContent).join('\n');
  }

  // Strategy 2: Look for textarea with LeetCode code representation
  if (!code) {
    const textareas = document.querySelectorAll('textarea');
    for (const ta of textareas) {
      // LeetCode stores code in specific textareas or hidden input fields
      if (ta.classList.contains('inputarea') || ta.getAttribute('aria-label') === 'Editor content; Write code here') {
        code = ta.value;
        break;
      }
    }
  }

  // Strategy 3: Try retrieving from local storage or editor configs
  if (!code) {
    const codeContainer = document.querySelector('.CodeMirror-code');
    if (codeContainer) {
      const lines = codeContainer.querySelectorAll('.CodeMirror-line');
      code = Array.from(lines).map(line => line.textContent).join('\n');
    }
  }

  // Strategy 4: LeetCode Submissions page or read-only blocks
  if (!code) {
    const codeBlock = document.querySelector('pre code, .px-3.py-2.text-sm pre');
    if (codeBlock) {
      code = codeBlock.textContent;
    }
  }

  // Language detection from LeetCode DOM
  // Frequently found in dropdown buttons with specific ids or aria labels
  const langButton = document.querySelector('[id*="lang-select"] button, button[id*="language"], [data-cy="lang-select"]');
  if (langButton) {
    language = langButton.textContent.trim().toLowerCase();
  } else {
    // Try checking if there's any active classes in language dropdown
    const langSelect = document.querySelector('select[name="lang"], select.lang-select');
    if (langSelect) {
      language = langSelect.value.trim().toLowerCase();
    }
  }

  return { code, language };
}

/**
 * Extract code from HackerRank.
 */
function extractHackerRank() {
  let code = '';
  let language = '';

  // HackerRank uses Monaco Editor or CodeMirror
  const viewLines = document.querySelectorAll('.view-lines .view-line');
  if (viewLines.length > 0) {
    code = Array.from(viewLines).map(line => line.textContent).join('\n');
  }

  if (!code) {
    const codeMirrorLines = document.querySelectorAll('.CodeMirror-code .CodeMirror-line');
    if (codeMirrorLines.length > 0) {
      code = Array.from(codeMirrorLines).map(line => line.textContent).join('\n');
    }
  }

  // Language element extraction
  const langElement = document.querySelector('.custom-input-language, [data-key="languages-dropdown"] span, .lang-label');
  if (langElement) {
    language = langElement.textContent.trim().toLowerCase();
  }

  return { code, language };
}

/**
 * Extract code from CodeChef.
 */
function extractCodeChef() {
  let code = '';
  let language = '';

  // CodeChef uses CodeMirror or custom Monaco integration
  const codeMirrorLines = document.querySelectorAll('.CodeMirror-code .CodeMirror-line');
  if (codeMirrorLines.length > 0) {
    code = Array.from(codeMirrorLines).map(line => line.textContent).join('\n');
  }

  if (!code) {
    const viewLines = document.querySelectorAll('.view-lines .view-line');
    if (viewLines.length > 0) {
      code = Array.from(viewLines).map(line => line.textContent).join('\n');
    }
  }

  // Try language dropdown selection
  const langElement = document.querySelector('.ide-lang-selector, select#edit-language, .language-selector');
  if (langElement) {
    language = langElement.value || langElement.textContent;
    language = language.trim().toLowerCase();
  }

  return { code, language };
}

/**
 * Extract code from Codeforces.
 */
function extractCodeforces() {
  let code = '';
  let language = '';

  // Codeforces has textareas for submits or code inside pre blocks for submissions
  const submissionProgram = document.querySelector('#programSourceCode');
  if (submissionProgram) {
    code = submissionProgram.value;
  }

  if (!code) {
    const preCode = document.querySelector('pre.prettyprint, pre.src-code, .source-code');
    if (preCode) {
      code = preCode.textContent;
    }
  }

  // Language selectors
  const langSelect = document.querySelector('select[name="programTypeId"]');
  if (langSelect) {
    language = langSelect.options[langSelect.selectedIndex].text.trim().toLowerCase();
  }

  return { code, language };
}

/**
 * Extract code from GeeksforGeeks.
 */
function extractGeeksforGeeks() {
  let code = '';
  let language = '';

  // Monaco lines or CodeMirror
  const viewLines = document.querySelectorAll('.view-lines .view-line');
  if (viewLines.length > 0) {
    code = Array.from(viewLines).map(line => line.textContent).join('\n');
  }

  if (!code) {
    const lines = document.querySelectorAll('.CodeMirror-code .CodeMirror-line');
    if (lines.length > 0) {
      code = Array.from(lines).map(line => line.textContent).join('\n');
    }
  }

  const langElement = document.querySelector('.selected-language, .gfg-editor-lang, select.language');
  if (langElement) {
    language = (langElement.value || langElement.textContent).trim().toLowerCase();
  }

  return { code, language };
}

/**
 * Extract code from AtCoder.
 */
function extractAtCoder() {
  let code = '';
  let language = '';

  // AtCoder uses CodeMirror inside textareas
  const editor = document.querySelector('.plain-textarea, textarea[name*="sourceCode"]');
  if (editor) {
    code = editor.value;
  }

  if (!code) {
    const lines = document.querySelectorAll('.CodeMirror-code .CodeMirror-line');
    if (lines.length > 0) {
      code = Array.from(lines).map(line => line.textContent).join('\n');
    }
  }

  const langSelect = document.querySelector('select[name*="language"], select.select-lang');
  if (langSelect) {
    language = langSelect.options[langSelect.selectedIndex].text.trim().toLowerCase();
  }

  return { code, language };
}

/**
 * Generic extraction targeting common editor wrappers or code blocks.
 */
function extractGeneric() {
  let code = '';
  let language = '';

  // Target common editor patterns
  const selectors = [
    '.monaco-editor',
    '.CodeMirror',
    'pre code',
    'code',
    'pre',
    'textarea[class*="code"]',
    'textarea[id*="code"]',
    '[class*="code-block"]',
    '[class*="language-"]',
    '[class*="highlight"]'
  ];

  let bestCode = '';

  for (const selector of selectors) {
    const elements = document.querySelectorAll(selector);
    for (const el of elements) {
      let currentCode = '';
      if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
        currentCode = el.value;
      } else if (selector.includes('monaco-editor')) {
        const viewLines = el.querySelectorAll('.view-line');
        if (viewLines.length > 0) {
          currentCode = Array.from(viewLines).map(line => line.textContent).join('\n');
        }
      } else if (selector.includes('CodeMirror')) {
        const lines = el.querySelectorAll('.CodeMirror-line');
        if (lines.length > 0) {
          currentCode = Array.from(lines).map(line => line.textContent).join('\n');
        }
      } else {
        currentCode = el.textContent;
      }

      if (currentCode && currentCode.trim().length > bestCode.length) {
        bestCode = currentCode;
      }
    }
  }

  code = bestCode;

  return { code, language };
}

/**
 * Generic fallback — e.g. text selection or page textareas.
 */
function extractGenericFallback() {
  let code = window.getSelection().toString();
  let language = '';

  if (!code) {
    // Grab the first large textarea on the page
    const textareas = Array.from(document.querySelectorAll('textarea'));
    const largeTextarea = textareas.find(ta => ta.value && ta.value.trim().length > 50);
    if (largeTextarea) {
      code = largeTextarea.value;
    }
  }

  return { code, language };
}
