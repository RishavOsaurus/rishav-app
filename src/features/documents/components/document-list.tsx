import { router } from 'expo-router';

import { Card } from '@/components/card';
import { LinkRow } from '@/components/link-row';
import { formatDate } from '@/lib/calendar/format';
import type { CalendarKind } from '@/lib/calendar/preference';
import { useCalendar } from '@/lib/calendar/preference';
import type { LocalDate } from '@/lib/time';
import { useToday } from '@/lib/use-today';

import type { DocumentItem } from '../data/documents-repo';
import { isImage, kindText } from '../domain/files';
import { categoryLabel } from '../domain/types';
import { documentHref } from '../routes';

export const expiryText = (day: LocalDate, today: LocalDate, cal: CalendarKind) =>
  `${day < today ? 'Expired' : 'Expires'} ${formatDate(day, cal, 'dayMonthYear')}`;

export function DocumentList({
  items,
  onPress = (d) => router.push(documentHref(d.id)),
}: {
  items: readonly DocumentItem[];
  onPress?: (d: DocumentItem) => void;
}) {
  const today = useToday();
  const cal = useCalendar();
  return (
    <Card padded={false} className="p-xs">
      {items.map((d) => (
        <LinkRow
          key={d.id}
          icon={isImage(d.file_type) ? 'photo' : 'documents'}
          title={d.name}
          detail={[
            d.favourite ? 'Favourite' : null,
            d.category === 'academic'
              ? [d.qualification, d.semester, d.examination].filter(Boolean).join(', ') ||
                'Academic'
              : categoryLabel(d.category),
            kindText(d.file_type),
            d.expiry_day ? expiryText(d.expiry_day, today, cal) : null,
          ]
            .filter(Boolean)
            .join(' · ')}
          onPress={() => onPress(d)}
        />
      ))}
    </Card>
  );
}
