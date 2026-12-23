import { unzipSync } from 'fflate';
import {
  FreeMindArrowLink,
  FreeMindIcon,
  FreeMindMap,
  FreeMindNode,
  NodePosition,
} from '../types/freemind';
import { plainTextToNoteHtml } from '../utils/noteRenderer';
import { generateNodeId } from './freemindParser';
import { serializeFreeMindXml } from './freemindSerializer';

export const MAX_ITMZ_ARCHIVE_BYTES = 50 * 1024 * 1024;
export const MAX_MAPDATA_XML_BYTES = 20 * 1024 * 1024;

export const ITHOUGHTS_ICON_MAP: Readonly<Record<string, string>> = {
  tick: 'button_ok',
  cross: 'button_cancel',
  'hand-thumb-up': 'yes',
  smiley_sad: 'smily_bad',
};

const ISO_TIMESTAMP_RE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|[+-]\d{2}:?\d{2})?$/;
const COLOR_ARGB_RE = /^#[0-9a-fA-F]{2}([0-9a-fA-F]{6})$/;
const COLOR_RGB_RE = /^#[0-9a-fA-F]{6}$/;
const POSITION_RE = /\{\s*([^,\s]+)\s*,\s*([^}\s]+)\s*\}/;

/**
 * Derive a default `.mm` filename from an original `.itmz` path or filename.
 * Normalizes macOS/iOS NFD filenames (e.g. separated dakuten) to Unicode NFC.
 */
export function deriveImportedMmFileName(originalFileName?: string): string {
  const baseRaw = (originalFileName || '').split(/[\\/]/).pop() || '';
  const withoutExt = baseRaw.replace(/\.itmz$/i, '');
  const normalized = withoutExt.normalize('NFC').trim();
  const safeBase = normalized || 'mindmap';
  return `${safeBase}.mm`;
}

/**
 * Convert an iThoughts topic UUID to a FreeMind node ID (`ID_<UPPERCASE_UUID>`).
 */
export function convertIthoughtsUuidToNodeId(uuid: string | null | undefined): string | null {
  if (typeof uuid !== 'string') return null;
  const trimmed = uuid.trim();
  if (!trimmed) return null;
  return `ID_${trimmed.toUpperCase()}`;
}

/**
 * Parse an iThoughts timestamp (`yyyy-MM-ddTHH:mm:ss`, optional fractional seconds / TZ)
 * into Unix epoch milliseconds. Timestamps without a timezone suffix are treated as local time.
 */
export function parseIthoughtsTimestamp(raw: string | null | undefined): number | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  const match = ISO_TIMESTAMP_RE.exec(trimmed);
  if (!match) {
    return undefined;
  }

  const [, yearStr, monthStr, dayStr, hourStr, minuteStr, secondStr, fracStr, tzStr] = match;
  if (tzStr) {
    const parsed = Date.parse(trimmed);
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const hour = Number(hourStr);
  const minute = Number(minuteStr);
  const second = Number(secondStr);
  const ms = fracStr ? Number(fracStr.padEnd(3, '0')) : 0;

  const dt = new Date(year, month - 1, day, hour, minute, second, ms);
  if (
    dt.getFullYear() !== year ||
    dt.getMonth() !== month - 1 ||
    dt.getDate() !== day ||
    dt.getHours() !== hour ||
    dt.getMinutes() !== minute ||
    dt.getSeconds() !== second
  ) {
    return undefined;
  }

  const epochMs = dt.getTime();
  return Number.isFinite(epochMs) ? epochMs : undefined;
}

/**
 * Normalize an iThoughts color (`#AARRGGBB` or `#RRGGBB`) to lowercase `#rrggbb`.
 */
export function normalizeIthoughtsColor(raw: string | null | undefined): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  const argbMatch = COLOR_ARGB_RE.exec(trimmed);
  if (argbMatch) {
    return `#${argbMatch[1].toLowerCase()}`;
  }
  if (COLOR_RGB_RE.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  return undefined;
}

/**
 * Determine left/right FreeMind position from an iThoughts `{x, y}` coordinate string.
 */
export function parseIthoughtsHorizontalPosition(raw: string | null | undefined): NodePosition {
  if (typeof raw !== 'string') return 'right';
  const match = POSITION_RE.exec(raw);
  if (!match) return 'right';
  const x = Number(match[1]);
  return Number.isFinite(x) && x < 0 ? 'left' : 'right';
}

