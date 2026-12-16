import { NATURE_DESCRIPTION, NATURE_LABEL, type Nature } from '../scene/nature';
import { Tip } from './Tip';

export function NatureBadge({ nature, side }: { nature: Nature; side?: 'bottom' | 'left' | 'top' }) {
  return (
    <Tip text={NATURE_DESCRIPTION[nature]} side={side}>
      <span className={`badge badge-${nature}`}>{NATURE_LABEL[nature]}</span>
    </Tip>
  );
}
