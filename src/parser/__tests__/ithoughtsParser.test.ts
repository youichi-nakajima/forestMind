import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { parseFreeMindXml } from '../freemindParser';
import { serializeFreeMindXml } from '../freemindSerializer';
import {
  convertIthoughtsItmzToMmXml,
  deriveImportedMmFileName,
  extractMapDataXmlFromItmz,
  normalizeIthoughtsColor,
  parseIthoughtsHorizontalPosition,
  parseIthoughtsItmz,
  parseIthoughtsMapDataXml,
  parseIthoughtsTimestamp,
} from '../ithoughtsParser';

function createItmz(files: Record<string, string | Uint8Array>): Uint8Array {
  const entries: Record<string, Uint8Array> = {};
  for (const [name, content] of Object.entries(files)) {
    entries[name] = typeof content === 'string' ? strToU8(content) : content;
  }
  return zipSync(entries);
}

describe('ithoughtsParser', () => {
  it('parses minimal iOS-style .itmz without XML declaration and ignores text.md', () => {
    const mapdata = `<iThoughts version="4.0" app="com.toketaware.ios.ithoughts" app-version="7.28">
      <topics>
        <topic uuid="11111111-1111-1111-1111-111111111111" position="{0, 0}" text="中心トピック">
          <topic uuid="22222222-2222-2222-2222-222222222222" position="{200, 0}" text="子トピック" />
        </topic>
      </topics>
    </iThoughts>`;

    const itmz = createItmz({
      'mapdata.xml': mapdata,
      'text.md': '# Should be ignored',
      'preview.png': new Uint8Array([0x89, 0x50, 0x4e, 0x47]),
    });

    const parsed = parseIthoughtsItmz(itmz);
    expect(parsed.version).toBe('1.0.1');
    expect(parsed.root.id).toBe('ID_11111111-1111-1111-1111-111111111111');
    expect(parsed.root.text).toBe('中心トピック');
    expect(parsed.root.position).toBeUndefined();
    expect(parsed.root.folded).toBe(false);
    expect(parsed.root.children).toHaveLength(1);
    expect(parsed.root.children[0].id).toBe('ID_22222222-2222-2222-2222-222222222222');
    expect(parsed.root.children[0].text).toBe('子トピック');
    expect(parsed.root.children[0].position).toBe('right');
  });

  it('parses Windows-style .itmz with XML declaration, default attrs, groups, and special topic flags', () => {
    const mapdata = `<?xml version="1.0" encoding="utf-8"?>
<iThoughts version="4.0" app="com.toketaware.ithoughts.windows" app-version="6.3.0.0">
  <topics>
    <topic uuid="aaaa0000-0000-0000-0000-000000000000" position="{0.00,0.00}" text="Root" folded="0" floating="0" callout="0" boundary="0" shape="0">
      <topic uuid="bbbb0000-0000-0000-0000-000000000001" position="{150.5,-20.0}" text="Floating" folded="0" floating="1" callout="0" boundary="0" />
      <topic uuid="bbbb0000-0000-0000-0000-000000000002" position="{-150.5,20.0}" text="Callout" folded="0" floating="0" callout="1" boundary="0" />
      <topic uuid="bbbb0000-0000-0000-0000-000000000003" position="{180.0,60.0}" text="Summary" folded="0" summary1="1" summary2="2" boundary="0" />
    </topic>
  </topics>
  <groups>
    <group type="-1" member0="bbbb0000-0000-0000-0000-000000000001" member1="bbbb0000-0000-0000-0000-000000000003" />
  </groups>
</iThoughts>`;

    const itmz = createItmz({ 'mapdata.xml': mapdata });
    const parsed = parseIthoughtsItmz(itmz);

    expect(parsed.root.folded).toBe(false);
    expect(parsed.root.cloud).toBeUndefined();
    expect(parsed.root.children.map(c => c.text)).toEqual(['Floating', 'Callout', 'Summary']);
    expect(parsed.root.children.map(c => c.position)).toEqual(['right', 'left', 'right']);
  });

  it('determines depth-1 horizontal position only from X coordinate sign', () => {
    expect(parseIthoughtsHorizontalPosition('{-12.5, 40}')).toBe('left');
    expect(parseIthoughtsHorizontalPosition('{0, 10}')).toBe('right');
    expect(parseIthoughtsHorizontalPosition('{206, -287.95}')).toBe('right');
    expect(parseIthoughtsHorizontalPosition(undefined)).toBe('right');
    expect(parseIthoughtsHorizontalPosition('invalid')).toBe('right');

    const mapdata = `<iThoughts version="4.0"><topics>
      <topic uuid="r" position="{-50, 0}" text="Root">
        <topic uuid="l" position="{-100, 0}" text="Left">
          <topic uuid="gc" position="{-100, 0}" text="Grandchild" />
        </topic>
        <topic uuid="z" position="{0, 10}" text="Zero" />
        <topic uuid="p" position="{100, 0}" text="Right" />
      </topic>
    </topics></iThoughts>`;

    const parsed = parseIthoughtsMapDataXml(mapdata);
    expect(parsed.root.position).toBeUndefined();
    expect(parsed.root.children[0].position).toBe('left');
    expect(parsed.root.children[0].children[0].position).toBeUndefined();
    expect(parsed.root.children[1].position).toBe('right');
    expect(parsed.root.children[2].position).toBe('right');
  });

  it('handles empty text, multiline text, timestamps, colors, and folded state', () => {
    const mapdata = `<iThoughts version="4.0"><topics>
      <topic uuid="root-uuid" text="Root" created="2024-08-06T12:45:15" modified="">
        <topic uuid="empty-uuid" position="{100, 0}" />
        <topic uuid="multi-uuid" position="{120, 0}" text="1行目&#10;2行目&#13;&#10;3行目&#13;4行目" folded="1" color="#FFFFB2B2" created="invalid-date" modified="2024-08-06T12:52:15.5" />
        <topic uuid="rgb-uuid" position="{140, 0}" text="RGB" folded="0" color="#11AABB" />
        <topic uuid="badcolor-uuid" position="{160, 0}" text="Bad" color="red" />
      </topic>
    </topics></iThoughts>`;

    const parsed = parseIthoughtsMapDataXml(mapdata);
    expect(parsed.root.created).toBe(new Date(2024, 7, 6, 12, 45, 15, 0).getTime());
    expect(parsed.root.modified).toBeUndefined();

    const [emptyNode, multiNode, rgbNode, badColorNode] = parsed.root.children;
    expect(emptyNode.text).toBe('');
    expect(multiNode.text).toBe('1行目\n2行目\n3行目\n4行目');
    expect(multiNode.folded).toBe(true);
    expect(multiNode.backgroundColor).toBe('#ffb2b2');
    expect(multiNode.created).toBeUndefined();
    expect(multiNode.modified).toBe(new Date(2024, 7, 6, 12, 52, 15, 500).getTime());

    expect(rgbNode.folded).toBe(false);
    expect(rgbNode.backgroundColor).toBe('#11aabb');
    expect(badColorNode.backgroundColor).toBeUndefined();

    expect(normalizeIthoughtsColor('#AA1234EF')).toBe('#1234ef');
    expect(normalizeIthoughtsColor('#ABCDEF')).toBe('#abcdef');
    expect(normalizeIthoughtsColor('#123')).toBeUndefined();
    expect(parseIthoughtsTimestamp('2024-02-30T10:00:00')).toBeUndefined();

    const xml = serializeFreeMindXml(parsed);
    expect(xml).toContain('FOLDED="true"');
    expect(xml).toContain('BACKGROUND_COLOR="#ffb2b2"');
    expect(xml).toContain('&#xa;');
    expect(xml).toContain('TEXT=""');
  });

  it('maps the 4 supported icons across icon1..icon9, ignores unknown icons, and maps boundary="1" to cloud', () => {
    const mapdata = `<iThoughts version="4.0"><topics>
      <topic uuid="root" text="Root">
        <topic uuid="icons" position="{100, 0}" text="Icons"
               icon1="tick" icon2="cross" icon3="unknown_icon" icon4="hand-thumb-up" icon9="smiley_sad"
               boundary="1" />
        <topic uuid="noboundary" position="{100, 50}" text="NoBoundary" boundary="0" />
      </topic>
    </topics></iThoughts>`;

    const parsed = parseIthoughtsMapDataXml(mapdata);
    const [iconsNode, noBoundaryNode] = parsed.root.children;

    expect(iconsNode.icons.map(i => i.builtin)).toEqual([
      'button_ok',
      'button_cancel',
      'yes',
      'smily_bad',
    ]);
    expect(iconsNode.cloud).toEqual({});
    expect(noBoundaryNode.cloud).toBeUndefined();

    const xml = serializeFreeMindXml(parsed);
    expect(xml).toContain('<cloud/>');
    expect(xml).toContain('<icon BUILTIN="button_ok"/>');
    expect(xml).toContain('<icon BUILTIN="button_cancel"/>');
    expect(xml).toContain('<icon BUILTIN="yes"/>');
    expect(xml).toContain('<icon BUILTIN="smily_bad"/>');
  });

  it('matches relationships with mixed-case UUIDs and skips dangling references safely', () => {
    const mapdata = `<iThoughts version="4.0">
      <topics>
        <topic uuid="AA000000-0000-0000-0000-000000000001" text="Root">
          <topic uuid="bb000000-0000-0000-0000-000000000002" position="{100, 0}" text="Source" />
          <topic uuid="CC000000-0000-0000-0000-000000000003" position="{-100, 0}" text="Target" />
        </topic>
      </topics>
      <relationships>
        <relationship type="0" uuid="rel-1"
                      end1-uuid="BB000000-0000-0000-0000-000000000002" end1-style="0"
                      end2-uuid="cc000000-0000-0000-0000-000000000003" end2-style="1" />
        <relationship type="0" uuid="rel-2"
                      end1-uuid="cc000000-0000-0000-0000-000000000003" end1-style="1"
                      end2-uuid="bb000000-0000-0000-0000-000000000002" end2-style="1" />
        <relationship type="0" uuid="rel-missing-dest"
                      end1-uuid="bb000000-0000-0000-0000-000000000002" end1-style="0"
                      end2-uuid="99999999-9999-9999-9999-999999999999" end2-style="1" />
        <relationship type="0" uuid="rel-missing-src"
                      end1-uuid="88888888-8888-8888-8888-888888888888" end1-style="0"
                      end2-uuid="cc000000-0000-0000-0000-000000000003" end2-style="1" />
      </relationships>
    </iThoughts>`;

    const parsed = parseIthoughtsMapDataXml(mapdata);
    const [srcNode, destNode] = parsed.root.children;

    expect(srcNode.id).toBe('ID_BB000000-0000-0000-0000-000000000002');
    expect(destNode.id).toBe('ID_CC000000-0000-0000-0000-000000000003');
    expect(srcNode.arrowLinks).toEqual([
      {
        destination: 'ID_CC000000-0000-0000-0000-000000000003',
        startArrow: 'None',
        endArrow: 'Default',
      },
    ]);
    expect(destNode.arrowLinks).toEqual([
      {
        destination: 'ID_BB000000-0000-0000-0000-000000000002',
        startArrow: 'Default',
        endArrow: 'Default',
      },
    ]);
  });

  it('imports optional link and escaped note attributes and ignores unknown elements', () => {
    const mapdata = `<iThoughts version="4.0"><topics>
      <topic uuid="root" text="Root" link="https://example.com" note="メモ &lt;tag&gt; &amp; 詳細&#10;2行目" unknown-attr="x">
        <custom-element>ignored</custom-element>
      </topic>
    </topics></iThoughts>`;

    const parsed = parseIthoughtsMapDataXml(mapdata);
    expect(parsed.root.link).toBe('https://example.com');
    expect(parsed.root.noteHtml).toBe('<p>メモ &lt;tag&gt; &amp; 詳細</p><p>2行目</p>');
  });

  it('normalizes NFD dakuten/handakuten filenames to NFC and appends .mm', () => {
    const nfd = '20240101_\u30db\u309a\u30a4\u30f3\u30c8_\u30ab\u3099.itmz';
    expect(deriveImportedMmFileName(nfd)).toBe('20240101_ポイント_ガ.mm');
    expect(deriveImportedMmFileName('/Users/test/dir/マップ.ITMZ')).toBe('マップ.mm');
    expect(deriveImportedMmFileName('C:\\maps\\ sample .itmz')).toBe('sample.mm');
    expect(deriveImportedMmFileName('')).toBe('mindmap.mm');
  });

  it('throws clear errors for invalid ZIP, missing mapdata.xml, and malformed XML', () => {
    expect(() => extractMapDataXmlFromItmz(new Uint8Array([]))).toThrow(/empty/i);
    expect(() => extractMapDataXmlFromItmz(new Uint8Array([1, 2, 3, 4]))).toThrow(/ZIP/i);
    expect(() =>
      extractMapDataXmlFromItmz(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0xff, 0xff]))
    ).toThrow(/corrupt|ZIP/i);

    const missingMapData = createItmz({ 'other.txt': 'hello' });
    expect(() => extractMapDataXmlFromItmz(missingMapData)).toThrow(/mapdata\.xml/i);

    expect(() => parseIthoughtsMapDataXml('<iThoughts><topics><broken')).toThrow(/XML/i);
    expect(() => parseIthoughtsMapDataXml('<iThoughts><topics /></iThoughts>')).toThrow(
      /root <topic>/i
    );
  });

  it('round-trips through serializeFreeMindXml and parseFreeMindXml', () => {
    const mapdata = `<?xml version="1.0" encoding="utf-8"?>
<iThoughts version="4.0">
  <topics>
    <topic uuid="11111111-aaaa-bbbb-cccc-000000000001" text="計画マップ" note="概要メモ">
      <topic uuid="11111111-aaaa-bbbb-cccc-000000000002" position="{-120, 0}" text="左ブランチ&#10;改行あり" icon1="tick" boundary="1" color="#FFE0F2FE" />
      <topic uuid="11111111-aaaa-bbbb-cccc-000000000003" position="{120, 0}" text="右ブランチ" folded="1" icon1="smiley_sad" />
    </topic>
  </topics>
  <relationships>
    <relationship type="0" end1-uuid="11111111-aaaa-bbbb-cccc-000000000002" end1-style="0" end2-uuid="11111111-AAAA-BBBB-CCCC-000000000003" end2-style="1" />
  </relationships>
</iThoughts>`;

    const itmz = createItmz({ 'mapdata.xml': mapdata });
    const mmXml = convertIthoughtsItmzToMmXml(itmz);
    const reparsed = parseFreeMindXml(mmXml);

    expect(reparsed.root.text).toBe('計画マップ');
    expect(reparsed.root.children[0].position).toBe('left');
    expect(reparsed.root.children[0].text).toBe('左ブランチ\n改行あり');
    expect(reparsed.root.children[0].backgroundColor).toBe('#e0f2fe');
    expect(reparsed.root.children[0].icons[0].builtin).toBe('button_ok');
    expect(reparsed.root.children[0].cloud).toBeDefined();
    expect(reparsed.root.children[0].arrowLinks[0].destination).toBe(
      'ID_11111111-AAAA-BBBB-CCCC-000000000003'
    );
    expect(reparsed.root.children[1].position).toBe('right');
    expect(reparsed.root.children[1].folded).toBe(true);
    expect(reparsed.root.children[1].icons[0].builtin).toBe('smily_bad');
  });
});
