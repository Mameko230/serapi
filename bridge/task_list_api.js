/* Read-only online task picker source. Runs in the Engine page so the CSRF
   cookie and same-origin fetch stay inside memoQ; only sanitized task summaries
   cross into the workspace. */
  function tokenFromCookie() {
    try {
      const match = document.cookie.match(/(?:^|; )X-CSRF-TOKEN=([^;]*)/);
      return match ? decodeURIComponent(match[1]) : '';
    } catch (_) { return ''; }
  }

  function sanitize(body) {
    const tasks = Array.isArray(body && body.ongoingTaskInfos) ? body.ongoingTaskInfos : [];
    return tasks.map(function (task) {
      const progress = (task && task.userProgressInfo) || {};
      const chars = progress.characters || {};
      const words = progress.words || {};
      const segments = progress.segments || {};
      return {
        projectGuid: String(task.projectGuid || ''),
        documentGuid: String(task.documentGuid || ''),
        projectName: String(task.projectName || ''),
        documentName: String(task.documentName || ''),
        sourceLangCode: String(task.sourceLangCode || ''),
        targetLangCode: String(task.targetLangCode || ''),
        workflowStatus: String(task.workflowStatus || ''),
        deadline: String(task.workflowStatusDeadline || ''),
        userRole: String(task.userRole || ''),
        charactersAll: Number(chars.all) || 0,
        wordsAll: Number(words.all) || 0,
        segmentsAll: Number(segments.all) || 0,
        // memoQ's *Confirmed fields are already percentages (0..100), not word
        // counts. Keep the platform field names and let the UI present them.
        wordsTranslatorConfirmed: Number(words.translatorConfirmed) || 0,
        wordsReviewer1Confirmed: Number(words.reviewer1Confirmed) || 0,
        wordsReviewer2Confirmed: Number(words.reviewer2Confirmed) || 0,
        isTranslator: !!progress.isTranslator,
        isReviewer1: !!progress.isReviewer1,
        isReviewer2: !!progress.isReviewer2,
      };
    }).filter(function (task) { return task.projectGuid && task.documentGuid; });
  }

export function fetchTasks() {
    const token = tokenFromCookie();
    if (!token) return Promise.resolve({ ok: false, error: 'missing-csrf-token' });
    return fetch('/memoqweb/webpm/api/webtrans/online-tasks/ongoing', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'x-csrf-token': token,
        'x-requested-with': 'XMLHttpRequest',
      },
      body: 'null',
    }).then(function (response) {
      if (!response.ok) throw new Error('online-tasks HTTP ' + response.status);
      return response.json();
    }).then(function (body) {
      // Known response envelope (docs/design/TASK_LIST_API.md): an empty list
      // is an explicit array. A missing/unexpected field is a failed read, not
      // "zero online tasks", so the picker can surface the error honestly.
      if (!body || typeof body !== 'object' || !Array.isArray(body.ongoingTaskInfos)) {
        throw new Error('online-tasks response missing ongoingTaskInfos');
      }
      return { ok: true, tasks: sanitize(body) };
    }).catch(function (error) {
      return { ok: false, error: String(error && error.message || error).slice(0, 160) };
    });
  }

window.__mdOnlineTasks = { fetch: fetchTasks };
