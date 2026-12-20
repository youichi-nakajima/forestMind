import { describe, expect, it } from 'vitest';
import {
  areEquivalentAttributes,
  classifyAttributeKey,
  detectAttributeKeyLocale,
  getLocalizedAttributeName,
  getLocalizedPriorityValue,
  getLocalizedStatusValue,
  parseCanonicalPriority,
  parseCanonicalStatus,
  translateAttributeValueForLocale,
} from '../bilingualAttributes';

describe('bilingualAttributes', () => {
  it('classifies Japanese and English attribute keys and detects their locale', () => {
    expect(classifyAttributeKey('ステータス')).toBe('status');
    expect(classifyAttributeKey('Status')).toBe('status');
    expect(classifyAttributeKey('status')).toBe('status');
    expect(classifyAttributeKey('優先度')).toBe('priority');
    expect(classifyAttributeKey('Priority')).toBe('priority');
    expect(classifyAttributeKey('期限')).toBe('dueDate');
    expect(classifyAttributeKey('Due')).toBe('dueDate');
    expect(classifyAttributeKey('Due Date')).toBe('dueDate');
    expect(classifyAttributeKey('Deadline')).toBe('dueDate');
    expect(classifyAttributeKey('Owner')).toBeNull();

    expect(detectAttributeKeyLocale('ステータス')).toBe('ja');
    expect(detectAttributeKeyLocale('Status')).toBe('en');
    expect(detectAttributeKeyLocale('期限')).toBe('ja');
    expect(detectAttributeKeyLocale('Due')).toBe('en');
    expect(detectAttributeKeyLocale('Custom')).toBeNull();
  });

  it('parses canonical statuses and priorities from both JA and EN aliases', () => {
    expect(parseCanonicalStatus('Todo')).toBe('未着手');
    expect(parseCanonicalStatus('not started')).toBe('未着手');
    expect(parseCanonicalStatus('In Progress')).toBe('進行中');
    expect(parseCanonicalStatus('wip')).toBe('進行中');
    expect(parseCanonicalStatus('Waiting')).toBe('確認待ち');
    expect(parseCanonicalStatus('review')).toBe('確認待ち');
    expect(parseCanonicalStatus('Done')).toBe('完了');
    expect(parseCanonicalStatus('completed')).toBe('完了');
    expect(parseCanonicalStatus('CustomStatus')).toBeUndefined();

    expect(parseCanonicalPriority('High')).toBe('高');
    expect(parseCanonicalPriority('medium')).toBe('中');
    expect(parseCanonicalPriority('Low')).toBe('低');
    expect(parseCanonicalPriority('Urgent?')).toBeUndefined();
  });

  it('localizes values and checks cross-language attribute equivalence', () => {
    expect(getLocalizedAttributeName('status', 'en')).toBe('Status');
    expect(getLocalizedStatusValue('進行中', 'en')).toBe('In Progress');
    expect(getLocalizedPriorityValue('高', 'en')).toBe('High');

    expect(translateAttributeValueForLocale('status', '進行中', 'en')).toBe('In Progress');
    expect(translateAttributeValueForLocale('status', 'Done', 'ja')).toBe('完了');
    expect(translateAttributeValueForLocale('priority', 'Medium', 'ja')).toBe('中');
    expect(translateAttributeValueForLocale('status', 'Custom', 'en')).toBe('Custom');

    expect(
      areEquivalentAttributes(
        { name: 'ステータス', value: '進行中' },
        { name: 'Status', value: 'In Progress' }
      )
    ).toBe(true);
    expect(
      areEquivalentAttributes(
        { name: '優先度', value: '高' },
        { name: 'Priority', value: 'High' }
      )
    ).toBe(true);
    expect(
      areEquivalentAttributes(
        { name: '期限', value: '2026-12-25' },
        { name: 'Due Date', value: '2026-12-25' }
      )
    ).toBe(true);
    expect(
      areEquivalentAttributes(
        { name: 'ステータス', value: '進行中' },
        { name: 'Status', value: 'Done' }
      )
    ).toBe(false);
    expect(
      areEquivalentAttributes(
        { name: 'Tag', value: 'v1' },
        { name: 'Tag', value: 'v1' }
      )
    ).toBe(true);
  });
});
