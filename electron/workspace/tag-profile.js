/* Project-scoped tag semantics foundation.
 *
 * Two persisted layers:
 *   global custom profile (factory-seeded, user-modifiable, shared across projects)
 *   + project profile (overrides/custom, per project)
 *
 * Project profiles store only diffs, never a stale full copy. Project rules are
 * resolved before the global layer so a project can always win: replace a
 * global rule by id, disable it with `deleted`, or add custom rules.
 *
 * E278: the family fallback (mq:rxt 占位变量) was removed. Unconfigured tags
 * classify as "unknown" and render exactly as memoQ shows them; rules created
 * from a clicked tag bind its specific identity (name + display condition).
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

  // Factory seed for the global layer. Intentionally conservative: only tags
  // whose semantics are certain ship by default, and there is deliberately NO
  // family fallback rule — unconfigured tags render as-is (E278). The seed is
  // written to storage on first run and becomes user-modifiable from then on.
  const GLOBAL_PROFILE_KEY = 'serapi:tagProfile:global';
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
      display: String(raw.display || ''),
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
      ? raw.rules.map((rule) => normalizeRule(rule)).filter(Boolean)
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

  function matchPattern(pattern, value) {
    const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    try { return new RegExp('^' + escaped + '$').test(value); } catch (_) { return value === pattern; }
  }

  function ruleMatches(rule, name, display) {
    if (!rule || rule.enabled === false) return false;
    const pattern = String(rule.pattern || '').trim();
    if (!pattern) return false;
    // A display condition narrows the rule to one specific tag identity: the
    // name must match the pattern AND the display must match the condition.
    // Without it, legacy behavior stands: pattern matches name OR display.
    const displayPattern = String(rule.display || '').trim();
    if (displayPattern) {
      return matchPattern(pattern, String(name || '')) && matchPattern(displayPattern, String(display || ''));
    }
    const values = [String(name || ''), String(display || '')];
    return values.some((value) => matchPattern(pattern, value));
  }

  function resolveProfile(projectProfile, globalProfile) {
    const project = normalizeProfile(projectProfile, projectProfile && projectProfile.projectKey);
    // Single-arg callers (and storage-less environments) get the factory seed.
    const global = globalProfile === undefined
      ? normalizeProfile({ projectKey: GLOBAL_PROFILE_KEY, rules: BUILTIN_RULES }, GLOBAL_PROFILE_KEY)
      : normalizeProfile(globalProfile, GLOBAL_PROFILE_KEY);
    const globalById = new Map();
    for (const rule of global.rules) {
      if (!rule || !rule.id) continue;
      globalById.set(rule.id, rule);
    }
    const globalDeleted = new Set(global.deleted);
    const globalRules = global.rules.filter((rule) => rule.enabled !== false && !globalDeleted.has(rule.id));
    const projectById = new Map();
    for (const rule of project.rules) {
      if (!rule || !rule.id) continue;
      projectById.set(rule.id, rule);
      if (rule.enabled === false) projectById.set(rule.id, null);
    }
    const deleted = new Set(project.deleted);
    const projectRules = project.rules.filter((rule) => rule.enabled !== false && !deleted.has(rule.id));
    const projectIds = new Set(projectRules.map((rule) => rule.id));
    const mergedGlobal = globalRules
      .filter((rule) => !deleted.has(rule.id))
      .map((rule) => projectById.has(rule.id) ? null : rule)
      .filter(Boolean);
    // Project rules win by being resolved first. Within a layer, higher
    // priority wins; insertion order breaks ties deterministically.
    const sortRules = (rules) => rules
      .map((rule, index) => ({ rule, index }))
      .sort((a, b) => (b.rule.priority - a.rule.priority) || (a.index - b.index))
      .map((item) => item.rule);
    return sortRules(projectRules).concat(sortRules(mergedGlobal));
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
      // A rule WITH a display condition may pass display through: the name
      // match stays mandatory, the condition only narrows within the family.
      const hasDisplayCondition = !!String(rule.display || '').trim();
      const matched = rule.category === 'newline' && !hasDisplayCondition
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

  // P2-03: the logical project key (origin|projectGuid) stays in memory for
  // UI display and matching, but the persisted key/body only ever contain the
  // stable hashed alias from persistence-core.
  function projectProfileAlias(projectKey) {
    const core = window.SerapiPersistenceCore;
    if (!core || typeof core.hashedKeyAlias !== 'function') return '';
    try { return String(core.hashedKeyAlias(String(projectKey || '')) || ''); } catch (_) { return ''; }
  }

  function readStoredProfile(storage, key) {
    if (!storage || !key) return null;
    try {
      const raw = JSON.parse(storage.getItem(key) || 'null');
      return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : null;
    } catch (_) { return null; }
  }

  function loadProjectProfile(storage, projectKey) {
    if (!storage || !projectKey) return emptyProfile(projectKey);
    const alias = projectProfileAlias(projectKey);
    if (!alias) return emptyProfile(projectKey);
    const hashedKey = 'serapi:tagProfile:' + alias;
    const stored = readStoredProfile(storage, hashedKey);
    if (stored) {
      const profile = normalizeProfile(stored, projectKey);
      profile.projectKey = String(projectKey);
      // A verified hashed profile wins; drop a leftover plaintext duplicate so
      // no real project identity stays behind.
      const duplicateKey = 'serapi:tagProfile:' + String(projectKey);
      if (duplicateKey !== hashedKey) {
        try { if (storage.getItem(duplicateKey) !== null) storage.removeItem(duplicateKey); } catch (_) {}
      }
      return profile;
    }
    const legacyKey = 'serapi:tagProfile:' + String(projectKey);
    if (legacyKey === hashedKey) return emptyProfile(projectKey);
    const legacy = readStoredProfile(storage, legacyKey);
    if (!legacy) return emptyProfile(projectKey);
    const profile = normalizeProfile(legacy, projectKey);
    profile.projectKey = String(projectKey);
    // Read-through migration: write the hashed profile with an alias body
    // projectKey. The plaintext key is removed only after the hashed copy is
    // verified; a failed write leaves the legacy profile readable in place.
    try {
      const body = normalizeProfile(legacy, projectKey);
      body.projectKey = alias;
      const serialized = JSON.stringify(body);
      storage.setItem(hashedKey, serialized);
      if (storage.getItem(hashedKey) === serialized) storage.removeItem(legacyKey);
    } catch (_) {}
    return profile;
  }

  function saveProjectProfile(storage, profile) {
    if (!storage || !profile || !profile.projectKey) return false;
    const alias = projectProfileAlias(profile.projectKey);
    if (!alias) return false;
    try {
      const body = normalizeProfile(profile, profile.projectKey);
      body.projectKey = alias;
      body.updatedAt = Date.now();
      const hashedKey = 'serapi:tagProfile:' + alias;
      const serialized = JSON.stringify(body);
      storage.setItem(hashedKey, serialized);
      if (storage.getItem(hashedKey) !== serialized) return false;
      const legacyKey = 'serapi:tagProfile:' + String(profile.projectKey);
      if (legacyKey !== hashedKey) {
        try { if (storage.getItem(legacyKey) !== null) storage.removeItem(legacyKey); } catch (_) {}
      }
      return true;
    } catch (_) { return false; }
  }

  function removeProjectProfile(storage, projectKey) {
    if (!storage || !projectKey) return false;
    try {
      const alias = projectProfileAlias(projectKey);
      if (alias) storage.removeItem('serapi:tagProfile:' + alias);
      const legacyKey = 'serapi:tagProfile:' + String(projectKey);
      if (legacyKey !== 'serapi:tagProfile:' + alias) storage.removeItem(legacyKey);
      return true;
    } catch (_) { return false; }
  }

  function factoryGlobalProfile() {
    const profile = normalizeProfile({ projectKey: GLOBAL_PROFILE_KEY, rules: BUILTIN_RULES },
      GLOBAL_PROFILE_KEY);
    profile.rules = profile.rules.map((rule) => ({ ...rule, source: 'global' }));
    return profile;
  }

  // Seeding persists immediately so the factory preset becomes a real,
  // user-modifiable layer on first run and never reappears once deleted.
  function loadGlobalProfile(storage) {
    if (!storage) return factoryGlobalProfile();
    let raw = null;
    try { raw = JSON.parse(storage.getItem(GLOBAL_PROFILE_KEY) || 'null'); } catch (_) { raw = null; }
    if (!raw) {
      const seeded = factoryGlobalProfile();
      try { storage.setItem(GLOBAL_PROFILE_KEY, JSON.stringify(seeded)); } catch (_) {}
      return seeded;
    }
    const profile = normalizeProfile(raw, GLOBAL_PROFILE_KEY);
    profile.rules = profile.rules.map((rule) => (rule.source === 'project' ? { ...rule, source: 'global' } : rule));
    return profile;
  }

  function saveGlobalProfile(storage, profile) {
    if (!storage || !profile) return false;
    try {
      const body = normalizeProfile(profile, GLOBAL_PROFILE_KEY);
      body.projectKey = GLOBAL_PROFILE_KEY;
      body.rules = body.rules.map((rule) => ({ ...rule, source: 'global' }));
      body.updatedAt = Date.now();
      storage.setItem(GLOBAL_PROFILE_KEY, JSON.stringify(body));
      return true;
    } catch (_) { return false; }
  }

  // Global rules are inherited, but older builds saved the same rule as a
  // project override with a different id. Such a project rule still matches
  // first and silently hides the later global rule. Detect those stale
  // same-semantic rules; an explicit same-id project override or project
  // deletion remains intentional and is not a conflict.
  function ruleSemanticKey(rule) {
    return [
      String(rule && rule.category || ''),
      String(rule && rule.pattern || '').trim(),
      String(rule && rule.display || '').trim(),
    ].join('\u0000');
  }

  function storedProjectProfiles(storage) {
    const out = [];
    if (!storage) return out;
    try {
      const keys = [];
      if (typeof storage.length === 'number' && typeof storage.key === 'function') {
        for (let i = 0; i < storage.length; i += 1) {
          const key = storage.key(i);
          if (key) keys.push(key);
        }
      } else {
        for (const key of Object.keys(storage)) {
          if (!storage.getItem(key)) continue;
          keys.push(key);
        }
      }
      for (const key of keys) {
        if (!String(key).startsWith('serapi:tagProfile:') || key === GLOBAL_PROFILE_KEY
          || String(key).startsWith(GLOBAL_PROFILE_KEY + ':')) continue;
        let raw = null;
        try { raw = JSON.parse(storage.getItem(key) || 'null'); } catch (_) { raw = null; }
        if (!raw || typeof raw !== 'object') continue;
        const suffix = String(key).slice('serapi:tagProfile:'.length);
        const profile = normalizeProfile(raw, suffix);
        profile.projectKey = suffix;
        out.push({ key, profile });
      }
    } catch (_) {}
    return out;
  }

  function findGlobalRuleConflicts(storage, globalRule) {
    if (!globalRule || !String(globalRule.pattern || '').trim()) return [];
    const wanted = ruleSemanticKey(globalRule);
    const out = [];
    for (const entry of storedProjectProfiles(storage)) {
      const deleted = new Set(entry.profile.deleted || []);
      if (deleted.has(String(globalRule.id))) continue;
      for (const rule of entry.profile.rules || []) {
        if (!rule || rule.enabled === false) continue;
        if (String(rule.id) === String(globalRule.id)) continue;
        if (ruleSemanticKey(rule) !== wanted) continue;
        out.push({ storageKey: entry.key, profileKey: entry.profile.projectKey, ruleId: rule.id, rule });
      }
    }
    return out;
  }

  function removeGlobalRuleConflicts(storage, globalRule) {
    const conflicts = findGlobalRuleConflicts(storage, globalRule);
    if (!conflicts.length) return 0;
    const idsByKey = new Map();
    for (const conflict of conflicts) {
      if (!idsByKey.has(conflict.storageKey)) idsByKey.set(conflict.storageKey, new Set());
      idsByKey.get(conflict.storageKey).add(String(conflict.ruleId));
    }
    let removed = 0;
    for (const entry of storedProjectProfiles(storage)) {
      const ids = idsByKey.get(entry.key);
      if (!ids || !ids.size) continue;
      const before = entry.profile.rules.length;
      entry.profile.rules = entry.profile.rules.filter((rule) => !ids.has(String(rule && rule.id)));
      removed += before - entry.profile.rules.length;
      if (removed && !saveProjectProfile(storage, entry.profile)) return 0;
    }
    return removed;
  }

  // Decides what clicking a source-tag pill should do: edit the rule that
  // matched, or propose a new rule bound to the tag's specific identity
  // (name + display) — never a family-wide pattern (E278).
  function pillRuleAction(token, resolvedOrProfile) {
    const hit = classifyToken(token || {}, resolvedOrProfile);
    if (hit && hit.rule) return { mode: 'edit', rule: hit.rule };
    const name = String((token && (token.name || (token.attrs && token.attrs.name))) || '');
    const display = String((token && (token.display && (token.display.text || token.display)
      || (token.attrs && token.attrs.displayText))) || '');
    return { mode: 'new', pattern: name, display, label: '' };
  }

  window.SerapiTagProfile = {
    VERSION,
    CATEGORIES,
    CATEGORY_DEFAULTS,
    GLOBAL_PROFILE_KEY,
    BUILTIN_RULES: builtinRules,
    builtinRules,
    emptyProfile,
    normalizeProfile,
    resolveProfile,
    classifyToken,
    ruleMatches,
    pillRuleAction,
    tagRulesFromProfile,
    structureSignature,
    legacyCustomCount,
    mergeLegacyRules,
    projectKeyFromUrl,
    projectProfileAlias,
    loadProjectProfile,
    saveProjectProfile,
    removeProjectProfile,
    loadGlobalProfile,
    saveGlobalProfile,
    findGlobalRuleConflicts,
    removeGlobalRuleConflicts,
  };
})();
