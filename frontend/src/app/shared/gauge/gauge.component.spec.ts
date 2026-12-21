import { TestBed } from '@angular/core/testing';
import { GaugeComponent } from './gauge.component';

describe('GaugeComponent', () => {
  const render = (value: number): HTMLElement => {
    const fixture = TestBed.createComponent(GaugeComponent);
    fixture.componentRef.setInput('value', value);
    fixture.detectChanges();
    return fixture.nativeElement;
  };
  const labelOf = (value: number) => render(value).querySelector('svg')?.getAttribute('aria-label');

  it('names the zone the score falls in', () => {
    expect(labelOf(3)).toContain('3 su 100, Spacciato');
    expect(labelOf(25)).toContain('Cagionevole');
    expect(labelOf(64)).toContain('Pallido');
    expect(labelOf(100)).toContain('Florido');
  });

  it('keeps out of range scores on the dial', () => {
    expect(labelOf(-20)).toContain('0 su 100');
    expect(labelOf(140)).toContain('100 su 100');
  });

  it('points the needle at the score', () => {
    const needle = render(50).querySelector<SVGElement>('.needle');
    expect(needle?.style.getPropertyValue('--rotation')).toBe('-90deg');
  });
});
