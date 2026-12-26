/* 术语服务编排：TB 列表、空模板、快捷添加。网络/推送由 bridge 注入。 */
export function create(deps) {
    function responseFailure(r, body, label) {
      if (!r || r.ok === false || (Number(r.status) >= 400)) {
        return (body && (body.ErrorDetails || body.ErrorMessage)) || (label + ' HTTP ' + (r && r.status || 'error'));
      }
      if (body && body.SessionExpired) return '会话过期，请重新登录 memoQ';
      if (body && body.Success === false) return (body.ErrorDetails || body.ErrorMessage || (label + ' 未成功'));
      var value = body && body.Value;
      if (value && value.Result !== undefined && Number(value.Result) !== 0) {
        return value.ErrorMessage || (label + ' 被 memoQ 拒绝');
      }
      return '';
    }
    function readResponse(r, label) {
      if (!r) return Promise.reject(new Error(label + ' 无响应'));
      if (typeof r.text === 'function') {
        return r.text().then(function (txt) {
          var body = {};
          if (String(txt || '').trim()) {
            try { body = JSON.parse(txt); } catch (_) { body = {}; }
          }
          var error = responseFailure(r, body, label);
          if (error) throw new Error(error);
          return body;
        });
      }
      return Promise.resolve(r.json()).then(function (body) {
        var error = responseFailure(r, body || {}, label);
        if (error) throw new Error(error);
        return body || {};
      });
    }
    function checkResponseError(r, label) {
      if (!r || r.ok === false || (Number(r.status) >= 400)) {
        throw new Error(label + ' HTTP ' + (r && r.status || 'error'));
      }
    }
    function termTbList(prj, tgtLang) {
      return deps.post('TranslationService/ListServerProjectTBs', {
        projectGuid: prj, targetLanguage: tgtLang || '',
      }).then(function (r) {
        var b = r.body || {};
        if (b.SessionExpired) throw new Error('会话过期，请重新登录 memoQ');
        if (r.status !== 200 || b.Success === false) {
          throw new Error(b.ErrorDetails || b.ErrorMessage || ('HTTP ' + r.status));
        }
        var raw = Array.isArray(b) ? b : (Array.isArray(b.Value) ? b.Value : []);
        return raw.map(function (f) {
          return { guid: String(f.TBGuid || ''), name: String(f.TBName || f.TBGuid || ''),
                   primary: !!f.IsPrimary };
        }).filter(function (f) { return !!f.guid; });
      });
    }
    // 术语库模板（GetEmptyMetaList）→ AddNewEntry 需要的 camelCase EntryGui；
    // 模板里每层通常已有一条空术语占位，缺了就补一条，其余重复项标记删除。
    function termTemplateEntryGui(tpl, tbGuid) {
      function guiMeta(m) { return deps.model.termMetaToGui(m || {}); }
      function guiTerm(t) {
        return {
          termId: t.TermId, termText: String(t.TermText || ''),
          termWildText: String(t.TermWildText || t.TermText || ''),
          isDeleted: !!t.IsDeleted, metaInfos: (t.MetaInfos || []).map(guiMeta),
          isMetaListRendered: false,
        };
      }
      function guiLang(lang) {
        var terms = (lang.TermLevelMetaInfos || []).map(guiTerm);
        if (!terms.length) {
          terms.push({ termId: -1, termText: '', termWildText: '', isDeleted: false,
                       metaInfos: [], isMetaListRendered: false });
        }
        return {
          languageCode: String(lang.LanguageCode || ''), languageID: lang.LanguageID,
          languageName: String(lang.LanguageName || ''), isDeleted: !!lang.IsDeleted,
          metaInfos: (lang.MetaInfos || []).map(guiMeta),
          termLevelMetaInfos: terms, isMetaListRendered: false,
        };
      }
      return {
        tbGuid: tbGuid, readOnlyTB: !!tpl.ReadOnlyTb, entryId: -1,
        prettyPrintHtml: String(tpl.PrettyPrintHtml || ''),
        relationships: (tpl.Relationships || []).slice(),
        entryNeedsModeration: false,
        entryLevelMetaInfos: (tpl.EntryLevelMetaInfos || []).map(guiMeta),
        languageLevelMetaInfos: (tpl.LanguageLevelMetaInfos || []).map(guiLang),
        isMetaListRendered: false,
      };
    }
    function termAlignQuickLayers(entry, srcLang, tgtLang) {
      var layers = entry.languageLevelMetaInfos || [];
      function base(code) { return String(code || '').trim().toLowerCase().split('-')[0]; }
      function find(code) {
        var want = String(code || '').trim().toLowerCase();
        if (!want) return null;
        for (var i = 0; i < layers.length; i++) {
          var have = String(layers[i].languageCode || '').trim().toLowerCase();
          if (have && (have === want || base(have) === base(want))) return layers[i];
        }
        return null;
      }
      var src = find(srcLang);
      var tgt = find(tgtLang);
      if (src && tgt && src === tgt) tgt = null;
      if (!src || !tgt) {
        // 模板顺序兜底：第一层原文、第二层译文（旧版 qTerm.Entry 也按此顺序覆写）。
        if (!src) src = layers[0] || null;
        if (!tgt) {
          for (var i = 0; i < layers.length; i++) {
            if (layers[i] !== src) { tgt = layers[i]; break; }
          }
        }
      }
      return { src: src, tgt: tgt };
    }
    function termCreateNew(req, tb, source, target, srcLang, tgtLang) {
      var doc = String((deps.docBase && deps.docBase()) || '');
      if (!doc) return Promise.reject(new Error('文档 API 路径未找到'));
      var trans = doc.replace('/api/editor/', '/api/translation/');
      var h = deps.headers ? deps.headers() : {};
      return deps.fetch(trans + '/info', { headers: h }).then(function (r) {
        return r.json();
      }).then(function (info) {
        var src = String(srcLang || (info && info.project && info.project.sourceLang
          && info.project.sourceLang.code) || '');
        var tgt = String(tgtLang || (info && info.document && info.document.targetLang
          && info.document.targetLang.code) || '');
        if (!src || !tgt) throw new Error('未能识别文档语言');
        var fd = new FormData();
        // Same form shape as the native Create term base entry dialog.
        [["Languages[" + src + "][Definition]", ""],
         ["Languages[" + tgt + "][Definition]", ""],
         ["Languages[" + src + "][Terms][0][Id]", "1"],
         ["Languages[" + src + "][Terms][0][Term]", source],
         ["Languages[" + src + "][Terms][0][IsForbidden]", "false"],
         ["Languages[" + src + "][Terms][0][Matching]", "half"],
         ["Languages[" + src + "][Terms][0][CaseSensitivity]", "permissive"],
         ["Languages[" + src + "][Terms][0][Context]", ""],
         ["Languages[" + tgt + "][Terms][0][Id]", "1"],
         ["Languages[" + tgt + "][Terms][0][Term]", target],
         ["Languages[" + tgt + "][Terms][0][IsForbidden]", "false"],
         ["Languages[" + tgt + "][Terms][0][Matching]", "half"],
         ["Languages[" + tgt + "][Terms][0][CaseSensitivity]", "permissive"],
         ["Languages[" + tgt + "][Terms][0][Context]", ""]].forEach(function (pair) {
          fd.append(pair[0], pair[1]);
        });
        return deps.fetch(doc + '/resources/termbases/' + encodeURIComponent(tb.guid)
          + '/entries/create', {
          method: 'POST', credentials: 'same-origin', headers: h, body: fd,
        });
      }).then(function (r) {
        return r.text().then(function (txt) {
          var body = {};
          try { body = JSON.parse(txt || '{}') || {}; } catch (e) { body = {}; }
          var err = '';
          if (!r.ok) {
            err = String(body.ErrorMessage || body.ErrorDetails || '').trim()
              || (r.status === 409 ? '术语已存在'
                : ('HTTP ' + r.status + (String(txt || '').trim() ? '' : ' · 空响应体')));
          } else if (body.SessionExpired) {
            err = '会话过期，请重新登录 memoQ';
          } else if (body.Success === false) {
            err = String(body.ErrorMessage || body.ErrorDetails || '').trim() || '术语添加未成功';
          } else {
            var value = body.Value;
            if (value && value.Result !== undefined && Number(value.Result) !== 0) {
              err = String(value.ErrorMessage || '').trim() || 'memoQ 拒绝了这次术语添加';
            }
          }
          if (err) {
            if (/already\s+exists?|already\s+present|duplicate|exists?\s+already|term.*exist|已存在|既に存在|már\s+létezik/i.test(err)) {
              err = '术语已存在';
            }
            throw new Error(err);
          }
          deps.push('term-quick-result', {
            req: req, ok: true, quick: true, tbGuid: tb.guid, tbName: tb.name,
            source: source, target: target,
          });
        });
      });
    }

    function termQuickAddEntry(req, tb, source, target, srcLang, tgtLang, prj) {
      return deps.post('QTermService/GetEmptyMetaList', {
        tbGuid: tb.guid, projectGuid: prj,
      }).then(function (r) {
        var b = r.body || {};
        if (b.SessionExpired) throw new Error('会话过期，请重新登录 memoQ');
        if (r.status !== 200 || b.Success === false) {
          throw new Error(b.ErrorDetails || b.ErrorMessage || ('HTTP ' + r.status));
        }
        var data = Array.isArray(b) ? b : (b.Value || []);
        if (!Array.isArray(data) || !data[0]
            || !Array.isArray(data[0].LanguageLevelMetaInfos)) {
          throw new Error('memoQ 返回了无法识别的术语库模板');
        }
        var entry = termTemplateEntryGui(data[0], tb.guid);
        if (entry.readOnlyTB) throw new Error('所选术语库为只读，无法添加术语');
        var pair = termAlignQuickLayers(entry, srcLang, tgtLang);
        if (!pair.src || !pair.tgt) throw new Error('术语库缺少可用的原文/译文语言层');
        if (srcLang) pair.src.languageCode = srcLang;
        if (tgtLang) pair.tgt.languageCode = tgtLang;
        pair.src.termLevelMetaInfos[0].termText = source;
        pair.src.termLevelMetaInfos[0].termWildText = source;
        pair.tgt.termLevelMetaInfos[0].termText = target;
        pair.tgt.termLevelMetaInfos[0].termWildText = target;
        return deps.post('QTermService/AddNewEntry', {
          TBGuid: tb.guid, EntryGui: entry, ProjectGuid: prj,
        });
      }).then(function (r) {
        var b = r.body || {};
        if (b.SessionExpired) throw new Error('会话过期，请重新登录 memoQ');
        if (r.status !== 200 || b.Success === false) {
          throw new Error(b.ErrorDetails || b.ErrorMessage || ('HTTP ' + r.status));
        }
        var value = b.Value || {};
        if (value.Result !== undefined && Number(value.Result) !== 0) {
          throw new Error(value.ErrorMessage || 'memoQ 拒绝了这次术语添加');
        }
        deps.push('term-quick-result', {
          req: req, ok: true, quick: true, tbGuid: tb.guid, tbName: tb.name,
          source: source, target: target,
        });
      });
    }

    function termContext(req) {
      try {
        var kind = deps.detectEditor();
        if (kind === 'new') {
          var doc = String(deps.docBase() || '');
          if (!doc) return deps.fail('term-context', req, '文档 API 路径未找到');
          var h = deps.headers ? deps.headers() : {};
          deps.fetch(doc + '/resources/meta', { headers: h }).then(function (r) {
            return r.json();
          }).then(function (meta) {
            var raw = (meta && meta.termBase) || [];
            var items = raw.map(function (tb) {
              return { guid: String(tb.id || ''), name: String(tb.name || tb.id || ''),
                       primary: !!tb.isPrimary, readOnly: !!tb.isReadOnly,
                       languages: tb.languages || [] };
            }).filter(function (tb) { return !!tb.guid; });
            if (!items.length) throw new Error('当前项目没有挂接术语库');
            var primary = items.filter(function (tb) { return tb.primary; })[0];
            deps.push('term-context', {
              req: req, items: items,
              selected: primary ? primary.guid : items[0].guid,
            });
          }).catch(function (e) { deps.fail('term-context', req, e.message || e); });
          return { ok: true };
        }
      } catch (e) { deps.fail('term-context', req, e.message || e); }
      return { ok: true };
    }

    function pushLegacyTermDetail(req, tbGuid, entry, prj, codes) {
      var src = deps.language(entry, codes.src);
      var tgt = deps.language(entry, codes.tgt);
      var languages = (entry.LanguageLevelMetaInfos || []).map(function (lang) {
        var role = 'other';
        if (lang === src) role = 'source';
        else if (lang === tgt) role = 'target';
        return deps.languageDetail(lang, role);
      });
      deps.push('term-detail', {
        req: req,
        tbGuid: tbGuid,
        entryId: entry.EntryId,
        projectGuid: prj,
        readOnly: !!entry.ReadOnlyTb,
        sourceLang: src ? String(src.LanguageCode || '') : '',
        targetLang: tgt ? String(tgt.LanguageCode || '') : '',
        sourceDefinition: src ? deps.metaValue(src, 'Definition') : '',
        targetDefinition: tgt ? deps.metaValue(tgt, 'Definition') : '',
        sourceExamples: src ? deps.examples(src) : [],
        targetExamples: tgt ? deps.examples(tgt) : [],
        languages: languages,
      });
    }

    function termDetail(req, params) {
      params = params || {};
      var tbGuid = String(params.tbGuid || '');
      var entryId = params.entryId;
      if (!tbGuid || entryId === undefined || entryId === null || entryId === '') {
        return deps.fail('term-detail', req, '缺少术语条目信息');
      }
      try {
        var kind = deps.detectEditor();
        if (kind !== 'new') {
          return deps.fail('term-detail', req, '新版编辑器尚未就绪');
        }
        var isNew = kind === 'new';
        var legacyTermEdit = !!(window.__md && window.__md.__legacyTermEdit);
        if (isNew && !legacyTermEdit) {
          // The new editor has a REST term-entry endpoint. QTermService is an
          // old-editor endpoint and can return 401 here even though the hit
          // itself was loaded successfully.
          var doc = String((deps.docBase && deps.docBase()) || '');
          if (!doc) return deps.fail('term-detail', req, '文档 API 路径未找到');
          var hdr = deps.headers ? deps.headers() : {};
          deps.fetch(doc + '/resources/termbases/' + encodeURIComponent(tbGuid)
            + '/entries/' + encodeURIComponent(String(entryId)), { headers: hdr })
            .then(function (r) {
              if (!r || !r.ok) throw new Error('HTTP ' + (r ? r.status : '?'));
              return r.json();
            })
            .then(function (entry) {
              entry = entry || {};
              var langs = entry.languages && typeof entry.languages === 'object'
                ? entry.languages : {};
              var codes = Object.keys(langs);
              var srcCode = String(params.sourceLang || '').trim();
              var tgtCode = String(params.targetLang || '').trim();
              var findCode = function (wanted) {
                if (!wanted) return '';
                if (langs[wanted]) return wanted;
                var lower = wanted.toLowerCase();
                for (var i = 0; i < codes.length; i++) {
                  if (String(codes[i]).toLowerCase() === lower) return codes[i];
                }
                return '';
              };
              srcCode = findCode(srcCode) || codes[0] || '';
              tgtCode = findCode(tgtCode)
                || codes[Math.min(1, Math.max(0, codes.length - 1))] || '';
              if (srcCode === tgtCode) tgtCode = '';
              var cardFor = function (code) {
                var layer = langs[code] || {};
                var termsIn = Array.isArray(layer.terms) ? layer.terms : [];
                var terms = [], examples = [], fields = [];
                for (var ti = 0; ti < termsIn.length; ti++) {
                  var term = termsIn[ti] || {};
                  var value = String(term.term || term.Term || '');
                  if (value) terms.push(value);
                  var example = String(term.example || term.Example || '');
                  if (example) examples.push(example);
                  var termFields = term.fields || [];
                  for (var tf = 0; tf < termFields.length; tf++) {
                    var f = termFields[tf] || {};
                    if (f.value) fields.push({ name: String(f.name || ''), value: String(f.value) });
                  }
                }
                var layerFields = Array.isArray(layer.fields) ? layer.fields : [];
                for (var lf = 0; lf < layerFields.length; lf++) {
                  var lfield = layerFields[lf] || {};
                  if (lfield.value) fields.push({ name: String(lfield.name || ''), value: String(lfield.value) });
                }
                return {
                  role: code === srcCode ? 'source' : (code === tgtCode ? 'target' : 'other'),
                  code: code, terms: terms,
                  definition: String(layer.definition || layer.Definition || ''),
                  examples: examples, fields: fields,
                };
              };
              var languages = codes.map(cardFor);
              var srcCard = languages.filter(function (x) { return x.code === srcCode; })[0] || {};
              var tgtCard = languages.filter(function (x) { return x.code === tgtCode; })[0] || {};
              deps.push('term-detail', {
                req: req, tbGuid: tbGuid, entryId: entry.entryId === undefined ? entryId : entry.entryId,
                projectGuid: '', readOnly: !!(entry.readOnlyTb || entry.isReadOnly || entry.readOnly),
                sourceLang: srcCode, targetLang: tgtCode,
                sourceDefinition: srcCard.definition || '', targetDefinition: tgtCard.definition || '',
                sourceExamples: srcCard.examples || [], targetExamples: tgtCard.examples || [],
                languages: languages,
              });
            }).catch(function (e) {
              deps.fail('term-detail', req, e && e.message ? e.message : e);
            });
          return { ok: true };
        }
        if (isNew) {
          var legacyPrj = String(params.projectGuid || '') || deps.newProjectGuidFromUrl();
          if (!legacyPrj) throw new Error('项目 GUID 未找到');
          deps.getEntry(tbGuid, entryId, legacyPrj).then(function (entry) {
            pushLegacyTermDetail(req, tbGuid, entry, legacyPrj, deps.langCodes(entry, params));
          }).catch(function (e) { deps.fail('term-detail', req, e.message || e); });
          return { ok: true };
        }
        var core = deps.termCore();
        if (!core.sourceLangCode || !core.targetLangCode) {
          throw new Error('memoQ 语言信息尚未就绪，请先点击原文或译文段后再试');
        }
        var prj = String(params.projectGuid || '') || deps.termProjectGuid(core);
        if (!prj) throw new Error('项目 GUID 未找到');
        deps.getEntry(tbGuid, entryId, prj).then(function (entry) {
          pushLegacyTermDetail(req, tbGuid, entry, prj,
            { src: core.sourceLangCode, tgt: core.targetLangCode });
        }).catch(function (e) { deps.fail('term-detail', req, e.message || e); });
      } catch (e) { deps.fail('term-detail', req, e.message || e); }
      return { ok: true };
    }

    function termEditNew(req, params, tbGuid, entryId) {
      var doc = String((deps.docBase && deps.docBase()) || '');
      var trans = doc.replace('/api/editor/', '/api/translation/');
      var h = deps.headers ? deps.headers() : {};
      var source = String(params.source || '').trim();
      var target = String(params.target || '').trim();
      Promise.all([
        deps.fetch(doc + '/resources/termbases/' + encodeURIComponent(tbGuid)
          + '/entries/' + encodeURIComponent(String(entryId)), { headers: h })
          .then(function (r) { checkResponseError(r, '术语条目读取'); return r.json(); })
          .then(function (body) {
            var error = responseFailure({ ok: true, status: 200 }, body, '术语条目读取');
            if (error) throw new Error(error);
            return body;
          }),
        deps.fetch(trans + '/info', { headers: h }).then(function (r) {
          checkResponseError(r, '文档语言读取');
          return r.json();
        }),
      ]).then(function (out) {
        var entry = out[0] || {};
        var info = out[1] || {};
        var srcCode = String((info.project && info.project.sourceLang &&
                              info.project.sourceLang.code) || params.sourceLang || '');
        var tgtCode = String((info.document && info.document.targetLang &&
                              info.document.targetLang.code) || params.targetLang || '');
        var langs = entry.languages || {};
        var src = langs[srcCode] || { terms: [], definition: '' };
        var tgt = langs[tgtCode] || { terms: [], definition: '' };
        langs[srcCode] = src;
        langs[tgtCode] = tgt;
        src.terms = src.terms || [];
        tgt.terms = tgt.terms || [];
        src.terms[0] = src.terms[0] || { id: 1, isForbidden: false,
                                         matching: 'half', caseSensitivity: 'permissive',
                                         context: '' };
        tgt.terms[0] = tgt.terms[0] || { id: 1, isForbidden: false,
                                         matching: 'half', caseSensitivity: 'permissive',
                                         context: '' };
        src.terms[0].term = source;
        tgt.terms[0].term = target;
        src.terms[0].example = String(params.sourceExample || '');
        tgt.terms[0].example = String(params.targetExample || '');
        src.definition = String(params.sourceDefinition || '');
        tgt.definition = String(params.targetDefinition || '');
        var fd = new FormData();
        fd.append('EntryId', String(entry.entryId === undefined ? entryId : entry.entryId));
        Object.keys(langs).forEach(function (code) {
          var lang = langs[code] || {};
          fd.append('Languages[' + code + '][Definition]', String(lang.definition || ''));
          (lang.terms || []).forEach(function (term, i) {
            ['Id', 'Term', 'IsForbidden', 'Matching', 'CaseSensitivity', 'Context', 'Example']
              .forEach(function (key) {
                var srcKey = key.charAt(0).toLowerCase() + key.slice(1);
                var val = key === 'Id' ? term.id : term[srcKey];
                if (val !== undefined && val !== null) {
                  fd.append('Languages[' + code + '][Terms][' + i + '][' + key + ']', String(val));
                }
              });
          });
        });
        Object.keys(entry.builtInMetas || {}).forEach(function (key) {
          fd.append('BuiltInMetas[' + key + ']', String(entry.builtInMetas[key]));
        });
        return deps.fetch(doc + '/resources/termbases/' + encodeURIComponent(tbGuid)
          + '/entries/' + encodeURIComponent(String(entryId)), {
          method: 'POST', credentials: 'same-origin', headers: h, body: fd,
        }).then(function (r) {
          return readResponse(r, '术语条目保存');
        }).then(function () {
          deps.push('term-edit-result', {
            req: req, ok: true, entryId: entry.entryId === undefined ? entryId : entry.entryId,
            tbGuid: tbGuid, source: source, target: target,
          });
        });
      }).catch(function (e) { deps.fail('term-edit-result', req, e.message || e); });
      return { ok: true };
    }

    function termEdit(req, params) {
      params = params || {};
      var tbGuid = String(params.tbGuid || '');
      var entryId = params.entryId;
      var source = String(params.source || '').trim();
      var target = String(params.target || '').trim();
      if (!tbGuid || entryId === undefined || entryId === null || entryId === '') {
        return deps.fail('term-edit-result', req, '缺少术语条目信息');
      }
      if (!source || !target) {
        return deps.fail('term-edit-result', req, '原文术语和译文术语都需要填写');
      }
      try {
        var kind = deps.detectEditor();
        if (kind !== 'new') {
          return deps.fail('term-edit-result', req, '编辑术语仅新版/旧版支持');
        }
        var isNew = kind === 'new';
        if (isNew && deps.newTermRest && !window.__md.__legacyTermEdit) return termEditNew(req, params, tbGuid, entryId);
        var core = null;
        var prj = String(params.projectGuid || '');
        if (isNew) {
          prj = prj || deps.newProjectGuidFromUrl();
        } else {
          core = deps.termCore();
          if (!core.sourceLangCode || !core.targetLangCode) {
            throw new Error('memoQ 语言信息尚未就绪，请先点击原文或译文段后再试');
          }
          prj = prj || deps.termProjectGuid(core);
        }
        if (!prj) throw new Error('项目 GUID 未找到');
        deps.getEntry(tbGuid, entryId, prj).then(function (entry) {
          if (entry.ReadOnlyTb) throw new Error('该术语库为只读，无法编辑');
          var codes = isNew
            ? deps.langCodes(entry, params)
            : { src: core.sourceLangCode, tgt: core.targetLangCode };
          var src = deps.language(entry, codes.src);
          var tgt = deps.language(entry, codes.tgt);
          if (!src || !tgt) throw new Error('术语条目缺少原文或译文语言层');
          var srcTerm = deps.primaryTerm(src);
          var tgtTerm = deps.primaryTerm(tgt);
          if (!srcTerm || !tgtTerm) throw new Error('术语条目缺少原文或译文术语');
          var srcDef = String(params.sourceDefinition || '');
          var tgtDef = String(params.targetDefinition || '');
          var srcExample = String(params.sourceExample || '');
          var tgtExample = String(params.targetExample || '');
          var oldSrc = String(srcTerm.TermText || '');
          var oldTgt = String(tgtTerm.TermText || '');
          entry.PrettyPrintHtml = deps.patchHtml(entry.PrettyPrintHtml, [
            [oldSrc, source], [oldTgt, target],
            [deps.metaValue(src, 'Definition'), srcDef],
            [deps.metaValue(tgt, 'Definition'), tgtDef],
            [deps.metaValue(srcTerm, 'Example'), srcExample],
            [deps.metaValue(tgtTerm, 'Example'), tgtExample],
          ]);
          srcTerm.TermText = source;
          srcTerm.TermWildText = source;
          tgtTerm.TermText = target;
          tgtTerm.TermWildText = target;
          deps.setMeta(src, 'Definition', srcDef);
          deps.setMeta(tgt, 'Definition', tgtDef);
          deps.setMeta(srcTerm, 'Example', srcExample);
          deps.setMeta(tgtTerm, 'Example', tgtExample);
          return deps.post('QTermService/UpdateEntry', {
            TBGuid: tbGuid,
            EntryId: entry.EntryId === undefined ? entryId : entry.EntryId,
            EntryGui: deps.entryToGui(entry),
            ProjectGuid: prj,
            EntryNeedsModeration: false,
          }).then(function (r) {
            var body = r.body || {};
            if (body.SessionExpired) throw new Error('会话过期，请重新登录 memoQ');
            if (r.status !== 200 || body.Success === false) {
              throw new Error(body.ErrorDetails || body.ErrorMessage || ('HTTP ' + r.status));
            }
            var value = body.Value || {};
            var result = value.Result === undefined ? 0 : Number(value.Result);
            if (result !== 0) throw new Error(value.ErrorMessage || 'memoQ 拒绝了这次术语修改');
            deps.push('term-edit-result', {
              req: req, ok: true, entryId: entry.EntryId, tbGuid: tbGuid,
              source: source, target: target,
            });
          });
        }).catch(function (e) { deps.fail('term-edit-result', req, e.message || e); });
      } catch (e) { deps.fail('term-edit-result', req, e.message || e); }
      return { ok: true };
    }

    function termQuickAddNew(req, source, target) {
      var docBase = String((deps.docBase && deps.docBase()) || '');
      var transBase = docBase.replace('/api/editor/', '/api/translation/');
      if (!docBase || transBase === docBase) {
        deps.fail('term-quick-err', req, '文档 API 路径未找到');
        return { ok: false };
      }
      var hdr = deps.headers ? deps.headers() : {};
      hdr['Content-Type'] = 'application/json';
      deps.fetch(transBase + '/info', { headers: hdr }).then(function (r) {
        checkResponseError(r, '文档语言读取');
        return r.json();
      }).then(function (info) {
        var srcCode = String((info && info.project && info.project.sourceLang &&
                              info.project.sourceLang.code) || '');
        var tgtCode = String((info && info.document && info.document.targetLang &&
                              info.document.targetLang.code) || '');
        if (!srcCode || !tgtCode) throw new Error('未能识别文档语言');
        return deps.fetch(docBase + '/terms/quick-add', {
          method: 'POST', headers: hdr,
          body: JSON.stringify({
            sourceTerm: { langCode: srcCode, termText: source },
            targetTerm: { langCode: tgtCode, termText: target },
          }),
        }).then(function (r2) {
          return r2.text().then(function (txt) {
            var body = {};
            try { body = JSON.parse(txt || '{}') || {}; } catch (e) { body = {}; }
            var error = responseFailure(r2, body, '术语快速添加');
            if (error) {
              try { console.error("[serapi:term-add] terms/quick-add HTTP " + r2.status + " url=" + String(r2.url || "").split("?")[0]); } catch (_) {}
              var err = String(error || '').trim();
              // responseFailure's label fallback hides whether the body was
              // empty; rebuild bare HTTP failures here so empty bodies and
              // bare 409 duplicates get the same stable text as entries/create.
              var httpFailure = !r2 || r2.ok === false || Number(r2.status) >= 400;
              var explicit = body && (body.ErrorDetails || body.ErrorMessage
                || (body.Value && body.Value.ErrorMessage));
              if (httpFailure && !String(explicit || '').trim()) {
                var rawBody = String(txt || '').trim();
                err = r2 && Number(r2.status) === 409 ? '术语已存在'
                  : ('HTTP ' + (r2 && r2.status || 'error') + (rawBody ? '' : ' · 空响应体'));
              }
              if (!err) err = '术语快速添加失败';
              if (/already\s+exists?|already\s+present|duplicate|exists?\s+already|term.*exist|已存在|既に存在|már\s+létezik/i.test(err)) {
                err = '术语已存在';
              }
              throw new Error(err);
            }
            deps.push('term-quick-result', {
              req: req, ok: true, tbGuid: '', tbName: '主术语库',
              source: source, target: target,
            });
          });
        });
      }).catch(function (e) { deps.fail('term-quick-err', req, e.message || e); });
      return { ok: true };
    }

    function termQuickAdd(req, params) {
      params = params || {};
      var source = String(params.source || '').trim();
      var target = String(params.target || '').trim();
      if (!source || !target) {
        return deps.fail('term-quick-err', req, '请分别在原文、译文选中要添加的术语');
      }
      try {
        var kind = deps.detectEditor();
        if (kind !== 'new') {
          return deps.fail('term-quick-err', req, '新版编辑器尚未就绪');
        }
        if (kind === 'new' && !window.__md.__legacyTermQuickAdd && deps.docBase
            && !String(params.tbGuid || '').trim()) {
          // 新版编辑器的 /terms/quick-add 只能落到主术语库。只有调用方没有
          // 指定术语库时才走它；指定了库必须走下面的显式 TB 路径。
          return termQuickAddNew(req, source, target);
        }
        var core = null, prj = '', srcLang = '', tgtLang = '';
        if (kind === 'old') {
          core = deps.termCore();
          prj = String(params.projectGuid || deps.termProjectGuid(core));
          srcLang = String(core.sourceLangCode || '');
          tgtLang = String(core.targetLangCode || '');
        } else {
          prj = deps.termProjectGuidFor(params);
          var docLangs = deps.documentLanguageCodes();
          // DOM 的 lang=jp/zh 只是页面本地化代码，不等于 memoQ TB 的 jpn/zho；
          // 用它只做“识别成功”判断，实际写条目交给 TB 模板语言层。
          var domOnly = !!docLangs.fromDom;
          srcLang = String(params.sourceLang || (domOnly ? '' : (docLangs.src || '')) || '');
          tgtLang = String(params.targetLang || (domOnly ? '' : (docLangs.tgt || '')) || '');
          if (domOnly && !params.targetLang) tgtLang = '';
        }
        if (!prj) throw new Error('项目 GUID 未找到');
        if (kind === 'new' && !domOnly && (!srcLang || !tgtLang)) {
          return deps.fail('term-quick-err', req,
            '未能识别文档语言：请先切换到有术语命中的段，再使用 Ctrl+Q');
        }
        var wanted = String(params.tbGuid || '').trim();
        function withTbList(items) {
          if (!items.length) throw new Error('当前项目没有可用的术语库');
          var chosen = null;
          if (wanted) {
            for (var i = 0; i < items.length; i++) {
              if (items[i].guid === wanted) { chosen = items[i]; break; }
            }
          }
          if (!chosen && !wanted && items.length === 1) chosen = items[0];
          if (!chosen) {
            var primary = items.filter(function (x) { return x.primary; })[0];
            deps.push('term-pick-tb', {
              req: req, items: items, source: source, target: target,
              selected: wanted, stale: !!wanted,
              primary: primary ? primary.guid : (items[0] ? items[0].guid : ''),
              srcLang: srcLang, tgtLang: tgtLang, projectGuid: prj,
            });
            return;
          }
          // 新版编辑器用文档级 REST 创建端点，才能真正指定术语库；
          // 旧版仍走 QTermService 模板。
          var addTask = (kind === 'new' && deps.newTermRest && !window.__md.__legacyTermQuickAdd)
            ? termCreateNew(req, chosen, source, target, srcLang, tgtLang)
            : termQuickAddEntry(req, chosen, source, target, srcLang, tgtLang, prj);
          return addTask
            .then(function () {
              if (core) {
                core.lastUsedTBGuid = chosen.guid;
                return deps.post('TranslationService/SaveLastUsedTBGuid', {
                  docInstanceId: core.docInstanceId, lastUsedTBGuid: chosen.guid,
                }).catch(function () {});
              }
            });
        }
        termTbList(prj, tgtLang).then(function (items) {
          if (items && items.length) return withTbList(items);
          // 新版 DOM 语言码不一定是 TB targetLanguage 过滤值；退回不筛选。
          return termTbList(prj, '').then(withTbList);
        }).catch(function (e) { deps.fail('term-quick-err', req, e.message || e); });
      } catch (e) { deps.fail('term-quick-err', req, e.message || e); }
      return { ok: true };
    }

    return { termTbList, termTemplateEntryGui, termAlignQuickLayers, termQuickAddEntry,
             termContext, termDetail, termEdit, termQuickAdd, termQuickAddNew };
  }

window.__mdTermsApi = { create: create };
