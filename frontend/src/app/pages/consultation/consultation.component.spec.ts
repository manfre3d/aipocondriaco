import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ConsultationComponent } from './consultation.component';

describe('ConsultationComponent', () => {
  it('renders a heading', () => {
    TestBed.configureTestingModule({ imports: [ConsultationComponent], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(ConsultationComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1')).not.toBeNull();
  });
});
