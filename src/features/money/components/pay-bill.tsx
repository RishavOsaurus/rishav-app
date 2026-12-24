import { useState } from 'react';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { DateField } from '@/components/date-field';
import { TextField } from '@/components/text-field';
import { relativeDayLabel } from '@/features/plan/domain/grouping';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';
import { useCalendar } from '@/lib/calendar/preference';
import { tryOrTell } from '@/lib/confirm';
import { useToday } from '@/lib/use-today';

import { payBill, skipBill, type BillItem } from '../data/bills-repo';
import { amountText, parseAmount } from '../domain/amount';

/** Records this payment (the amount and day can differ), or skips it. */
export function PayBill({ bill }: { bill: BillItem }) {
  const today = useToday();
  const cal = useCalendar();
  const [amount, setAmount] = useState(amountText(bill.amount));
  const [day, setDay] = useState(today);
  const [error, setError] = useState<string>();
  const due = bill.next_due;
  const pay = usePlanWrite((db, paisa: number) =>
    payBill(db, bill.id, { due, amount: paisa, day }),
  );
  const skip = usePlanWrite((db) => skipBill(db, bill.id, due));
  const received = bill.type === 'income';

  const submit = () => {
    const parsed = parseAmount(amount);
    if (!parsed.ok) return setError(parsed.error);
    if (parsed.paisa === 0) return setError('Enter an amount above zero.');
    setError(undefined);
    void tryOrTell(() => pay.mutateAsync(parsed.paisa));
  };

  return (
    <Card className="gap-md">
      <TextField
        label={received ? 'Amount received (NPR)' : 'Amount paid (NPR)'}
        value={amount}
        onChangeText={setAmount}
        error={error}
        keyboardType="decimal-pad"
      />
      <DateField
        label="Day"
        value={day}
        display={relativeDayLabel(day, today, cal)}
        isDisabled={(d) => d > today}
        onChange={setDay}
      />
      <Button
        title={received ? 'Mark as received' : 'Mark as paid'}
        loading={pay.isPending}
        onPress={submit}
      />
      <Button
        title="Skip this one"
        variant="ghost"
        disabled={pay.isPending || skip.isPending}
        onPress={() => void tryOrTell(() => skip.mutateAsync(undefined))}
      />
    </Card>
  );
}
