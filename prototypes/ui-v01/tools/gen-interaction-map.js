#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const M = require('../js/machines.js');

const outPath = process.argv[2] || path.resolve(__dirname, '../../../docs/02-design/interaction-map.md');

const KIND_NAME = { page: 'page', tab: 'tab', sheet: 'bottom sheet', drawer: 'drawer', modal: 'modal' };
const ACTOR_EN = (actor) => [].concat(actor || []).map((a) => (M.ACTORS[a] ? M.ACTORS[a].en : a)).join(', ');

const sid = (id) => `n_${String(id).replace(/[^A-Za-z0-9_]/g, '_')}`;
const clean = (text) => String(text == null ? '' : text).replace(/["|<>]/g, '').replace(/[\r\n]+/g, ' ').trim();
const cell = (text) => String(text == null ? '' : text).replace(/\|/g, '\\|').replace(/[\r\n]+/g, ' ').trim();
const en = (l) => (l && typeof l === 'object' ? l.en : l || '');
const zh = (l) => (l && typeof l === 'object' ? l.zh : '');
const both = (l) => (zh(l) ? `${en(l)} / ${zh(l)}` : en(l));

function nodeShape(id, node) {
  const text = clean(en(node.label));
  if (node.kind === 'tab') return `${sid(id)}(["${text}"])`;
  if (node.kind === 'sheet' || node.kind === 'drawer') return `${sid(id)}("${text}")`;
  if (node.kind === 'modal') return `${sid(id)}{{"${text}"}}`;
  return `${sid(id)}["${text}"]`;
}

function screenSection(role, graph) {
  const lines = [];
  const nodes = graph.nodes;
  const external = new Set();
  lines.push(`### ${en(graph.title)}`, '');
  lines.push(`${Object.keys(nodes).length} screens, ${graph.edges.length} navigations. Entry screen: \`${graph.initial}\`.`, '');
  lines.push('```mermaid', 'flowchart LR');
  Object.entries(nodes).forEach(([id, node]) => lines.push(`  ${nodeShape(id, node)}`));
  graph.edges.forEach((edge) => {
    if (!nodes[edge.to]) external.add(edge.to);
  });
  external.forEach((id) => lines.push(`  ${sid(id)}[["${clean(id)}"]]`));
  graph.edges.forEach((edge) => {
    const arrow = edge.hidden ? '-.->' : '-->';
    const label = clean(en(edge.label));
    lines.push(`  ${sid(edge.from)} ${arrow}${label ? `|"${label}"|` : ''} ${sid(edge.to)}`);
  });
  lines.push(`  class ${sid(graph.initial)} entry`, '  classDef entry stroke-width:3px', '```', '');
  lines.push('<details><summary>Screens</summary>', '', '| Id | Kind | Label (en / zh) | Req |', '| --- | --- | --- | --- |');
  Object.entries(nodes).forEach(([id, node]) => {
    lines.push(`| \`${id}\` | ${KIND_NAME[node.kind] || node.kind} | ${cell(both(node.label))} | ${cell(node.req)} |`);
  });
  lines.push('', '</details>', '');
  lines.push('<details><summary>Navigations</summary>', '', '| # | From | To | Trigger (en / zh) | Notes |', '| --- | --- | --- | --- | --- |');
  graph.edges.forEach((edge, i) => {
    const notes = [edge.hidden ? 'secondary entry (dashed)' : '', edge.cross ? 'switches role view' : '', en(edge.note)].filter(Boolean).join('; ');
    lines.push(`| ${i + 1} | \`${edge.from}\` | \`${edge.to}\` | ${cell(both(edge.label))} | ${cell(notes)} |`);
  });
  lines.push('', '</details>', '');
  return lines.join('\n');
}

function lifeSection(key, m) {
  const lines = [];
  const states = m.states;
  lines.push(`### ${en(m.title)}`, '');
  lines.push(`Machine \`${key}\`${m.field ? ` (field \`${m.field}\`)` : ''} · Requirements: ${m.req || '—'}`, '');
  if (m.summary) lines.push(`${en(m.summary)}`, '');
  lines.push('```mermaid', 'stateDiagram-v2', '  direction LR');
  Object.entries(states).forEach(([id, st]) => lines.push(`  state "${clean(en(st.label))}" as ${sid(id)}`));
  m.transitions.forEach((tr) => {
    const label = `${clean(tr.event)}${tr.lock ? ' (lock)' : ''}`;
    M.fromList(tr).forEach((from) => {
      const src = from === '[*]' ? '[*]' : sid(from);
      lines.push(`  ${src} --> ${tr.to === '[*]' ? '[*]' : sid(tr.to)} : ${label}`);
    });
  });
  Object.entries(states).forEach(([id, st]) => {
    if (st.final) lines.push(`  ${sid(id)} --> [*]`);
  });
  lines.push('```', '');
  lines.push('| # | From | Event | To | Actor | Lock | Reason | Label (en / zh) | Req | UI |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  m.transitions.forEach((tr, i) => {
    const from = M.fromList(tr).map((f) => (f === '[*]' ? '(new)' : `\`${f}\``)).join(', ');
    const label = both(tr.label) + (tr.note ? ` — ${en(tr.note)}` : '');
    lines.push(`| ${i + 1} | ${from} | \`${tr.event}\` | \`${tr.to}\` | ${ACTOR_EN(tr.actor)} | ${tr.lock ? 'yes' : ''} | ${tr.reason ? 'required' : ''} | ${cell(label)} | ${cell(tr.req)} | ${tr.ui ? `\`${tr.ui}\`` : ''} |`);
  });
  lines.push('');
  return lines.join('\n');
}

function build() {
  const c = M.counts();
  const out = [];
  out.push('# Interaction States and Flows', '');
  out.push('> Generated file. Do not edit by hand. Source of truth: `prototypes/ui-v01/js/machines.js`.', '> Regenerate from the repo root: `node prototypes/ui-v01/tools/gen-interaction-map.js`.', '');
  out.push('## Purpose', '');
  out.push('Use this document as the design reference for screen flows and business state changes. Update the model when screens, permissions, or business flows change. It is used to:', '');
  out.push('- check that each module has its basic interactions (nothing missing, no dead ends);');
  out.push('- review who may trigger each change, which changes need the edit lock, and which need a reason;');
  out.push('- derive API and MCP actions, permission checks, and tests from business transitions;');
  out.push('- review the sequence and sample states in the optional System Flow Overview in the prototype admin sidebar.', '');
  out.push('Local view mode and its timeout are client-side interaction rules. They have no business lifecycle, audit, or coverage records. Finalized-record locks are separate and remain part of the business model.', '');
  out.push('## Counts', '');
  out.push('| Item | Count |', '| --- | --- |');
  out.push(`| Record lifecycles (state machines) | ${c.machines} |`, `| State transitions | ${c.transitions} |`, `| Screens | ${c.nodes} |`, `| Screen navigations | ${c.edges} |`, '');
  out.push('## How to read it', '');
  out.push('- **Screen flows**: boxes are screens; rounded pills are tabs; rounded boxes are bottom sheets or drawers; hexagons are modals; double boxes are screens of the other role (dual-role switch). Dashed arrows are secondary entries.');
  out.push('- **Lifecycles**: boxes are states; `[*]` on the left is creation, `[*]` on the right marks a final state. `(lock)` means the device must be unlocked from view mode first.');
  out.push('- **Actor**: who may trigger the transition. *System* means it happens automatically as a side effect of another action.');
  out.push('- **Reason = required**: the action asks for a written reason, which goes into the audit log.');
  out.push('- **UI**: where the transition is triggered in the prototype (`role.screen`).', '');
  out.push('## Contents', '');
  out.push('- [Screen flows](#screen-flows)');
  Object.entries(M.screens).forEach(([, g]) => out.push(`  - ${en(g.title)}`));
  out.push('- [Record lifecycles](#record-lifecycles)');
  Object.entries(M.groups).forEach(([gk, gl]) => {
    out.push(`  - ${en(gl)}: ${Object.entries(M.lifecycles).filter(([, m]) => m.group === gk).map(([, m]) => en(m.title)).join('; ')}`);
  });
  out.push('');
  out.push('## Screen flows', '');
  Object.entries(M.screens).forEach(([role, g]) => out.push(screenSection(role, g)));
  out.push('## Record lifecycles', '');
  Object.entries(M.groups).forEach(([gk, gl]) => {
    out.push(`## ${en(gl)}`, '');
    Object.entries(M.lifecycles)
      .filter(([, m]) => m.group === gk)
      .forEach(([key, m]) => out.push(lifeSection(key, m)));
  });
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, build(), 'utf8');
const c = M.counts();
console.log(`Wrote ${outPath} (${c.machines} lifecycles, ${c.transitions} transitions, ${c.nodes} screens, ${c.edges} navigations)`);
