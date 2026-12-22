var __adapterDom = window.__serapiBridge.require('adapter_dom.js');
/* 页面选择器规则与基础查询。 */
var PAGE = window.__MD_PAGE_RULES || {};

export function page() { var detect = window.__serapiBridge.require('editor_detect.js'); return PAGE[detect.detectEditor()] || null; }
export function pageGridEl() {
      var p = page();
      return (p && p.grid) ? __adapterDom.query(document, p.grid) : null;
    }
export function pageConfirmInput() {
      var p = page();
      if (!p || !p.confirm) return null;
      var ids = Array.isArray(p.confirm) ? p.confirm : [p.confirm];
      for (var i = 0; i < ids.length; i++) {
        var el = document.getElementById(ids[i]);
        if (el) return el;
      }
      return null;
    }
export function pageFilterInput(direction) {
      var p = page();
      if (!p) return null;
      return document.getElementById(direction === 'target' ? p.filterTarget : p.filterSource);
    }
export function pagePmList() {
      var p = page();
      return (p && p.proseMirror) ? __adapterDom.queryAll(document, p.proseMirror) : [];
    }

window.__mdPageHelpers = { PAGE: PAGE, page: page, pageGridEl: pageGridEl,
  pageConfirmInput: pageConfirmInput, pageFilterInput: pageFilterInput,
  pagePmList: pagePmList };
