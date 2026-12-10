import { leaseTiming } from '../src';

describe('전월세 만기와 잔금일', () => {
  test('전세대출 한도 비율은 규칙에 둔다 (보증금의 80%)', async () => {
    const { LEASE_RULES } = await import('../src');
    expect(LEASE_RULES.jeonseLoanMaxRatioPct).toBe(80);
  });
  test('통지 기한은 만기 2개월 전, 잔금이 만기보다 빠르면 음수', () => {
    const t = leaseTiming('2027-05-31', '2027-05-20', '2026-12-10');
    expect(t.noticeBy).toBe('2027-03-31');
    expect(t.daysToNotice).toBe(111);
    expect(t.implicitEnd).toBeUndefined();
    expect(t.refundOn).toBe('2027-05-31');
    expect(t.balanceMinusRefund).toBe(-11);
  });
  test('말일 처리: 4/30 만기면 2/28까지', () => {
    expect(leaseTiming('2027-04-30', undefined, '2026-12-10').noticeBy).toBe('2027-02-28');
  });
  test('기한이 지났으면 묵시적 갱신으로 보고 오늘 알리면 3개월 뒤에 끝난다', () => {
    const t = leaseTiming('2027-01-31', '2027-02-10', '2026-12-10');
    expect(t.daysToNotice).toBeLessThan(0);
    expect(t.implicitEnd).toBe('2027-03-10');
    expect(t.refundOn).toBe('2027-03-10');
    expect(t.balanceMinusRefund).toBe(-28);
  });
  test('만기가 이미 지났는데 아직 산다면 연장된 계약으로 보고 오늘 알리면 3개월 뒤에 끝난다', () => {
    const t = leaseTiming('2026-11-30', '2027-01-10', '2026-12-10');
    expect(t.expired).toBe(true);
    expect(t.implicitEnd).toBe('2027-03-10');
    expect(t.refundOn).toBe('2027-03-10');
    expect(t.balanceMinusRefund).toBe(-59);
  });
  test('기한 안이면 만기 전으로 본다', () => {
    expect(leaseTiming('2027-05-31', undefined, '2026-12-10').expired).toBe(false);
  });
});
