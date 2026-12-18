import type {
  FreeMindAttribute,
  FreeMindIcon,
  FreeMindMap,
  FreeMindNode,
  NodePosition,
  NodeStyle,
} from '../types/freemind';
import type { MapTemplate } from '../types/template';

interface NodeSpec {
  id: string;
  text: string;
  position?: NodePosition;
  style?: NodeStyle;
  color?: string;
  backgroundColor?: string;
  bold?: boolean;
  fontSize?: number;
  icons?: FreeMindIcon[];
  attributes?: FreeMindAttribute[];
  noteHtml?: string;
  children?: FreeMindNode[];
}

function makeNode(spec: NodeSpec): FreeMindNode {
  return {
    id: spec.id,
    text: spec.text,
    ...(spec.position ? { position: spec.position } : {}),
    ...(spec.style ? { style: spec.style } : {}),
    ...(spec.color ? { color: spec.color } : {}),
    ...(spec.backgroundColor ? { backgroundColor: spec.backgroundColor } : {}),
    ...(spec.bold || spec.fontSize
      ? {
          font: {
            ...(spec.fontSize ? { size: spec.fontSize } : {}),
            ...(spec.bold ? { bold: true } : {}),
          },
        }
      : {}),
    ...(spec.noteHtml ? { noteHtml: spec.noteHtml } : {}),
    icons: spec.icons ?? [],
    attributes: spec.attributes ?? [],
    arrowLinks: [],
    hooks: [],
    children: spec.children ?? [],
  };
}

function makeMap(root: FreeMindNode): FreeMindMap {
  return {
    version: '1.0.1',
    root,
  };
}

