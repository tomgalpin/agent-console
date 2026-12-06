import { describe, expect, it } from 'vitest';
import { holdOrder } from '../holdOrder';

describe('holdOrder (D-008 stability)', () => {
  it('shows the current order when the user is not in the panel', () => {
    expect(holdOrder(null, ['a', 'b'])).toEqual({ shown: ['a', 'b'], held: [] });
  });

  it('holds back cards that arrive while the user is in the panel', () => {
    expect(holdOrder(['problem'], ['approval', 'question', 'problem'])).toEqual({
      shown: ['problem'],
      held: ['approval', 'question'],
    });
  });

  it('drops a card that has gone, without moving the rest', () => {
    expect(holdOrder(['a', 'b', 'c'], ['a', 'c'])).toEqual({ shown: ['a', 'c'], held: [] });
  });
});
