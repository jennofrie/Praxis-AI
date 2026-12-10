import { Badge } from '@/components/ui/badge';
import type { ChangeAssessment } from '@/domain/measures/change';

export function ChangeBadge({ change }: { change: ChangeAssessment }) {
  if (change.direction === 'no-reliable-change') return <Badge>No reliable change</Badge>;
  if (change.direction === 'improved') return <Badge tone="positive">{change.clinicallySignificant ? 'Recovered (reliable + cutoff)' : 'Reliable improvement'}</Badge>;
  return <Badge tone="danger">Reliable deterioration</Badge>;
}
