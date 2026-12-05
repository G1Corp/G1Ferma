'use strict';
/* Produce: one tab for everything the farm makes (milk, eggs, dairy, meat).
   A big switch at the top shows one of the existing tab views below it, unchanged.
   Old links (#/milk, #/eggs, #/dairy, #/meat) open this tab on the right part, see App.parse().
   Owner: Person 1. */

ICONS.produce = '<path d="M3.5 10h17l-1.6 9a2 2 0 0 1-2 1.6H7.1a2 2 0 0 1-2-1.6z"/><path d="M8 10l3-6M16 10l-3-6M9 14v3M12 14v3M15 14v3"/>';

const PRODUCE_TABS = ['milk', 'eggs', 'dairy', 'meat'];
const PRODUCE_ICONS = { milk: 'bottle', eggs: 'egg', dairy: 'cheese', meat: 'meat' };
const PRODUCE_KEY = 'ferma-produce-tab';

const Produce = {
  sub: (() => { try { const v = localStorage.getItem(PRODUCE_KEY); return PRODUCE_TABS.includes(v) ? v : 'milk'; } catch (e) { return 'milk'; } })(),
  set(v) {
    if (!PRODUCE_TABS.includes(v)) return;
    this.sub = v;
    try { localStorage.setItem(PRODUCE_KEY, v); } catch (e) { /* blocked */ }
  }
};

Views.produce = {
  title: () => t('nav_produce'),
  fab: () => { const v = Views[Produce.sub]; return v && v.fab ? v.fab(null) : null; },
  render(el) {
    el.innerHTML = '<div class="prod-tabs" role="tablist">' + PRODUCE_TABS.map(id =>
      '<button role="tab" data-act="produce.sub" data-v="' + id + '" class="' + (id === Produce.sub ? 'on' : '') + '" aria-selected="' + (id === Produce.sub) + '" style="--c:var(--c-' + (id === 'eggs' ? 'egg' : id === 'meat' ? 'bull' : id) + ')">' +
      icon(PRODUCE_ICONS[id]) + '<span>' + esc(t('nav_' + id)) + '</span></button>').join('') + '</div>' +
      '<div class="produce-body" id="produce-body"></div>';
    Views[Produce.sub].render($('#produce-body', el), null);
  }
};

Actions['produce.sub'] = d => { Produce.set(d.v); App.render(true); };
