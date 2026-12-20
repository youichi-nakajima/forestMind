import type {
  FreeMindAttribute,
  FreeMindIcon,
  FreeMindMap,
  FreeMindNode,
  NodePosition,
  NodeStyle,
} from '../types/freemind';

export interface NodeSpec {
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

export function makeNode(spec: NodeSpec): FreeMindNode {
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

export function makeMap(root: FreeMindNode): FreeMindMap {
  return {
    version: '1.0.1',
    root,
  };
}
