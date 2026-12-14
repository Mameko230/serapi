/* Project-scoped tag semantics foundation.
 *
 * Two layers:
 *   built-in profile (read-only, versioned) + project profile (overrides/custom)
 *
 * Project profiles store only diffs, never a stale full copy. Project rules are
 * resolved before built-ins so a project can always win: replace a built-in by
 * id, disable it with `deleted`, or add custom rules.
 */
(function () {
  if (window.SerapiTagProfile) return;

  const VERSION = 1;
  const CATEGORIES = [
    'newline', 'color', 'sprite', 'item', 'variable', 'placeholder',
    'style', 'bold', 'italic', 'underline', 'hidden', 'unknown',
  ];

  const CATEGORY_DEFAULTS = {
    newline:     { countForLimit: false, qaExempt: true },
    color:       { countForLimit: false, qaExempt: true },
    sprite:      { countForLimit: false, qaExempt: true },
    item:        { countForLimit: false, qaExempt: true },
    variable:    { countForLimit: false, qaExempt: true },
    placeholder: { countForLimit: false, qaExempt: true },
    style:       { countForLimit: false, qaExempt: true },
    bold:        { countForLimit: false, qaExempt: true },
    italic:      { countForLimit: false, qaExempt: true },
    underline:   { countForLimit: false, qaExempt: true },
    hidden:      { countForLimit: false, qaExempt: true },
    unknown:     { countForLimit: false, qaExempt: true },
  };

  // Intentionally conservative: only tags whose semantics are certain become
  // built-ins. Project-specific tags are added/overridden graphically later.
  const BUILTIN_RULES = [
    {
      id: 'builtin:newline:mq-ch',
      category: 'newline',
      pattern: 'mq:ch',
      label: '换行',
      priority: 100,
      countForLimit: false,
      qaExempt: true,
      limits: { maxChars: null, maxLines: null },
    },
    {
      id: 'builtin:variable:rxt',
      category: 'variable',
      pattern: 'mq:rxt',
      label: '占位变量',
      priority: 50,
      countForLimit: false,
      qaExempt: true,
      limits: { maxChars: null, maxLines: null },
    },
  ];

  function emptyProfile(projectKey) {
    return {
      version: VERSION,
      projectKey: String(projectKey || ''),
      rules: [],
      deleted: [],
      settings: {
        lineLimit: 0,
        rowLimit: 0,
        maxLines: 0,
        compareSourceLines: false,
        compareSourceMaxLine: false,
        weighted: true,
      },
      updatedAt: 0,
    };
  }

  function normalizeLimits(raw) {
    const limits = raw && typeof raw === 'object' ? raw : {};
    const maxChars = Number(limits.maxChars);
    const maxLines = Number(limits.maxLines);
    return {
      maxChars: Number.isFinite(maxChars) && maxChars > 0 ? Math.floor(maxChars) : null,
      maxLines: Number.isFinite(maxLines) && maxLines > 0 ? Math.floor(maxLines) : null,
    };
  }

  function normalizeRule(raw, defaults) {
    if (!raw || typeof raw !== 'object') return null;
    const pattern = String(raw.pattern || '').trim();
    if (!pattern) return null;
    const category = CATEGORIES.includes(String(raw.category || ''))
      ? String(raw.category) : 'unknown';
    const fallback = CATEGORY_DEFAULTS[category] || CATEGORY_DEFAULTS.unknown;
    const source = defaults || {};
    return {
      id: String(raw.id || ('project:' + pattern)),
      category,
      pattern,
      close: String(raw.close || ''),
      label: String(raw.label || ''),
      icon: String(raw.icon || ''),
      color: String(raw.color || ''),
      priority: Number.isFinite(Number(raw.priority)) ? Number(raw.priority) : 0,
      enabled: raw.enabled !== false,
      countForLimit: raw.countForLimit === undefined ? fallback.countForLimit : !!raw.countForLimit,
      qaExempt: raw.qaExempt === undefined ? fallback.qaExempt : !!raw.qaExempt,
      limits: normalizeLimits(raw.limits),
      source: String(source.source || raw.source || 'project'),
    };
  }

  function normalizeProfile(raw, projectKey) {
    const profile = emptyProfile(projectKey);
    if (!raw || typeof raw !== 'object') return profile;
    profile.projectKey = String(raw.projectKey || projectKey || '');
    profile.rules = Array.isArray(raw.rules)
      ? raw.rules.map((rule) => normalizeRule(rule, { source: 'project' })).filter(Boolean)
      : [];
    profile.deleted = Array.isArray(raw.deleted)
      ? raw.deleted.map((id) => String(id || '')).filter(Boolean)
      : [];
    const settings = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
    const positiveInt = (value) => {
      const n = Number(value);
      return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
    };
    profile.settings = {
      lineLimit: positiveInt(settings.lineLimit),
      rowLimit: positiveInt(settings.rowLimit),
      maxLines: positiveInt(settings.maxLines),
      compareSourceLines: !!settings.compareSourceLines,
      compareSourceMaxLine: !!settings.compareSourceMaxLine,
      weighted: settings.weighted !== false,
    };
    profile.updatedAt = Number(raw.updatedAt) || 0;
    return profile;
  }

  function builtinRules() {
    return BUILTIN_RULES.map((rule) => normalizeRule(rule, { source: 'builtin' }));
  }

  function ruleMatches(rule, name, display) {
    if (!rule || rule.enabled === false) return false;
    const pattern = String(rule.pattern || '').trim();
    if (!pattern) return false;
    const values = [String(name || ''), String(display || '')];
    return values.some((value) => {
      const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
      try { return new RegExp('^' + escaped + '$').test(value); } catch (_) { return value === pattern; }
    });
  }

  function resolveProfile(projectProfile) {
    const project = normalizeProfile(projectProfile, projectProfile && projectProfile.projectKey);
    const builtins = builtinRules();
    const projectById = new Map();
    for (const rule of project.rules) {
      if (!rule || !rule.id) continue;
      projectById.set(rule.id, rule);
      if (rule.enabled === false) projectById.set(rule.id, null);
    }
    const deleted = new Set(project.deleted);
    const projectRules = project.rules.filter((rule) => rule.enabled !== false && !deleted.has(rule.id));
    const projectIds = new Set(projectRules.map((rule) => rule.id));
    const mergedBuiltins = builtins
      .filter((rule) => !deleted.has(rule.id))
      .map((rule) => projectById.has(rule.id) ? null : rule)
      .filter(Boolean);
    // Project rules win by being resolved first. Within a layer, higher
    // priority wins; insertion order breaks ties deterministically.
    const sortRules = (rules) => rules
      .map((rule, index) => ({ rule, index }))
      .sort((a, b) => (b.rule.priority - a.rule.priority) || (a.index - b.index))
      .map((item) => item.rule);
    return sortRules(projectRules).concat(sortRules(mergedBuiltins));
  }

  function classifyToken(token, resolvedOrProfile) {
    if (token && token.t === 'newline') {
      const rule = normalizeRule(BUILTIN_RULES[0], { source: 'builtin' });
      return { category: 'newline', rule, countForLimit: false, qaExempt: true,
               limits: { maxChars: null, maxLines: null } };
    }
    const rules = Array.isArray(resolvedOrProfile)
      ? resolvedOrProfile
      : resolveProfile(resolvedOrProfile);
    const name = String((token && (token.name || (token.attrs && token.attrs.name))) || '');
    const display = String((token && (token.display && token.display.text || token.display
      || (token.attrs && token.attrs.displayText))) || '');
    for (const rule of rules) {
      // Newline semantics bind to the native Tag identity (name) only. Display
      // text is presentational (ADR-0010); a display-keyed newline rule would
      // reclassify inline Tags as line breaks and remove them from the editor.
      const matched = rule.category === 'newline'
        ? ruleMatches(rule, name, '')
        : ruleMatches(rule, name, display);
      if (!matched) continue;
      return {
        category: rule.category,
        rule,
        countForLimit: !!rule.countForLimit,
        qaExempt: !!rule.qaExempt,
        limits: rule.limits || { maxChars: null, maxLines: null },
      };
    }
    return {
      category: 'unknown',
      rule: null,
      countForLimit: false,
      qaExempt: true,
      limits: { maxChars: null, maxLines: null },
    };
  }

  const LEGACY_CATEGORIES = {
    newlineTags: 'newline', placeholderTags: 'placeholder', hiddenTags: 'hidden',
    colorTags: 'color', boldTags: 'bold', italicTags: 'italic', underlineTags: 'underline',
  };

  function tagRulesFromProfile(resolvedOrProfile) {
    const rules = Array.isArray(resolvedOrProfile) ? resolvedOrProfile : resolveProfile(resolvedOrProfile);
    const out = {
      newlineTags: ['mq:ch', '\\n'], placeholderTags: [], hiddenTags: [], colorTags: [],
      boldTags: [], italicTags: [], underlineTags: [],
    };
    for (const rule of rules) {
      const key = Object.keys(LEGACY_CATEGORIES).find((name) => LEGACY_CATEGORIES[name] === rule.category);
      if (!key || (rule.category === 'newline' && (rule.pattern === 'mq:ch' || rule.pattern === '\\n'))) continue;
      out[key].push({ pattern: rule.pattern, close: rule.close || '', color: rule.color || '' });
    }
    return out;
  }

  function structureSignature(resolvedOrProfile) {
    const rules = Array.isArray(resolvedOrProfile) ? resolvedOrProfile : resolveProfile(resolvedOrProfile);
    return JSON.stringify(rules.filter((rule) => rule.category === 'newline')
      .map((rule) => [rule.id, rule.pattern, rule.priority]));
  }

  function legacyEntries(legacy, key) {
    return (Array.isArray(legacy && legacy[key]) ? legacy[key] : []).map((raw) => {
      const entry = typeof raw === 'string' ? { pattern: raw } : raw || {};
      return {
        pattern: String(entry.pattern || '').trim(), close: String(entry.close || ''),
        color: String(entry.color || ''),
      };
    }).filter((entry) => entry.pattern);
  }

  function legacyCustomCount(legacy) {
    return Object.keys(LEGACY_CATEGORIES).reduce((count, key) => count + legacyEntries(legacy, key)
      .filter((entry) => key !== 'newlineTags' || !['mq:ch', '\\n', '\n'].includes(entry.pattern)).length, 0);
  }

  function mergeLegacyRules(projectProfile, legacy) {
    const profile = normalizeProfile(projectProfile, projectProfile && projectProfile.projectKey);
    for (const key of Object.keys(LEGACY_CATEGORIES)) {
      legacyEntries(legacy, key).forEach((entry, index) => {
        if (key === 'newlineTags' && ['mq:ch', '\\n', '\n'].includes(entry.pattern)) return;
        const id = 'project:legacy:' + key + ':' + index;
        profile.rules = profile.rules.filter((rule) => rule.id !== id);
        profile.rules.push(normalizeRule({
          id, category: LEGACY_CATEGORIES[key], pattern: entry.pattern,
          close: entry.close, color: entry.color, source: 'project',
        }, { source: 'project' }));
      });
    }
    return profile;
  }

  function projectKeyFromUrl(url) {
    const text = String(url || '');
    if (!text) return '';
    try {
      const parsed = new URL(text);
      const match = /\/projects\/([^/?#]+)\/docs\//.exec(parsed.pathname || '');
      if (!match) return '';
      return parsed.origin + '|' + match[1];
    } catch (_) {
      const match = /\/projects\/([^/?#]+)\/docs\//.exec(text);
      return match ? match[1] : '';
    }
  }

  function loadProjectProfile(storage, projectKey) {
    if (!storage || !projectKey) return emptyProfile(projectKey);
    try {
      const raw = JSON.parse(storage.getItem('serapi:tagProfile:' + projectKey) || 'null');
      return normalizeProfile(raw, projectKey);
    } catch (_) {
      return emptyProfile(projectKey);
    }
  }

  function saveProjectProfile(storage, profile) {
    if (!storage || !profile || !profile.projectKey) return false;
    try {
      const body = normalizeProfile(profile, profile.projectKey);
      body.updatedAt = Date.now();
      storage.setItem('serapi:tagProfile:' + body.projectKey, JSON.stringify(body));
      return true;
    } catch (_) { return false; }
  }

  function removeProjectProfile(storage, projectKey) {
    if (!storage || !projectKey) return false;
    try { storage.removeItem('serapi:tagProfile:' + projectKey); return true; } catch (_) { return false; }
  }

  window.SerapiTagProfile = {
    VERSION,
    CATEGORIES,
    CATEGORY_DEFAULTS,
    BUILTIN_RULES: builtinRules,
    builtinRules,
    emptyProfile,
    normalizeProfile,
    resolveProfile,
    classifyToken,
    ruleMatches,
    tagRulesFromProfile,
    structureSignature,
    legacyCustomCount,
    mergeLegacyRules,
    projectKeyFromUrl,
    loadProjectProfile,
    saveProjectProfile,
    removeProjectProfile,
  };
})();
