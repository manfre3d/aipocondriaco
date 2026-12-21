import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ZONES, zoneFor } from '../../core/zones';

const CX = 300;
const CY = 300;
const RADIUS = 230;
const BAND = 70;
const FULL_SCALE = 100;
const DEGREES_PER_POINT = 180 / FULL_SCALE;

function pointAt(radius: number, value: number): { x: number; y: number } {
  const angle = ((180 - value * DEGREES_PER_POINT) * Math.PI) / 180;
  return { x: CX + radius * Math.cos(angle), y: CY - radius * Math.sin(angle) };
}

function arc(radius: number, from: number, to: number): string {
  const start = pointAt(radius, from);
  const end = pointAt(radius, to);
  return `M${start.x} ${start.y} A${radius} ${radius} 0 0 1 ${end.x} ${end.y}`;
}

const BANDS = ZONES.map((zone) => {
  const middle = (zone.from + zone.to) / 2;
  const { x, y } = pointAt(RADIUS, middle);
  return {
    ...zone,
    path: arc(RADIUS, zone.from, zone.to),
    labelTransform: `translate(${x} ${y}) rotate(${middle * DEGREES_PER_POINT - 90})`,
  };
});

const TICKS = Array.from({ length: 21 }, (_, i) => {
  const value = i * 5;
  const outer = pointAt(RADIUS - BAND / 2 - 6, value);
  const inner = pointAt(RADIUS - BAND / 2 - (value % 25 === 0 ? 22 : 12), value);
  return { x1: outer.x, y1: outer.y, x2: inner.x, y2: inner.y };
});

/** The "misuratore di sventura": 100 is Florido on the right, 0 is Spacciato on the left. */
@Component({
  selector: 'app-gauge',
  standalone: true,
  templateUrl: './gauge.component.html',
  styleUrl: './gauge.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GaugeComponent {
  readonly value = input.required<number>();
  /** Swings the needle down from Florido once, when the gauge appears. */
  readonly swing = input(false);

  protected readonly bands = BANDS;
  protected readonly ticks = TICKS;
  protected readonly rim = arc(RADIUS + BAND / 2 + 10, 0, FULL_SCALE);
  protected readonly clamped = computed(() => Math.min(FULL_SCALE, Math.max(0, this.value())));
  protected readonly rotation = computed(() => `${(this.clamped() - FULL_SCALE) * DEGREES_PER_POINT}deg`);
  protected readonly label = computed(
    () => `Misuratore di sventura: ${this.clamped()} su 100, ${zoneFor(this.clamped()).name}`,
  );
}
