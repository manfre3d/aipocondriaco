import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ErrorPageComponent } from './error-page.component';

describe('ErrorPageComponent', () => {
  it('renders a heading', () => {
    TestBed.configureTestingModule({ imports: [ErrorPageComponent], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(ErrorPageComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1')).not.toBeNull();
  });
});