/**
 * Extract and UTF-8 decode `mapdata.xml` from an `.itmz` ZIP archive.
 */
export function extractMapDataXmlFromItmz(bytes: Uint8Array): string {
  if (!bytes || bytes.byteLength === 0) {
    throw new Error('Invalid iThoughts (.itmz) file: empty file.');
  }
  if (bytes.byteLength > MAX_ITMZ_ARCHIVE_BYTES) {
    throw new Error('Invalid iThoughts (.itmz) file: archive exceeds maximum allowed size.');
  }
  if (bytes.byteLength < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    throw new Error('Invalid iThoughts (.itmz) file: not a valid ZIP archive.');
  }

  let oversized = false;
  let unzipped: Record<string, Uint8Array>;
  try {
    unzipped = unzipSync(bytes, {
      filter(file) {
        const normalizedName = file.name.replace(/^\.?\//, '').toLowerCase();
        if (normalizedName !== 'mapdata.xml') {
          return false;
        }
        if (file.originalSize > MAX_MAPDATA_XML_BYTES) {
          oversized = true;
          return false;
        }
        return true;
      },
    });
  } catch {
    throw new Error('Invalid iThoughts (.itmz) file: corrupt or unsupported ZIP archive.');
  }

  if (oversized) {
    throw new Error('Invalid iThoughts (.itmz) file: mapdata.xml exceeds maximum allowed size.');
  }

  const entryKey = Object.keys(unzipped).find(
    key => key.replace(/^\.?\//, '').toLowerCase() === 'mapdata.xml'
  );
  if (!entryKey) {
    throw new Error('Invalid iThoughts (.itmz) file: mapdata.xml was not found.');
  }

  const entryBytes = unzipped[entryKey];
  if (entryBytes.byteLength > MAX_MAPDATA_XML_BYTES) {
    throw new Error('Invalid iThoughts (.itmz) file: mapdata.xml exceeds maximum allowed size.');
  }

  return new TextDecoder('utf-8').decode(entryBytes).replace(/^\uFEFF/, '');
}

function getDirectChildrenByTag(parent: Element, tagNameLower: string): Element[] {
  const result: Element[] = [];
  for (let i = 0; i < parent.children.length; i++) {
    const child = parent.children[i];
    if (child.tagName.toLowerCase() === tagNameLower) {
      result.push(child);
    }
  }
  return result;
}

function extractNoteHtml(topicEl: Element): string | undefined {
  let rawNote = topicEl.getAttribute('note');
  if (rawNote === null) {
    const noteChildren = getDirectChildrenByTag(topicEl, 'note');
    if (noteChildren.length > 0) {
      rawNote = noteChildren[0].textContent || '';
    }
  }
  if (!rawNote) return undefined;
  const normalized = rawNote.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (!normalized.trim()) return undefined;
  return plainTextToNoteHtml(normalized);
}

/**
 * Parse iThoughts `mapdata.xml` into a FreeMindMap data structure.
 */
export function parseIthoughtsMapDataXml(xmlString: string): FreeMindMap {
  const cleaned = xmlString.replace(/^\uFEFF/, '').trim();
  if (!cleaned) {
    throw new Error('Invalid iThoughts file: mapdata.xml is empty.');
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(cleaned, 'text/xml');

  const parserError = doc.querySelector('parsererror');
  if (parserError) {
    throw new Error(`Invalid iThoughts XML: ${parserError.textContent || 'parse error'}`);
  }

  const rootEl = doc.documentElement;
  if (!rootEl || rootEl.tagName.toLowerCase() !== 'ithoughts') {
    throw new Error('Invalid iThoughts file: missing <iThoughts> root element.');
  }

  const topicsContainer = getDirectChildrenByTag(rootEl, 'topics')[0];
  if (!topicsContainer) {
    throw new Error('Invalid iThoughts file: missing <topics> element.');
  }

  const rootTopics = getDirectChildrenByTag(topicsContainer, 'topic');
  if (rootTopics.length === 0) {
    throw new Error('Invalid iThoughts file: missing root <topic> element.');
  }

  // Pass 1: collect all topic UUIDs (normalized to uppercase) for safe relationship matching
  const allNodeIds = new Set<string>();
  const allTopics = doc.getElementsByTagName('topic');
  for (let i = 0; i < allTopics.length; i++) {
    const id = convertIthoughtsUuidToNodeId(allTopics[i].getAttribute('uuid'));
    if (id) {
      allNodeIds.add(id);
    }
  }

  // Collect <relationships> grouped by normalized source node ID
  const relsBySource = new Map<string, FreeMindArrowLink[]>();
  const relsContainer = getDirectChildrenByTag(rootEl, 'relationships')[0];
  if (relsContainer) {
    const relationships = getDirectChildrenByTag(relsContainer, 'relationship');
    for (const rel of relationships) {
      const srcId = convertIthoughtsUuidToNodeId(rel.getAttribute('end1-uuid'));
      const destId = convertIthoughtsUuidToNodeId(rel.getAttribute('end2-uuid'));
      if (!srcId || !destId || !allNodeIds.has(srcId) || !allNodeIds.has(destId)) {
        continue;
      }
      const startArrow = rel.getAttribute('end1-style') === '1' ? 'Default' : 'None';
      const endArrow = rel.getAttribute('end2-style') === '1' ? 'Default' : 'None';
      const color = normalizeIthoughtsColor(rel.getAttribute('color'));
      const arrowLink: FreeMindArrowLink = {
        destination: destId,
        startArrow,
        endArrow,
        ...(color ? { color } : {}),
      };
      const existing = relsBySource.get(srcId);
      if (existing) {
        existing.push(arrowLink);
      } else {
        relsBySource.set(srcId, [arrowLink]);
      }
    }
  }

  // Pass 2: convert <topic> tree recursively into FreeMindNode tree
  const convertTopicElement = (el: Element, depth: number): FreeMindNode => {
    const id = convertIthoughtsUuidToNodeId(el.getAttribute('uuid')) || generateNodeId();
    const text = (el.getAttribute('text') ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const created = parseIthoughtsTimestamp(el.getAttribute('created'));
    const modified = parseIthoughtsTimestamp(el.getAttribute('modified'));
    const position =
      depth === 1 ? parseIthoughtsHorizontalPosition(el.getAttribute('position')) : undefined;
    const folded = el.getAttribute('folded') === '1';
    const backgroundColor = normalizeIthoughtsColor(el.getAttribute('color'));

    const icons: FreeMindIcon[] = [];
    for (let i = 1; i <= 9; i++) {
      const rawIcon = el.getAttribute(`icon${i}`)?.trim();
      if (!rawIcon) continue;
      const mapped = ITHOUGHTS_ICON_MAP[rawIcon];
      if (mapped) {
        icons.push({ builtin: mapped });
      }
    }

    const cloud = el.getAttribute('boundary') === '1' ? {} : undefined;
    const rawLink = el.getAttribute('link')?.trim();
    const link = rawLink ? rawLink : undefined;
    const noteHtml = extractNoteHtml(el);
    const arrowLinks = [...(relsBySource.get(id) ?? [])];

    const childTopics = getDirectChildrenByTag(el, 'topic');
    const children = childTopics.map(child => convertTopicElement(child, depth + 1));

    return {
      id,
      text,
      ...(noteHtml ? { noteHtml } : {}),
      folded,
      ...(position ? { position } : {}),
      ...(backgroundColor ? { backgroundColor } : {}),
      ...(link ? { link } : {}),
      ...(created !== undefined ? { created } : {}),
      ...(modified !== undefined ? { modified } : {}),
      ...(cloud ? { cloud } : {}),
      icons,
      attributes: [],
      arrowLinks,
      hooks: [],
      children,
    };
  };

  const root = convertTopicElement(rootTopics[0], 0);
  if (rootTopics.length > 1) {
    for (let i = 1; i < rootTopics.length; i++) {
      root.children.push(convertTopicElement(rootTopics[i], 1));
    }
  }

  return {
    version: '1.0.1',
    root,
  };
}

/**
 * Parse an `.itmz` archive binary directly into a FreeMindMap.
 */
export function parseIthoughtsItmz(bytes: Uint8Array): FreeMindMap {
  return parseIthoughtsMapDataXml(extractMapDataXmlFromItmz(bytes));
}

/**
 * Convert an `.itmz` archive binary into a FreeMind 1.0.1 `.mm` XML string.
 */
export function convertIthoughtsItmzToMmXml(bytes: Uint8Array): string {
  return serializeFreeMindXml(parseIthoughtsItmz(bytes));
}
