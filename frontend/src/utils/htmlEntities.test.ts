import { describe, it, expect } from 'vitest';
import { decodeEntities, decodeTextFields } from './htmlEntities';

describe('decodeEntities', () => {
  it('turns the sanitizer entities back into the characters typed', () => {
    expect(decodeEntities('Communication &amp; Ethics')).toBe('Communication & Ethics');
    expect(decodeEntities('&lt;b&gt; &quot;x&quot; &apos;y&apos;')).toBe('<b> "x" \'y\'');
    expect(decodeEntities('Tom&#39;s &#34;A&#34; &#43;1 &#x40;home')).toBe('Tom\'s "A" +1 @home');
  });

  it('decodes one level only', () => {
    expect(decodeEntities('&amp;lt;')).toBe('&lt;');
  });

  it('leaves plain text and unknown or invalid entities alone', () => {
    expect(decodeEntities('Fish & Chips')).toBe('Fish & Chips');
    expect(decodeEntities('&nbsp; &bogus; &#0; &#xFFFFFF;')).toBe('&nbsp; &bogus; &#0; &#xFFFFFF;');
  });
});

describe('decodeTextFields', () => {
  it('decodes names and descriptions at any depth and leaves other fields as they are', () => {
    const framework = {
      identifier: 'fw_a&amp;b',
      name: 'A &amp; B',
      categories: [{ code: 'skill', terms: [{ code: 'x', name: 'X &amp; Y', description: '&lt;ok&gt;', children: [{ name: 'Z &amp; W' }] }] }],
      count: 3,
      empty: null,
    };
    expect(decodeTextFields(framework)).toEqual({
      identifier: 'fw_a&amp;b',
      name: 'A & B',
      categories: [{ code: 'skill', terms: [{ code: 'x', name: 'X & Y', description: '<ok>', children: [{ name: 'Z & W' }] }] }],
      count: 3,
      empty: null,
    });
  });
});
