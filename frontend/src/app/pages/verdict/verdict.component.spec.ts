import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { VerdictComponent } from './verdict.component';

describe('VerdictComponent', () => {
  it('renders a heading', () => {
    TestBed.configureTestingModule({ imports: [VerdictComponent], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(VerdictComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1')).not.toBeNull();
  });
});