export const BUILTIN_TEMPLATES: readonly MapTemplate[] = [
  {
    id: 'builtin_blank',
    name: '白紙マップ',
    description: '中心トピックだけのシンプルなマップから始めます。',
    category: 'general',
    icon: '📄',
    isBuiltin: true,
    defaultTitle: '新規マインドマップ',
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
    name: 'プロジェクト計画 / WBS',
    description: 'ゴール・フェーズ別タスク・リスク・資料を整理し、優先度やステータス付きで管理します。',
    category: 'project',
    icon: '🚀',
    isBuiltin: true,
    defaultTitle: 'プロジェクト計画',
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
            text: '🎯 ゴール・目的',
            position: 'right',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({ id: 'TPL_WBS_GOAL_1', text: '達成基準' }),
              makeNode({ id: 'TPL_WBS_GOAL_2', text: 'スコープ・範囲' }),
            ],
          }),
          makeNode({
            id: 'TPL_WBS_PHASE',
            text: '📋 フェーズ・タスク',
            position: 'right',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_WBS_TASK_1',
                text: '調査・要件整理',
                icons: [{ builtin: 'flag' }],
                attributes: [
                  { name: 'ステータス', value: '未着手' },
                  { name: '優先度', value: '高' },
                ],
              }),
              makeNode({
                id: 'TPL_WBS_TASK_2',
                text: '設計・プロトタイプ',
                attributes: [
                  { name: 'ステータス', value: '未着手' },
                  { name: '優先度', value: '中' },
                ],
              }),
              makeNode({
                id: 'TPL_WBS_TASK_3',
                text: '実装・検証',
                attributes: [
                  { name: 'ステータス', value: '未着手' },
                  { name: '優先度', value: '中' },
                ],
              }),
            ],
          }),
          makeNode({
            id: 'TPL_WBS_RISK',
            text: '⚠️ リスク・課題',
            position: 'left',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_WBS_RISK_1',
                text: '想定リスク',
                icons: [{ builtin: 'help' }],
              }),
              makeNode({
                id: 'TPL_WBS_RISK_2',
                text: '依存関係・前提条件',
              }),
            ],
          }),
          makeNode({
            id: 'TPL_WBS_REF',
            text: '📎 参考資料・リンク',
            position: 'left',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({ id: 'TPL_WBS_REF_1', text: '仕様・ドキュメント' }),
              makeNode({
                id: 'TPL_WBS_REF_2',
                text: '関連マップ',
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
    name: '議事録 / ミーティング',
    description: '日時・議題・決定事項・ネクストアクション・未決事項を素早く構造化します。',
    category: 'meeting',
    icon: '📝',
    isBuiltin: true,
    defaultTitle: 'ミーティング議事録',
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
            text: '📌 議題・アジェンダ',
            position: 'right',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({ id: 'TPL_MTG_AGENDA_1', text: 'トピック 1' }),
              makeNode({ id: 'TPL_MTG_AGENDA_2', text: 'トピック 2' }),
            ],
          }),
          makeNode({
            id: 'TPL_MTG_DECIDED',
            text: '✅ 決定事項',
            position: 'right',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_MTG_DECIDED_1',
                text: '合意内容',
                icons: [{ builtin: 'button_ok' }],
              }),
            ],
          }),
          makeNode({
            id: 'TPL_MTG_ACTION',
            text: '🚀 ネクストアクション',
            position: 'right',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_MTG_ACTION_1',
                text: 'アクション項目',
                icons: [{ builtin: 'launch' }],
                attributes: [
                  { name: 'ステータス', value: '未着手' },
                  { name: '優先度', value: '高' },
                ],
              }),
            ],
          }),
          makeNode({
            id: 'TPL_MTG_INFO',
            text: '📅 基本情報',
            position: 'left',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({ id: 'TPL_MTG_INFO_1', text: '日時: {{datetime}}' }),
              makeNode({ id: 'TPL_MTG_INFO_2', text: '参加者' }),
              makeNode({ id: 'TPL_MTG_INFO_3', text: '目的・ゴール' }),
            ],
          }),
          makeNode({
            id: 'TPL_MTG_OPEN',
            text: '❓ 未決事項・持ち帰り',
            position: 'left',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_MTG_OPEN_1',
                text: '要確認事項',
                icons: [{ builtin: 'help' }],
                attributes: [{ name: 'ステータス', value: '確認待ち' }],
              }),
            ],
          }),
        ],
      })
    ),
  },
  {
    id: 'builtin_kpt',
    name: '振り返り KPT',
    description: 'Keep・Problem・Try の3軸で、良かった点と改善アクションを整理します。',
    category: 'thinking',
    icon: '🔄',
    isBuiltin: true,
    defaultTitle: '振り返り KPT',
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
            text: 'Keep（良かったこと・続けること）',
            position: 'right',
            style: 'fork',
            bold: true,
            fontSize: 14,
            backgroundColor: '#dcfce7',
            color: '#064e3b',
            icons: [{ builtin: 'button_ok' }],
            children: [
              makeNode({ id: 'TPL_KPT_KEEP_1', text: 'うまくいった点' }),
            ],
          }),
          makeNode({
            id: 'TPL_KPT_TRY',
            text: 'Try（次に試すこと）',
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
                text: '改善アクション',
                attributes: [
                  { name: 'ステータス', value: '未着手' },
                  { name: '優先度', value: '高' },
                ],
              }),
            ],
          }),
          makeNode({
            id: 'TPL_KPT_PROBLEM',
            text: 'Problem（課題・困ったこと）',
            position: 'left',
            style: 'fork',
            bold: true,
            fontSize: 14,
            backgroundColor: '#fef3c7',
            color: '#78350f',
            icons: [{ builtin: 'help' }],
            children: [
              makeNode({ id: 'TPL_KPT_PROBLEM_1', text: '改善したい点' }),
            ],
          }),
        ],
      })
    ),
  },
  {
    id: 'builtin_brainstorm',
    name: '課題分析 / ブレスト',
    description: '現状・原因の深掘り・アイデア発散・打ち手をバランスよく広げます。',
    category: 'thinking',
    icon: '💡',
    isBuiltin: true,
    defaultTitle: '課題分析・ブレスト',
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
            text: '💡 アイデア発散',
            position: 'right',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_BRN_IDEAS_1',
                text: 'アイデア 1',
                icons: [{ builtin: 'idea' }],
              }),
              makeNode({
                id: 'TPL_BRN_IDEAS_2',
                text: 'アイデア 2',
                icons: [{ builtin: 'idea' }],
              }),
            ],
          }),
          makeNode({
            id: 'TPL_BRN_NEXT',
            text: '🎯 実行候補・打ち手',
            position: 'right',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_BRN_NEXT_1',
                text: '最優先アプローチ',
                icons: [{ builtin: 'star' }],
                attributes: [{ name: '優先度', value: '高' }],
              }),
            ],
          }),
          makeNode({
            id: 'TPL_BRN_FACTS',
            text: '🔍 現状・事実',
            position: 'left',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({ id: 'TPL_BRN_FACTS_1', text: '何が起きているか' }),
              makeNode({ id: 'TPL_BRN_FACTS_2', text: '制約条件' }),
            ],
          }),
          makeNode({
            id: 'TPL_BRN_CAUSE',
            text: '🧩 原因の深掘り',
            position: 'left',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_BRN_CAUSE_1',
                text: 'なぜ起きているか',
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
    name: '読書・学習メモ',
    description: '出典・要点・気づき・引用・実践アクションをまとめて知識を定着させます。',
    category: 'study',
    icon: '📚',
    isBuiltin: true,
    defaultTitle: '読書・学習メモ',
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
            text: '🔑 キーポイント',
            position: 'right',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_STD_KEY_1',
                text: '要点 1',
                icons: [{ builtin: 'star' }],
              }),
              makeNode({ id: 'TPL_STD_KEY_2', text: '要点 2' }),
            ],
          }),
          makeNode({
            id: 'TPL_STD_INSIGHT',
            text: '✨ 自分の気づき・感想',
            position: 'right',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_STD_INSIGHT_1',
                text: '既存知識とのつながり',
                icons: [{ builtin: 'idea' }],
              }),
            ],
          }),
          makeNode({
            id: 'TPL_STD_PRACTICE',
            text: '🚀 実践・アクション',
            position: 'right',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_STD_PRACTICE_1',
                text: '試してみること',
                icons: [{ builtin: 'launch' }],
                attributes: [{ name: 'ステータス', value: '未着手' }],
              }),
            ],
          }),
          makeNode({
            id: 'TPL_STD_SOURCE',
            text: '📖 出典・基本情報',
            position: 'left',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({ id: 'TPL_STD_SOURCE_1', text: '著者 / ソース' }),
              makeNode({ id: 'TPL_STD_SOURCE_2', text: '記録日: {{date}}' }),
            ],
          }),
          makeNode({
            id: 'TPL_STD_QUOTE',
            text: '💬 印象的な引用',
            position: 'left',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_STD_QUOTE_1',
                text: '引用メモ',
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
    name: '意思決定 / 比較検討',
    description: '目的・評価軸と選択肢ごとのメリット／デメリットを比較し、結論を導きます。',
    category: 'thinking',
    icon: '⚖️',
    isBuiltin: true,
    defaultTitle: '意思決定・比較検討',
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
            text: '選択肢 A',
            position: 'right',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_DEC_OPTA_PRO',
                text: 'メリット',
                icons: [{ builtin: 'button_ok' }],
              }),
              makeNode({
                id: 'TPL_DEC_OPTA_CON',
                text: 'デメリット',
                icons: [{ builtin: 'button_cancel' }],
              }),
            ],
          }),
          makeNode({
            id: 'TPL_DEC_OPTB',
            text: '選択肢 B',
            position: 'right',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_DEC_OPTB_PRO',
                text: 'メリット',
                icons: [{ builtin: 'button_ok' }],
              }),
              makeNode({
                id: 'TPL_DEC_OPTB_CON',
                text: 'デメリット',
                icons: [{ builtin: 'button_cancel' }],
              }),
            ],
          }),
          makeNode({
            id: 'TPL_DEC_CRITERIA',
            text: '🎯 目的・評価軸',
            position: 'left',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({ id: 'TPL_DEC_CRITERIA_1', text: '重視する基準' }),
              makeNode({ id: 'TPL_DEC_CRITERIA_2', text: '必須条件' }),
            ],
          }),
          makeNode({
            id: 'TPL_DEC_CONCLUSION',
            text: '🏁 結論・判断理由',
            position: 'left',
            style: 'fork',
            bold: true,
            fontSize: 14,
            children: [
              makeNode({
                id: 'TPL_DEC_CONCLUSION_1',
                text: '最終判断',
                icons: [{ builtin: 'flag' }],
              }),
            ],
          }),
        ],
      })
    ),
  },
];
