import type { MapTemplate } from '../types/template';
import { makeMap, makeNode } from './builtinTemplateHelpers';

export const BUILTIN_TEMPLATES_EN: readonly MapTemplate[] = [
  {
    id: 'builtin_blank',
    name: 'Blank Map',
    description: 'Start with a simple central topic.',
    category: 'general',
    icon: '📄',
    isBuiltin: true,
    defaultTitle: 'New Mind Map',
    map: makeMap(
      makeNode({
        id: 'TPL_BLANK_ROOT',
        text: '{{title}}',
        style: 'bubble',
        bold: true,
        fontSize: 16,
      })
    ),
  },
  {
    id: 'builtin_project_wbs',
    name: 'Project Plan / WBS',
    description: 'Organize goals, phased tasks, risks, and references with priority and status tracking.',
    category: 'project',
    icon: '🚀',
    isBuiltin: true,
    defaultTitle: 'Project Plan',
    map: makeMap(
      makeNode({
        id: 'TPL_WBS_ROOT',
        text: '{{title}} ({{date}})',
        style: 'bubble',
        bold: true,
        fontSize: 16,
        icons: [{ builtin: 'launch' }],
        children: [
          makeNode({
            id: 'TPL_WBS_GOAL',
            text: '🎯 Goals & Objectives',
            position: 'right',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({ id: 'TPL_WBS_GOAL_1', text: 'Success Criteria' }),
              makeNode({ id: 'TPL_WBS_GOAL_2', text: 'Scope & Boundaries' }),
            ],
          }),
          makeNode({
            id: 'TPL_WBS_PHASE',
            text: '📋 Phases & Tasks',
            position: 'right',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_WBS_TASK_1',
                text: 'Research & Requirements',
                icons: [{ builtin: 'flag' }],
                attributes: [
                  { name: 'Status', value: 'Todo' },
                  { name: 'Priority', value: 'High' },
                ],
              }),
              makeNode({
                id: 'TPL_WBS_TASK_2',
                text: 'Design & Prototype',
                attributes: [
                  { name: 'Status', value: 'Todo' },
                  { name: 'Priority', value: 'Medium' },
                ],
              }),
              makeNode({
                id: 'TPL_WBS_TASK_3',
                text: 'Implementation & Testing',
                attributes: [
                  { name: 'Status', value: 'Todo' },
                  { name: 'Priority', value: 'Medium' },
                ],
              }),
            ],
          }),
          makeNode({
            id: 'TPL_WBS_RISK',
            text: '⚠️ Risks & Issues',
            position: 'left',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_WBS_RISK_1',
                text: 'Key Risks',
                icons: [{ builtin: 'help' }],
              }),
              makeNode({
                id: 'TPL_WBS_RISK_2',
                text: 'Dependencies & Assumptions',
              }),
            ],
          }),
          makeNode({
            id: 'TPL_WBS_REF',
            text: '📎 References & Links',
            position: 'left',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({ id: 'TPL_WBS_REF_1', text: 'Specs & Documents' }),
              makeNode({
                id: 'TPL_WBS_REF_2',
                text: 'Related Maps',
                icons: [{ builtin: 'bookmark' }],
              }),
            ],
          }),
        ],
      })
    ),
  },
  {
    id: 'builtin_meeting',
    name: 'Meeting Notes',
    description: 'Quickly structure schedule, agenda, decisions, next actions, and open questions.',
    category: 'meeting',
    icon: '📝',
    isBuiltin: true,
    defaultTitle: 'Meeting Notes',
    map: makeMap(
      makeNode({
        id: 'TPL_MTG_ROOT',
        text: '{{title}} {{date}} ({{weekday}})',
        style: 'bubble',
        bold: true,
        fontSize: 16,
        icons: [{ builtin: 'pencil' }],
        children: [
          makeNode({
            id: 'TPL_MTG_AGENDA',
            text: '📌 Agenda',
            position: 'right',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({ id: 'TPL_MTG_AGENDA_1', text: 'Topic 1' }),
              makeNode({ id: 'TPL_MTG_AGENDA_2', text: 'Topic 2' }),
            ],
          }),
          makeNode({
            id: 'TPL_MTG_DECIDED',
            text: '✅ Decisions',
            position: 'right',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_MTG_DECIDED_1',
                text: 'Agreed outcome',
                icons: [{ builtin: 'button_ok' }],
              }),
            ],
          }),
          makeNode({
            id: 'TPL_MTG_ACTION',
            text: '🚀 Next Actions',
            position: 'right',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_MTG_ACTION_1',
                text: 'Action item',
                icons: [{ builtin: 'launch' }],
                attributes: [
                  { name: 'Status', value: 'Todo' },
                  { name: 'Priority', value: 'High' },
                ],
              }),
            ],
          }),
          makeNode({
            id: 'TPL_MTG_INFO',
            text: '📅 Details',
            position: 'left',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({ id: 'TPL_MTG_INFO_1', text: 'Date: {{datetime}}' }),
              makeNode({ id: 'TPL_MTG_INFO_2', text: 'Attendees' }),
              makeNode({ id: 'TPL_MTG_INFO_3', text: 'Goal / Purpose' }),
            ],
          }),
          makeNode({
            id: 'TPL_MTG_OPEN',
            text: '❓ Open Questions',
            position: 'left',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_MTG_OPEN_1',
                text: 'Follow-up item',
                icons: [{ builtin: 'help' }],
                attributes: [{ name: 'Status', value: 'Waiting' }],
              }),
            ],
          }),
        ],
      })
    ),
  },
  {
    id: 'builtin_kpt',
    name: 'KPT Retrospective',
    description: 'Review what went well and plan improvements using Keep, Problem, and Try.',
    category: 'thinking',
    icon: '🔄',
    isBuiltin: true,
    defaultTitle: 'KPT Retrospective',
    map: makeMap(
      makeNode({
        id: 'TPL_KPT_ROOT',
        text: '{{title}} {{date}}',
        style: 'bubble',
        bold: true,
        fontSize: 16,
        children: [
          makeNode({
            id: 'TPL_KPT_KEEP',
            text: 'Keep (What went well)',
            position: 'right',
            style: 'fork',
            bold: true,
            fontSize: 14,
            backgroundColor: '#dcfce7',
            color: '#064e3b',
            icons: [{ builtin: 'button_ok' }],
            children: [
              makeNode({ id: 'TPL_KPT_KEEP_1', text: 'Highlight to continue' }),
            ],
          }),
          makeNode({
            id: 'TPL_KPT_TRY',
            text: 'Try (Next experiments)',
            position: 'right',
            style: 'fork',
            bold: true,
            fontSize: 14,
            backgroundColor: '#e0f2fe',
            color: '#0c4a6e',
            icons: [{ builtin: 'launch' }],
            children: [
              makeNode({
                id: 'TPL_KPT_TRY_1',
                text: 'Improvement action',
                attributes: [
                  { name: 'Status', value: 'Todo' },
                  { name: 'Priority', value: 'High' },
                ],
              }),
            ],
          }),
          makeNode({
            id: 'TPL_KPT_PROBLEM',
            text: 'Problem (Challenges)',
            position: 'left',
            style: 'fork',
            bold: true,
            fontSize: 14,
            backgroundColor: '#fef3c7',
            color: '#78350f',
            icons: [{ builtin: 'help' }],
            children: [
              makeNode({ id: 'TPL_KPT_PROBLEM_1', text: 'Issue to address' }),
            ],
          }),
        ],
      })
    ),
  },
  {
    id: 'builtin_brainstorm',
    name: 'Problem Analysis / Brainstorm',
    description: 'Balance facts, root causes, divergent ideas, and actionable next steps.',
    category: 'thinking',
    icon: '💡',
    isBuiltin: true,
    defaultTitle: 'Problem Analysis & Brainstorm',
    map: makeMap(
      makeNode({
        id: 'TPL_BRN_ROOT',
        text: '{{title}}',
        style: 'bubble',
        bold: true,
        fontSize: 16,
        icons: [{ builtin: 'idea' }],
        children: [
          makeNode({
            id: 'TPL_BRN_IDEAS',
            text: '💡 Ideas',
            position: 'right',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_BRN_IDEAS_1',
                text: 'Idea 1',
                icons: [{ builtin: 'idea' }],
              }),
              makeNode({
                id: 'TPL_BRN_IDEAS_2',
                text: 'Idea 2',
                icons: [{ builtin: 'idea' }],
              }),
            ],
          }),
          makeNode({
            id: 'TPL_BRN_NEXT',
            text: '🎯 Actionable Options',
            position: 'right',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_BRN_NEXT_1',
                text: 'Top priority approach',
                icons: [{ builtin: 'star' }],
                attributes: [{ name: 'Priority', value: 'High' }],
              }),
            ],
          }),
          makeNode({
            id: 'TPL_BRN_FACTS',
            text: '🔍 Current Situation & Facts',
            position: 'left',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({ id: 'TPL_BRN_FACTS_1', text: 'What is happening' }),
              makeNode({ id: 'TPL_BRN_FACTS_2', text: 'Constraints' }),
            ],
          }),
          makeNode({
            id: 'TPL_BRN_CAUSE',
            text: '🧩 Root Causes',
            position: 'left',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_BRN_CAUSE_1',
                text: 'Why is this happening',
                icons: [{ builtin: 'help' }],
              }),
            ],
          }),
        ],
      })
    ),
  },
  {
    id: 'builtin_study_note',
    name: 'Reading & Study Notes',
    description: 'Capture sources, key takeaways, insights, quotes, and practice actions.',
    category: 'study',
    icon: '📚',
    isBuiltin: true,
    defaultTitle: 'Reading & Study Notes',
    map: makeMap(
      makeNode({
        id: 'TPL_STD_ROOT',
        text: '{{title}}',
        style: 'bubble',
        bold: true,
        fontSize: 16,
        icons: [{ builtin: 'bookmark' }],
        children: [
          makeNode({
            id: 'TPL_STD_KEY',
            text: '🔑 Key Takeaways',
            position: 'right',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_STD_KEY_1',
                text: 'Point 1',
                icons: [{ builtin: 'star' }],
              }),
              makeNode({ id: 'TPL_STD_KEY_2', text: 'Point 2' }),
            ],
          }),
          makeNode({
            id: 'TPL_STD_INSIGHT',
            text: '✨ Insights & Reflections',
            position: 'right',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_STD_INSIGHT_1',
                text: 'Connections to prior knowledge',
                icons: [{ builtin: 'idea' }],
              }),
            ],
          }),
          makeNode({
            id: 'TPL_STD_PRACTICE',
            text: '🚀 Practice & Next Steps',
            position: 'right',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_STD_PRACTICE_1',
                text: 'Something to try',
                icons: [{ builtin: 'launch' }],
                attributes: [{ name: 'Status', value: 'Todo' }],
              }),
            ],
          }),
          makeNode({
            id: 'TPL_STD_SOURCE',
            text: '📖 Source Info',
            position: 'left',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({ id: 'TPL_STD_SOURCE_1', text: 'Author / Source' }),
              makeNode({ id: 'TPL_STD_SOURCE_2', text: 'Date: {{date}}' }),
            ],
          }),
          makeNode({
            id: 'TPL_STD_QUOTE',
            text: '💬 Notable Quotes',
            position: 'left',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_STD_QUOTE_1',
                text: 'Quote note',
                icons: [{ builtin: 'bookmark' }],
              }),
            ],
          }),
        ],
      })
    ),
  },
  {
    id: 'builtin_decision',
    name: 'Decision Matrix / Comparison',
    description: 'Compare pros and cons across options against criteria to reach a clear decision.',
    category: 'thinking',
    icon: '⚖️',
    isBuiltin: true,
    defaultTitle: 'Decision Comparison',
    map: makeMap(
      makeNode({
        id: 'TPL_DEC_ROOT',
        text: '{{title}}',
        style: 'bubble',
        bold: true,
        fontSize: 16,
        children: [
          makeNode({
            id: 'TPL_DEC_OPTA',
            text: 'Option A',
            position: 'right',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_DEC_OPTA_PRO',
                text: 'Pros',
                icons: [{ builtin: 'button_ok' }],
              }),
              makeNode({
                id: 'TPL_DEC_OPTA_CON',
                text: 'Cons',
                icons: [{ builtin: 'button_cancel' }],
              }),
            ],
          }),
          makeNode({
            id: 'TPL_DEC_OPTB',
            text: 'Option B',
            position: 'right',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_DEC_OPTB_PRO',
                text: 'Pros',
                icons: [{ builtin: 'button_ok' }],
              }),
              makeNode({
                id: 'TPL_DEC_OPTB_CON',
                text: 'Cons',
                icons: [{ builtin: 'button_cancel' }],
              }),
            ],
          }),
          makeNode({
            id: 'TPL_DEC_CRITERIA',
            text: '🎯 Criteria & Goals',
            position: 'left',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({ id: 'TPL_DEC_CRITERIA_1', text: 'Key evaluation criteria' }),
              makeNode({ id: 'TPL_DEC_CRITERIA_2', text: 'Must-have requirements' }),
            ],
          }),
          makeNode({
            id: 'TPL_DEC_CONCLUSION',
            text: '🏁 Conclusion & Rationale',
            position: 'left',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_DEC_CONCLUSION_1',
                text: 'Final decision',
                icons: [{ builtin: 'flag' }],
              }),
            ],
          }),
        ],
      })
    ),
  },
];
